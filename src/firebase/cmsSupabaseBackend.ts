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
        const record = rows[i].data as Record<string, unknown>;
        if (!record.updatedAt && rows[i].updated_at) {
          results.push({
            ...rows[i].data,
            updatedAt: rows[i].updated_at,
          });
        } else {
          results.push(rows[i].data);
        }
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
    .select('updated_at, data')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`[Supabase ${tableName}/${id}] ${error.message}`);
  }
  if (!data || !data.data) return null;
  const record = data.data as Record<string, unknown>;
  if (!record.updatedAt && typeof data.updated_at === 'string') {
    return {
      ...(data.data as T),
      updatedAt: data.updated_at,
    };
  }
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
    // PostgreSQL RLS silently returns 0 rows when unauthenticated or session expired;
    // verify an active session first so we return null ("unverified") instead of false 0s.
    const { data: sessionData, error: sessionErr } = await client.auth.getSession();
    if (sessionErr || !sessionData.session?.access_token) {
      return null;
    }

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

export {
  getCmsRealtimeStatus,
  subscribeCmsRealtimeStatus,
  subscribeCmsSingleRow,
  subscribeCmsRealtimeTableEvents,
  subscribeCmsTable,
  type CmsRealtimeConnectionState,
  type CmsLiveEntityCollection,
  type CmsRealtimeRowEvent,
} from './cmsSupabaseRealtime';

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
