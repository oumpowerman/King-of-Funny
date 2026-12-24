import { getCmsSupabaseClient } from '../firebase/cmsSupabaseConfig';
import {
  blobToSafeAvatarDataUrl,
  dataUrlToAvatarBlob,
  isSafeAvatarUrl,
  ProcessedAvatarBlob,
  processAvatarImageFile,
  processAvatarImageToBlob,
} from '../utils/avatarImageProcessor';
import { invalidateAllActivityCaches } from './footageTransactionCache';

export const STUDIO_AVATARS_BUCKET = 'studio-avatars';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UploadedAvatarResult {
  url: string;
  storageBacked: boolean;
}

let cachedBucketReady: boolean | null = null;

export function resetStudioAvatarsBucketProbe(): void {
  cachedBucketReady = null;
}

function sanitizeOwnerFolder(ownerFolder: string): string {
  const trimmed = ownerFolder.trim();
  if (
    trimmed === 'admin-staged' ||
    trimmed === 'brand-logo' ||
    trimmed === 'seasonal-gimmicks'
  ) {
    return trimmed;
  }
  if (UUID_REGEX.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  throw new Error('รหัสโฟลเดอร์รูปโปรไฟล์ไม่ถูกต้อง');
}

function createUniqueSuffix(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 10);
}

function isBucketMissingOrUnmigratedError(err: { message?: string; statusCode?: string | number } | null): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  const status = String(err.statusCode || '');
  return (
    status === '404' ||
    msg.includes('bucket not found') ||
    msg.includes('not found') ||
    msg.includes('row-level security') ||
    msg.includes('violates row-level security')
  );
}

/**
 * Probes whether the `studio-avatars` Storage bucket is provisioned and readable.
 */
export async function probeStudioAvatarsBucketReady(): Promise<boolean> {
  if (cachedBucketReady === true) return true;
  const client = getCmsSupabaseClient();
  if (!client) return false;

  const { error } = await client.storage
    .from(STUDIO_AVATARS_BUCKET)
    .list('', { limit: 1 });

  if (error) {
    cachedBucketReady = false;
    return false;
  }
  cachedBucketReady = true;
  return true;
}

/**
 * Uploads an already cropped & sanitized WebP/JPEG Blob to Supabase Storage
 * (`studio-avatars/<ownerFolder>/<ts>-<rand>.<ext>`).
 *
 * Uses immutable timestamped paths so historical handover & activity snapshots
 * never break with 404 when a user later updates their profile photo.
 *
 * If the Storage bucket has not been created in Supabase yet, gracefully falls
 * back to a safe Data URL encoded from the cropped Blob.
 */
export async function uploadStudioAvatarBlob(
  processed: ProcessedAvatarBlob,
  options: { ownerFolder: string; fallbackSourceFile?: File }
): Promise<UploadedAvatarResult> {
  const folder = sanitizeOwnerFolder(options.ownerFolder);
  const client = getCmsSupabaseClient();

  const buildFallback = async (): Promise<UploadedAvatarResult> => {
    try {
      const dataUrl = await blobToSafeAvatarDataUrl(processed.blob);
      return { url: dataUrl, storageBacked: false };
    } catch (err) {
      if (options.fallbackSourceFile) {
        const dataUrl = await processAvatarImageFile(options.fallbackSourceFile);
        return { url: dataUrl, storageBacked: false };
      }
      throw err;
    }
  };

  if (!client) {
    return buildFallback();
  }

  const objectPath = `${folder}/${Date.now()}-${createUniqueSuffix()}.${processed.extension}`;
  const { error: uploadError } = await client.storage
    .from(STUDIO_AVATARS_BUCKET)
    .upload(objectPath, processed.blob, {
      contentType: processed.contentType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    if (
      isBucketMissingOrUnmigratedError(
        uploadError as { message?: string; statusCode?: string | number }
      )
    ) {
      cachedBucketReady = false;
      return buildFallback();
    }
    throw new Error(
      uploadError.message || 'ไม่สามารถอัปโหลดรูปโปรไฟล์ขึ้น Storage ได้'
    );
  }

  cachedBucketReady = true;
  const { data } = client.storage
    .from(STUDIO_AVATARS_BUCKET)
    .getPublicUrl(objectPath);
  const publicUrl = data?.publicUrl?.trim() || '';

  if (!isSafeAvatarUrl(publicUrl)) {
    throw new Error('ลิงก์รูปโปรไฟล์จาก Storage ไม่ถูกต้อง');
  }

  return { url: publicUrl, storageBacked: true };
}

/**
 * Convenience wrapper for auto-center-cropping and uploading a File directly.
 */
export async function uploadStudioAvatarFile(
  file: File,
  options: { ownerFolder: string }
): Promise<UploadedAvatarResult> {
  const processed = await processAvatarImageToBlob(file);
  return uploadStudioAvatarBlob(processed, {
    ownerFolder: options.ownerFolder,
    fallbackSourceFile: file,
  });
}

/**
 * Converts an existing legacy Base64 data URL into a clean Blob and uploads it
 * to `studio-avatars/<targetUserId>/...` for one-click Admin migration.
 */
export async function migrateLegacyBase64AvatarToStorage(
  dataUrl: string,
  targetUserId: string
): Promise<string> {
  const folder = sanitizeOwnerFolder(targetUserId);
  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error('ยังไม่ได้เชื่อมต่อ Supabase');
  }

  const decoded = dataUrlToAvatarBlob(dataUrl);
  if (!decoded) {
    throw new Error('ข้อมูลรูปเดิมไม่ถูกต้องหรือไม่รองรับ');
  }

  const objectPath = `${folder}/${Date.now()}-${createUniqueSuffix()}.${decoded.extension}`;
  const { error: uploadError } = await client.storage
    .from(STUDIO_AVATARS_BUCKET)
    .upload(objectPath, decoded.blob, {
      contentType: decoded.contentType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    if (
      isBucketMissingOrUnmigratedError(
        uploadError as { message?: string; statusCode?: string | number }
      )
    ) {
      cachedBucketReady = false;
      throw new Error(
        'ยังไม่ได้สร้าง Storage Bucket (studio-avatars) กรุณารันสคริปต์ SQL Phase 2 ใน Supabase SQL Editor ก่อน'
      );
    }
    throw new Error(uploadError.message || 'อัปโหลดรูปไปยัง Storage ไม่สำเร็จ');
  }

  cachedBucketReady = true;
  const { data } = client.storage
    .from(STUDIO_AVATARS_BUCKET)
    .getPublicUrl(objectPath);
  const publicUrl = data?.publicUrl?.trim() || '';
  if (!isSafeAvatarUrl(publicUrl)) {
    throw new Error('ลิงก์รูปโปรไฟล์จาก Storage ไม่ถูกต้อง');
  }
  return publicUrl;
}

/**
 * Admin RPC call to replace duplicated Base64 avatars in `cms_footage_transactions`
 * with each member's lightweight Storage HTTPS URL (matched by user_id + display_name
 * so past seat-handover snapshots stay untouched).
 */
export async function compactLegacyBase64TxAvatars(): Promise<number> {
  const client = getCmsSupabaseClient();
  if (!client) return 0;

  const { data, error } = await client.rpc('compact_legacy_base64_tx_avatars');
  if (error) {
    // Gracefully ignore if Phase 2 SQL RPC is not yet applied
    return 0;
  }
  invalidateAllActivityCaches();
  return typeof data === 'number' ? data : Number(data || 0);
}
