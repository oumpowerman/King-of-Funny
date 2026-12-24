import { authService } from '../firebase/authService';
import {
  extractGoogleDriveFileId,
  extractGoogleDriveFolderId,
} from './driveScannerService';
import { hasRealDriveLink } from '../utils/fileNameGenerator';
import type { Footage } from '../types/footage.types';
import type {
  DriveLinkAuditIssue,
  DriveLinkAuditProgress,
  DriveLinkAuditReport,
  DriveLinkAuditScanMode,
} from '../types/driveLinkAudit.types';
import { fetchDriveChangesStartPageToken } from './driveLinkChangesAudit';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const VERIFY_CONCURRENCY = 6;
const FOLDER_PAGE_SIZE = 1000;
const MAX_FOLDER_DEPTH = 12;
const MAX_FOLDERS_TO_INDEX = 500;
const MAX_PAGES_PER_FOLDER = 40;
const REQUEST_TIMEOUT_MS = 20_000;

export type SingleDriveFileCheckResult =
  | {
      fileId: string;
      ok: true;
      status: 'OK';
      httpStatus: number;
      driveFileName?: string;
      thumbnailLink?: string;
    }
  | {
      fileId: string;
      ok: false;
      status: 'NOT_FOUND' | 'TRASHED' | 'FORBIDDEN';
      httpStatus: number;
      driveFileName?: string;
      canUntrash?: boolean;
      errorMessage?: string;
    };

