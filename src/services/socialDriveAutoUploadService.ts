import { extractGoogleDriveFolderId } from './driveScannerService';
import { safeLocalStorageSet } from './idbStorageService';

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
  | 'ERROR';

export interface ItemAutoUploadProgress {
  phase: ItemUploadPhase;
  statusText: string;
  dateFolderName?: string;
  driveFileUrl?: string;
  errorMessage?: string;
}

export interface DriveUploadCompletedResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  dateFolderId: string;
  dateFolderName: string;
  sizeBytes: number;
}

const AUTO_UPLOAD_CONFIG_STORAGE_KEY = 'rrl_drive_auto_upload_config_v1';
const SAVED_FOLDERS_STORAGE_KEY = 'rrl_drive_saved_folders_v1';
const LAST_FOLDER_URL_STORAGE_KEY = 'rrl_drive_last_folder_url_v1';

// In-memory cache mapping `${parentFolderId}::${dateFolderName}` -> dateSubfolderId
const dateFolderIdCache = new Map<string, string>();
// In-flight promise lock so parallel/rapid requests for the same date folder never create duplicates
const inFlightDateFolderLocks = new Map<string, Promise<string>>();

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
 * Resolves the target YYYY-MM-DD date folder name according to user configuration.
 */
export function resolveTargetDateFolderName(
  footageCreatedAt: string | undefined,
  config: DriveAutoUploadConfig
): string {
  const prefix = (config.folderNamePrefix || '').trim();

  if (config.dateFolderMode === 'CREATED_DATE' && footageCreatedAt) {
    const trimmed = footageCreatedAt.trim();
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
    if (isoMatch && isoMatch[1]) {
      return `${prefix}${isoMatch[1]}`;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const m = String(parsed.getMonth() + 1).padStart(2, '0');
      const d = String(parsed.getDate()).padStart(2, '0');
      return `${prefix}${y}-${m}-${d}`;
    }
  }

  // Default: Today's date in Asia/Bangkok (GMT+7)
  const now = new Date();
  const bangkokDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return `${prefix}${bangkokDate}`;
}

/**
 * Helper to fetch a binary video blob from a resolved stream URL (client-side fallback).
 */
async function fetchVideoBlobFromStreamUrl(streamUrl: string): Promise<Blob> {
  const response = await fetch(streamUrl, {
    method: 'GET',
    headers: {
      Accept: 'video/mp4,video/*,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    throw new Error(`ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ (HTTP ${response.status})`);
  }

  const blob = await response.blob();
  if (!blob || blob.size < 1024) {
    throw new Error('ไฟล์วิดีโอที่ดึงได้มีขนาดเล็กผิดปกติหรือถูกบล็อกจากต้นทาง');
  }

  return blob.type.startsWith('video/')
    ? blob
    : new Blob([blob], { type: 'video/mp4' });
}

/**
 * Client-side fallback: Built-in Zero-Key TikTok No-Watermark Video Extractor via TikWM Public API
 */
async function extractTikTokVideoBlob(tiktokUrl: string): Promise<Blob> {
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(
    tiktokUrl.trim()
  )}&hd=1`;
  const res = await fetch(apiUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });

  if (!res.ok) {
    throw new Error(`TikTok Extractor ตอบกลับ HTTP ${res.status}`);
  }

  const payload = (await res.json()) as {
    code?: number;
    msg?: string;
    data?: {
      play?: string;
      hdplay?: string;
      wmplay?: string;
    };
  };

  if (payload.code !== 0 || !payload.data) {
    throw new Error(payload.msg || 'ไม่พบสตรีมวิดีโอจากลิงก์ TikTok นี้');
  }

  const candidateUrls = [
    payload.data.play,
    payload.data.hdplay,
    payload.data.wmplay,
  ].filter((u): u is string => Boolean(u && u.trim()));

  if (candidateUrls.length === 0) {
    throw new Error('ลิงก์ TikTok นี้เป็นโพสต์รูปภาพหรือคลิปส่วนตัว');
  }

  let lastErr: Error | null = null;
  for (const streamUrl of candidateUrls) {
    try {
      const normalizedUrl = streamUrl.startsWith('http')
        ? streamUrl
        : `https://www.tikwm.com${streamUrl}`;
      return await fetchVideoBlobFromStreamUrl(normalizedUrl);
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }

  throw lastErr || new Error('ไม่สามารถโหลดไฟล์ MP4 จากสตรีม TikTok ได้');
}

