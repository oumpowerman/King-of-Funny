import { Episode, MasterVideoInfo } from '../types/episode.types';
import { ChannelCoverDriveFolderConfig, SystemSettings } from '../types/tag.types';
import { ensureSingleDriveChildFolder } from './driveHierarchyFolderService';
import {
  extractGoogleDriveFileId,
  extractGoogleDriveFolderId,
} from './driveScannerService';
import { loadDriveAutoUploadConfig } from './socialDriveAutoUploadService';
import { loadSupabaseConfig } from './supabaseService';
import { formatThaiShortDateDDMMYY } from '../utils/episodeScriptGenerator';

export const DEFAULT_COVER_CHANNEL_ID = 'DEFAULT_MAIN_CHANNEL';
const MAX_COVER_IMAGE_BYTES = 25 * 1024 * 1024; // 25 MB

// In-memory cache of Drive fileId -> authenticated blob object URL for private Drive cover previews
const driveCoverObjectUrlCache = new Map<string, string>();
const inFlightDriveCoverFetches = new Map<string, Promise<string | null>>();

export interface CoverChannelOption {
  channelId: string;
  channelName: string;
  folderConfig?: ChannelCoverDriveFolderConfig;
}

export interface EpisodeCoverPreviewUrls {
  hasCover: boolean;
  driveFileId: string | null;
  primaryUrl: string | null;
  fallbackUrl: string | null;
  externalUrl: string | null;
}

export interface UploadEpisodeCoverResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  targetFolderId: string;
  targetFolderLabel: string;
  channelId: string;
  channelName: string;
}

export class EpisodeCoverUploadError extends Error {
  public readonly code:
    | 'DRIVE_AUTH_REQUIRED'
    | 'DRIVE_AUTH_EXPIRED'
    | 'FOLDER_NOT_CONFIGURED'
    | 'INVALID_IMAGE'
    | 'UPLOAD_FAILED';

  constructor(
    message: string,
    code:
      | 'DRIVE_AUTH_REQUIRED'
      | 'DRIVE_AUTH_EXPIRED'
      | 'FOLDER_NOT_CONFIGURED'
      | 'INVALID_IMAGE'
      | 'UPLOAD_FAILED'
  ) {
    super(message);
    this.name = 'EpisodeCoverUploadError';
    this.code = code;
  }
}

