import { IngestionFlow } from '../types/footage.types';
import {
  ResolvedDrive4TierTarget,
  ensureDrive4TierHierarchyFolder,
  ensureSingleDriveChildFolder,
  resolveDrive4TierTarget,
} from './driveHierarchyFolderService';
import { extractGoogleDriveFolderId } from './driveScannerService';
import { safeLocalStorageSet } from './idbStorageService';
import {
  ProviderAttemptReport,
  RapidApiQuotaSnapshot,
  SocialExtractError,
  SocialExtractErrorCode,
  SocialProviderId,
  recordProviderProbeResult,
  recordProviderTelemetry,
} from './socialProviderHealthService';
import {
  extractTikTokVideoBlob,
  extractViaCobaltApi,
  fetchVideoBlobFromStreamUrl,
  uploadVideoBlobToDriveFolder,
} from './socialClientExtractors';

export { uploadVideoBlobToDriveFolder } from './socialClientExtractors';

export type DateFolderGroupingMode = 'UPLOAD_DATE' | 'CREATED_DATE';
export type SocialPlatformType =
  | 'TIKTOK'
  | 'YOUTUBE'
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'DIRECT_VIDEO'
  | 'UNKNOWN';

export interface DriveAutoUploadConfig {
  rootParentFolderUrlOrId: string;
  rootParentFolderName: string;
  dateFolderMode: DateFolderGroupingMode;
  folderNamePrefix: string;
  cobaltApiUrl: string;
}

export interface SocialDriveServerProxyStatus {
  checked: boolean;
  proxyReady: boolean;
  rapidApiConfigured: boolean;
  cobaltConfigured: boolean;
}

export type ItemUploadPhase =
  | 'IDLE'
  | 'EXTRACTING_SOCIAL'
  | 'ENSURING_FOLDER'
  | 'UPLOADING_DRIVE'
  | 'SUCCESS'
  | 'SKIPPED'
  | 'ERROR';

export interface ItemAutoUploadProgress {
  phase: ItemUploadPhase;
  statusText: string;
  dateFolderName?: string;
  driveFileUrl?: string;
  errorMessage?: string;
  errorCode?: SocialExtractErrorCode;
  providerUsed?: SocialProviderId;
}

export interface DriveUploadCompletedResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  dateFolderId: string;
  dateFolderName: string;
  sizeBytes: number;
  providerUsed?: SocialProviderId;
  rapidApiQuota?: RapidApiQuotaSnapshot | null;
}

const AUTO_UPLOAD_CONFIG_STORAGE_KEY = 'rrl_drive_auto_upload_config_v1';
const SAVED_FOLDERS_STORAGE_KEY = 'rrl_drive_saved_folders_v1';
const LAST_FOLDER_URL_STORAGE_KEY = 'rrl_drive_last_folder_url_v1';

function getDefaultSavedRootFolder(): { idOrUrl: string; name: string } {
  try {
    const raw = localStorage.getItem(SAVED_FOLDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        folderId?: string;
        folderUrl?: string;
        folderName?: string;
        name?: string;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0]) {
        return {
          idOrUrl: parsed[0].folderUrl || parsed[0].folderId || '',
          name: parsed[0].folderName || parsed[0].name || 'โฟลเดอร์หลักที่บันทึกไว้',
        };
      }
    }
    const lastUrl = localStorage.getItem(LAST_FOLDER_URL_STORAGE_KEY);
    if (lastUrl && lastUrl.trim()) {
      return {
        idOrUrl: lastUrl.trim(),
        name: 'โฟลเดอร์หลักล่าสุด',
      };
    }
  } catch {
    // ignore
  }
  return { idOrUrl: '', name: '' };
}