/**
 * Client-side fallback: Cobalt API Extractor (when running outside Vercel without /api/social-to-drive)
 */
async function extractViaCobaltApi(
  socialUrl: string,
  cobaltApiBaseUrl: string
): Promise<Blob> {
  const endpoint = cobaltApiBaseUrl.trim().replace(/\/+$/, '');
  if (!endpoint) {
    throw new Error('ยังไม่ได้ตั้งค่า Cobalt API URL');
  }

  const urlsToTry = endpoint.endsWith('/api/json')
    ? [endpoint, endpoint.replace(/\/api\/json$/, '')]
    : [endpoint, `${endpoint}/api/json`];

  let resolvedStreamUrl: string | null = null;
  let lastErrorMsg = '';

  for (const apiTarget of urlsToTry) {
    try {
      const res = await fetch(apiTarget, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: socialUrl.trim(),
          videoQuality: '720',
          filenameStyle: 'basic',
        }),
      });

      const data = (await res.json()) as {
        status?: string;
        url?: string;
        error?: { code?: string } | string;
        text?: string;
      };

      if (data && data.url) {
        resolvedStreamUrl = data.url;
        break;
      }
      lastErrorMsg =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.code || data?.text || `HTTP ${res.status}`;
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
    }
  }

  if (!resolvedStreamUrl) {
    throw new Error(
      `Cobalt API ดึงลิงก์ไม่สำเร็จ (${lastErrorMsg || 'ไม่พบสตรีม'})`
    );
  }

  return fetchVideoBlobFromStreamUrl(resolvedStreamUrl);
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
}): Promise<{
  fileId: string;
  fileName: string;
  webViewLink: string;
  sizeBytes: number;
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
      }),
    });
  } catch {
    return null;
  }

  const contentType = res.headers.get('content-type') || '';
  // Static dev server (Vite without Vercel API) returns 404 or index.html
  if (res.status === 404 || !contentType.includes('application/json')) {
    return null;
  }

  const data = (await res.json()) as {
    ok?: boolean;
    fileId?: string;
    fileName?: string;
    webViewLink?: string;
    sizeBytes?: number;
    error?: string;
  };

  if (!res.ok || !data.ok || !data.fileId || !data.webViewLink) {
    throw new Error(
      data.error || `Server Proxy ดึงคลิปไม่สำเร็จ (HTTP ${res.status})`
    );
  }

  return {
    fileId: data.fileId,
    fileName: data.fileName || params.standardFileName,
    webViewLink: data.webViewLink,
    sizeBytes: data.sizeBytes || 0,
  };
}

/**
 * Finds an existing date subfolder (`YYYY-MM-DD`) inside `rootParentFolderId`,
 * or creates it if it does not exist. Caches folder IDs to prevent duplicate creation during batch runs.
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

  const cacheKey = `${parentId}::${dateFolderName}`;
  const cachedId = dateFolderIdCache.get(cacheKey);
  if (cachedId) {
    return cachedId;
  }

  const existingLock = inFlightDateFolderLocks.get(cacheKey);
  if (existingLock) {
    return existingLock;
  }

  const promise = (async () => {
    const escapedName = dateFolderName
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'");
    const q = `mimeType = 'application/vnd.google-apps.folder' and '${parentId}' in parents and name = '${escapedName}' and trashed = false`;
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const searchRes = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (searchRes.status === 401 || searchRes.status === 403) {
      throw new Error(
        'สิทธิ์ Google Drive หมดอายุหรือยังไม่ได้อนุญาตสิทธิ์สร้างไฟล์ — กรุณากดปุ่ม "เชื่อมต่อ Google Drive" ด้านบนอีกครั้งครับ'
      );
    }

    if (searchRes.ok) {
      const searchData = (await searchRes.json()) as {
        files?: Array<{ id: string; name: string }>;
      };
      if (Array.isArray(searchData.files) && searchData.files.length > 0) {
        const foundId = searchData.files[0].id;
        dateFolderIdCache.set(cacheKey, foundId);
        return foundId;
      }
    }

    const createRes = await fetch(
      'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: dateFolderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentId],
        }),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      if (createRes.status === 401 || createRes.status === 403) {
        throw new Error(
          'บัญชี Google Drive นี้ยังไม่มีสิทธิ์สร้างโฟลเดอร์ย่อยในโฟลเดอร์หลักที่เลือก — กรุณากดปุ่มเชื่อมต่อ Google Drive ใหม่เพื่อยืนยันสิทธิ์อัปโหลดครับ'
        );
      }
      throw new Error(
        `สร้างโฟลเดอร์วันที่ ${dateFolderName} บน Google Drive ไม่สำเร็จ (${createRes.status}: ${errText.slice(
          0,
          120
        )})`
      );
    }

    const created = (await createRes.json()) as { id: string; name: string };
    dateFolderIdCache.set(cacheKey, created.id);
    return created.id;
  })();

  inFlightDateFolderLocks.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightDateFolderLocks.delete(cacheKey);
  }
}

/**
 * Uploads a video Blob or File to a Google Drive folder using multipart upload
 * and returns the standardized Drive webViewLink.
 */
