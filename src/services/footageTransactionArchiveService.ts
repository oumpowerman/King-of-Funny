import { getCmsSupabaseClient, isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import {
  FootageTransactionAction,
  FootageTransactionRecord,
} from '../types/transaction.types';
import { invalidateAllActivityCaches } from './footageTransactionCache';

const TRANSACTIONS_TABLE = 'cms_footage_transactions';
const ARCHIVE_ROLLUPS_TABLE = 'cms_footage_tx_archive_rollups';
const EXPORT_CHUNK_SIZE = 1000;
const MAX_EXPORT_ROWS = 100_000;

let cachedArchiveRollupReady: boolean | null = null;

export interface TransactionArchiveStats {
  totalLiveCount: number;
  matchingCutoffCount: number;
}

export interface ArchiveBatchSummary {
  batchId: string;
  archivedBefore: string;
  createdAt: string;
  prunedRowCount: number;
  actorCount: number;
  createdCount: number;
  updatedCount: number;
  tagMoveCount: number;
  deletedCount: number;
  performedByName: string;
  note: string | null;
}

export interface ArchivePruneResult {
  batchId: string;
  prunedCount: number;
  rollupActors: number;
  archivedBefore: string;
  performedByName: string;
}

export interface ExportProgressInfo {
  fetched: number;
  totalEstimated: number;
}

interface RawFullTransactionRow {
  id: string;
  footage_id: string;
  footage_title: string;
  action_type: string;
  source_flow: string | null;
  actor_user_id: string | null;
  actor_display_name: string;
  actor_email: string | null;
  actor_avatar_url?: string | null;
  summary: string;
  changes?: Record<string, unknown> | null;
  created_at: string;
}

interface RawRollupRow {
  batch_id: string;
  archived_before: string;
  created_count: number | string;
  updated_count: number | string;
  tag_move_count: number | string;
  deleted_count: number | string;
  pruned_row_count: number | string;
  note: string | null;
  performed_by_name: string | null;
  created_at: string;
}

function isMissingRelationOrFunctionError(error: {
  code?: string;
  message?: string;
  details?: string;
}): boolean {
  const code = String(error.code || '').trim();
  const combined = `${code} ${error.message || ''} ${error.details || ''}`.toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === '42883' ||
    combined.includes('does not exist') ||
    combined.includes('could not find the table') ||
    combined.includes('could not find the function') ||
    combined.includes('schema cache')
  );
}

function isMissingAvatarColumnError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = String(error.code || '').trim();
  const msg = String(error.message || '').toLowerCase();
  return code === '42703' || (msg.includes('avatar_url') && msg.includes('does not exist'));
}

function mapExportRow(row: RawFullTransactionRow): FootageTransactionRecord {
  const validAction: FootageTransactionAction =
    row.action_type === 'CREATE' ||
    row.action_type === 'UPDATE' ||
    row.action_type === 'TAG_MOVE' ||
    row.action_type === 'DELETE'
      ? row.action_type
      : 'UPDATE';

  return {
    id: row.id,
    footageId: row.footage_id,
    footageTitle: row.footage_title || '',
    actionType: validAction,
    sourceFlow: row.source_flow || null,
    actorUserId: row.actor_user_id || null,
    actorDisplayName: row.actor_display_name || 'ไม่ระบุผู้ทำรายการ',
    actorEmail: row.actor_email || null,
    actorAvatarUrl: row.actor_avatar_url || null,
    summary: row.summary || '',
    changes:
      row.changes && typeof row.changes === 'object' ? row.changes : {},
    createdAt: row.created_at,
  };
}

export function resetArchiveRollupProbe(): void {
  cachedArchiveRollupReady = null;
}

export async function probeArchiveRollupReady(): Promise<boolean> {
  if (!isCmsSupabaseConfigured()) return false;
  if (cachedArchiveRollupReady !== null) return cachedArchiveRollupReady;

  const client = getCmsSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from(ARCHIVE_ROLLUPS_TABLE)
      .select('id')
      .limit(1);

    if (error) {
      if (isMissingRelationOrFunctionError(error)) {
        cachedArchiveRollupReady = false;
      }
      return false;
    }

    cachedArchiveRollupReady = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Counts live rows and rows strictly older than cutoffIso via lightweight head-only queries.
 */
export async function fetchTransactionArchiveStats(
  cutoffIso: string | null
): Promise<TransactionArchiveStats> {
  const client = getCmsSupabaseClient();
  if (!client || !isCmsSupabaseConfigured()) {
    throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase CMS');
  }

  const totalPromise = client
    .from(TRANSACTIONS_TABLE)
    .select('id', { count: 'exact', head: true });

  const cutoffPromise = cutoffIso
    ? client
        .from(TRANSACTIONS_TABLE)
        .select('id', { count: 'exact', head: true })
        .lt('created_at', cutoffIso)
    : totalPromise;

  const [totalRes, cutoffRes] = await Promise.all([totalPromise, cutoffPromise]);

  if (totalRes.error) {
    throw new Error(totalRes.error.message);
  }
  if (cutoffRes.error) {
    throw new Error(cutoffRes.error.message);
  }

  return {
    totalLiveCount: totalRes.count ?? 0,
    matchingCutoffCount: cutoffRes.count ?? 0,
  };
}

/**
 * Fetches recent archive/prune batch history grouped by batch_id (bounded query).
 */
export async function fetchArchiveBatchHistory(
  limit = 15
): Promise<{ batches: ArchiveBatchSummary[]; tableMissing: boolean }> {
  const client = getCmsSupabaseClient();
  if (!client || !isCmsSupabaseConfigured()) {
    return { batches: [], tableMissing: false };
  }

  const { data, error } = await client
    .from(ARCHIVE_ROLLUPS_TABLE)
    .select(
      'batch_id, archived_before, created_count, updated_count, tag_move_count, deleted_count, pruned_row_count, note, performed_by_name, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(300);

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      cachedArchiveRollupReady = false;
      return { batches: [], tableMissing: true };
    }
    throw new Error(error.message);
  }

  cachedArchiveRollupReady = true;
  const rows = (data || []) as RawRollupRow[];
  const byBatch = new Map<string, ArchiveBatchSummary>();

  for (const row of rows) {
    let summary = byBatch.get(row.batch_id);
    if (!summary) {
      summary = {
        batchId: row.batch_id,
        archivedBefore: row.archived_before,
        createdAt: row.created_at,
        prunedRowCount: 0,
        actorCount: 0,
        createdCount: 0,
        updatedCount: 0,
        tagMoveCount: 0,
        deletedCount: 0,
        performedByName: row.performed_by_name || 'Admin',
        note: row.note || null,
      };
      byBatch.set(row.batch_id, summary);
    }
    summary.prunedRowCount += Number(row.pruned_row_count || 0);
    summary.actorCount += 1;
    summary.createdCount += Number(row.created_count || 0);
    summary.updatedCount += Number(row.updated_count || 0);
    summary.tagMoveCount += Number(row.tag_move_count || 0);
    summary.deletedCount += Number(row.deleted_count || 0);
  }

  const sorted = Array.from(byBatch.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, Math.max(1, limit));

  return { batches: sorted, tableMissing: false };
}

