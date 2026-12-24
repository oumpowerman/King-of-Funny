import { authService } from '../firebase/authService';
import type { Footage } from '../types/footage.types';
import type {
  DriveLinkAuditIssue,
  DriveLinkAuditProgress,
  DriveLinkAuditReport,
} from '../types/driveLinkAudit.types';
import { hasRealDriveLink } from '../utils/fileNameGenerator';
import { extractGoogleDriveFileId } from './driveScannerService';
import { verifySingleDriveFile } from './driveLinkAuditService';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const CHANGES_PAGE_SIZE = 1000;
const MAX_CHANGE_PAGES = 40;
const REQUEST_TIMEOUT_MS = 20_000;
const VERIFY_CONCURRENCY = 6;

interface DriveChangeFilePayload {
  id?: string;
  name?: string;
  trashed?: boolean;
  thumbnailLink?: string;
  capabilities?: { canUntrash?: boolean };
}

interface DriveChangeItem {
  fileId?: string;
  removed?: boolean;
  file?: DriveChangeFilePayload;
}

interface DriveChangesListResponse {
  nextPageToken?: string;
  newStartPageToken?: string;
  changes?: DriveChangeItem[];
}

export type DriveChangesScanResult =
  | {
      ok: true;
      report: DriveLinkAuditReport;
      matchedEventCount: number;
      addedBrokenCount: number;
      recoveredCount: number;
    }
  | {
      ok: false;
      tokenExpired: true;
    };

