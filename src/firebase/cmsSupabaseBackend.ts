import {
  CmsSupabaseDbConfig,
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from './cmsSupabaseConfig';
import {
  BatchChunkProgress,
  normalizeCategoryTag,
  sanitizeForFirestore,
  withBatchWriteLock,
} from './firestoreBatchUtils';
import { Footage } from '../types/footage.types';
import { Episode } from '../types/episode.types';
import { RawSource } from '../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../types/tag.types';
import { DriveSyncRecord } from '../types/driveSync.types';
import {
  SupabaseConnectionConfig,
  SupabaseRowDraftOverride,
} from '../types/supabaseSync.types';
import { GoogleDriveAuthPayload } from './firestoreDriveSync';

export const CMS_TABLES = {
  footages: 'cms_footages',
  episodes: 'cms_episodes',
  sources: 'cms_sources',
  categories: 'cms_categories',
  category_groups: 'cms_category_groups',
  system_settings: 'cms_system_settings',
  drive_sync_records: 'cms_drive_sync_records',
} as const;

export type CmsTableKey = keyof typeof CMS_TABLES;

interface SqlJsonRow<T = Record<string, unknown>> {
  id: string;
  updated_at: string;
  data: T;
}

const SUPABASE_UPSERT_CHUNK_SIZE = 250;
const SUPABASE_PAGE_SIZE = 1000;

function chunkItems<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export interface CmsSupabaseConnectionCheckResult {
  connected: boolean;
  tablesReady: boolean;
  missingTables: string[];
  message: string;
  counts?: {
    footages: number;
    episodes: number;
    sources: number;
    categories: number;
  };
}

/**
 * Tests connection to the CMS Supabase project and verifies that the required SQL tables exist.
 */
export async function testCmsSupabaseDatabase(
  configOverride?: CmsSupabaseDbConfig
): Promise<CmsSupabaseConnectionCheckResult> {
  const client = getCmsSupabaseClient(configOverride);
  if (!client) {
    return {
      connected: false,
      tablesReady: false,
      missingTables: Object.values(CMS_TABLES),
      message: 'กรุณากรอก Project URL และ Anon Key ของโปรเจกต์ Supabase CMS ให้ครบถ้วน',
    };
  }

  const requiredTables = [
    CMS_TABLES.footages,
    CMS_TABLES.episodes,
    CMS_TABLES.sources,
    CMS_TABLES.categories,
    CMS_TABLES.category_groups,
    CMS_TABLES.system_settings,
    CMS_TABLES.drive_sync_records,
  ];

  const missingTables: string[] = [];
  const counts = {
    footages: 0,
    episodes: 0,
    sources: 0,
    categories: 0,
  };

  try {
    const checks = await Promise.all(
      requiredTables.map(async (tableName) => {
        const { count, error } = await client
          .from(tableName)
          .select('id', { count: 'exact' })
          .limit(1);
        return { tableName, count: count ?? 0, error };
      })
    );

    for (const chk of checks) {
      if (chk.error) {
        const errObj = chk.error as {
          code?: string;
          message?: string;
          details?: string;
          hint?: string;
        };
        const code = (errObj.code || '').trim();
        const msg = (errObj.message || '').trim();
        const details = (errObj.details || '').trim();
        const hint = (errObj.hint || '').trim();
        const combined = `${code} ${msg} ${details} ${hint}`.toLowerCase();

        if (
          code === '42P01' ||
          code === 'PGRST205' ||
          code === 'PGRST106' ||
          combined.includes('does not exist') ||
          combined.includes('schema cache') ||
          combined.includes('could not find the table') ||
          combined.includes('relation')
        ) {
          missingTables.push(chk.tableName);
        } else {
          const readableError =
            msg ||
            details ||
            hint ||
            code ||
            'กรุณาตรวจสอบว่า Project URL และ Anon Public Key ถูกต้อง และรันสคริปต์ SQL สร้างตารางใน Supabase SQL Editor แล้ว';
          return {
            connected: false,
            tablesReady: false,
            missingTables: [],
            message: `เชื่อมต่อไม่สำเร็จ: ${readableError}`,
          };
        }
      } else {
        if (chk.tableName === CMS_TABLES.footages) counts.footages = chk.count;
        if (chk.tableName === CMS_TABLES.episodes) counts.episodes = chk.count;
        if (chk.tableName === CMS_TABLES.sources) counts.sources = chk.count;
        if (chk.tableName === CMS_TABLES.categories) counts.categories = chk.count;
      }
    }

    if (missingTables.length > 0) {
      return {
        connected: true,
        tablesReady: false,
        missingTables,
        message: `เชื่อมต่อโปรเจกต์ Supabase สำเร็จ! แต่ยังไม่ได้สร้างตาราง SQL (${missingTables.length} ตาราง: ${missingTables.slice(0, 3).join(', ')}${missingTables.length > 3 ? '...' : ''}) — กดปุ่ม "1. คัดลอกสคริปต์ SQL สร้างตาราง" ไปวางรันในเมนู SQL Editor ของ Supabase แล้วกดตรวจสอบอีกครั้งได้เลยครับ`,
      };
    }

    return {
      connected: true,
      tablesReady: true,
      missingTables: [],
      counts,
      message: `เชื่อมต่อและตรวจสอบตารางสำเร็จ พร้อมใช้งาน 100% (บน Supabase มีฟุตเทจ ${counts.footages.toLocaleString('th-TH')} · EP ${counts.episodes.toLocaleString('th-TH')} · ต้นฉบับ ${counts.sources.toLocaleString('th-TH')} · แท็ก ${counts.categories.toLocaleString('th-TH')})`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || '');
    return {
      connected: false,
      tablesReady: false,
      missingTables: [],
      message: `ไม่สามารถเชื่อมต่อ Supabase ได้ (${msg || 'ตรวจสอบ Project URL หรืออินเทอร์เน็ต'})`,
    };
  }
}

/**
 * Fetches all rows (or rows updated after `sinceIso`) from a CMS SQL table,
 * automatically paginating past Supabase's default 1,000-row limit so 10,000+ footages load completely.
 */
export async function fetchCmsTableDelta<T>(
  tableName: string,
  sinceIso?: string
): Promise<T[]> {
  const client = getCmsSupabaseClient();
  if (!client) return [];

  const results: T[] = [];
  let offset = 0;

  while (true) {
    let queryBuilder = client
      .from(tableName)
      .select('id, updated_at, data')
      .order('id', { ascending: true })
      .range(offset, offset + SUPABASE_PAGE_SIZE - 1);

    if (sinceIso) {
      queryBuilder = queryBuilder.gt('updated_at', sinceIso);
    }

    const { data, error } = await queryBuilder;
    if (error) {
      throw new Error(`[Supabase ${tableName}] ${error.message}`);
    }

    const rows = (data || []) as SqlJsonRow<T>[];
    for (let i = 0; i < rows.length; i++) {
      if (rows[i] && rows[i].data) {
        results.push(rows[i].data);
      }
    }

    if (rows.length < SUPABASE_PAGE_SIZE) {
      break;
    }
    offset += SUPABASE_PAGE_SIZE;
  }

  return results;
}

/**
 * Fetches a single document by ID from a CMS SQL table.
 */
export async function fetchCmsSingleRow<T>(
  tableName: string,
  id: string
): Promise<T | null> {
  const client = getCmsSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from(tableName)
    .select('data')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`[Supabase ${tableName}/${id}] ${error.message}`);
  }
  if (!data || !data.data) return null;
  return data.data as T;
}

