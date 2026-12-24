import type { SupabaseClient } from '@supabase/supabase-js';
import { refreshPersistentDriveAccessToken } from './googleDriveOAuthServer.js';
import { createServerSupabaseAdminClient } from './studioAuthGuard.js';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const FETCH_TIMEOUT_MS = 15_000;
const VERIFY_CONCURRENCY = 6;
const FOLDER_PAGE_SIZE = 1000;
const CHANGES_PAGE_SIZE = 1000;
const MAX_CHANGE_PAGES = 40;
const MAX_FOLDERS_TO_INDEX = 400;
const MAX_FOLDER_DEPTH = 12;
const MAX_FOOTAGE_PAGES = 25;
const FOOTAGE_PAGE_SIZE = 1000;
const SETTINGS_TABLE = 'cms_system_settings';
const GLOBAL_RULES_ROW_ID = 'global_rules';
const SYNC_PULSE_ROW_ID = 'archive_summary_stats';
const FOOTAGES_TABLE = 'cms_footages';

type DriveIssueStatus = 'NOT_FOUND' | 'TRASHED' | 'FORBIDDEN' | 'INVALID_URL';
type ScanMode = 'CHANGES' | 'HYBRID' | 'DIRECT' | 'RECHECK_BROKEN';

interface ServerDriveLinkAuditIssue {
  footageId: string;
  fileId: string | null;
  status: DriveIssueStatus;
  httpStatus?: number;
  driveFileName?: string;
  canUntrash?: boolean;
  errorMessage?: string;
  checkedAt: string;
}

interface ServerDriveLinkAuditReport {
  version: number;
  scannedAt: string;
  scannedByName?: string;
  scannedByEmail?: string;
  scanMode: ScanMode;
  lastRunTrigger?: 'MANUAL' | 'CRON';
  totalChecked: number;
  healthyCount: number;
  skippedNoLinkCount: number;
  folderIndexedCount: number;
  changesPageToken?: string;
  changesSyncedAt?: string;
  lastChangesEventCount?: number;
  lastChangesAddedCount?: number;
  lastChangesRecoveredCount?: number;
  lastCronError?: string | null;
  issuesByFootageId: Record<string, ServerDriveLinkAuditIssue>;
}

interface MinimalVaultClip {
  id: string;
  driveFileUrl: string;
}

interface DriveChangeItem {
  fileId?: string;
  removed?: boolean;
  file?: {
    id?: string;
    name?: string;
    trashed?: boolean;
    capabilities?: { canUntrash?: boolean };
  };
}

export interface ServerDriveAuditRunResult {
  ok: boolean;
  code?: string;
  error?: string;
  mode?: ScanMode;
  totalChecked?: number;
  brokenCount?: number;
  matchedEventCount?: number;
  addedBrokenCount?: number;
  recoveredCount?: number;
  scannedAt?: string;
}

function hasRealDriveLink(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  return Boolean(trimmed && trimmed.toLowerCase().includes('drive.google.com'));
}

function extractDriveFileId(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]{10,})/,
    /[?&]id=([a-zA-Z0-9_-]{10,})/,
    /\/d\/([a-zA-Z0-9_-]{10,})/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }
  return null;
}

function extractDriveFolderId(urlOrId?: string | null): string | null {
  if (!urlOrId) return null;
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{15,}$/.test(trimmed)) return trimmed;
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch?.[1]) return idMatch[1];
  return null;
}