const EXPORT_COLS_FULL =
  'id, footage_id, footage_title, action_type, source_flow, actor_user_id, actor_display_name, actor_email, actor_avatar_url, summary, changes, created_at';
const EXPORT_COLS_NO_AVATAR =
  'id, footage_id, footage_title, action_type, source_flow, actor_user_id, actor_display_name, actor_email, summary, changes, created_at';

/**
 * Exports transactions strictly older than cutoffIso (or all if null) in 1,000-row keyset chunks.
 */
export async function exportTransactionsForBackup(params: {
  cutoffIso: string | null;
  totalEstimated?: number;
  signal?: AbortSignal;
  onProgress?: (progress: ExportProgressInfo) => void;
}): Promise<FootageTransactionRecord[]> {
  const client = getCmsSupabaseClient();
  if (!client || !isCmsSupabaseConfigured()) {
    throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase CMS');
  }

  const collected: FootageTransactionRecord[] = [];
  const seenIds = new Set<string>();
  let cursorCreatedAt: string | null = null;
  let cursorId: string | null = null;
  let selectCols = EXPORT_COLS_FULL;
  const totalEstimated = params.totalEstimated ?? 0;

  while (collected.length < MAX_EXPORT_ROWS) {
    if (params.signal?.aborted) {
      throw new Error('ยกเลิกการดาวน์โหลดไฟล์สำรองแล้ว');
    }

    const runChunk = (cols: string) => {
      let query = client
        .from(TRANSACTIONS_TABLE)
        .select(cols)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .limit(EXPORT_CHUNK_SIZE);

      if (params.cutoffIso) {
        query = query.lt('created_at', params.cutoffIso);
      }

      if (cursorCreatedAt && cursorId) {
        query = query.or(
          `created_at.gt."${cursorCreatedAt}",and(created_at.eq."${cursorCreatedAt}",id.gt."${cursorId}")`
        );
      }

      return query;
    };

    let { data, error } = await runChunk(selectCols);
    if (error && selectCols === EXPORT_COLS_FULL && isMissingAvatarColumnError(error)) {
      selectCols = EXPORT_COLS_NO_AVATAR;
      const retry = await runChunk(selectCols);
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      throw new Error(error.message);
    }

    const batch = (data || []) as unknown as RawFullTransactionRow[];
    if (batch.length === 0) break;

    for (const raw of batch) {
      if (seenIds.has(raw.id)) continue;
      seenIds.add(raw.id);
      collected.push(mapExportRow(raw));
    }

    const last = batch[batch.length - 1];
    cursorCreatedAt = last.created_at;
    cursorId = last.id;

    params.onProgress?.({
      fetched: collected.length,
      totalEstimated: Math.max(totalEstimated, collected.length),
    });

    if (batch.length < EXPORT_CHUNK_SIZE) {
      break;
    }
  }

  // Sort newest-first in the exported file for human readability
  collected.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return collected;
}

/**
 * Calls the Admin-only atomic RPC that rolls up actor counts and deletes rows older than cutoffIso.
 */
export async function archiveAndPruneTransactionsBefore(
  cutoffIso: string,
  note?: string
): Promise<ArchivePruneResult> {
  const client = getCmsSupabaseClient();
  if (!client || !isCmsSupabaseConfigured()) {
    throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase CMS');
  }

  const { data, error } = await client.rpc(
    'archive_and_prune_footage_transactions',
    {
      p_before: cutoffIso,
      p_note: note?.trim() || null,
    }
  );

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      cachedArchiveRollupReady = false;
      throw new Error(
        'ยังไม่ได้ติดตั้งสคริปต์ SQL สำหรับ Archive Rollup ใน Supabase กรุณาคัดลอกสคริปต์ไปวางรันใน SQL Editor ก่อน'
      );
    }
    throw new Error(error.message);
  }

  cachedArchiveRollupReady = true;
  invalidateAllActivityCaches();

  const payload = (data || {}) as Record<string, unknown>;
  return {
    batchId: String(payload.batchId || ''),
    prunedCount: Number(payload.prunedCount || 0),
    rollupActors: Number(payload.rollupActors || 0),
    archivedBefore: String(payload.archivedBefore || cutoffIso),
    performedByName: String(payload.performedByName || 'Admin'),
  };
}