/**
 * Upserts a single entity row into a CMS SQL table.
 */
export async function upsertCmsSingleRow(
  tableName: string,
  id: string,
  payload: Record<string, unknown>,
  mergeExisting = false
): Promise<void> {
  const client = getCmsSupabaseClient();
  if (!client) throw new Error('Supabase CMS client is not configured');

  // Always stamp a fresh write timestamp for PostgreSQL updated_at so peer delta queries
  // (.gt('updated_at', bufferedSince)) never miss edits or outbox retries with stale client timestamps.
  const nowIso = new Date().toISOString();

  let finalData = sanitizeForFirestore({
    ...payload,
    updatedAt: nowIso,
  }) as Record<string, unknown>;

  if (mergeExisting) {
    try {
      const existing = await fetchCmsSingleRow<Record<string, unknown>>(
        tableName,
        id
      );
      if (existing && typeof existing === 'object') {
        finalData = sanitizeForFirestore({
          ...existing,
          ...finalData,
        }) as Record<string, unknown>;
      }
    } catch {
      // proceed with new data if row didn't exist
    }
  }

  const { error } = await client.from(tableName).upsert(
    {
      id,
      updated_at: nowIso,
      data: finalData,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(`[Supabase upsert ${tableName}/${id}] ${error.message}`);
  }
}

/**
 * Batch upserts multiple rows in high-speed chunks of 250 rows per query.
 */
export async function batchUpsertCmsRows(
  tableName: string,
  items: Array<{ id: string; data: Record<string, unknown> }>,
  onProgress?: (progress: BatchChunkProgress) => void
): Promise<void> {
  if (!items.length) return;
  const client = getCmsSupabaseClient();
  if (!client) throw new Error('Supabase CMS client is not configured');

  await withBatchWriteLock(async () => {
    const chunks = chunkItems(items, SUPABASE_UPSERT_CHUNK_SIZE);
    let committedOperations = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const batchNowIso = new Date().toISOString();
      const rows = chunk.map((item) => {
        const sanitized = sanitizeForFirestore({
          ...item.data,
          updatedAt: batchNowIso,
        }) as Record<string, unknown>;
        return {
          id: item.id,
          updated_at: batchNowIso,
          data: sanitized,
        };
      });

      const { error } = await client
        .from(tableName)
        .upsert(rows, { onConflict: 'id' });

      if (error) {
        throw new Error(`[Supabase batchUpsert ${tableName}] ${error.message}`);
      }

      committedOperations += chunk.length;
      if (onProgress) {
        onProgress({
          completedChunks: i + 1,
          totalChunks: chunks.length,
          completedOps: committedOperations,
          totalOps: items.length,
        });
      }
    }
  });
}