export async function uploadVideoBlobToDriveFolder(params: {
  accessToken: string;
  targetFolderId: string;
  standardFileName: string;
  videoBlob: Blob;
}): Promise<{ fileId: string; fileName: string; webViewLink: string }> {
  const { accessToken, targetFolderId, standardFileName, videoBlob } = params;

  const finalFileName = standardFileName.toLowerCase().endsWith('.mp4')
    ? standardFileName
    : `${standardFileName}.mp4`;

  const metadata = {
    name: finalFileName,
    mimeType:
      videoBlob.type && videoBlob.type.startsWith('video/')
        ? videoBlob.type
        : 'video/mp4',
    parents: [targetFolderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', videoBlob, finalFileName);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    if (uploadRes.status === 401 || uploadRes.status === 403) {
      throw new Error(
        'สิทธิ์อัปโหลด Google Drive ไม่เพียงพอหรือหมดอายุ — กรุณากดเชื่อมต่อ Google Drive ใหม่อีกครั้งครับ'
      );
    }
    throw new Error(
      `อัปโหลดไฟล์ขึ้น Google Drive ไม่สำเร็จ (HTTP ${uploadRes.status}: ${errText.slice(
        0,
        120
      )})`
    );
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name?: string;
    webViewLink?: string;
  };

  const webViewLink =
    uploaded.webViewLink ||
    `https://drive.google.com/file/d/${uploaded.id}/view?usp=sharing`;

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink,
  };
}

/**
 * Full end-to-end pipeline for a single Footage item:
 * 1. Resolve target Date Subfolder (`YYYY-MM-DD`) and find/create it inside Root Parent Folder on Google Drive
 * 2. If a local `.mp4` file is provided -> upload directly from browser to that Date Subfolder
 * 3. If extracting from a Social URL -> prefer Vercel Server Proxy (`/api/social-to-drive` using server-side `RAPIDAPI_KEY` + TikWM, zero CORS / zero 4.5MB limit), with client-side TikTok/Cobalt fallback in static preview mode
 */
