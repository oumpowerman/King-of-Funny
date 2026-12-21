import { getCmsSupabaseClient, isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import {
  FootageActorSnapshot,
  FootageFinderSummaryRow,
  FootageTransactionAction,
  FootageTransactionInput,
  FootageTransactionRecord,
  SeatHandoverRecord,
} from '../types/transaction.types';

const TRANSACTIONS_TABLE = 'cms_footage_transactions';
const SEAT_HANDOVERS_TABLE = 'cms_seat_handovers';
const INSERT_CHUNK_SIZE = 150;

let cachedTransactionsAvailability: boolean | null = null;

interface RawTransactionRow {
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
  changes: Record<string, unknown> | null;
  created_at: string;
}

interface RawFinderSummaryRow {
  actor_display_name: string;
  actor_avatar_url?: string | null;
  seat_emails: string[] | null;
  created_count: number | string;
  updated_count: number | string;
  tag_move_count: number | string;
  deleted_count: number | string;
  last_activity_at: string | null;
}

interface RawSeatHandoverRow {
  id: string;
  seat_user_id: string;
  seat_email: string;
  previous_holder_name: string;
  new_holder_name: string;
  previous_holder_avatar_url?: string | null;
  new_holder_avatar_url?: string | null;
  performed_by: string | null;
  performed_by_name: string | null;
  note: string | null;
  created_at: string;
}

function isMissingColumnError(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = String(error.code || '').trim();
  const msg = String(error.message || '').toLowerCase();
  return code === '42703' || (msg.includes('avatar_url') && msg.includes('does not exist'));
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

function mapRawTransaction(row: RawTransactionRow): FootageTransactionRecord {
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

function mapRawSummary(row: RawFinderSummaryRow): FootageFinderSummaryRow {
  return {
    actorDisplayName: row.actor_display_name || 'ไม่ระบุชื่อ',
    actorAvatarUrl: row.actor_avatar_url || null,
    seatEmails: Array.isArray(row.seat_emails)
      ? row.seat_emails.filter((e): e is string => typeof e === 'string' && e.trim().length > 0)
      : [],
    createdCount: Number(row.created_count || 0),
    updatedCount: Number(row.updated_count || 0),
    tagMoveCount: Number(row.tag_move_count || 0),
    deletedCount: Number(row.deleted_count || 0),
    lastActivityAt: row.last_activity_at || null,
  };
}

function mapRawHandover(row: RawSeatHandoverRow): SeatHandoverRecord {
  return {
    id: row.id,
    seatUserId: row.seat_user_id,
    seatEmail: row.seat_email,
    previousHolderName: row.previous_holder_name,
    newHolderName: row.new_holder_name,
    previousHolderAvatarUrl: row.previous_holder_avatar_url || null,
    newHolderAvatarUrl: row.new_holder_avatar_url || null,
    performedBy: row.performed_by || null,
    performedByName: row.performed_by_name || null,
    note: row.note || null,
    createdAt: row.created_at,
  };
}

export function resetFootageTransactionsAvailability(): void {
  cachedTransactionsAvailability = null;
}

export async function probeFootageTransactionsReady(): Promise<boolean> {
  if (!isCmsSupabaseConfigured()) return false;
  if (cachedTransactionsAvailability !== null) {
    return cachedTransactionsAvailability;
  }

  const client = getCmsSupabaseClient();
  if (!client) return false;

  try {
    const { error } = await client
      .from(TRANSACTIONS_TABLE)
      .select('id')
      .limit(1);

    if (error) {
      if (isMissingRelationOrFunctionError(error)) {
        cachedTransactionsAvailability = false;
      }
      return false;
    }

    cachedTransactionsAvailability = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Non-blocking, append-only transaction logger.
 * Database trigger `trg_cms_footage_tx_stamp_actor` authoritatively stamps actor_user_id,
 * actor_display_name, and actor_email from auth.uid() + cms_team_members.
 */
export async function recordFootageTransactions(
  entries: FootageTransactionInput[],
  actor?: FootageActorSnapshot | null
): Promise<void> {
  if (!entries.length || !isCmsSupabaseConfigured()) return;
  if (cachedTransactionsAvailability === false) return;

  const client = getCmsSupabaseClient();
  if (!client) return;

  const actorDisplayName =
    actor?.displayName?.trim() || actor?.email?.trim() || 'สมาชิกสตูดิโอ';
  const actorEmail = actor?.email?.trim() || null;
  const actorUserId = actor?.userId || null;
  const actorAvatarUrl = actor?.avatarUrl?.trim() || null;

  try {
    let includeAvatarCol = Boolean(actorAvatarUrl);
    for (let i = 0; i < entries.length; i += INSERT_CHUNK_SIZE) {
      const slice = entries.slice(i, i + INSERT_CHUNK_SIZE);
      const buildChunk = (withAvatar: boolean) =>
        slice.map((item) => ({
          footage_id: item.footageId,
          footage_title: (item.footageTitle || '').slice(0, 300),
          action_type: item.actionType,
          source_flow: item.sourceFlow || null,
          actor_user_id: actorUserId,
          actor_display_name: actorDisplayName,
          actor_email: actorEmail,
          ...(withAvatar ? { actor_avatar_url: actorAvatarUrl } : {}),
          summary: (item.summary || '').slice(0, 500),
          changes: item.changes || {},
        }));

      let { error } = await client
        .from(TRANSACTIONS_TABLE)
        .insert(buildChunk(includeAvatarCol));

      if (error && includeAvatarCol && isMissingColumnError(error)) {
        includeAvatarCol = false;
        const retry = await client
          .from(TRANSACTIONS_TABLE)
          .insert(buildChunk(false));
        error = retry.error;
      }

      if (error) {
        if (isMissingRelationOrFunctionError(error)) {
          cachedTransactionsAvailability = false;
          return;
        }
        console.warn('[footageTransactionService] insert warning:', error.message);
        return;
      }
    }
    cachedTransactionsAvailability = true;
  } catch (err) {
    console.warn('[footageTransactionService] background log skipped:', err);
  }
}

export interface FetchTransactionsPageParams {
  page?: number;
  pageSize?: number;
  search?: string;
  actionType?: FootageTransactionAction | 'ALL';
  actorDisplayName?: string;
  sinceIso?: string | null;
  footageId?: string;
}

export interface FetchTransactionsPageResult {
  items: FootageTransactionRecord[];
  totalCount: number;
  tableMissing: boolean;
  error?: string;
}

function escapePostgrestLikeValue(value: string): string {
  return value.replace(/[%_,()]/g, ' ').trim();
}

export async function fetchFootageTransactionsPage(
  params: FetchTransactionsPageParams = {}
): Promise<FetchTransactionsPageResult> {
  if (!isCmsSupabaseConfigured()) {
    return {
      items: [],
      totalCount: 0,
      tableMissing: false,
      error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Supabase CMS',
    };
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      items: [],
      totalCount: 0,
      tableMissing: false,
      error: 'ไม่พบการเชื่อมต่อ Supabase CMS',
    };
  }

  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const runQuery = (selectCols: string) => {
    let q = client
      .from(TRANSACTIONS_TABLE)
      .select(selectCols, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);

    if (params.footageId) {
      q = q.eq('footage_id', params.footageId);
    }
    if (params.actionType && params.actionType !== 'ALL') {
      q = q.eq('action_type', params.actionType);
    }
    if (params.actorDisplayName && params.actorDisplayName !== 'ALL') {
      q = q.eq('actor_display_name', params.actorDisplayName);
    }
    if (params.sinceIso) {
      q = q.gte('created_at', params.sinceIso);
    }
    if (params.search && params.search.trim()) {
      const clean = escapePostgrestLikeValue(params.search);
      if (clean) {
        q = q.or(
          `footage_id.ilike.%${clean}%,footage_title.ilike.%${clean}%,actor_display_name.ilike.%${clean}%,summary.ilike.%${clean}%`
        );
      }
    }
    return q;
  };

  let { data, count, error } = await runQuery(
    'id, footage_id, footage_title, action_type, source_flow, actor_user_id, actor_display_name, actor_email, actor_avatar_url, summary, changes, created_at'
  );

  if (error && isMissingColumnError(error)) {
    const fb = await runQuery(
      'id, footage_id, footage_title, action_type, source_flow, actor_user_id, actor_display_name, actor_email, summary, changes, created_at'
    );
    data = fb.data;
    count = fb.count;
    error = fb.error;
  }

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      cachedTransactionsAvailability = false;
      return { items: [], totalCount: 0, tableMissing: true };
    }
    return {
      items: [],
      totalCount: 0,
      tableMissing: false,
      error: error.message,
    };
  }

  cachedTransactionsAvailability = true;
  return {
    items: ((data || []) as unknown as RawTransactionRow[]).map(mapRawTransaction),
    totalCount: count ?? (data?.length || 0),
    tableMissing: false,
  };
}

export async function fetchTransactionsForFootage(
  footageId: string,
  limit = 50
): Promise<FetchTransactionsPageResult> {
  return fetchFootageTransactionsPage({
    footageId,
    page: 1,
    pageSize: limit,
  });
}

export async function fetchFootageFinderSummary(
  sinceIso?: string | null
): Promise<{
  rows: FootageFinderSummaryRow[];
  tableMissing: boolean;
  error?: string;
}> {
  if (!isCmsSupabaseConfigured()) {
    return { rows: [], tableMissing: false };
  }
  const client = getCmsSupabaseClient();
  if (!client) {
    return { rows: [], tableMissing: false };
  }

  const { data, error } = await client.rpc('get_footage_finder_summary', {
    p_since: sinceIso || null,
  });

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      return { rows: [], tableMissing: true };
    }
    return { rows: [], tableMissing: false, error: error.message };
  }

  return {
    rows: ((data || []) as RawFinderSummaryRow[]).map(mapRawSummary),
    tableMissing: false,
  };
}

