import {
  ProcessedAvatarBlob,
  validateAvatarSourceFile,
} from '../utils/avatarImageProcessor';
import {
  uploadStudioAvatarBlob,
  UploadedAvatarResult,
} from './studioAvatarStorageService';

export type SeasonalAssetKind = 'sticker' | 'banner';

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function processSeasonalAssetToBlob(
  file: File,
  kind: SeasonalAssetKind
): Promise<ProcessedAvatarBlob> {
  validateAvatarSourceFile(file);
  const img = await loadImageFromFile(file);

  const srcW = Math.max(1, img.naturalWidth || img.width);
  const srcH = Math.max(1, img.naturalHeight || img.height);
  const maxW = kind === 'sticker' ? 192 : 1200;
  const maxH = kind === 'sticker' ? 192 : 360;

  const scale = Math.min(1, maxW / srcW, maxH / srcH);
  const targetW = Math.max(1, Math.round(srcW * scale));
  const targetH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');
  }

  // Keep canvas transparent so PNG/WebP corner stickers preserve clean alpha
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let blob = await canvasToBlob(canvas, 'image/webp', 0.9);
  if (!blob || blob.size > 256 * 1024) {
    blob = await canvasToBlob(canvas, 'image/webp', 0.72);
  }
  if (!blob) {
    throw new Error('ไม่สามารถแปลงไฟล์รูปภาพได้');
  }

  return {
    blob,
    contentType: 'image/webp',
    extension: 'webp',
  };
}

export async function uploadSeasonalAssetFile(
  file: File,
  kind: SeasonalAssetKind
): Promise<UploadedAvatarResult> {
  const processed = await processSeasonalAssetToBlob(file, kind);
  return uploadStudioAvatarBlob(processed, {
    ownerFolder: 'seasonal-gimmicks',
    fallbackSourceFile: file,
  });
}
