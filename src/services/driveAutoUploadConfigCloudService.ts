import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import {
  CMS_TABLES,
  fetchCmsSingleRow,
  subscribeCmsSingleRow,
  upsertCmsSingleRow,
} from '../firebase/cmsSupabaseBackend';
import { isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import { authService } from '../firebase/authService';
import { db, defaultGoogleDriveApiKey } from '../firebase/config';
import { SavedDriveFolderPreset } from '../types/driveSync.types';
import { SystemSettings } from '../types/tag.types';
import { extractGoogleDriveFolderId } from './driveScannerService';
import { safeLocalStorageSet } from './idbStorageService';
import type { DriveAutoUploadConfig } from './socialDriveAutoUploadService';

export interface CloudDriveAutoUploadConfig extends DriveAutoUploadConfig {
  rootParentFolderId: string;
  version: number;
  updatedAt: string;
  updatedBy?: string;
}

export type DriveFolderResolutionStatus =
  | 'idle'
  | 'resolving'
  | 'verified'
  | 'needs_auth'
  | 'invalid'
  | 'error';

export interface DriveFolderResolutionResult {
  status: DriveFolderResolutionStatus;
  folderId: string;
  folderName: string;
  canonicalUrl: string;
  errorMessage?: string;
}

const DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID = 'drive_auto_upload_config';
const CLOUD_WARM_CACHE_KEY = 'rrl_drive_auto_upload_cloud_cache_v1';
const LEGACY_LOCAL_STORAGE_KEYS = [
  'rrl_drive_auto_upload_config_v1',
  'rrl_drive_saved_folders_v1',
  'rrl_drive_last_folder_url_v1',
];

let legacyPurged = false;

/**
 * Purges legacy localStorage keys that previously caused stale folders to override Cloud state.
 */
export function purgeLegacyDriveConfigLocalStorage(): void {
  if (legacyPurged || typeof window === 'undefined') return;
  legacyPurged = true;
  try {
    LEGACY_LOCAL_STORAGE_KEYS.forEach((key) => {
      window.localStorage.removeItem(key);
    });
  } catch {
    // ignore storage access issues
  }
}

export function buildCanonicalDriveFolderUrl(folderId: string): string {
  const cleanId = folderId.trim();
  return cleanId ? `https://drive.google.com/drive/folders/${cleanId}` : '';
}

export function normalizeCloudDriveConfig(
  raw?: Partial<CloudDriveAutoUploadConfig> | null
): CloudDriveAutoUploadConfig {
  const rawUrlOrId = (raw?.rootParentFolderUrlOrId || '').trim();
  const extractedId =
    extractGoogleDriveFolderId(rawUrlOrId) ||
    extractGoogleDriveFolderId(raw?.rootParentFolderId || '') ||
    '';

  const canonicalUrl = extractedId
    ? buildCanonicalDriveFolderUrl(extractedId)
    : rawUrlOrId;

  return {
    rootParentFolderId: extractedId,
    rootParentFolderUrlOrId: canonicalUrl,
    rootParentFolderName: extractedId
      ? (raw?.rootParentFolderName || '').trim()
      : '',
    dateFolderMode:
      raw?.dateFolderMode === 'CREATED_DATE' ? 'CREATED_DATE' : 'UPLOAD_DATE',
    folderNamePrefix: (raw?.folderNamePrefix || '').trim(),
    cobaltApiUrl: (raw?.cobaltApiUrl || '').trim().replace(/\/+$/, ''),
    version:
      typeof raw?.version === 'number' && Number.isFinite(raw.version)
        ? raw.version
        : 0,
    updatedAt:
      typeof raw?.updatedAt === 'string' ? raw.updatedAt : '',
    updatedBy:
      typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

/**
 * Warm display cache only (never treated as authoritative over Cloud).
 */
export function readWarmCloudDriveConfigCache(): CloudDriveAutoUploadConfig {
  purgeLegacyDriveConfigLocalStorage();
  try {
    const raw = window.localStorage.getItem(CLOUD_WARM_CACHE_KEY);
    if (!raw) return normalizeCloudDriveConfig(null);
    return normalizeCloudDriveConfig(
      JSON.parse(raw) as Partial<CloudDriveAutoUploadConfig>
    );
  } catch {
    return normalizeCloudDriveConfig(null);
  }
}

export function writeWarmCloudDriveConfigCache(
  config: CloudDriveAutoUploadConfig
): void {
  try {
    safeLocalStorageSet(CLOUD_WARM_CACHE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function isIncomingCloudConfigNewer(
  incoming: CloudDriveAutoUploadConfig,
  current: CloudDriveAutoUploadConfig
): boolean {
  if (!current.updatedAt && !current.version) return true;
  if (incoming.version > current.version) return true;
  if (incoming.version === current.version) {
    return (incoming.updatedAt || '') >= (current.updatedAt || '');
  }
  return false;
}

export async function fetchDriveAutoUploadConfigFromCloud(): Promise<CloudDriveAutoUploadConfig | null> {
  purgeLegacyDriveConfigLocalStorage();

  if (isCmsSupabaseConfigured()) {
    const row = await fetchCmsSingleRow<Partial<CloudDriveAutoUploadConfig>>(
      CMS_TABLES.system_settings,
      DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID
    );
    if (!row) return null;
    const normalized = normalizeCloudDriveConfig(row);
    writeWarmCloudDriveConfigCache(normalized);
    return normalized;
  }

  const snap = await getDoc(
    doc(db, 'system_settings', DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID)
  );
  if (!snap.exists()) return null;
  const normalized = normalizeCloudDriveConfig(
    snap.data() as Partial<CloudDriveAutoUploadConfig>
  );
  writeWarmCloudDriveConfigCache(normalized);
  return normalized;
}

export function subscribeDriveAutoUploadConfigFromCloud(
  onUpdate: (config: CloudDriveAutoUploadConfig | null) => void,
  onError?: (err: Error) => void
): () => void {
  purgeLegacyDriveConfigLocalStorage();

  if (isCmsSupabaseConfigured()) {
    return subscribeCmsSingleRow<Partial<CloudDriveAutoUploadConfig>>(
      CMS_TABLES.system_settings,
      DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID,
      (row) => {
        if (!row) {
          onUpdate(null);
          return;
        }
        const normalized = normalizeCloudDriveConfig(row);
        writeWarmCloudDriveConfigCache(normalized);
        onUpdate(normalized);
      },
      onError,
      15_000
    );
  }

  const docRef = doc(db, 'system_settings', DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID);
  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(null);
        return;
      }
      const normalized = normalizeCloudDriveConfig(
        snapshot.data() as Partial<CloudDriveAutoUploadConfig>
      );
      writeWarmCloudDriveConfigCache(normalized);
      onUpdate(normalized);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function saveDriveAutoUploadConfigToCloud(
  config: DriveAutoUploadConfig,
  options?: {
    updatedBy?: string;
    knownVersion?: number;
  }
): Promise<CloudDriveAutoUploadConfig> {
  const normalizedBase = normalizeCloudDriveConfig(config);
  const nowIso = new Date().toISOString();

  // Read latest version from Cloud so rapid/concurrent edits maintain monotonic version
  let latestVersion = options?.knownVersion ?? 0;
  try {
    const existing = await fetchDriveAutoUploadConfigFromCloud();
    if (existing && existing.version > latestVersion) {
      latestVersion = existing.version;
    }
  } catch {
    // proceed with knownVersion
  }

  const payload: CloudDriveAutoUploadConfig = {
    ...normalizedBase,
    version: latestVersion + 1,
    updatedAt: nowIso,
    updatedBy: options?.updatedBy || undefined,
  };

  if (isCmsSupabaseConfigured()) {
    await upsertCmsSingleRow(
      CMS_TABLES.system_settings,
      DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID,
      payload as unknown as Record<string, unknown>,
      false
    );
  } else {
    await setDoc(
      doc(db, 'system_settings', DRIVE_AUTO_UPLOAD_CONFIG_DOC_ID),
      payload,
      { merge: true }
    );
  }

  writeWarmCloudDriveConfigCache(payload);
  return payload;
}

/**
 * Atomic field-level patch on `system_settings/global_rules` so savedDriveFolders
 * & driveRootFolderUrl stay synced across teammates without overwriting unrelated rules.
 */
export async function patchGlobalDriveFolderSettingsInCloud(patch: {
  driveRootFolderUrl?: string;
  savedDriveFolders?: SavedDriveFolderPreset[];
}): Promise<void> {
  const cleanPatch: Partial<SystemSettings> & { updatedAt: string } = {
    updatedAt: new Date().toISOString(),
  };
  if (patch.driveRootFolderUrl !== undefined) {
    cleanPatch.driveRootFolderUrl = patch.driveRootFolderUrl;
  }
  if (patch.savedDriveFolders !== undefined) {
    cleanPatch.savedDriveFolders = patch.savedDriveFolders;
  }

  if (isCmsSupabaseConfigured()) {
    await upsertCmsSingleRow(
      CMS_TABLES.system_settings,
      'global_rules',
      cleanPatch as unknown as Record<string, unknown>,
      true
    );
    return;
  }

  await setDoc(doc(db, 'system_settings', 'global_rules'), cleanPatch, {
    merge: true,
  });
}

/**
 * Verifies a Google Drive folder URL/ID and fetches its real folder name via Drive v3 API.
 * Resolves folder shortcuts automatically when applicable.
 */
export async function resolveGoogleDriveFolderMetadata(params: {
  folderUrlOrId: string;
  accessToken?: string | null;
  apiKey?: string | null;
  signal?: AbortSignal;
}): Promise<DriveFolderResolutionResult> {
  const { folderUrlOrId, accessToken, apiKey, signal } = params;
  const rawId = extractGoogleDriveFolderId(folderUrlOrId);
  if (!rawId) {
    return {
      status: 'invalid',
      folderId: '',
      folderName: '',
      canonicalUrl: '',
      errorMessage: 'ลิงก์หรือรหัสโฟลเดอร์ Google Drive ไม่ถูกต้อง',
    };
  }

  const effectiveToken = accessToken || authService.getDriveAccessToken();
  const effectiveApiKey =
    (apiKey && apiKey.trim()) || defaultGoogleDriveApiKey || null;

  if (!effectiveToken && !effectiveApiKey) {
    return {
      status: 'needs_auth',
      folderId: rawId,
      folderName: '',
      canonicalUrl: buildCanonicalDriveFolderUrl(rawId),
    };
  }

  const fetchMeta = async (targetId: string) => {
    const url = new URL(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetId)}`
    );
    url.searchParams.set(
      'fields',
      'id,name,mimeType,trashed,shortcutDetails(targetId,targetMimeType)'
    );
    url.searchParams.set('supportsAllDrives', 'true');
    if (!effectiveToken && effectiveApiKey) {
      url.searchParams.set('key', effectiveApiKey);
    }

    const headers: Record<string, string> = {};
    if (effectiveToken) {
      headers.Authorization = `Bearer ${effectiveToken}`;
    }

    return fetch(url.toString(), {
      method: 'GET',
      headers,
      signal,
    });
  };

  try {
    let res = await fetchMeta(rawId);

    if (res.status === 401 || res.status === 403) {
      return {
        status: 'needs_auth',
        folderId: rawId,
        folderName: '',
        canonicalUrl: buildCanonicalDriveFolderUrl(rawId),
        errorMessage: 'กด "เชื่อม Drive" เพื่ออ่านชื่อโฟลเดอร์จริงจากบัญชี Google',
      };
    }

    if (res.status === 404) {
      return {
        status: 'invalid',
        folderId: rawId,
        folderName: '',
        canonicalUrl: buildCanonicalDriveFolderUrl(rawId),
        errorMessage: 'ไม่พบโฟลเดอร์นี้ใน Google Drive หรือไม่มีสิทธิ์เข้าถึง',
      };
    }

    if (!res.ok) {
      return {
        status: 'error',
        folderId: rawId,
        folderName: '',
        canonicalUrl: buildCanonicalDriveFolderUrl(rawId),
        errorMessage: `ตรวจสอบโฟลเดอร์ไม่สำเร็จ (${res.status})`,
      };
    }

    let data = (await res.json()) as {
      id?: string;
      name?: string;
      mimeType?: string;
      trashed?: boolean;
      shortcutDetails?: { targetId?: string; targetMimeType?: string };
    };

    // Follow shortcut if user pasted a shortcut-to-folder ID
    if (
      data.mimeType === 'application/vnd.google-apps.shortcut' &&
      data.shortcutDetails?.targetId
    ) {
      const targetId = data.shortcutDetails.targetId;
      const targetRes = await fetchMeta(targetId);
      if (targetRes.ok) {
        data = (await targetRes.json()) as typeof data;
      }
    }

    if (data.trashed) {
      return {
        status: 'invalid',
        folderId: data.id || rawId,
        folderName: data.name || '',
        canonicalUrl: buildCanonicalDriveFolderUrl(data.id || rawId),
        errorMessage: 'โฟลเดอร์นี้ถูกย้ายไปที่ถังขยะใน Google Drive แล้ว',
      };
    }

    if (
      data.mimeType &&
      data.mimeType !== 'application/vnd.google-apps.folder'
    ) {
      return {
        status: 'invalid',
        folderId: data.id || rawId,
        folderName: data.name || '',
        canonicalUrl: '',
        errorMessage: 'ลิงก์นี้ไม่ใช่โฟลเดอร์ Google Drive (เป็นไฟล์เดี่ยว)',
      };
    }

    const resolvedId = data.id || rawId;
    return {
      status: 'verified',
      folderId: resolvedId,
      folderName: (data.name || '').trim() || 'โฟลเดอร์ Google Drive',
      canonicalUrl: buildCanonicalDriveFolderUrl(resolvedId),
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw err;
    }
    return {
      status: 'error',
      folderId: rawId,
      folderName: '',
      canonicalUrl: buildCanonicalDriveFolderUrl(rawId),
      errorMessage: 'ไม่สามารถเชื่อมต่อ Google Drive API เพื่อดึงชื่อโฟลเดอร์ได้',
    };
  }
}