export async function executeAutoDriveUploadForFootage(params: {
  accessToken: string;
  config: DriveAutoUploadConfig;
  footageId: string;
  footageTitle: string;
  footageCreatedAt?: string;
  socialUrl?: string;
  standardFileName: string;
  localVideoFile?: File | Blob;
  onProgress?: (progress: ItemAutoUploadProgress) => void;
}): Promise<DriveUploadCompletedResult> {
  const {
    accessToken,
    config,
    footageCreatedAt,
    socialUrl,
    standardFileName,
    localVideoFile,
    onProgress,
  } = params;

  if (!accessToken) {
    throw new Error('กรุณาเชื่อมต่อบัญชี Google Drive ก่อนเริ่มอัปโหลดไฟล์ครับ');
  }

  if (!extractGoogleDriveFolderId(config.rootParentFolderUrlOrId)) {
    throw new Error(
      'กรุณาเลือกหรือวางลิงก์โฟลเดอร์ Google Drive หลักปลายทางด้านบนก่อนครับ'
    );
  }

  // Step 1: Ensure Date Subfolder on Google Drive (cached across batch runs)
  const dateFolderName = resolveTargetDateFolderName(footageCreatedAt, config);
  onProgress?.({
    phase: 'ENSURING_FOLDER',
    statusText: `กำลังจัดเตรียมโฟลเดอร์วันที่ ${dateFolderName}...`,
    dateFolderName,
  });

  const dateFolderId = await ensureDriveDateSubfolder(
    accessToken,
    config.rootParentFolderUrlOrId,
    dateFolderName
  );

  // Path A: User dropped or selected a local .mp4 file
  if (localVideoFile) {
    const sizeMb = (localVideoFile.size / (1024 * 1024)).toFixed(1);
    onProgress?.({
      phase: 'UPLOADING_DRIVE',
      statusText: `กำลังอัปโหลด ${standardFileName} (${sizeMb} MB) เข้าโฟลเดอร์ ${dateFolderName}...`,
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
      statusText: `อัปโหลดเข้าโฟลเดอร์ ${dateFolderName} สำเร็จ!`,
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

  // Tier 1: Server-side Vercel Proxy (`/api/social-to-drive`) — RapidAPI + TikWM + Direct Server-to-Drive upload
  if (platform !== 'DIRECT_VIDEO') {
    onProgress?.({
      phase: 'EXTRACTING_SOCIAL',
      statusText: `กำลังดึงคลิป ${platformLabel} และส่งเข้าโฟลเดอร์ ${dateFolderName} ผ่าน Server...`,
      dateFolderName,
    });

    const serverResult = await tryServerProxySocialToDrive({
      accessToken,
      socialUrl: trimmedUrl,
      targetFolderId: dateFolderId,
      standardFileName,
      cobaltApiUrl: config.cobaltApiUrl,
    });

    if (serverResult) {
      onProgress?.({
        phase: 'SUCCESS',
        statusText: `ดึงคลิป ${platformLabel} เข้าโฟลเดอร์ ${dateFolderName} สำเร็จ!`,
        dateFolderName,
        driveFileUrl: serverResult.webViewLink,
      });

      return {
        fileId: serverResult.fileId,
        fileName: serverResult.fileName,
        webViewLink: serverResult.webViewLink,
        dateFolderId,
        dateFolderName,
        sizeBytes: serverResult.sizeBytes,
      };
    }
  }

  // Tier 2: Client-side fallback (when running in static preview without Vercel Serverless Function)
  onProgress?.({
    phase: 'EXTRACTING_SOCIAL',
    statusText: `กำลังดึงไฟล์วิดีโอจาก ${platformLabel}...`,
    dateFolderName,
  });

  let videoBlob: Blob;
  if (platform === 'DIRECT_VIDEO') {
    videoBlob = await fetchVideoBlobFromStreamUrl(trimmedUrl);
  } else if (platform === 'TIKTOK') {
    videoBlob = await extractTikTokVideoBlob(trimmedUrl);
  } else if (config.cobaltApiUrl) {
    videoBlob = await extractViaCobaltApi(trimmedUrl, config.cobaltApiUrl);
  } else {
    throw new Error(
      `ลิงก์ ${platformLabel} ต้องใช้งานบน Vercel ที่ตั้งค่า RAPIDAPI_KEY ใน Environment Variables แล้ว (หรือลากไฟล์ .MP4 วางที่การ์ดนี้เพื่ออัปโหลดเข้าโฟลเดอร์ ${dateFolderName} ได้ทันทีครับ)`
    );
  }

  const sizeMb = (videoBlob.size / (1024 * 1024)).toFixed(1);
  onProgress?.({
    phase: 'UPLOADING_DRIVE',
    statusText: `กำลังอัปโหลด ${standardFileName} (${sizeMb} MB) เข้าโฟลเดอร์ ${dateFolderName}...`,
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
    statusText: `อัปโหลดเข้าโฟลเดอร์ ${dateFolderName} สำเร็จ!`,
    dateFolderName,
    driveFileUrl: uploaded.webViewLink,
  });

  return {
    fileId: uploaded.fileId,
    fileName: uploaded.fileName,
    webViewLink: uploaded.webViewLink,
    dateFolderId,
    dateFolderName,
    sizeBytes: videoBlob.size,
  };
}