async function fetchDriveJsonWithTimeout(
  url: string,
  accessToken: string,
  parentSignal?: AbortSignal
): Promise<Response> {
  if (parentSignal?.aborted) {
    throw new DOMException('การสแกนถูกยกเลิก', 'AbortError');
  }
  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    return await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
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
 * Retrieves the current Google Drive Changes API `startPageToken` cursor.
 * Called before a full scan so subsequent incremental checks catch every change.
 */
export async function fetchDriveChangesStartPageToken(
  accessToken: string,
  signal?: AbortSignal
): Promise<string | null> {
  const url = new URL(`${DRIVE_API_BASE}/changes/startPageToken`);
  url.searchParams.set('supportsAllDrives', 'true');

  const res = await fetchDriveJsonWithTimeout(url.toString(), accessToken, signal);
  if (res.status === 401) {
    authService.setDriveAccessToken(null);
    throw new Error(
      'โทเค็น Google Drive หมดอายุ กรุณาเชื่อมต่อบัญชี Google Drive ใหม่อีกครั้ง'
    );
  }
  if (!res.ok) return null;

  const data = (await res.json()) as { startPageToken?: string };
  return data.startPageToken?.trim() || null;
}

/**
 * Runs an incremental (< 1s) Google Drive Changes API audit from the saved `changesPageToken`.
 * Automatically marks newly trashed/deleted/forbidden files and auto-recovers restored files.
 */
export async function runDriveChangesAuditScan(params: {
  footages: readonly Footage[];
  accessToken: string;
  startPageToken: string;
  existingReport: DriveLinkAuditReport;
  actorName?: string;
  actorEmail?: string;
  onProgress?: (progress: DriveLinkAuditProgress) => void;
  signal?: AbortSignal;
}): Promise<DriveChangesScanResult> {
  const {
    footages,
    accessToken,
    startPageToken,
    existingReport,
    actorName,
    actorEmail,
    onProgress,
    signal,
  } = params;

  // 1. Index vault clips by Google Drive fileId for O(1) event matching
  const clipsByFileId = new Map<string, Footage[]>();
  const validFootageIds = new Set<string>();
  let skippedNoLinkCount = 0;
  let totalWithLink = 0;

  for (let i = 0; i < footages.length; i++) {
    const ft = footages[i];
    validFootageIds.add(ft.id);
    if (!hasRealDriveLink(ft.driveFileUrl)) {
      skippedNoLinkCount += 1;
      continue;
    }
    totalWithLink += 1;
    const fileId = extractGoogleDriveFileId(ft.driveFileUrl);
    if (!fileId) continue;
    const bucket = clipsByFileId.get(fileId);
    if (bucket) {
      bucket.push(ft);
    } else {
      clipsByFileId.set(fileId, [ft]);
    }
  }

  // Carry forward existing issues for still-existing clips
  const nextIssues: Record<string, DriveLinkAuditIssue> = {};
  for (const [fid, issue] of Object.entries(
    existingReport.issuesByFootageId || {}
  )) {
    if (validFootageIds.has(fid)) {
      nextIssues[fid] = issue;
    }
  }

  onProgress?.({
    phase: 'CHECKING_CHANGES',
    foldersScanned: 0,
    indexedFileCount: 0,
    checkedCount: 0,
    totalToCheck: totalWithLink,
    brokenCount: Object.keys(nextIssues).length,
    currentLabel: 'กำลังดึงประวัติความเปลี่ยนแปลงจาก Google Drive...',
  });

  // 2. Drain changes.list pages up to newStartPageToken
  const latestChangeByFileId = new Map<string, DriveChangeItem>();
  let pageToken: string | undefined = startPageToken.trim();
  let newStartPageToken: string | undefined;
  let pagesFetched = 0;

  while (pageToken && pagesFetched < MAX_CHANGE_PAGES) {
    pagesFetched += 1;
    const url = new URL(`${DRIVE_API_BASE}/changes`);
    url.searchParams.set('pageToken', pageToken);
    url.searchParams.set('pageSize', String(CHANGES_PAGE_SIZE));
    url.searchParams.set('includeRemoved', 'true');
    url.searchParams.set('supportsAllDrives', 'true');
    url.searchParams.set('includeItemsFromAllDrives', 'true');
    url.searchParams.set(
      'fields',
      'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,trashed,capabilities(canUntrash),thumbnailLink))'
    );

    const res = await fetchDriveJsonWithTimeout(url.toString(), accessToken, signal);
    if (res.status === 401) {
      authService.setDriveAccessToken(null);
      throw new Error(
        'โทเค็น Google Drive หมดอายุ กรุณาเชื่อมต่อบัญชี Google Drive ใหม่อีกครั้ง'
      );
    }
    if (res.status === 400 || res.status === 410) {
      return { ok: false, tokenExpired: true };
    }
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      throw new Error(
        errBody?.error?.message ||
          `Google Drive Changes API ตอบกลับ HTTP ${res.status}`
      );
    }

    const payload = (await res.json()) as DriveChangesListResponse;
    const items = Array.isArray(payload.changes) ? payload.changes : [];
    for (let i = 0; i < items.length; i++) {
      const ch = items[i];
      const fid = ch.fileId || ch.file?.id;
      if (fid && clipsByFileId.has(fid)) {
        latestChangeByFileId.set(fid, ch);
      }
    }

    if (payload.newStartPageToken) {
      newStartPageToken = payload.newStartPageToken;
      break;
    }

    const nextToken = payload.nextPageToken;
    if (!nextToken || nextToken === pageToken) {
      break;
    }
    pageToken = nextToken;
  }

  // 3. Classify matched file changes; verify removed items via files.get to distinguish 404 vs 403
  const matchedFileIds = Array.from(latestChangeByFileId.keys());
  const removedToVerify: string[] = [];
  let addedBrokenCount = 0;
  let recoveredCount = 0;
  const checkTime = new Date().toISOString();

  for (let i = 0; i < matchedFileIds.length; i++) {
    const fileId = matchedFileIds[i];
    const change = latestChangeByFileId.get(fileId)!;
    const linkedClips = clipsByFileId.get(fileId) || [];

    if (change.removed || !change.file) {
      removedToVerify.push(fileId);
      continue;
    }

    if (change.file.trashed) {
      for (let j = 0; j < linkedClips.length; j++) {
        const clip = linkedClips[j];
        if (!nextIssues[clip.id]) addedBrokenCount += 1;
        nextIssues[clip.id] = {
          footageId: clip.id,
          fileId,
          status: 'TRASHED',
          httpStatus: 200,
          driveFileName: change.file.name,
          canUntrash: Boolean(change.file.capabilities?.canUntrash),
          checkedAt: checkTime,
        };
      }
    } else {
      for (let j = 0; j < linkedClips.length; j++) {
        const clip = linkedClips[j];
        if (nextIssues[clip.id]) {
          delete nextIssues[clip.id];
          recoveredCount += 1;
        }
      }
    }
  }

  // Verify `removed: true` items accurately with bounded concurrency
  if (removedToVerify.length > 0) {
    let cursor = 0;
    const runWorker = async () => {
      while (cursor < removedToVerify.length) {
        const idx = cursor;
        cursor += 1;
        const fileId = removedToVerify[idx];
        const linkedClips = clipsByFileId.get(fileId) || [];

        const verified = await verifySingleDriveFile({
          fileId,
          accessToken,
          signal,
        });

        const verifiedAt = new Date().toISOString();
        if (verified.ok) {
          for (let j = 0; j < linkedClips.length; j++) {
            const clip = linkedClips[j];
            if (nextIssues[clip.id]) {
              delete nextIssues[clip.id];
              recoveredCount += 1;
            }
          }
        } else {
          for (let j = 0; j < linkedClips.length; j++) {
            const clip = linkedClips[j];
            if (!nextIssues[clip.id]) addedBrokenCount += 1;
            nextIssues[clip.id] = {
              footageId: clip.id,
              fileId,
              status: verified.status,
              httpStatus: verified.httpStatus,
              driveFileName: verified.driveFileName,
              canUntrash: verified.canUntrash,
              errorMessage: verified.errorMessage,
              checkedAt: verifiedAt,
            };
          }
        }
      }
    };

    const workers = Math.min(VERIFY_CONCURRENCY, removedToVerify.length);
    await Promise.all(Array.from({ length: workers }, () => runWorker()));
  }

  const nowIso = new Date().toISOString();
  const brokenCount = Object.keys(nextIssues).length;
  const report: DriveLinkAuditReport = {
    ...existingReport,
    version: (existingReport.version || 0) + 1,
    scannedAt: nowIso,
    scannedByName: actorName,
    scannedByEmail: actorEmail,
    scanMode: 'CHANGES',
    lastRunTrigger: 'MANUAL',
    totalChecked: totalWithLink,
    healthyCount: Math.max(0, totalWithLink - brokenCount),
    skippedNoLinkCount,
    changesPageToken: newStartPageToken || startPageToken,
    changesSyncedAt: nowIso,
    lastChangesEventCount: matchedFileIds.length,
    lastChangesAddedCount: addedBrokenCount,
    lastChangesRecoveredCount: recoveredCount,
    lastCronError: null,
    issuesByFootageId: nextIssues,
  };

  return {
    ok: true,
    report,
    matchedEventCount: matchedFileIds.length,
    addedBrokenCount,
    recoveredCount,
  };
}