/**
 * Deletes a single row by ID from a CMS SQL table.
 */
export async function deleteCmsSingleRow(
  tableName: string,
  id: string
): Promise<void> {
  const client = getCmsSupabaseClient();
  if (!client) throw new Error('Supabase CMS client is not configured');

  const { error } = await client.from(tableName).delete().eq('id', id);
  if (error) {
    throw new Error(`[Supabase delete ${tableName}/${id}] ${error.message}`);
  }
}

/**
 * Batch deletes multiple IDs in chunks from a CMS SQL table.
 */
export async function batchDeleteCmsRows(
  tableName: string,
  ids: string[],
  onProgress?: (progress: BatchChunkProgress) => void
): Promise<void> {
  if (!ids.length) return;
  const client = getCmsSupabaseClient();
  if (!client) throw new Error('Supabase CMS client is not configured');

  await withBatchWriteLock(async () => {
    const chunks = chunkItems(ids, SUPABASE_UPSERT_CHUNK_SIZE);
    let committedOperations = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const { error } = await client.from(tableName).delete().in('id', chunk);
      if (error) {
        throw new Error(`[Supabase batchDelete ${tableName}] ${error.message}`);
      }

      committedOperations += chunk.length;
      if (onProgress) {
        onProgress({
          completedChunks: i + 1,
          totalChunks: chunks.length,
          completedOps: committedOperations,
          totalOps: ids.length,
        });
      }
    }
  });
}

/**
 * Fast exact row counts across the 4 primary CMS tables using HEAD count queries.
 */
export async function fetchCmsServerCounts(): Promise<{
  totalEpisodes: number;
  totalFootage: number;
  totalSources: number;
  totalCategories: number;
  fetchedAt: string;
} | null> {
  const client = getCmsSupabaseClient();
  if (!client) return null;

  try {
    const [epRes, ftRes, srcRes, catRes] = await Promise.all([
      client.from(CMS_TABLES.episodes).select('id', { count: 'exact' }).limit(1),
      client.from(CMS_TABLES.footages).select('id', { count: 'exact' }).limit(1),
      client.from(CMS_TABLES.sources).select('id', { count: 'exact' }).limit(1),
      client.from(CMS_TABLES.categories).select('id', { count: 'exact' }).limit(1),
    ]);

    if (epRes.error || ftRes.error || srcRes.error || catRes.error) {
      return null;
    }

    return {
      totalEpisodes: epRes.count ?? 0,
      totalFootage: ftRes.count ?? 0,
      totalSources: srcRes.count ?? 0,
      totalCategories: catRes.count ?? 0,
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export type CmsRealtimeConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'polling_fallback';

let cmsRealtimeState: CmsRealtimeConnectionState = 'idle';
const realtimeStateListeners = new Set<
  (state: CmsRealtimeConnectionState) => void
>();

function setCmsRealtimeState(next: CmsRealtimeConnectionState): void {
  if (cmsRealtimeState === next) return;
  cmsRealtimeState = next;
  realtimeStateListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      // ignore listener errors
    }
  });
}

export function getCmsRealtimeStatus(): CmsRealtimeConnectionState {
  return cmsRealtimeState;
}

export function subscribeCmsRealtimeStatus(
  listener: (state: CmsRealtimeConnectionState) => void
): () => void {
  realtimeStateListeners.add(listener);
  listener(cmsRealtimeState);
  return () => {
    realtimeStateListeners.delete(listener);
  };
}