async function driveGetJson(
  url: string,
  accessToken: string
): Promise<Response> {
  return fetch(url, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

async function fetchStartPageToken(accessToken: string): Promise<string | null> {
  const url = new URL(`${DRIVE_API_BASE}/changes/startPageToken`);
  url.searchParams.set('supportsAllDrives', 'true');
  const res = await driveGetJson(url.toString(), accessToken);
  if (!res.ok) return null;
  const data = (await res.json()) as { startPageToken?: string };
  return data.startPageToken?.trim() || null;
}

async function verifySingleFile(
  fileId: string,
  accessToken: string
): Promise<
  | { ok: true; status: 'OK'; httpStatus: number; driveFileName?: string }
  | {
      ok: false;
      status: 'NOT_FOUND' | 'TRASHED' | 'FORBIDDEN';
      httpStatus: number;
      driveFileName?: string;
      canUntrash?: boolean;
      errorMessage?: string;
    }
> {
  const url = new URL(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set('fields', 'id,name,trashed,capabilities(canUntrash)');
  url.searchParams.set('supportsAllDrives', 'true');

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await driveGetJson(url.toString(), accessToken);
      if (res.ok) {
        const data = (await res.json()) as {
          name?: string;
          trashed?: boolean;
          capabilities?: { canUntrash?: boolean };
        };
        if (data.trashed) {
          return {
            ok: false,
            status: 'TRASHED',
            httpStatus: res.status,
            driveFileName: data.name,
            canUntrash: Boolean(data.capabilities?.canUntrash),
          };
        }
        return { ok: true, status: 'OK', httpStatus: res.status, driveFileName: data.name };
      }

      if (res.status === 429 || res.status >= 500) {
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
      }

      const errPayload = (await res.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      if (res.status === 404) {
        return {
          ok: false,
          status: 'NOT_FOUND',
          httpStatus: 404,
          errorMessage: errPayload?.error?.message || 'ไม่พบไฟล์นี้ใน Google Drive แล้ว',
        };
      }
      return {
        ok: false,
        status: 'FORBIDDEN',
        httpStatus: res.status,
        errorMessage:
          errPayload?.error?.message || `Google Drive ตอบกลับ HTTP ${res.status}`,
      };
    } catch (err) {
      if (attempt === 2) {
        return {
          ok: false,
          status: 'FORBIDDEN',
          httpStatus: 0,
          errorMessage:
            err instanceof Error ? err.message : 'เชื่อมต่อ Google Drive ไม่สำเร็จ',
        };
      }
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  return {
    ok: false,
    status: 'FORBIDDEN',
    httpStatus: 0,
    errorMessage: 'หมดเวลาการตรวจสอบไฟล์',
  };
}

async function collectActiveFolderFileIds(
  rootFolderUrl: string,
  accessToken: string
): Promise<Set<string>> {
  const rootId = extractDriveFolderId(rootFolderUrl);
  const activeIds = new Set<string>();
  if (!rootId) return activeIds;

  const visited = new Set<string>();
  const queue: Array<{ id: string; depth: number }> = [{ id: rootId, depth: 0 }];
  let foldersScanned = 0;

  while (queue.length > 0 && foldersScanned < MAX_FOLDERS_TO_INDEX) {
    const current = queue.shift()!;
    if (visited.has(current.id)) continue;
    visited.add(current.id);
    foldersScanned += 1;

    let pageToken: string | undefined;
    let pages = 0;
    do {
      pages += 1;
      const url = new URL(`${DRIVE_API_BASE}/files`);
      url.searchParams.set('q', `'${current.id}' in parents and trashed = false`);
      url.searchParams.set('fields', 'nextPageToken,files(id,mimeType)');
      url.searchParams.set('pageSize', String(FOLDER_PAGE_SIZE));
      url.searchParams.set('supportsAllDrives', 'true');
      url.searchParams.set('includeItemsFromAllDrives', 'true');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await driveGetJson(url.toString(), accessToken);
      if (!res.ok) break;
      const payload = (await res.json()) as {
        nextPageToken?: string;
        files?: Array<{ id?: string; mimeType?: string }>;
      };
      const items = Array.isArray(payload.files) ? payload.files : [];
      for (let i = 0; i < items.length; i++) {
        const f = items[i];
        if (!f.id) continue;
        if (f.mimeType === 'application/vnd.google-apps.folder') {
          if (current.depth < MAX_FOLDER_DEPTH && !visited.has(f.id)) {
            queue.push({ id: f.id, depth: current.depth + 1 });
          }
        } else {
          activeIds.add(f.id);
        }
      }
      const nextToken = payload.nextPageToken;
      pageToken =
        nextToken && nextToken !== pageToken && pages < 30 ? nextToken : undefined;
    } while (pageToken);
  }

  return activeIds;
}

async function fetchAllActiveVaultClips(
  client: SupabaseClient
): Promise<MinimalVaultClip[]> {
  const clips: MinimalVaultClip[] = [];

  for (let page = 0; page < MAX_FOOTAGE_PAGES; page++) {
    const from = page * FOOTAGE_PAGE_SIZE;
    const to = from + FOOTAGE_PAGE_SIZE - 1;

    let query = client
      .from(FOOTAGES_TABLE)
      .select('id, data')
      .is('deleted_at', null)
      .order('id', { ascending: true })
      .range(from, to);

    let { data, error } = await query;
    if (error && /deleted_at/i.test(error.message || '')) {
      const fallback = await client
        .from(FOOTAGES_TABLE)
        .select('id, data')
        .order('id', { ascending: true })
        .range(from, to);
      data = fallback.data;
      error = fallback.error;
    }

    if (error) {
      throw new Error(`อ่านรายการฟุตเทจจาก Supabase ไม่สำเร็จ: ${error.message}`);
    }

    const rows = Array.isArray(data) ? data : [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] as { id?: string; data?: { driveFileUrl?: string } };
      if (!row?.id) continue;
      clips.push({
        id: String(row.id),
        driveFileUrl:
          typeof row.data?.driveFileUrl === 'string' ? row.data.driveFileUrl : '',
      });
    }

    if (rows.length < FOOTAGE_PAGE_SIZE) break;
  }

  return clips;
}

async function persistAuditReportToCloud(
  client: SupabaseClient,
  nextReport: ServerDriveLinkAuditReport,
  trigger: 'MANUAL' | 'CRON'
): Promise<void> {
  const nowIso = new Date().toISOString();

  // Read latest global_rules row immediately before write so other settings are never overwritten
  const { data: settingsRow, error: readErr } = await client
    .from(SETTINGS_TABLE)
    .select('data')
    .eq('id', GLOBAL_RULES_ROW_ID)
    .maybeSingle();

  if (readErr) {
    throw new Error(`อ่าน global_rules ไม่สำเร็จ: ${readErr.message}`);
  }

  const prevSettings =
    (settingsRow?.data as Record<string, unknown> | null) || {};
  const prevReport = prevSettings.driveLinkAudit as
    | ServerDriveLinkAuditReport
    | undefined;
  const safeVersion = Math.max(
    nextReport.version,
    (prevReport?.version || 0) + 1
  );

  const { error: writeErr } = await client.from(SETTINGS_TABLE).upsert(
    {
      id: GLOBAL_RULES_ROW_ID,
      updated_at: nowIso,
      data: {
        ...prevSettings,
        driveLinkAudit: {
          ...nextReport,
          version: safeVersion,
        },
      },
    },
    { onConflict: 'id' }
  );

  if (writeErr) {
    throw new Error(`บันทึกผลตรวจลิงก์ขึ้นคลาวด์ไม่สำเร็จ: ${writeErr.message}`);
  }

  // Emit realtime sync pulse so already-open browsers hydrate immediately
  try {
    const { data: pulseRow } = await client
      .from(SETTINGS_TABLE)
      .select('data')
      .eq('id', SYNC_PULSE_ROW_ID)
      .maybeSingle();
    const prevPulse = (pulseRow?.data as Record<string, unknown> | null) || {};
    const prevVersions =
      (prevPulse.collectionVersions as Record<string, string> | undefined) || {};

    await client.from(SETTINGS_TABLE).upsert(
      {
        id: SYNC_PULSE_ROW_ID,
        updated_at: nowIso,
        data: {
          ...prevPulse,
          lastMutationAt: nowIso,
          lastMutationBy:
            trigger === 'CRON' ? 'drive_audit_cron' : 'drive_audit_manual',
          lastMutationType: 'drive_link_audit_update',
          collectionVersions: {
            ...prevVersions,
            settings: nowIso,
          },
        },
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-fatal if sync pulse fails
  }
}

export async function runServerDriveLinkAudit(params: {
  trigger: 'MANUAL' | 'CRON';
  forceFullScan?: boolean;
  actorName?: string;
  actorEmail?: string;
}): Promise<ServerDriveAuditRunResult> {
  const { trigger, forceFullScan = false, actorName, actorEmail } = params;
  const client = createServerSupabaseAdminClient();
  if (!client) {
    return {
      ok: false,
      code: 'SUPABASE_NOT_CONFIGURED',
      error: 'ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บนเซิร์ฟเวอร์',
    };
  }

  // 1. Read existing global_rules (root folder + saved audit report & changesPageToken)
  const { data: settingsRow } = await client
    .from(SETTINGS_TABLE)
    .select('data')
    .eq('id', GLOBAL_RULES_ROW_ID)
    .maybeSingle();

  const settingsData =
    (settingsRow?.data as Record<string, unknown> | null) || {};
  const driveRootFolderUrl =
    typeof settingsData.driveRootFolderUrl === 'string'
      ? settingsData.driveRootFolderUrl
      : '';
  const existingReport = settingsData.driveLinkAudit as
    | ServerDriveLinkAuditReport
    | undefined;

  // 2. Refresh studio persistent Google Drive access token on server
  const tokenResult = await refreshPersistentDriveAccessToken();
  if (!tokenResult.ok) {
    if (trigger === 'CRON' && existingReport) {
      await persistAuditReportToCloud(
        client,
        {
          ...existingReport,
          version: (existingReport.version || 0) + 1,
          lastCronError: tokenResult.message,
        },
        'CRON'
      ).catch(() => {});
    }
    return {
      ok: false,
      code: tokenResult.code,
      error: tokenResult.message,
    };
  }

  const accessToken = tokenResult.accessToken;
  const resolvedActorName =
    actorName || (trigger === 'CRON' ? 'ระบบอัตโนมัติ (04:00 น.)' : 'สมาชิกทีม');
  const resolvedActorEmail = actorEmail || tokenResult.userInfo.email;

  // 3. Load active vault clips (bounded paginated read)
  const clips = await fetchAllActiveVaultClips(client);

  const clipsByFileId = new Map<string, MinimalVaultClip[]>();
  const validClipIds = new Set<string>();
  const invalidUrlClips: MinimalVaultClip[] = [];
  let skippedNoLinkCount = 0;
  let totalWithLink = 0;

  for (let i = 0; i < clips.length; i++) {
    const clip = clips[i];
    validClipIds.add(clip.id);
    if (!hasRealDriveLink(clip.driveFileUrl)) {
      skippedNoLinkCount += 1;
      continue;
    }
    totalWithLink += 1;
    const fileId = extractDriveFileId(clip.driveFileUrl);
    if (!fileId) {
      invalidUrlClips.push(clip);
      continue;
    }
    const bucket = clipsByFileId.get(fileId);
    if (bucket) {
      bucket.push(clip);
    } else {
      clipsByFileId.set(fileId, [clip]);
    }
  }

  // 4. Prefer fast Google Drive Changes API when a saved cursor exists and not forced full
  const savedCursor = existingReport?.changesPageToken?.trim();
  let useFullScan = forceFullScan || !savedCursor;

  if (!useFullScan && savedCursor && existingReport) {
    const nextIssues: Record<string, ServerDriveLinkAuditIssue> = {};
    for (const [fid, issue] of Object.entries(
      existingReport.issuesByFootageId || {}
    )) {
      if (validClipIds.has(fid)) {
        nextIssues[fid] = issue;
      }
    }

    const latestChangeByFileId = new Map<string, DriveChangeItem>();
    let pageToken: string | undefined = savedCursor;
    let newStartPageToken: string | undefined;
    let pagesFetched = 0;
    let tokenExpired = false;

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
        'nextPageToken,newStartPageToken,changes(fileId,removed,file(id,name,trashed,capabilities(canUntrash)))'
      );

      const res = await driveGetJson(url.toString(), accessToken);
      if (res.status === 400 || res.status === 410) {
        tokenExpired = true;
        break;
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

      const payload = (await res.json()) as {
        nextPageToken?: string;
        newStartPageToken?: string;
        changes?: DriveChangeItem[];
      };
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
      pageToken = nextToken && nextToken !== pageToken ? nextToken : undefined;
    }

    if (tokenExpired) {
      useFullScan = true;
    } else {
      const matchedFileIds = Array.from(latestChangeByFileId.keys());
      const removedToVerify: string[] = [];
      let addedBrokenCount = 0;
      let recoveredCount = 0;
      const nowIso = new Date().toISOString();

      for (let i = 0; i < matchedFileIds.length; i++) {
        const fileId = matchedFileIds[i];
        const change = latestChangeByFileId.get(fileId)!;
        const linkedClips = clipsByFileId.get(fileId) || [];

        if (change.removed || !change.file) {
          removedToVerify.push(fileId);
          continue;
        }

        if (change.file.trashed) {
          for (const clip of linkedClips) {
            if (!nextIssues[clip.id]) addedBrokenCount += 1;
            nextIssues[clip.id] = {
              footageId: clip.id,
              fileId,
              status: 'TRASHED',
              httpStatus: 200,
              driveFileName: change.file.name,
              canUntrash: Boolean(change.file.capabilities?.canUntrash),
              checkedAt: nowIso,
            };
          }
        } else {
          for (const clip of linkedClips) {
            if (nextIssues[clip.id]) {
              delete nextIssues[clip.id];
              recoveredCount += 1;
            }
          }
        }
      }

      if (removedToVerify.length > 0) {
        let cursor = 0;
        const runWorker = async () => {
          while (cursor < removedToVerify.length) {
            const idx = cursor++;
            const fileId = removedToVerify[idx];
            const linkedClips = clipsByFileId.get(fileId) || [];
            const verified = await verifySingleFile(fileId, accessToken);
            const verifiedAt = new Date().toISOString();

            if (verified.ok) {
              for (const clip of linkedClips) {
                if (nextIssues[clip.id]) {
                  delete nextIssues[clip.id];
                  recoveredCount += 1;
                }
              }
            } else {
              for (const clip of linkedClips) {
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

      const brokenCount = Object.keys(nextIssues).length;
      const completedIso = new Date().toISOString();
      const report: ServerDriveLinkAuditReport = {
        ...existingReport,
        version: (existingReport.version || 0) + 1,
        scannedAt: completedIso,
        scannedByName: resolvedActorName,
        scannedByEmail: resolvedActorEmail,
        scanMode: 'CHANGES',
        lastRunTrigger: trigger,
        totalChecked: totalWithLink,
        healthyCount: Math.max(0, totalWithLink - brokenCount),
        skippedNoLinkCount,
        changesPageToken: newStartPageToken || savedCursor,
        changesSyncedAt: completedIso,
        lastChangesEventCount: matchedFileIds.length,
        lastChangesAddedCount: addedBrokenCount,
        lastChangesRecoveredCount: recoveredCount,
        lastCronError: null,
        issuesByFootageId: nextIssues,
      };

      await persistAuditReportToCloud(client, report, trigger);
      return {
        ok: true,
        mode: 'CHANGES',
        totalChecked: totalWithLink,
        brokenCount,
        matchedEventCount: matchedFileIds.length,
        addedBrokenCount,
        recoveredCount,
        scannedAt: completedIso,
      };
    }
  }

  // 5. Fallback / First-time Baseline Hybrid Scan (captures fresh startPageToken BEFORE scan)
  const freshStartPageToken = await fetchStartPageToken(accessToken);
  const activeFolderIds = driveRootFolderUrl
    ? await collectActiveFolderFileIds(driveRootFolderUrl, accessToken)
    : new Set<string>();

  const issuesByFootageId: Record<string, ServerDriveLinkAuditIssue> = {};
  const nowIso = new Date().toISOString();
  for (const clip of invalidUrlClips) {
    issuesByFootageId[clip.id] = {
      footageId: clip.id,
      fileId: null,
      status: 'INVALID_URL',
      errorMessage: 'ไม่พบรหัสไฟล์ Google Drive ในลิงก์',
      checkedAt: nowIso,
    };
  }

  const unmatchedFileIds: string[] = [];
  for (const fileId of clipsByFileId.keys()) {
    if (!activeFolderIds.has(fileId)) {
      unmatchedFileIds.push(fileId);
    }
  }

  // Respect Vercel 60s maxDuration by capping per-file verification to a 42s wall-clock budget
  const deadlineMs = Date.now() + 42_000;
  if (unmatchedFileIds.length > 0) {
    let cursor = 0;
    const runWorker = async () => {
      while (cursor < unmatchedFileIds.length && Date.now() < deadlineMs) {
        const idx = cursor++;
        const fileId = unmatchedFileIds[idx];
        const linkedClips = clipsByFileId.get(fileId) || [];
        const verified = await verifySingleFile(fileId, accessToken);
        if (!verified.ok) {
          const checkTime = new Date().toISOString();
          for (const clip of linkedClips) {
            issuesByFootageId[clip.id] = {
              footageId: clip.id,
              fileId,
              status: verified.status,
              httpStatus: verified.httpStatus,
              driveFileName: verified.driveFileName,
              canUntrash: verified.canUntrash,
              errorMessage: verified.errorMessage,
              checkedAt: checkTime,
            };
          }
        }
      }
    };
    const workers = Math.min(VERIFY_CONCURRENCY, unmatchedFileIds.length);
    await Promise.all(Array.from({ length: workers }, () => runWorker()));
  }

  const completedIso = new Date().toISOString();
  const brokenCount = Object.keys(issuesByFootageId).length;
  const report: ServerDriveLinkAuditReport = {
    version: (existingReport?.version || 0) + 1,
    scannedAt: completedIso,
    scannedByName: resolvedActorName,
    scannedByEmail: resolvedActorEmail,
    scanMode: driveRootFolderUrl ? 'HYBRID' : 'DIRECT',
    lastRunTrigger: trigger,
    totalChecked: totalWithLink,
    healthyCount: Math.max(0, totalWithLink - brokenCount),
    skippedNoLinkCount,
    folderIndexedCount: activeFolderIds.size,
    ...(freshStartPageToken
      ? {
          changesPageToken: freshStartPageToken,
          changesSyncedAt: completedIso,
        }
      : {}),
    lastCronError: null,
    issuesByFootageId,
  };

  await persistAuditReportToCloud(client, report, trigger);
  return {
    ok: true,
    mode: report.scanMode,
    totalChecked: totalWithLink,
    brokenCount,
    scannedAt: completedIso,
  };
}
