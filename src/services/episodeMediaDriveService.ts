import { Episode, MasterVideoInfo } from '../types/episode.types';
import { ChannelCoverDriveFolderConfig } from '../types/tag.types';
import { ensureSingleDriveChildFolder } from './driveHierarchyFolderService';
import {
  extractGoogleDriveFileId,
  extractGoogleDriveFolderId,
} from './driveScannerService';
import { formatThaiShortDateDDMMYY } from '../utils/episodeScriptGenerator';
import { hasRealMasterDriveLink } from '../utils/episodeValidator';

export type EpisodeMediaAssetKind = 'VOICEOVER' | 'INTRO' | 'MASTER_VIDEO';

export const MAX_VOICEOVER_BYTES = 100 * 1024 * 1024; // 100 MB
export const MAX_INTRO_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB
export const MAX_MASTER_VIDEO_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
export const MAX_INLINE_BLOB_PREVIEW_BYTES = 150 * 1024 * 1024; // 150 MB safe browser RAM threshold

const ALLOWED_AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'];
const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'mov', 'webm', 'mkv', 'm4v'];

// In-memory cache of Drive fileId -> authenticated blob object URL for on-demand inline preview
const driveMediaObjectUrlCache = new Map<string, string>();
const inFlightDriveMediaFetches = new Map<string, Promise<string | null>>();

export interface EpisodeMediaAssetInfo {
  hasAsset: boolean;
  url: string | null;
  driveFileId: string | null;
  fileName: string | null;
  sizeBytes: number | null;
  updatedAt: string | null;
  externalUrl: string | null;
}

export interface EpisodeMediaAssetsSummary {
  voiceover: EpisodeMediaAssetInfo;
  intro: EpisodeMediaAssetInfo;
  masterVideo: EpisodeMediaAssetInfo;
}

export interface EpisodeMediaUploadProgress {
  loadedBytes: number;
  totalBytes: number;
  percent: number;
}

export interface UploadEpisodeMediaResult {
  kind: EpisodeMediaAssetKind;
  fileId: string;
  fileName: string;
  webViewLink: string;
  sizeBytes: number;
  targetFolderId: string;
  targetFolderLabel: string;
  channelId: string;
  channelName: string;
}

export type EpisodeMediaUploadErrorCode =
  | 'DRIVE_AUTH_REQUIRED'
  | 'DRIVE_AUTH_EXPIRED'
  | 'FOLDER_NOT_CONFIGURED'
  | 'INVALID_FILE'
  | 'ABORTED'
  | 'UPLOAD_FAILED';

export class EpisodeMediaUploadError extends Error {
  public readonly code: EpisodeMediaUploadErrorCode;

  constructor(message: string, code: EpisodeMediaUploadErrorCode) {
    super(message);
    this.name = 'EpisodeMediaUploadError';
    this.code = code;
  }
}