export type CmsLiveEntityCollection =
  | 'footages'
  | 'episodes'
  | 'sources'
  | 'categories'
  | 'category_groups';

export interface CmsRealtimeRowEvent {
  collection: CmsLiveEntityCollection;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  id: string;
  updatedAt?: string;
  data?: Record<string, unknown>;
}

/**
 * Subscribes to a specific row in `cms_system_settings` (or any table) using:
 * 1. Immediate initial fetch
 * 2. Supabase Realtime postgres_changes subscription with live connection status tracking
 * 3. Adaptive fallback poll (4s when Realtime isn't SUBSCRIBED, 25s gentle heartbeat when SUBSCRIBED)
 *    plus immediate refresh on tab focus, visibilitychange, and network reconnect.
 */
export function subscribeCmsSingleRow<T>(
  tableName: string,
  rowId: string,
  onUpdate: (data: T | null) => void,
  onError?: (err: Error) => void,
  pollIntervalMs = 4_000
): () => void {
  let cancelled = false;
  let lastJson = '';
  let isRealtimeSubscribed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const isPrimarySignalRow =
    tableName === CMS_TABLES.system_settings && rowId === 'archive_summary_stats';

  const emitIfChanged = (val: T | null) => {
    if (cancelled) return;
    const serialized = JSON.stringify(val);
    if (serialized === lastJson) return;
    lastJson = serialized;
    onUpdate(val);
  };

  const fetchLatest = async () => {
    if (cancelled || !isCmsSupabaseConfigured()) return;
    try {
      const data = await fetchCmsSingleRow<T>(tableName, rowId);
      emitIfChanged(data);
    } catch (err) {
      if (!cancelled && onError && err instanceof Error) {
        onError(err);
      }
    }
  };

  const scheduleNextPoll = () => {
    if (cancelled) return;
    if (timer) clearTimeout(timer);
    // When Realtime WebSocket is actively SUBSCRIBED, keep a gentle 25s safety heartbeat.
    // Otherwise poll swiftly (default 4s) while the tab is visible so sync stays responsive.
    const nextDelay = isRealtimeSubscribed
      ? Math.max(25_000, pollIntervalMs)
      : Math.min(pollIntervalMs, 4_500);
    timer = setTimeout(() => {
      if (cancelled) return;
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void fetchLatest().finally(() => scheduleNextPoll());
      } else {
        scheduleNextPoll();
      }
    }, nextDelay);
  };

  void fetchLatest();
  scheduleNextPoll();

  if (isPrimarySignalRow) {
    setCmsRealtimeState('connecting');
  }

  const client = getCmsSupabaseClient();
  const channel = client
    ? client
        .channel(`cms_watch_${tableName}_${rowId}_${Math.random().toString(36).slice(2, 8)}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: tableName,
            filter: `id=eq.${rowId}`,
          },
          (payload) => {
            if (cancelled) return;
            if (payload.eventType === 'DELETE') {
              emitIfChanged(null);
            } else {
              const newRow = payload.new as SqlJsonRow<T> | undefined;
              if (newRow && newRow.data !== undefined) {
                emitIfChanged(newRow.data);
              } else {
                void fetchLatest();
              }
            }
          }
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === 'SUBSCRIBED') {
            isRealtimeSubscribed = true;
            if (isPrimarySignalRow) setCmsRealtimeState('connected');
            // Catch up any change that happened during handshake
            void fetchLatest();
            scheduleNextPoll();
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            isRealtimeSubscribed = false;
            if (isPrimarySignalRow) setCmsRealtimeState('polling_fallback');
            scheduleNextPoll();
          }
        })
    : null;

  const handleWake = () => {
    if (
      !cancelled &&
      (typeof document === 'undefined' || document.visibilityState === 'visible')
    ) {
      void fetchLatest();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleWake);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', handleWake);
    window.addEventListener('online', handleWake);
  }

  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    if (isPrimarySignalRow) {
      setCmsRealtimeState('idle');
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleWake);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('online', handleWake);
    }
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}

/**
 * Single multiplexed Supabase Realtime channel listening directly to INSERT/UPDATE/DELETE
 * events across all 5 core CMS tables so peer edits (or LINE Bot / external updates)
 * appear on screen in sub-second real time with 0 extra HTTP reads.
 */
export function subscribeCmsRealtimeTableEvents(
  onRowEvent: (event: CmsRealtimeRowEvent) => void
): () => void {
  const client = getCmsSupabaseClient();
  if (!client) return () => {};

  let cancelled = false;
  const tableToCollection: Array<{
    table: string;
    collection: CmsLiveEntityCollection;
  }> = [
    { table: CMS_TABLES.footages, collection: 'footages' },
    { table: CMS_TABLES.episodes, collection: 'episodes' },
    { table: CMS_TABLES.sources, collection: 'sources' },
    { table: CMS_TABLES.categories, collection: 'categories' },
    { table: CMS_TABLES.category_groups, collection: 'category_groups' },
  ];

  let channel = client.channel(
    `cms_live_entities_${Math.random().toString(36).slice(2, 8)}`
  );

  tableToCollection.forEach(({ table, collection }) => {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
      },
      (payload) => {
        if (cancelled) return;
        const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        if (eventType === 'DELETE') {
          const oldRow = payload.old as Partial<SqlJsonRow> | undefined;
          const deletedId = typeof oldRow?.id === 'string' ? oldRow.id : '';
          if (deletedId) {
            onRowEvent({
              collection,
              eventType: 'DELETE',
              id: deletedId,
            });
          }
          return;
        }

        const newRow = payload.new as Partial<SqlJsonRow> | undefined;
        const rowId =
          typeof newRow?.id === 'string'
            ? newRow.id
            : typeof (newRow?.data as { id?: unknown } | undefined)?.id === 'string'
            ? String((newRow?.data as { id: string }).id)
            : '';

        if (rowId && newRow?.data && typeof newRow.data === 'object') {
          onRowEvent({
            collection,
            eventType,
            id: rowId,
            updatedAt:
              typeof newRow.updated_at === 'string' ? newRow.updated_at : undefined,
            data: newRow.data as Record<string, unknown>,
          });
        }
      }
    );
  });

  channel.subscribe();

  return () => {
    cancelled = true;
    void client.removeChannel(channel);
  };
}

/**
 * Subscribes to an entire CMS table (`categories`, `category_groups`, `footages`, `episodes`, `sources`).
 */
export function subscribeCmsTable<T>(
  tableName: string,
  onUpdate: (items: T[]) => void,
  onError?: (err: Error) => void,
  transformItem?: (item: T) => T,
  sortItems?: (a: T, b: T) => number
): () => void {
  let cancelled = false;

  const fetchAll = async () => {
    if (cancelled || !isCmsSupabaseConfigured()) return;
    try {
      const rawList = await fetchCmsTableDelta<T>(tableName);
      if (cancelled) return;
      const mapped = transformItem ? rawList.map(transformItem) : rawList;
      if (sortItems) {
        mapped.sort(sortItems);
      }
      onUpdate(mapped);
    } catch (err) {
      if (!cancelled && onError && err instanceof Error) {
        onError(err);
      }
    }
  };

  void fetchAll();

  const client = getCmsSupabaseClient();
  const channel = client
    ? client
        .channel(`cms_table_${tableName}_${Math.random().toString(36).slice(2, 8)}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: tableName,
          },
          () => {
            if (!cancelled) {
              void fetchAll();
            }
          }
        )
        .subscribe()
    : null;

  return () => {
    cancelled = true;
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}