export async function fetchSeatHandoverHistory(
  limit = 30
): Promise<{
  items: SeatHandoverRecord[];
  tableMissing: boolean;
  error?: string;
}> {
  if (!isCmsSupabaseConfigured()) {
    return { items: [], tableMissing: false };
  }
  const client = getCmsSupabaseClient();
  if (!client) {
    return { items: [], tableMissing: false };
  }

  let { data, error } = await client
    .from(SEAT_HANDOVERS_TABLE)
    .select(
      'id, seat_user_id, seat_email, previous_holder_name, new_holder_name, previous_holder_avatar_url, new_holder_avatar_url, performed_by, performed_by_name, note, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error && isMissingColumnError(error)) {
    const fb = await client
      .from(SEAT_HANDOVERS_TABLE)
      .select(
        'id, seat_user_id, seat_email, previous_holder_name, new_holder_name, performed_by, performed_by_name, note, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(limit);
    data = fb.data as typeof data;
    error = fb.error;
  }

  if (error) {
    if (isMissingRelationOrFunctionError(error)) {
      return { items: [], tableMissing: true };
    }
    return { items: [], tableMissing: false, error: error.message };
  }

  return {
    items: ((data || []) as unknown as RawSeatHandoverRow[]).map(mapRawHandover),
    tableMissing: false,
  };
}