export interface UntrashDriveFileResult {
  ok: boolean;
  scopeRestricted?: boolean;
  errorMessage?: string;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('การสแกนถูกยกเลิก', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('การสแกนถูกยกเลิก', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException
      ? err.name === 'AbortError'
      : err instanceof Error && err.name === 'AbortError'
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  parentSignal?: AbortSignal,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  if (parentSignal?.aborted) {
    throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut && !parentSignal?.aborted) {
      throw new Error('Google Drive ตอบกลับช้าเกินกำหนด (หมดเวลาการเชื่อมต่อ)');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

/**
 * Verifies a single Google Drive file ID using Drive API v3 `files.get`.
 * Fetches minimal metadata (`id,name,trashed,capabilities(canUntrash),thumbnailLink`)
 * with exponential backoff on HTTP 429/500/502/503.
 */
export async function verifySingleDriveFile(params: {
  fileId: string;
  accessToken: string;
  signal?: AbortSignal;
  retries?: number;
}): Promise<SingleDriveFileCheckResult> {
  const { fileId, accessToken, signal, retries = 4 } = params;
  const url = new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set(
    'fields',
    'id,name,trashed,capabilities(canUntrash),thumbnailLink'
  );
  url.searchParams.set('supportsAllDrives', 'true');

  for (let attempt = 0; attempt < retries; attempt++) {
    if (signal?.aborted) {
      throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
    }

    try {
      const res = await fetchWithTimeout(
        url.toString(),
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        },
        signal
      );

      if (res.ok) {
        const data = (await res.json()) as {
          id?: string;
          name?: string;
          trashed?: boolean;
          thumbnailLink?: string;
          capabilities?: { canUntrash?: boolean };
        };

        if (data.trashed) {
          return {
            fileId,
            ok: false,
            status: 'TRASHED',
            httpStatus: res.status,
            driveFileName: data.name,
            canUntrash: Boolean(data.capabilities?.canUntrash),
          };
        }

        return {
          fileId,
          ok: true,
          status: 'OK',
          httpStatus: res.status,
          driveFileName: data.name,
          thumbnailLink: data.thumbnailLink,
        };
      }

      if (
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503
      ) {
        if (attempt < retries - 1) {
          const backoffMs = Math.pow(2, attempt) * 750 + Math.random() * 350;
          await sleep(backoffMs, signal);
          continue;
        }
      }

      if (res.status === 401) {
        authService.setDriveAccessToken(null);
        throw new Error(
          'โทเค็น Google Drive หมดอายุ กรุณาเชื่อมต่อบัญชี Google Drive ใหม่อีกครั้ง'
        );
      }

      const errorPayload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      const message = errorPayload?.error?.message;

      if (res.status === 404) {
        return {
          fileId,
          ok: false,
          status: 'NOT_FOUND',
          httpStatus: 404,
          errorMessage: message || 'ไม่พบไฟล์นี้ใน Google Drive แล้ว',
        };
      }

      if (res.status === 403) {
        return {
          fileId,
          ok: false,
          status: 'FORBIDDEN',
          httpStatus: 403,
          errorMessage: message || 'บัญชีที่เชื่อมต่อไม่มีสิทธิ์เข้าถึงไฟล์นี้',
        };
      }

      return {
        fileId,
        ok: false,
        status: 'FORBIDDEN',
        httpStatus: res.status,
        errorMessage: message || `Google Drive ตอบกลับ HTTP ${res.status}`,
      };
    } catch (err) {
      if (isAbortError(err)) throw err;
      if (err instanceof Error && err.message.includes('หมดอายุ')) throw err;
      if (attempt === retries - 1) {
        return {
          fileId,
          ok: false,
          status: 'FORBIDDEN',
          httpStatus: 0,
          errorMessage:
            err instanceof Error
              ? err.message
              : 'เชื่อมต่อ Google Drive ไม่สำเร็จระหว่างตรวจไฟล์',
        };
      }
      await sleep(750, signal);
    }
  }

  return {
    fileId,
    ok: false,
    status: 'FORBIDDEN',
    httpStatus: 0,
    errorMessage: 'หมดเวลาการตรวจสอบไฟล์',
  };
}

/**
 * Phase 1 (Fast Indexing): Recursively collects all active (non-trashed) file IDs
 * inside the configured Google Drive root folder using 1,000-item pages.
 */
async function collectActiveDriveFolderFileIds(params: {
  folderUrlOrId: string;
  accessToken: string;
  onProgress?: (foldersScanned: number, indexedFileCount: number) => void;
  signal?: AbortSignal;
}): Promise<Set<string>> {
  const { folderUrlOrId, accessToken, onProgress, signal } = params;
  const rootFolderId = extractGoogleDriveFolderId(folderUrlOrId);
  const activeIds = new Set<string>();
  if (!rootFolderId) return activeIds;

  const visitedFolders = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [
    { id: rootFolderId, depth: 0 },
  ];
  let foldersScanned = 0;

  while (queue.length > 0 && foldersScanned < MAX_FOLDERS_TO_INDEX) {
    if (signal?.aborted) {
      throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
    }

    const current = queue.shift()!;
    if (visitedFolders.has(current.id)) continue;
    visitedFolders.add(current.id);
    foldersScanned += 1;

    let pageToken: string | undefined = undefined;
    let pagesFetched = 0;
    do {
      if (signal?.aborted) {
        throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
      }
      pagesFetched += 1;

      const url = new URL(`${DRIVE_API_BASE}/files`);
      url.searchParams.set(
        'q',
        `'${current.id}' in parents and trashed = false`
      );
      url.searchParams.set('fields', 'nextPageToken,files(id,mimeType)');
      url.searchParams.set('pageSize', String(FOLDER_PAGE_SIZE));
      url.searchParams.set('supportsAllDrives', 'true');
      url.searchParams.set('includeItemsFromAllDrives', 'true');
      if (pageToken) {
        url.searchParams.set('pageToken', pageToken);
      }

      let payload: {
        nextPageToken?: string;
        files?: Array<{ id?: string; mimeType?: string }>;
      } | null = null;

      for (let attempt = 0; attempt < 4; attempt++) {
        let res: Response;
        try {
          res = await fetchWithTimeout(
            url.toString(),
            {
              method: 'GET',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: 'application/json',
              },
            },
            signal
          );
        } catch (err) {
          if (isAbortError(err)) throw err;
          if (attempt < 3) {
            await sleep(Math.pow(2, attempt) * 750, signal);
            continue;
          }
          payload = null;
          break;
        }

        if (res.ok) {
          payload = (await res.json()) as {
            nextPageToken?: string;
            files?: Array<{ id?: string; mimeType?: string }>;
          };
          break;
        }

        if (res.status === 401) {
          authService.setDriveAccessToken(null);
          throw new Error(
            'โทเค็น Google Drive หมดอายุ กรุณาเชื่อมต่อบัญชี Google Drive ใหม่อีกครั้ง'
          );
        }

        if (res.status === 429 || res.status >= 500) {
          if (attempt < 3) {
            await sleep(Math.pow(2, attempt) * 750, signal);
            continue;
          }
        }

        // Non-fatal on root/subfolder access mismatch -> skip indexing this folder and fall back to per-file checks
        payload = null;
        break;
      }

      if (!payload) break;

      const files = Array.isArray(payload.files) ? payload.files : [];
      for (let i = 0; i < files.length; i++) {
        const item = files[i];
        if (!item.id) continue;
        if (item.mimeType === 'application/vnd.google-apps.folder') {
          if (
            current.depth < MAX_FOLDER_DEPTH &&
            !visitedFolders.has(item.id)
          ) {
            queue.push({ id: item.id, depth: current.depth + 1 });
          }
        } else {
          activeIds.add(item.id);
        }
      }

      onProgress?.(foldersScanned, activeIds.size);
      const nextToken = payload.nextPageToken;
      if (!nextToken || nextToken === pageToken || pagesFetched >= MAX_PAGES_PER_FOLDER) {
        pageToken = undefined;
      } else {
        pageToken = nextToken;
      }
    } while (pageToken);
  }

  return activeIds;
}

/**
 * Attempts to restore a trashed Google Drive file (`trashed: false`).
 * Works immediately for files created/uploaded through this app (`drive.file` scope).
 * Gracefully reports `scopeRestricted: true` if Google Drive returns 403/404 for externally uploaded files.
 */
export async function untrashGoogleDriveFile(params: {
  fileId: string;
  accessToken: string;
}): Promise<UntrashDriveFileResult> {
  const { fileId, accessToken } = params;
  const url = new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set('supportsAllDrives', 'true');
  url.searchParams.set('fields', 'id,trashed');

  try {
    const res = await fetch(url.toString(), {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ trashed: false }),
    });

    if (res.ok) {
      return { ok: true };
    }

    if (res.status === 401) {
      authService.setDriveAccessToken(null);
      return {
        ok: false,
        errorMessage: 'โทเค็น Google Drive หมดอายุ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง',
      };
    }

    if (res.status === 403 || res.status === 404) {
      return {
        ok: false,
        scopeRestricted: true,
        errorMessage:
          'ไฟล์นี้ถูกอัปโหลดเข้า Drive โดยตรงจากภายนอกแอป จึงต้องกดกู้คืนในหน้าถังขยะของ Google Drive แล้วกลับมาตรวจซ้ำครับ',
      };
    }

    const errBody = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    return {
      ok: false,
      errorMessage:
        errBody?.error?.message || `กู้คืนไฟล์ไม่สำเร็จ (HTTP ${res.status})`,
    };
  } catch (err) {
    return {
      ok: false,
      errorMessage:
        err instanceof Error ? err.message : 'ไม่สามารถติดต่อ Google Drive ได้',
    };
  }
}