function sanitizeFileSegment(raw: string, maxLen = 40): string {
  return (raw || '')
    .trim()
    .replace(/[\\/:*?"<>|#%{}[\]]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, maxLen);
}

function resolveImageExtension(file: File | Blob): string {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'jpg';
  if ('name' in file && typeof file.name === 'string') {
    const extMatch = file.name.toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    if (extMatch && ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(extMatch[1])) {
      return extMatch[1] === 'jpeg' ? 'jpg' : extMatch[1];
    }
  }
  return 'png';
}

/**
 * Resolves the list of channels available for cover uploads by combining:
 * 1. Channels configured in Kontent OS / Supabase Sync config
 * 2. Channels already mapped in SystemSettings.channelCoverDriveFolders
 * 3. Default main channel fallback from SystemSettings.channelName
 */
export function resolveAvailableCoverChannels(
  settings: SystemSettings
): CoverChannelOption[] {
  const folderMap = settings.channelCoverDriveFolders || {};
  const supabaseCfg = loadSupabaseConfig();
  const optionsMap = new Map<string, CoverChannelOption>();

  const defaultName = settings.channelName?.trim() || 'ช่องหลัก';

  for (const ch of supabaseCfg.channels || []) {
    const normalizedId = (ch.id || '').trim() || DEFAULT_COVER_CHANNEL_ID;
    const label = (ch.name || '').trim() || defaultName;
    if (!optionsMap.has(normalizedId)) {
      optionsMap.set(normalizedId, {
        channelId: normalizedId,
        channelName: label,
        folderConfig: folderMap[normalizedId],
      });
    }
  }

  for (const [key, cfg] of Object.entries(folderMap)) {
    if (!cfg) continue;
    const normalizedId = (cfg.channelId || key || '').trim() || DEFAULT_COVER_CHANNEL_ID;
    const existing = optionsMap.get(normalizedId);
    if (existing) {
      existing.folderConfig = cfg;
      if (cfg.channelName?.trim()) {
        existing.channelName = cfg.channelName.trim();
      }
    } else {
      optionsMap.set(normalizedId, {
        channelId: normalizedId,
        channelName: cfg.channelName?.trim() || defaultName,
        folderConfig: cfg,
      });
    }
  }

  if (optionsMap.size === 0) {
    optionsMap.set(DEFAULT_COVER_CHANNEL_ID, {
      channelId: DEFAULT_COVER_CHANNEL_ID,
      channelName: defaultName,
      folderConfig: folderMap[DEFAULT_COVER_CHANNEL_ID],
    });
  }

  return Array.from(optionsMap.values());
}

/**
 * Resolves fallback root Google Drive folder URL/ID from SystemSettings or Auto-Upload config.
 */
export function resolveFallbackDriveRootFolder(settings: SystemSettings): string {
  const autoCfg = loadDriveAutoUploadConfig();
  const candidates = [
    settings.driveRootFolderUrl,
    settings.savedDriveFolders?.[0]?.folderUrl,
    settings.savedDriveFolders?.[0]?.folderId,
    autoCfg.rootParentFolderUrlOrId,
  ];
  for (const candidate of candidates) {
    if (candidate && extractGoogleDriveFolderId(candidate)) {
      return candidate.trim();
    }
  }
  return '';
}

/**
 * Resolves thumbnail & external URLs for an episode cover image.
 */
export function getEpisodeCoverPreviewUrls(
  masterVideoInfo?: MasterVideoInfo | null,
  width = 800
): EpisodeCoverPreviewUrls {
  const rawUrl = (masterVideoInfo?.coverImageUrl || '').trim();
  const explicitDriveId = (masterVideoInfo?.coverDriveFileId || '').trim();
  const extractedDriveId =
    explicitDriveId || (rawUrl ? extractGoogleDriveFileId(rawUrl) : null);

  if (extractedDriveId) {
    return {
      hasCover: true,
      driveFileId: extractedDriveId,
      primaryUrl: `https://drive.google.com/thumbnail?id=${extractedDriveId}&sz=w${width}`,
      fallbackUrl: `https://lh3.googleusercontent.com/d/${extractedDriveId}=w${width}`,
      externalUrl:
        rawUrl || `https://drive.google.com/file/d/${extractedDriveId}/view`,
    };
  }

  if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
    return {
      hasCover: true,
      driveFileId: null,
      primaryUrl: rawUrl,
      fallbackUrl: null,
      externalUrl: rawUrl,
    };
  }

  return {
    hasCover: false,
    driveFileId: null,
    primaryUrl: null,
    fallbackUrl: null,
    externalUrl: null,
  };
}

/**
 * Fetches an authenticated blob URL for a private Google Drive cover image when public thumbnail URLs fail.
 */
export async function fetchAuthenticatedDriveCoverUrl(
  fileId: string,
  accessToken: string
): Promise<string | null> {
  if (!fileId || !accessToken) return null;

  const cached = driveCoverObjectUrlCache.get(fileId);
  if (cached) return cached;

  const existing = inFlightDriveCoverFetches.get(fileId);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}?alt=media&supportsAllDrives=true`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      const objectUrl = URL.createObjectURL(blob);
      driveCoverObjectUrlCache.set(fileId, objectUrl);
      return objectUrl;
    } catch {
      return null;
    }
  })();

  inFlightDriveCoverFetches.set(fileId, promise);
  try {
    return await promise;
  } finally {
    inFlightDriveCoverFetches.delete(fileId);
  }
}

/**
 * Parses a manually pasted image or Google Drive URL into structured cover metadata.
 */
export function parseManualCoverLink(rawUrl: string): {
  coverImageUrl: string;
  coverDriveFileId?: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https?:\/\/\S+/i.test(trimmed)) {
    return null;
  }
  const driveId = extractGoogleDriveFileId(trimmed);
  return {
    coverImageUrl: trimmed,
    coverDriveFileId: driveId || undefined,
  };
}

/**
 * Uploads a cover image (File or Blob from drag-drop / clipboard paste / file picker)
 * directly to the selected channel's Google Drive folder (or auto-creates `ปกคลิป / [ชื่อช่อง]`
 * under the system root Drive folder when no channel-specific folder is configured).
 */
export async function uploadEpisodeCoverToDrive(params: {
  accessToken: string;
  episode: Episode;
  file: File | Blob;
  channelId: string;
  channelName: string;
  channelFolderConfig?: ChannelCoverDriveFolderConfig;
  fallbackRootFolderUrlOrId?: string;
}): Promise<UploadEpisodeCoverResult> {
  const {
    accessToken,
    episode,
    file,
    channelId,
    channelName,
    channelFolderConfig,
    fallbackRootFolderUrlOrId,
  } = params;

  if (!accessToken) {
    throw new EpisodeCoverUploadError(
      'กรุณาเชื่อมต่อ Google Drive ก่อนอัปโหลดรูปปกคลิป',
      'DRIVE_AUTH_REQUIRED'
    );
  }

  const mimeType = (file.type || '').toLowerCase();
  if (mimeType && !mimeType.startsWith('image/')) {
    throw new EpisodeCoverUploadError(
      'รองรับเฉพาะไฟล์รูปภาพ (PNG, JPG, WebP) เท่านั้น',
      'INVALID_IMAGE'
    );
  }

  if (file.size <= 0 || file.size > MAX_COVER_IMAGE_BYTES) {
    throw new EpisodeCoverUploadError(
      'ขนาดรูปปกต้องไม่เกิน 25 MB',
      'INVALID_IMAGE'
    );
  }

  const cleanChannelName = channelName.trim() || 'ช่องหลัก';
  const explicitFolderId = extractGoogleDriveFolderId(
    channelFolderConfig?.folderUrl || channelFolderConfig?.folderId || ''
  );

  let targetFolderId = explicitFolderId;
  let targetFolderLabel = `โฟลเดอร์ช่อง ${cleanChannelName}`;

  if (!targetFolderId) {
    const rootFolderId = extractGoogleDriveFolderId(
      fallbackRootFolderUrlOrId || ''
    );
    if (!rootFolderId) {
      throw new EpisodeCoverUploadError(
        `ยังไม่ได้กำหนดโฟลเดอร์ Google Drive ของช่อง "${cleanChannelName}" — กดตั้งค่าโฟลเดอร์ช่องเพื่อวางลิงก์โฟลเดอร์ปลายทาง`,
        'FOLDER_NOT_CONFIGURED'
      );
    }

    try {
      const coversParentId = await ensureSingleDriveChildFolder(
        accessToken,
        rootFolderId,
        'ปกคลิป'
      );
      targetFolderId = await ensureSingleDriveChildFolder(
        accessToken,
        coversParentId,
        cleanChannelName
      );
      targetFolderLabel = `ปกคลิป / ${cleanChannelName}`;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('หมดอายุ') || msg.includes('สิทธิ์')) {
        throw new EpisodeCoverUploadError(msg, 'DRIVE_AUTH_EXPIRED');
      }
      throw new EpisodeCoverUploadError(msg, 'UPLOAD_FAILED');
    }
  }

  const ext = resolveImageExtension(file);
  const shortDate = formatThaiShortDateDDMMYY(episode.publishDate);
  const safeChannel = sanitizeFileSegment(cleanChannelName, 24) || 'Main';
  const safeTitle = sanitizeFileSegment(episode.title, 36) || episode.id;
  const finalFileName = `${episode.id}_${safeChannel}_${shortDate}_${safeTitle}.${ext}`;

  const metadata = {
    name: finalFileName,
    mimeType: mimeType.startsWith('image/') ? mimeType : `image/${ext === 'jpg' ? 'jpeg' : ext}`,
    parents: [targetFolderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file, finalFileName);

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
    if (uploadRes.status === 401 || uploadRes.status === 403) {
      throw new EpisodeCoverUploadError(
        'สิทธิ์อัปโหลด Google Drive หมดอายุหรือไม่เพียงพอ กรุณาเชื่อมต่อ Google Drive ใหม่',
        'DRIVE_AUTH_EXPIRED'
      );
    }
    const errText = await uploadRes.text().catch(() => '');
    throw new EpisodeCoverUploadError(
      `อัปโหลดรูปปกเข้า Google Drive ไม่สำเร็จ (HTTP ${uploadRes.status}${
        errText ? `: ${errText.slice(0, 100)}` : ''
      })`,
      'UPLOAD_FAILED'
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

  // Prime in-memory preview cache immediately with local blob so preview is instant
  try {
    const localPreviewUrl = URL.createObjectURL(file);
    driveCoverObjectUrlCache.set(uploaded.id, localPreviewUrl);
  } catch {
    // ignore preview cache error
  }

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink,
    targetFolderId,
    targetFolderLabel,
    channelId,
    channelName: cleanChannelName,
  };
}