function sanitizeFileSegment(raw: string, maxLen = 36): string {
  return (raw || '')
    .trim()
    .replace(/[\\/:*?"<>|#%{}[\]]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, maxLen);
}

function extractFileExtension(file: File): string {
  const match = file.name.trim().toLowerCase().match(/\.([a-z0-9]{2,5})$/);
  return match ? match[1] : '';
}

function resolveMediaExtensionAndMime(
  file: File,
  kind: EpisodeMediaAssetKind
): { ext: string; mimeType: string } {
  const extFromName = extractFileExtension(file);
  const rawMime = (file.type || '').toLowerCase();

  if (kind === 'VOICEOVER') {
    const isValidAudioMime = rawMime.startsWith('audio/');
    const isValidAudioExt = ALLOWED_AUDIO_EXTENSIONS.includes(extFromName);
    if (!isValidAudioMime && !isValidAudioExt) {
      throw new EpisodeMediaUploadError(
        'รองรับเฉพาะไฟล์เสียง (MP3, WAV, M4A, AAC, OGG, FLAC)',
        'INVALID_FILE'
      );
    }

    const ext = isValidAudioExt
      ? extFromName
      : rawMime.includes('wav')
      ? 'wav'
      : rawMime.includes('mp4') || rawMime.includes('m4a') || rawMime.includes('aac')
      ? 'm4a'
      : rawMime.includes('ogg')
      ? 'ogg'
      : rawMime.includes('flac')
      ? 'flac'
      : 'mp3';

    const fallbackMime =
      ext === 'wav'
        ? 'audio/wav'
        : ext === 'm4a' || ext === 'aac'
        ? 'audio/mp4'
        : ext === 'ogg'
        ? 'audio/ogg'
        : ext === 'flac'
        ? 'audio/flac'
        : 'audio/mpeg';

    return {
      ext,
      mimeType: isValidAudioMime ? rawMime : fallbackMime,
    };
  }

  const isValidVideoMime = rawMime.startsWith('video/');
  const isValidVideoExt = ALLOWED_VIDEO_EXTENSIONS.includes(extFromName);
  if (!isValidVideoMime && !isValidVideoExt) {
    throw new EpisodeMediaUploadError(
      'รองรับเฉพาะไฟล์วิดีโอ (MP4, MOV, WebM, MKV)',
      'INVALID_FILE'
    );
  }

  const ext = isValidVideoExt
    ? extFromName
    : rawMime.includes('quicktime')
    ? 'mov'
    : rawMime.includes('webm')
    ? 'webm'
    : rawMime.includes('matroska')
    ? 'mkv'
    : 'mp4';

  const fallbackMime =
    ext === 'mov'
      ? 'video/quicktime'
      : ext === 'webm'
      ? 'video/webm'
      : ext === 'mkv'
      ? 'video/x-matroska'
      : 'video/mp4';

  return {
    ext,
    mimeType: isValidVideoMime ? rawMime : fallbackMime,
  };
}

export function formatMediaBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getEpisodeMediaAssetsInfo(
  masterVideoInfo?: MasterVideoInfo | null
): EpisodeMediaAssetsSummary {
  const buildAsset = (
    rawUrl?: string,
    explicitDriveId?: string,
    fileName?: string,
    sizeBytes?: number,
    updatedAt?: string
  ): EpisodeMediaAssetInfo => {
    const trimmedUrl = (rawUrl || '').trim();
    const trimmedDriveId = (explicitDriveId || '').trim();
    const extractedDriveId =
      trimmedDriveId || (trimmedUrl ? extractGoogleDriveFileId(trimmedUrl) : null);

    if (extractedDriveId) {
      return {
        hasAsset: true,
        url: trimmedUrl || `https://drive.google.com/file/d/${extractedDriveId}/view`,
        driveFileId: extractedDriveId,
        fileName: (fileName || '').trim() || null,
        sizeBytes: typeof sizeBytes === 'number' && sizeBytes > 0 ? sizeBytes : null,
        updatedAt: (updatedAt || '').trim() || null,
        externalUrl:
          trimmedUrl || `https://drive.google.com/file/d/${extractedDriveId}/view`,
      };
    }

    if (trimmedUrl && /^https?:\/\//i.test(trimmedUrl)) {
      return {
        hasAsset: true,
        url: trimmedUrl,
        driveFileId: null,
        fileName: (fileName || '').trim() || null,
        sizeBytes: typeof sizeBytes === 'number' && sizeBytes > 0 ? sizeBytes : null,
        updatedAt: (updatedAt || '').trim() || null,
        externalUrl: trimmedUrl,
      };
    }

    return {
      hasAsset: false,
      url: null,
      driveFileId: null,
      fileName: null,
      sizeBytes: null,
      updatedAt: null,
      externalUrl: null,
    };
  };

  const rawMasterUrl = masterVideoInfo?.masterDriveUrl;
  const hasRealMaster = hasRealMasterDriveLink(rawMasterUrl);

  return {
    voiceover: buildAsset(
      masterVideoInfo?.voiceoverUrl,
      masterVideoInfo?.voiceoverDriveFileId,
      masterVideoInfo?.voiceoverFileName,
      masterVideoInfo?.voiceoverSizeBytes,
      masterVideoInfo?.voiceoverUpdatedAt
    ),
    intro: buildAsset(
      masterVideoInfo?.introVideoUrl,
      masterVideoInfo?.introDriveFileId,
      masterVideoInfo?.introFileName,
      masterVideoInfo?.introSizeBytes,
      masterVideoInfo?.introUpdatedAt
    ),
    masterVideo: buildAsset(
      hasRealMaster ? rawMasterUrl : '',
      hasRealMaster ? masterVideoInfo?.masterDriveFileId : '',
      hasRealMaster ? masterVideoInfo?.masterVideoFileName : '',
      hasRealMaster ? masterVideoInfo?.masterSizeBytes : undefined,
      hasRealMaster ? masterVideoInfo?.masterUpdatedAt : undefined
    ),
  };
}

export function parseManualMediaLink(rawUrl: string): {
  url: string;
  driveFileId?: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || !/^https?:\/\/\S+/i.test(trimmed)) {
    return null;
  }
  const driveId = extractGoogleDriveFileId(trimmed);
  return {
    url: trimmed,
    driveFileId: driveId || undefined,
  };
}

export async function fetchDriveMediaFileMetadata(
  fileId: string,
  accessToken: string,
  signal?: AbortSignal
): Promise<{ name?: string; sizeBytes?: number } | null> {
  if (!fileId || !accessToken) return null;
  try {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        fileId
      )}?fields=id,name,size&supportsAllDrives=true`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        signal,
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { name?: string; size?: string };
    const parsedSize = data.size ? Number(data.size) : undefined;
    return {
      name: data.name?.trim() || undefined,
      sizeBytes:
        typeof parsedSize === 'number' && Number.isFinite(parsedSize) && parsedSize > 0
          ? parsedSize
          : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * On-demand authenticated media blob loader for private Google Drive audio/video previews.
 * Only called when user explicitly clicks Play, and cached in memory during session.
 */
export async function fetchAuthenticatedDriveMediaBlobUrl(
  fileId: string,
  accessToken: string,
  signal?: AbortSignal
): Promise<string | null> {
  if (!fileId || !accessToken) return null;

  const cached = driveMediaObjectUrlCache.get(fileId);
  if (cached) return cached;

  const existing = inFlightDriveMediaFetches.get(fileId);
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
          signal,
        }
      );
      if (!res.ok) return null;
      const blob = await res.blob();
      if (!blob || blob.size === 0) return null;
      const objectUrl = URL.createObjectURL(blob);
      driveMediaObjectUrlCache.set(fileId, objectUrl);
      return objectUrl;
    } catch {
      return null;
    }
  })();

  inFlightDriveMediaFetches.set(fileId, promise);
  try {
    return await promise;
  } finally {
    inFlightDriveMediaFetches.delete(fileId);
  }
}

/**
 * Uploads voiceover audio or intro MP4 directly into the EXACT SAME Google Drive folder
 * as the episode's cover image using Google Drive API v3 Resumable Upload.
 */
export async function uploadEpisodeMediaToDrive(params: {
  accessToken: string;
  episode: Episode;
  file: File;
  kind: EpisodeMediaAssetKind;
  channelId: string;
  channelName: string;
  channelFolderConfig?: ChannelCoverDriveFolderConfig;
  fallbackRootFolderUrlOrId?: string;
  signal?: AbortSignal;
  onProgress?: (progress: EpisodeMediaUploadProgress) => void;
}): Promise<UploadEpisodeMediaResult> {
  const {
    accessToken,
    episode,
    file,
    kind,
    channelId,
    channelName,
    channelFolderConfig,
    fallbackRootFolderUrlOrId,
    signal,
    onProgress,
  } = params;

  if (!accessToken) {
    throw new EpisodeMediaUploadError(
      'กรุณาเชื่อมต่อ Google Drive ก่อนอัปโหลดไฟล์',
      'DRIVE_AUTH_REQUIRED'
    );
  }

  const maxBytes =
    kind === 'VOICEOVER'
      ? MAX_VOICEOVER_BYTES
      : kind === 'INTRO'
      ? MAX_INTRO_VIDEO_BYTES
      : MAX_MASTER_VIDEO_BYTES;
  const maxMbLabel =
    kind === 'VOICEOVER' ? '100 MB' : kind === 'INTRO' ? '500 MB' : '2 GB';

  if (file.size <= 0 || file.size > maxBytes) {
    throw new EpisodeMediaUploadError(
      `ขนาดไฟล์ต้องไม่เกิน ${maxMbLabel}`,
      'INVALID_FILE'
    );
  }

  const { ext, mimeType } = resolveMediaExtensionAndMime(file, kind);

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
      throw new EpisodeMediaUploadError(
        `ยังไม่ได้กำหนดโฟลเดอร์ Google Drive ของช่อง "${cleanChannelName}" — กดตั้งค่าโฟลเดอร์ช่องเพื่อระบุปลายทาง`,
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
        throw new EpisodeMediaUploadError(msg, 'DRIVE_AUTH_EXPIRED');
      }
      throw new EpisodeMediaUploadError(msg, 'UPLOAD_FAILED');
    }
  }

  if (signal?.aborted) {
    throw new EpisodeMediaUploadError('ยกเลิกการอัปโหลดแล้ว', 'ABORTED');
  }

  const shortDate = formatThaiShortDateDDMMYY(episode.publishDate);
  const safeChannel = sanitizeFileSegment(cleanChannelName, 20) || 'Main';
  const safeTitle = sanitizeFileSegment(episode.title, 32) || episode.id;
  const kindTag =
    kind === 'VOICEOVER'
      ? 'VOICEOVER'
      : kind === 'INTRO'
      ? 'INTRO'
      : 'MASTER';
  const finalFileName = `${episode.id}_${kindTag}_${safeChannel}_${shortDate}_${safeTitle}.${ext}`;

  onProgress?.({ loadedBytes: 0, totalBytes: file.size, percent: 1 });

  // Step 1: Initiate Google Drive Resumable Upload Session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,webViewLink,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(file.size),
      },
      body: JSON.stringify({
        name: finalFileName,
        mimeType,
        parents: [targetFolderId],
      }),
      signal,
    }
  ).catch((err) => {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new EpisodeMediaUploadError('ยกเลิกการอัปโหลดแล้ว', 'ABORTED');
    }
    throw new EpisodeMediaUploadError(
      'เชื่อมต่อ Google Drive ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่',
      'UPLOAD_FAILED'
    );
  });

  if (!initRes.ok) {
    if (initRes.status === 401 || initRes.status === 403) {
      throw new EpisodeMediaUploadError(
        'สิทธิ์อัปโหลด Google Drive หมดอายุหรือไม่เพียงพอ กรุณาเชื่อมต่อ Google Drive ใหม่',
        'DRIVE_AUTH_EXPIRED'
      );
    }
    const errText = await initRes.text().catch(() => '');
    throw new EpisodeMediaUploadError(
      `เริ่มอัปโหลดไม่สำเร็จ (HTTP ${initRes.status}${
        errText ? `: ${errText.slice(0, 90)}` : ''
      })`,
      'UPLOAD_FAILED'
    );
  }

  const uploadSessionUri = initRes.headers.get('Location');
  if (!uploadSessionUri) {
    throw new EpisodeMediaUploadError(
      'ไม่ได้รับ Upload Session URL จาก Google Drive',
      'UPLOAD_FAILED'
    );
  }

  // Step 2: Stream file bytes via XMLHttpRequest for live upload progress + AbortSignal cancellation
  const uploaded = await new Promise<{
    id: string;
    name?: string;
    webViewLink?: string;
    size?: string;
  }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const handleAbort = () => {
      xhr.abort();
      reject(new EpisodeMediaUploadError('ยกเลิกการอัปโหลดแล้ว', 'ABORTED'));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbort);
    };

    xhr.upload.onprogress = (ev) => {
      const total = ev.lengthComputable && ev.total > 0 ? ev.total : file.size;
      const loaded = Math.min(ev.loaded, total);
      const percent = Math.min(99, Math.max(2, Math.round((loaded / total) * 100)));
      onProgress?.({ loadedBytes: loaded, totalBytes: total, percent });
    };

    xhr.onload = () => {
      cleanup();
      if (xhr.status === 401 || xhr.status === 403) {
        reject(
          new EpisodeMediaUploadError(
            'สิทธิ์อัปโหลด Google Drive หมดอายุ กรุณาเชื่อมต่อใหม่',
            'DRIVE_AUTH_EXPIRED'
          )
        );
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(
          new EpisodeMediaUploadError(
            `อัปโหลดไฟล์เข้า Google Drive ไม่สำเร็จ (HTTP ${xhr.status})`,
            'UPLOAD_FAILED'
          )
        );
        return;
      }
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          id: string;
          name?: string;
          webViewLink?: string;
          size?: string;
        };
        if (!parsed.id) {
          reject(
            new EpisodeMediaUploadError(
              'ตอบกลับจาก Google Drive ไม่สมบูรณ์',
              'UPLOAD_FAILED'
            )
          );
          return;
        }
        onProgress?.({ loadedBytes: file.size, totalBytes: file.size, percent: 100 });
        resolve(parsed);
      } catch {
        reject(
          new EpisodeMediaUploadError(
            'ไม่สามารถอ่านข้อมูลตอบกลับจาก Google Drive ได้',
            'UPLOAD_FAILED'
          )
        );
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(
        new EpisodeMediaUploadError(
          'การอัปโหลดขัดข้องระหว่างส่งไฟล์ กรุณาลองใหม่อีกครั้ง',
          'UPLOAD_FAILED'
        )
      );
    };

    xhr.open('PUT', uploadSessionUri, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.send(file);
  });

  const webViewLink =
    uploaded.webViewLink ||
    `https://drive.google.com/file/d/${uploaded.id}/view?usp=sharing`;

  // Prime local preview cache immediately so inline Play works instantaneously without re-downloading
  try {
    const localUrl = URL.createObjectURL(file);
    driveMediaObjectUrlCache.set(uploaded.id, localUrl);
  } catch {
    // ignore preview cache errors
  }

  return {
    kind,
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink,
    sizeBytes: Number(uploaded.size || file.size),
    targetFolderId,
    targetFolderLabel,
    channelId,
    channelName: cleanChannelName,
  };
}