/**
 * Runs a 2-tier Hybrid, Direct, or Broken-Only Google Drive link audit across the vault.
 */
export async function runDriveLinkAuditScan(params: {
  footages: readonly Footage[];
  accessToken: string;
  rootFolderUrl?: string;
  mode: Exclude<DriveLinkAuditScanMode, 'CHANGES'>;
  existingIssuesById?: Record<string, DriveLinkAuditIssue>;
  existingChangesPageToken?: string;
  actorName?: string;
  actorEmail?: string;
  previousVersion?: number;
  onProgress?: (progress: DriveLinkAuditProgress) => void;
  signal?: AbortSignal;
}): Promise<DriveLinkAuditReport> {
  const {
    footages,
    accessToken,
    rootFolderUrl,
    mode,
    existingIssuesById = {},
    existingChangesPageToken,
    actorName,
    actorEmail,
    previousVersion = 0,
    onProgress,
    signal,
  } = params;

  const nowIso = new Date().toISOString();

  // Capture Changes API startPageToken BEFORE scanning so any file deleted mid-scan
  // is guaranteed to be picked up on the next incremental Changes check.
  let capturedChangesPageToken: string | undefined = existingChangesPageToken;
  if (mode === 'HYBRID' || mode === 'DIRECT') {
    const freshToken = await fetchDriveChangesStartPageToken(
      accessToken,
      signal
    ).catch(() => null);
    if (freshToken) {
      capturedChangesPageToken = freshToken;
    }
  }

  // 1. Partition footage into target list vs clips without Drive link
  let skippedNoLinkCount = 0;
  const targetFootages: Footage[] = [];

  for (let i = 0; i < footages.length; i++) {
    const ft = footages[i];
    if (!hasRealDriveLink(ft.driveFileUrl)) {
      skippedNoLinkCount += 1;
      continue;
    }
    if (mode === 'RECHECK_BROKEN' && !existingIssuesById[ft.id]) {
      continue;
    }
    targetFootages.push(ft);
  }

  const issuesByFootageId: Record<string, DriveLinkAuditIssue> = {};
  const validCandidates: Array<{ footage: Footage; fileId: string }> = [];

  for (let i = 0; i < targetFootages.length; i++) {
    const ft = targetFootages[i];
    const fileId = extractGoogleDriveFileId(ft.driveFileUrl);
    if (!fileId) {
      issuesByFootageId[ft.id] = {
        footageId: ft.id,
        fileId: null,
        status: 'INVALID_URL',
        errorMessage: 'ไม่พบรหัสไฟล์ Google Drive ในลิงก์',
        checkedAt: nowIso,
      };
    } else {
      validCandidates.push({ footage: ft, fileId });
    }
  }

  // 2. Phase 1: Optional fast folder index when running HYBRID mode with configured root folder
  let folderIndexedCount = 0;
  let activeFolderFileIds = new Set<string>();
  let foldersScanned = 0;

  const canIndexFolder =
    mode === 'HYBRID' &&
    Boolean(rootFolderUrl && extractGoogleDriveFolderId(rootFolderUrl));

  if (canIndexFolder && validCandidates.length > 0 && rootFolderUrl) {
    onProgress?.({
      phase: 'INDEXING_FOLDER',
      foldersScanned: 0,
      indexedFileCount: 0,
      checkedCount: 0,
      totalToCheck: validCandidates.length,
      brokenCount: Object.keys(issuesByFootageId).length,
      currentLabel: 'กำลังดึงดัชนีไฟล์จากโฟลเดอร์ Google Drive หลัก...',
    });

    activeFolderFileIds = await collectActiveDriveFolderFileIds({
      folderUrlOrId: rootFolderUrl,
      accessToken,
      signal,
      onProgress: (fScanned, indexedCount) => {
        foldersScanned = fScanned;
        folderIndexedCount = indexedCount;
        onProgress?.({
          phase: 'INDEXING_FOLDER',
          foldersScanned: fScanned,
          indexedFileCount: indexedCount,
          checkedCount: 0,
          totalToCheck: validCandidates.length,
          brokenCount: Object.keys(issuesByFootageId).length,
          currentLabel: `สแกนแล้ว ${fScanned} โฟลเดอร์ · พบไฟล์ปกติ ${indexedCount.toLocaleString()} รายการ`,
        });
      },
    });
    folderIndexedCount = activeFolderFileIds.size;
  }

  // Filter out candidates already proven healthy via active folder index
  const unmatchedByFileId = new Map<string, Footage[]>();
  let healthyCount = 0;

  for (let i = 0; i < validCandidates.length; i++) {
    const { footage, fileId } = validCandidates[i];
    if (activeFolderFileIds.has(fileId)) {
      healthyCount += 1;
      continue;
    }
    const bucket = unmatchedByFileId.get(fileId);
    if (bucket) {
      bucket.push(footage);
    } else {
      unmatchedByFileId.set(fileId, [footage]);
    }
  }

  // 3. Phase 2: Concurrency-limited per-file verification for unmatched unique file IDs
  const uniqueFileIds = Array.from(unmatchedByFileId.keys());
  let verifiedFilesCount = 0;
  let checkedClipsCount =
    healthyCount + Object.keys(issuesByFootageId).length;
  const totalToCheck = targetFootages.length;

  onProgress?.({
    phase: 'VERIFYING_FILES',
    foldersScanned,
    indexedFileCount: folderIndexedCount,
    checkedCount: checkedClipsCount,
    totalToCheck,
    brokenCount: Object.keys(issuesByFootageId).length,
    currentLabel:
      uniqueFileIds.length > 0
        ? `กำลังตรวจสถานะรายไฟล์ (${uniqueFileIds.length.toLocaleString()} ไฟล์)...`
        : 'ตรวจครบทุกรายการแล้ว',
  });

  if (uniqueFileIds.length > 0) {
    let cursor = 0;

    const runWorker = async () => {
      while (cursor < uniqueFileIds.length) {
        if (signal?.aborted) {
          throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
        }
        const currentIdx = cursor;
        cursor += 1;
        const fileId = uniqueFileIds[currentIdx];
        const linkedClips = unmatchedByFileId.get(fileId) || [];

        const result = await verifySingleDriveFile({
          fileId,
          accessToken,
          signal,
        });

        verifiedFilesCount += 1;
        checkedClipsCount += linkedClips.length;

        if (result.ok) {
          healthyCount += linkedClips.length;
        } else {
          const checkTime = new Date().toISOString();
          for (let j = 0; j < linkedClips.length; j++) {
            const clip = linkedClips[j];
            issuesByFootageId[clip.id] = {
              footageId: clip.id,
              fileId,
              status: result.status,
              httpStatus: result.httpStatus,
              driveFileName: result.driveFileName,
              canUntrash: result.canUntrash,
              errorMessage: result.errorMessage,
              checkedAt: checkTime,
            };
          }
        }

        const sampleClip = linkedClips[0];
        onProgress?.({
          phase: 'VERIFYING_FILES',
          foldersScanned,
          indexedFileCount: folderIndexedCount,
          checkedCount: Math.min(checkedClipsCount, totalToCheck),
          totalToCheck,
          brokenCount: Object.keys(issuesByFootageId).length,
          currentLabel: sampleClip
            ? `ตรวจ ${sampleClip.id} (${verifiedFilesCount.toLocaleString()}/${uniqueFileIds.length.toLocaleString()})`
            : `ตรวจแล้ว ${verifiedFilesCount.toLocaleString()}/${uniqueFileIds.length.toLocaleString()}`,
        });
      }
    };

    const workerCount = Math.min(VERIFY_CONCURRENCY, uniqueFileIds.length);
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  }

  const finalTotalChecked =
    mode === 'RECHECK_BROKEN'
      ? Math.max(targetFootages.length, footages.length - skippedNoLinkCount)
      : targetFootages.length;

  const finalHealthyCount =
    mode === 'RECHECK_BROKEN'
      ? Math.max(0, finalTotalChecked - Object.keys(issuesByFootageId).length)
      : healthyCount;

  const completedIso = new Date().toISOString();
  return {
    version: previousVersion + 1,
    scannedAt: completedIso,
    scannedByName: actorName,
    scannedByEmail: actorEmail,
    scanMode: mode,
    lastRunTrigger: 'MANUAL',
    totalChecked: finalTotalChecked,
    healthyCount: finalHealthyCount,
    skippedNoLinkCount,
    folderIndexedCount,
    ...(capturedChangesPageToken
      ? {
          changesPageToken: capturedChangesPageToken,
          changesSyncedAt: completedIso,
        }
      : {}),
    lastCronError: null,
    issuesByFootageId,
  };
}