/**
 * Helper to purge orphaned rows in a table whose IDs are not in `keepIds`.
 */
export async function purgeOrphanedCmsRows(
  tableName: string,
  keepIds: Set<string>
): Promise<number> {
  const client = getCmsSupabaseClient();
  if (!client) return 0;

  const { data, error } = await client.from(tableName).select('id');
  if (error || !data) return 0;

  const toDelete = (data as Array<{ id: string }>)
    .map((r) => r.id)
    .filter((id) => !keepIds.has(id));

  if (toDelete.length > 0) {
    await batchDeleteCmsRows(tableName, toDelete);
  }
  return toDelete.length;
}

/**
 * Wipes all rows from a CMS table.
 */
export async function clearEntireCmsTable(tableName: string): Promise<void> {
  const client = getCmsSupabaseClient();
  if (!client) return;

  const { data, error } = await client.from(tableName).select('id');
  if (error || !data || data.length === 0) return;

  const allIds = (data as Array<{ id: string }>).map((r) => r.id);
  await batchDeleteCmsRows(tableName, allIds);
}

// Re-export helpers for typed entities
export const cmsSupabaseHelpers = {
  normalizeCategoryTag,
};
export type {
  Footage,
  Episode,
  RawSource,
  CategoryGroup,
  CategoryTag,
  SystemSettings,
  DriveSyncRecord,
  SupabaseConnectionConfig,
  SupabaseRowDraftOverride,
  GoogleDriveAuthPayload,
};