export function loadDriveAutoUploadConfig(): DriveAutoUploadConfig {
  const fallbackFolder = getDefaultSavedRootFolder();
  const defaults: DriveAutoUploadConfig = {
    rootParentFolderUrlOrId: fallbackFolder.idOrUrl,
    rootParentFolderName: fallbackFolder.name,
    dateFolderMode: 'UPLOAD_DATE',
    folderNamePrefix: '',
    cobaltApiUrl: '',
  };

  try {
    const raw = localStorage.getItem(AUTO_UPLOAD_CONFIG_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DriveAutoUploadConfig>;
    return {
      rootParentFolderUrlOrId:
        parsed.rootParentFolderUrlOrId !== undefined
          ? parsed.rootParentFolderUrlOrId
          : defaults.rootParentFolderUrlOrId,
      rootParentFolderName:
        parsed.rootParentFolderName !== undefined
          ? parsed.rootParentFolderName
          : defaults.rootParentFolderName,
      dateFolderMode:
        parsed.dateFolderMode === 'CREATED_DATE' ? 'CREATED_DATE' : 'UPLOAD_DATE',
      folderNamePrefix: (parsed.folderNamePrefix || '').trim(),
      cobaltApiUrl: (parsed.cobaltApiUrl || '').trim(),
    };
  } catch {
    return defaults;
  }
}

export function saveDriveAutoUploadConfig(
  config: DriveAutoUploadConfig
): DriveAutoUploadConfig {
  const normalized: DriveAutoUploadConfig = {
    rootParentFolderUrlOrId: (config.rootParentFolderUrlOrId || '').trim(),
    rootParentFolderName: (config.rootParentFolderName || '').trim(),
    dateFolderMode:
      config.dateFolderMode === 'CREATED_DATE' ? 'CREATED_DATE' : 'UPLOAD_DATE',
    folderNamePrefix: (config.folderNamePrefix || '').trim(),
    cobaltApiUrl: (config.cobaltApiUrl || '').trim().replace(/\/+$/, ''),
  };
  safeLocalStorageSet(AUTO_UPLOAD_CONFIG_STORAGE_KEY, JSON.stringify(normalized));
  return normalized;
}

/**
 * Checks if the Vercel server-side proxy (`/api/social-to-drive`) and `RAPIDAPI_KEY` are live.
 */
export async function checkSocialDriveServerProxyStatus(): Promise<SocialDriveServerProxyStatus> {
  try {
    const res = await fetch('/api/social-to-drive', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      return {
        checked: true,
        proxyReady: false,
        rapidApiConfigured: false,
        cobaltConfigured: false,
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      proxyReady?: boolean;
      rapidApiConfigured?: boolean;
      cobaltConfigured?: boolean;
    };
    return {
      checked: true,
      proxyReady: Boolean(data.ok && data.proxyReady),
      rapidApiConfigured: Boolean(data.rapidApiConfigured),
      cobaltConfigured: Boolean(data.cobaltConfigured),
    };
  } catch {
    return {
      checked: true,
      proxyReady: false,
      rapidApiConfigured: false,
      cobaltConfigured: false,
    };
  }
}

/**
 * Runs a zero-quota live health probe against free providers (TikWM and configured Cobalt).
 * Never calls RapidAPI so monthly quota credits are preserved 100%.
 */
export async function runZeroQuotaProviderHealthProbe(
  cobaltApiUrl?: string
): Promise<{
  serverStatus: SocialDriveServerProxyStatus;
  probes: ProviderAttemptReport[];
}> {
  const trimmedCobalt = (cobaltApiUrl || '').trim().replace(/\/+$/, '');
  const query = new URLSearchParams({ probe: '1' });
  if (trimmedCobalt) {
    query.set('cobaltApiUrl', trimmedCobalt);
  }

  try {
    const res = await fetch(`/api/social-to-drive?${query.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as {
        ok?: boolean;
        proxyReady?: boolean;
        rapidApiConfigured?: boolean;
        cobaltConfigured?: boolean;
        probes?: ProviderAttemptReport[];
      };
      const probes = Array.isArray(data.probes) ? data.probes : [];
      if (probes.length > 0) {
        recordProviderTelemetry({ attempts: probes });
      }
      return {
        serverStatus: {
          checked: true,
          proxyReady: Boolean(data.ok && data.proxyReady),
          rapidApiConfigured: Boolean(data.rapidApiConfigured),
          cobaltConfigured: Boolean(data.cobaltConfigured),
        },
        probes,
      };
    }
  } catch {
    // Fall through to client-side lightweight TikWM check in preview mode
  }

  // Client-side fallback probe when Vercel serverless endpoint is unavailable
  const probes: ProviderAttemptReport[] = [];
  const startedAt = Date.now();
  try {
    const res = await fetch('https://www.tikwm.com/api/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const latencyMs = Date.now() - startedAt;
    const ok = res.status < 500 && res.status !== 429;
    const attempt: ProviderAttemptReport = {
      provider: 'TIKWM',
      ok,
      httpStatus: res.status,
      errorCode:
        res.status === 429
          ? 'TIKWM_RATE_LIMITED'
          : !ok
          ? 'TIMEOUT_OR_NETWORK'
          : undefined,
      errorMessage: ok ? undefined : `TikWM ตอบกลับ HTTP ${res.status}`,
      latencyMs,
    };
    probes.push(attempt);
    recordProviderProbeResult(attempt);
  } catch (err) {
    const attempt: ProviderAttemptReport = {
      provider: 'TIKWM',
      ok: false,
      httpStatus: null,
      errorCode: 'TIMEOUT_OR_NETWORK',
      errorMessage:
        err instanceof Error ? err.message : 'เชื่อมต่อ TikWM ไม่สำเร็จ',
      latencyMs: Date.now() - startedAt,
    };
    probes.push(attempt);
    recordProviderProbeResult(attempt);
  }

  return {
    serverStatus: {
      checked: true,
      proxyReady: false,
      rapidApiConfigured: false,
      cobaltConfigured: Boolean(trimmedCobalt),
    },
    probes,
  };
}

/**
 * Detects the social platform from a URL.
 */
export function detectSocialPlatform(url?: string): SocialPlatformType {
  if (!url) return 'UNKNOWN';
  const u = url.trim().toLowerCase();
  if (/\.mp4(\?|$)/i.test(u)) return 'DIRECT_VIDEO';
  if (u.includes('tiktok.com')) return 'TIKTOK';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'YOUTUBE';
  if (u.includes('facebook.com') || u.includes('fb.watch') || u.includes('fb.gg')) {
    return 'FACEBOOK';
  }
  if (u.includes('instagram.com') || u.includes('instagr.am')) return 'INSTAGRAM';
  return 'UNKNOWN';
}

export function getSocialPlatformLabel(platform: SocialPlatformType): string {
  switch (platform) {
    case 'TIKTOK':
      return 'TikTok';
    case 'YOUTUBE':
      return 'YouTube';
    case 'FACEBOOK':
      return 'Facebook';
    case 'INSTAGRAM':
      return 'Instagram';
    case 'DIRECT_VIDEO':
      return 'ไฟล์ MP4 ตรง';
    default:
      return 'ลิงก์ Social';
  }
}

/**
 * Resolves the 4-tier folder path label (`2026 / 01 มกราคม / วันที่ 15 / ฟุตเทจสั้น 1:1`)
 * or 3-tier date path label (`2026 / 01 มกราคม / วันที่ 15`) when no flow is specified.
 */
export function resolveTargetDateFolderName(
  footageCreatedAt: string | undefined,
  config: DriveAutoUploadConfig,
  options?: {
    ingestionFlow?: IngestionFlow;
    includeWorkflowSubfolder?: boolean;
  }
): string {
  const target: ResolvedDrive4TierTarget = resolveDrive4TierTarget({
    footageCreatedAt,
    ingestionFlow: options?.ingestionFlow,
    config,
  });
  if (options?.includeWorkflowSubfolder === false) {
    return target.datePathLabel;
  }
  return target.fullPathLabel;
}

/**
 * Legacy helper for ensuring a single child folder under rootParentFolderUrlOrId.
 */
export async function ensureDriveDateSubfolder(
  accessToken: string,
  rootParentFolderUrlOrId: string,
  dateFolderName: string
): Promise<string> {
  const parentId = extractGoogleDriveFolderId(rootParentFolderUrlOrId);
  if (!parentId) {
    throw new Error(
      'กรุณาเลือกหรือวางลิงก์โฟลเดอร์ Google Drive หลักปลายทางก่อนครับ'
    );
  }
  return ensureSingleDriveChildFolder(accessToken, parentId, dateFolderName);
}

/**
 * Attempts server-side Social-to-Drive transfer via Vercel Serverless Function (`/api/social-to-drive`).
 * Returns `null` ONLY if the server endpoint is not deployed in this environment (e.g. static Vite preview),
 * so the caller can fall back to client-side extraction.
 */
async function tryServerProxySocialToDrive(params: {
  accessToken: string;
  socialUrl: string;
  targetFolderId: string;
  standardFileName: string;
  cobaltApiUrl?: string;
  skipRapidApi?: boolean;
}): Promise<{
  fileId: string;
  fileName: string;
  webViewLink: string;
  sizeBytes: number;
  providerUsed?: SocialProviderId;
  rapidApiQuota?: RapidApiQuotaSnapshot | null;
} | null> {
  let res: Response;
  try {
    res = await fetch('/api/social-to-drive', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: JSON.stringify({
        socialUrl: params.socialUrl,
        targetFolderId: params.targetFolderId,
        standardFileName: params.standardFileName,
        cobaltApiUrl: params.cobaltApiUrl || undefined,
        skipRapidApi: params.skipRapidApi || undefined,
      }),
    });
  } catch {
    return null;
  }

  const contentType = res.headers.get('content-type') || '';
  if (res.status >= 500 && !contentType.includes('application/json')) {
    const rawSnippet = (await res.text().catch(() => ''))
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
    throw new SocialExtractError(
      `เซิร์ฟเวอร์ Vercel API (/api/social-to-drive) ขัดข้อง (HTTP ${res.status}${
        rawSnippet ? `: ${rawSnippet}` : ''
      })`,
      {
        errorCode: 'TIMEOUT_OR_NETWORK',
        httpStatus: res.status,
      }
    );
  }
  if (res.status === 404 || !contentType.includes('application/json')) {
    return null;
  }

  const data = (await res.json()) as {
    ok?: boolean;
    fileId?: string;
    fileName?: string;
    webViewLink?: string;
    sizeBytes?: number;
    providerUsed?: SocialProviderId;
    rapidApiQuota?: RapidApiQuotaSnapshot | null;
    providerAttempts?: ProviderAttemptReport[];
    errorCode?: SocialExtractErrorCode;
    error?: string;
  };

  if (
    (Array.isArray(data.providerAttempts) && data.providerAttempts.length > 0) ||
    data.rapidApiQuota
  ) {
    recordProviderTelemetry({
      attempts: data.providerAttempts,
      rapidApiQuota: data.rapidApiQuota,
    });
  }

  if (!res.ok || !data.ok || !data.fileId || !data.webViewLink) {
    const inferredCode: SocialExtractErrorCode =
      data.errorCode ||
      (res.status === 429
        ? 'RAPIDAPI_QUOTA_EXCEEDED'
        : res.status === 403
        ? 'RAPIDAPI_AUTH_INVALID'
        : res.status === 401
        ? 'DRIVE_AUTH_EXPIRED'
        : 'UNKNOWN_ERROR');

    throw new SocialExtractError(
      data.error || `Server Proxy ดึงคลิปไม่สำเร็จ (HTTP ${res.status})`,
      {
        errorCode: inferredCode,
        httpStatus: res.status,
        provider: data.providerUsed,
        rapidApiQuota: data.rapidApiQuota,
        providerAttempts: data.providerAttempts,
      }
    );
  }

  return {
    fileId: data.fileId,
    fileName: data.fileName || params.standardFileName,
    webViewLink: data.webViewLink,
    sizeBytes: data.sizeBytes || 0,
    providerUsed: data.providerUsed,
    rapidApiQuota: data.rapidApiQuota,
  };
}

/**
 * Full end-to-end 4-tier pipeline for a single Footage item:
 * 1. Resolve 4-tier folder structure (`2026 / 01 มกราคม / วันที่ 15 / {ฟุตเทจสั้น 1:1 | ต้นฉบับ 1:N}`)
 *    and ensure the Year -> Month -> Day -> 2 Workflow Subfolders exist inside Root Parent Folder on Google Drive.
 * 2. If a local `.mp4` file is provided -> upload directly from browser to the matching workflow subfolder.
 * 3. If extracting from a Social URL -> prefer Vercel Server Proxy (`/api/social-to-drive`), with client-side fallback.
 */
export async function executeAutoDriveUploadForFootage(params: {
  accessToken: string;
  config: DriveAutoUploadConfig;
  footageId: string;
  footageTitle: string;
  footageCreatedAt?: string;
  ingestionFlow?: IngestionFlow;
  socialUrl?: string;
  standardFileName: string;
  localVideoFile?: File | Blob;
  skipRapidApi?: boolean;
  onProgress?: (progress: ItemAutoUploadProgress) => void;
}): Promise<DriveUploadCompletedResult> {
  const {
    accessToken,
    config,
    footageCreatedAt,
    ingestionFlow,
    socialUrl,
    standardFileName,
    localVideoFile,
    skipRapidApi,
    onProgress,
  } = params;

  if (!accessToken) {
    throw new SocialExtractError(
      'กรุณาเชื่อมต่อบัญชี Google Drive ก่อนเริ่มอัปโหลดไฟล์ครับ',
      { errorCode: 'DRIVE_AUTH_EXPIRED' }
    );
  }

  if (!extractGoogleDriveFolderId(config.rootParentFolderUrlOrId)) {
    throw new Error(
      'กรุณาเลือกหรือวางลิงก์โฟลเดอร์ Google Drive หลักปลายทางด้านบนก่อนครับ'
    );
  }

  // Step 1: Ensure 4-Tier Folder Hierarchy on Google Drive (cached across batch runs)
  const targetHierarchy = resolveDrive4TierTarget({
    footageCreatedAt,
    ingestionFlow,
    config,
  });
  const dateFolderName = targetHierarchy.fullPathLabel;

  onProgress?.({
    phase: 'ENSURING_FOLDER',
    statusText: `กำลังเตรียมโฟลเดอร์ ${dateFolderName}...`,
    dateFolderName,
  });

  const { targetFolderId: dateFolderId } = await ensureDrive4TierHierarchyFolder({
    accessToken,
    rootParentFolderUrlOrId: config.rootParentFolderUrlOrId,
    target: targetHierarchy,
  });

  // Path A: User dropped or selected a local .mp4 file
  if (localVideoFile) {
    const sizeMb = (localVideoFile.size / (1024 * 1024)).toFixed(1);
    onProgress?.({
      phase: 'UPLOADING_DRIVE',
      statusText: `กำลังอัปโหลด ${standardFileName} (${sizeMb} MB) เข้า ${dateFolderName}...`,
      dateFolderName,
    });

    const uploaded = await uploadVideoBlobToDriveFolder({
      accessToken,
      targetFolderId: dateFolderId,
      standardFileName,
      videoBlob: localVideoFile,
    });

    onProgress?.({
      phase: 'SUCCESS',
      statusText: `อัปโหลดเข้า ${dateFolderName} สำเร็จ!`,
      dateFolderName,
      driveFileUrl: uploaded.webViewLink,
    });

    return {
      fileId: uploaded.fileId,
      fileName: uploaded.fileName,
      webViewLink: uploaded.webViewLink,
      dateFolderId,
      dateFolderName,
      sizeBytes: localVideoFile.size,
    };
  }

  // Path B: Extract from Social URL
  const trimmedUrl = (socialUrl || '').trim();
  if (!trimmedUrl) {
    throw new Error('ไม่มีลิงก์ Social ต้นฉบับในรายการนี้');
  }

  const platform = detectSocialPlatform(trimmedUrl);
  const platformLabel = getSocialPlatformLabel(platform);

  // Tier 1: Server-side Vercel Proxy (`/api/social-to-drive`)
  if (platform !== 'DIRECT_VIDEO') {
    onProgress?.({
      phase: 'EXTRACTING_SOCIAL',
      statusText: `กำลังดึงคลิป ${platformLabel} ผ่าน Server...`,
      dateFolderName,
    });

    const uploadStageTimer =
      typeof window !== 'undefined'
        ? window.setTimeout(() => {
            onProgress?.({
              phase: 'UPLOADING_DRIVE',
              statusText: `กำลังบันทึกไฟล์ ${standardFileName} เข้า ${dateFolderName}...`,
              dateFolderName,
            });
          }, 2200)
        : null;

    let serverResult: Awaited<ReturnType<typeof tryServerProxySocialToDrive>>;
    try {
      serverResult = await tryServerProxySocialToDrive({
        accessToken,
        socialUrl: trimmedUrl,
        targetFolderId: dateFolderId,
        standardFileName,
        cobaltApiUrl: config.cobaltApiUrl,
        skipRapidApi,
      });
    } finally {
      if (uploadStageTimer !== null) {
        window.clearTimeout(uploadStageTimer);
      }
    }

    if (serverResult) {
      onProgress?.({
        phase: 'SUCCESS',
        statusText: `ดึงคลิป ${platformLabel} เข้า ${dateFolderName} สำเร็จ!`,
        dateFolderName,
        driveFileUrl: serverResult.webViewLink,
        providerUsed: serverResult.providerUsed,
      });

      return {
        fileId: serverResult.fileId,
        fileName: serverResult.fileName,
        webViewLink: serverResult.webViewLink,
        dateFolderId,
        dateFolderName,
        sizeBytes: serverResult.sizeBytes,
        providerUsed: serverResult.providerUsed,
        rapidApiQuota: serverResult.rapidApiQuota,
      };
    }
  }

  // Tier 2: Client-side fallback
  onProgress?.({
    phase: 'EXTRACTING_SOCIAL',
    statusText: `กำลังดึงไฟล์วิดีโอจาก ${platformLabel}...`,
    dateFolderName,
  });

  let videoBlob: Blob;
  let clientProviderUsed: SocialProviderId | undefined;
  if (platform === 'DIRECT_VIDEO') {
    videoBlob = await fetchVideoBlobFromStreamUrl(trimmedUrl);
  } else if (platform === 'TIKTOK') {
    videoBlob = await extractTikTokVideoBlob(trimmedUrl);
    clientProviderUsed = 'TIKWM';
  } else if (config.cobaltApiUrl) {
    videoBlob = await extractViaCobaltApi(trimmedUrl, config.cobaltApiUrl);
    clientProviderUsed = 'COBALT';
  } else {
    throw new SocialExtractError(
      `ลิงก์ ${platformLabel} ต้องใช้งานบน Vercel ที่ตั้งค่า RAPIDAPI_KEY ใน Environment Variables แล้ว (หรือลากไฟล์ .MP4 วางที่การ์ดนี้เพื่ออัปโหลดเข้า ${dateFolderName} ได้ทันทีครับ)`,
      { errorCode: 'CONFIG_MISSING' }
    );
  }

  const sizeMb = (videoBlob.size / (1024 * 1024)).toFixed(1);
  onProgress?.({
    phase: 'UPLOADING_DRIVE',
    statusText: `กำลังอัปโหลด ${standardFileName} (${sizeMb} MB) เข้า ${dateFolderName}...`,
    dateFolderName,
  });

  const uploaded = await uploadVideoBlobToDriveFolder({
    accessToken,
    targetFolderId: dateFolderId,
    standardFileName,
    videoBlob,
  });

  onProgress?.({
    phase: 'SUCCESS',
    statusText: `อัปโหลดเข้า ${dateFolderName} สำเร็จ!`,
    dateFolderName,
    driveFileUrl: uploaded.webViewLink,
    providerUsed: clientProviderUsed,
  });

  return {
    fileId: uploaded.fileId,
    fileName: uploaded.fileName,
    webViewLink: uploaded.webViewLink,
    dateFolderId,
    dateFolderName,
    sizeBytes: videoBlob.size,
    providerUsed: clientProviderUsed,
  };
}
