import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Episode } from '../types/episode.types';
import {
  SupabaseConnectionConfig,
  SupabaseSyncProgress,
  SupabaseSyncReport,
  SupabaseSyncReportItem,
  SupabaseSyncRowState,
} from '../types/supabaseSync.types';
import {
  mapEpisodeToSupabasePayload,
  SupabasePayloadMapperContext,
} from '../utils/supabasePayloadMapper';
import {
  clearSupabaseRowDrafts,
  DEFAULT_SUPABASE_CONFIG,
  extractRowDraftOverride,
  getSafeKontentSupabaseHost,
  isKontentSupabaseEnvConfigured,
  loadSupabaseConfig,
  loadSupabaseRowDrafts,
  loadSupabaseRowDraftsAsync,
  normalizeSupabaseConfig,
  persistSupabaseConfigBase,
  saveSupabaseRowDrafts,
} from './supabaseConfigStore';
import {
  executeFetchRecentContents,
  executeFullVerifyContentsCheck,
  executeSmartDeltaContentsCheck,
  FullVerifyDedupResult,
  SmartDeltaDedupResult,
} from './supabaseDedupService';
import {
  notifySupabaseSyncEnd,
  notifySupabaseSyncStart,
  verifySupabaseLiveHealth,
} from './supabaseStatusMonitor';

export type { FullVerifyDedupResult, SmartDeltaDedupResult };
export {
  clearSupabaseRowDrafts,
  DEFAULT_SUPABASE_CONFIG,
  extractRowDraftOverride,
  getSafeKontentSupabaseHost,
  isKontentSupabaseEnvConfigured,
  loadSupabaseConfig,
  loadSupabaseRowDrafts,
  loadSupabaseRowDraftsAsync,
  normalizeSupabaseConfig,
  saveSupabaseRowDrafts,
};

const BATCH_INSERT_SIZE = 50;
const UPDATE_CONCURRENCY = 5;

/**
 * Splits an array into chunks of a specified size
 */
function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Persists Supabase configuration to localStorage and active Cloud settings store
 */
export function saveSupabaseConfig(
  config: SupabaseConnectionConfig,
  syncToCloud = true
): void {
  persistSupabaseConfigBase(config, syncToCloud);
  if (syncToCloud) {
    void verifySupabaseLiveHealth();
  }
}

const supabaseClientCache = new Map<string, SupabaseClient>();

/**
 * Instantiates or reuses a cached typed Supabase client per URL + anon key
 */
export function createSupabaseClient(
  config: SupabaseConnectionConfig
): SupabaseClient | null {
  const url = (config.url || '').trim().replace(/\/+$/, '');
  const anonKey = (config.anonKey || '').trim();
  if (!url || !anonKey) {
    return null;
  }

  const cacheKey = `${url}::${anonKey}`;
  const existing = supabaseClientCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  try {
    const client = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'rrl-kontent-supabase-auth-v1',
      },
    });
    supabaseClientCache.set(cacheKey, client);
    return client;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
}

/**
 * Tests connection to Supabase and verifies access to `contents` and `channels`
 */
export async function testSupabaseConnection(
  config: SupabaseConnectionConfig
): Promise<{
  success: boolean;
  message: string;
  detectedChannels?: Array<{ id: string; name: string }>;
}> {
  const client = createSupabaseClient(config);
  if (!client) {
    return {
      success: false,
      message: 'กรุณากรอก Supabase URL และ Key ให้ครบถ้วน',
    };
  }

  notifySupabaseSyncStart('กำลังทดสอบการเชื่อมต่อ Kontent OS...');
  try {
    // 1. Test query on `contents` table
    const { error: contentsErr } = await client
      .from('contents')
      .select('id')
      .limit(1);

    if (contentsErr) {
      const msg = `เชื่อมต่อไม่สำเร็จกับตาราง contents: ${contentsErr.message}`;
      notifySupabaseSyncEnd(false, msg);
      return {
        success: false,
        message: msg,
      };
    }

    // 2. Try to fetch available channels from `channels` table (if accessible)
    let detectedChannels: Array<{ id: string; name: string }> | undefined;
    try {
      const { data: channelsData, error: channelsErr } = await client
        .from('channels')
        .select('id, name')
        .limit(50);

      if (!channelsErr && Array.isArray(channelsData) && channelsData.length > 0) {
        detectedChannels = channelsData.map((c: any) => ({
          id: String(c.id),
          name: String(c.name || c.title || c.id),
        }));
      }
    } catch {
      // Channels query is optional if RLS prevents reading channels
    }

    const okMsg =
      'เชื่อมต่อกับฐานข้อมูล Supabase สำเร็จ พร้อมเข้าถึงตาราง contents';
    notifySupabaseSyncEnd(true, okMsg);
    return {
      success: true,
      message: okMsg,
      detectedChannels,
    };
  } catch (err: any) {
    const errMsg = `เกิดข้อผิดพลาดในการเชื่อมต่อ: ${err.message || String(err)}`;
    notifySupabaseSyncEnd(false, errMsg);
    return {
      success: false,
      message: errMsg,
    };
  }
}

/**
 * Smart Incremental + Delta Sync Dedup Check (delegated to supabaseDedupService)
 */
export async function fetchSmartDeltaContentsForEpisodes(
  config: SupabaseConnectionConfig,
  episodes: Episode[],
  sinceIso?: string,
  onProgress?: (info: {
    completedChunks: number;
    totalChunks: number;
    label: string;
  }) => void
): Promise<SmartDeltaDedupResult> {
  notifySupabaseSyncStart('กำลังเช็คคลิปใหม่และดึงข้อมูล Delta...');
  try {
    const res = await executeSmartDeltaContentsCheck(
      createSupabaseClient(config),
      episodes,
      sinceIso,
      onProgress
    );
    notifySupabaseSyncEnd(true, 'เช็คคลิปใหม่และซิงก์ข้อมูลล่าสุดเรียบร้อย');
    return res;
  } catch (err: any) {
    notifySupabaseSyncEnd(false, err?.message);
    throw err;
  }
}

/**
 * Full Re-Verify Dedup Check (delegated to supabaseDedupService)
 */
export async function fetchFullVerifyContentsForEpisodes(
  config: SupabaseConnectionConfig,
  episodes: Episode[],
  onProgress?: (info: {
    completedChunks: number;
    totalChunks: number;
    label: string;
  }) => void
): Promise<FullVerifyDedupResult> {
  notifySupabaseSyncStart('กำลังสแกนทวนสอบข้อมูลทั้งฐานข้อมูล...');
  try {
    const res = await executeFullVerifyContentsCheck(
      createSupabaseClient(config),
      episodes,
      onProgress
    );
    notifySupabaseSyncEnd(
      res.verificationSucceeded,
      res.verificationSucceeded
        ? 'ทวนสอบฐานข้อมูล Kontent OS เรียบร้อย'
        : 'การเชื่อมต่อขัดข้องบางส่วนขณะทวนสอบ'
    );
    return res;
  } catch (err: any) {
    notifySupabaseSyncEnd(false, err?.message);
    throw err;
  }
}

/**
 * Legacy-compatible full fetch wrapper
 */
export async function fetchExistingContentsForEpisodes(
  config: SupabaseConnectionConfig,
  episodes: Episode[],
  _channelId?: string,
  onProgress?: (info: {
    completedChunks: number;
    totalChunks: number;
    label: string;
  }) => void
): Promise<any[]> {
  const res = await fetchFullVerifyContentsForEpisodes(
    config,
    episodes,
    onProgress
  );
  return res.records;
}

/**
 * Legacy helper for fetching recent contents
 */
export async function fetchExistingContents(
  config: SupabaseConnectionConfig,
  channelId?: string
): Promise<any[]> {
  return executeFetchRecentContents(
    createSupabaseClient(config),
    config,
    channelId
  );
}

/**
 * Executes high-speed enterprise batch synchronization to Supabase
 * - Groups NEW records into chunks of 50 for fast `.insert(batch)` execution
 * - Automatically falls back to row-by-row insert if a batch encounters a database constraint error
 * - Processes DUPLICATE (UPDATE) records in concurrent batches
 */
export async function batchSyncToSupabase(
  config: SupabaseConnectionConfig,
  rows: SupabaseSyncRowState[],
  onProgress?: (progress: SupabaseSyncProgress) => void,
  mapperContext?: SupabasePayloadMapperContext
): Promise<SupabaseSyncReport> {
  const client = createSupabaseClient(config);
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }

  const selectedRows = rows.filter((r) => r.isSelected);
  const total = selectedRows.length;
  const reportItems: SupabaseSyncReportItem[] = [];

  let insertedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  let completedItems = 0;

  const newRows = selectedRows.filter((r) => r.matchStatus === 'NEW');
  const duplicateSkipRows = selectedRows.filter(
    (r) =>
      (r.matchStatus === 'DUPLICATE' || r.matchStatus === 'SENT') &&
      r.upsertMode === 'SKIP'
  );
  const duplicateUpdateRows = selectedRows.filter(
    (r) =>
      (r.matchStatus === 'DUPLICATE' || r.matchStatus === 'SENT') &&
      r.upsertMode === 'UPDATE'
  );

  notifySupabaseSyncStart(
    `กำลังส่งออกข้อมูลสู่ Kontent OS (${total} รายการ)...`
  );
  onProgress?.({
    phase: 'SYNCING',
    phaseLabel: `กำลังเตรียมส่งข้อมูลแบบ Batch สู่ Kontent OS (${total} รายการ)...`,
    completedItems: 0,
    totalItems: total,
    percent: 0,
  });

  // 1. Handle skipped duplicate/sent rows immediately
  for (const skipRow of duplicateSkipRows) {
    skippedCount++;
    completedItems++;
    reportItems.push({
      id: skipRow.existingRecordId,
      episodeId: skipRow.episode.id,
      title: skipRow.episode.title,
      action: 'SKIPPED',
    });
  }

  // 2. High-Speed Chunked Batch Insert for NEW rows
  if (newRows.length > 0) {
    const insertChunks = chunkArray(newRows, BATCH_INSERT_SIZE);

    for (let cIdx = 0; cIdx < insertChunks.length; cIdx++) {
      const chunk = insertChunks[cIdx];
      const payloads = chunk.map((row) =>
        mapEpisodeToSupabasePayload(row, config, mapperContext)
      );

      onProgress?.({
        phase: 'SYNCING',
        phaseLabel: `กำลังส่งข้อมูลใหม่แบบ Batch ชุดที่ ${cIdx + 1}/${insertChunks.length} (${chunk.length} รายการ)...`,
        completedItems,
        totalItems: total,
        percent: total > 0 ? Math.round((completedItems / total) * 100) : 0,
        currentTitle: `${chunk[0].episode.title}${
          chunk.length > 1 ? ` และอีก ${chunk.length - 1} รายการ` : ''
        }`,
      });

      try {
        const { data: insertedData, error: batchInsertErr } = await client
          .from('contents')
          .insert(payloads)
          .select('id, title');

        if (!batchInsertErr && Array.isArray(insertedData)) {
          // Entire batch succeeded in 1 round-trip!
          chunk.forEach((row, idx) => {
            insertedCount++;
            completedItems++;
            reportItems.push({
              id: insertedData[idx]?.id,
              episodeId: row.episode.id,
              channelId: payloads[idx]?.channel_id || row.channelId || '',
              status: payloads[idx]?.status || row.status,
              title: row.episode.title,
              action: 'INSERTED',
            });
          });
        } else {
          // Auto-Fallback: Retry this chunk row-by-row so valid rows still succeed
          for (let rIdx = 0; rIdx < chunk.length; rIdx++) {
            const singleRow = chunk[rIdx];
            const singlePayload = payloads[rIdx];
            try {
              const { data: singleData, error: singleErr } = await client
                .from('contents')
                .insert(singlePayload)
                .select('id')
                .single();

              if (singleErr) {
                failedCount++;
                reportItems.push({
                  episodeId: singleRow.episode.id,
                  title: singleRow.episode.title,
                  action: 'FAILED',
                  error: singleErr.message,
                });
              } else {
                insertedCount++;
                reportItems.push({
                  id: singleData?.id,
                  episodeId: singleRow.episode.id,
                  channelId: singlePayload.channel_id || singleRow.channelId || '',
                  status: singlePayload.status || singleRow.status,
                  title: singleRow.episode.title,
                  action: 'INSERTED',
                });
              }
            } catch (rowErr: any) {
              failedCount++;
              reportItems.push({
                episodeId: singleRow.episode.id,
                title: singleRow.episode.title,
                action: 'FAILED',
                error: rowErr.message || 'Insert failed',
              });
            }
            completedItems++;
          }
        }
      } catch (chunkErr: any) {
        // Network error on chunk
        chunk.forEach((row) => {
          failedCount++;
          completedItems++;
          reportItems.push({
            episodeId: row.episode.id,
            title: row.episode.title,
            action: 'FAILED',
            error: chunkErr.message || 'Network batch error',
          });
        });
      }

      // Brief yield for smooth UI progress bar animation
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
  }

  // 3. Concurrent Batched Updates for DUPLICATE/SENT rows set to UPDATE
  if (duplicateUpdateRows.length > 0) {
    const updateChunks = chunkArray(duplicateUpdateRows, UPDATE_CONCURRENCY);

    for (let uIdx = 0; uIdx < updateChunks.length; uIdx++) {
      const chunk = updateChunks[uIdx];

      onProgress?.({
        phase: 'SYNCING',
        phaseLabel: `กำลังอัปเดตข้อมูลเดิม ชุดที่ ${uIdx + 1}/${updateChunks.length}...`,
        completedItems,
        totalItems: total,
        percent: total > 0 ? Math.round((completedItems / total) * 100) : 0,
        currentTitle: chunk[0].episode.title,
      });

      await Promise.all(
        chunk.map(async (row) => {
          if (!row.existingRecordId) {
            skippedCount++;
            completedItems++;
            reportItems.push({
              episodeId: row.episode.id,
              title: row.episode.title,
              action: 'SKIPPED',
            });
            return;
          }

          const payload = mapEpisodeToSupabasePayload(
            row,
            config,
            mapperContext
          );

          try {
            const { error: updateErr } = await client
              .from('contents')
              .update({
                title: payload.title,
                status: payload.status,
                category: payload.category,
                pillar: payload.pillar,
                tags: payload.tags,
                target_platform: payload.target_platform,
                published_links: payload.published_links,
                assets: payload.assets,
                remark: payload.remark,
                updated_at: new Date().toISOString(),
                ...(payload.description !== null
                  ? { description: payload.description }
                  : {}),
                ...(payload.channel_id ? { channel_id: payload.channel_id } : {}),
              })
              .eq('id', row.existingRecordId);

            if (updateErr) {
              failedCount++;
              reportItems.push({
                id: row.existingRecordId,
                episodeId: row.episode.id,
                title: row.episode.title,
                action: 'FAILED',
                error: updateErr.message,
              });
            } else {
              updatedCount++;
              reportItems.push({
                id: row.existingRecordId,
                episodeId: row.episode.id,
                channelId: payload.channel_id || row.channelId || '',
                status: payload.status || row.status,
                title: row.episode.title,
                action: 'UPDATED',
              });
            }
          } catch (err: any) {
            failedCount++;
            reportItems.push({
              id: row.existingRecordId,
              episodeId: row.episode.id,
              title: row.episode.title,
              action: 'FAILED',
              error: err.message || 'Update network error',
            });
          } finally {
            completedItems++;
          }
        })
      );
    }
  }

  notifySupabaseSyncEnd(
    failedCount === 0 || insertedCount + updatedCount > 0,
    failedCount === 0
      ? `ส่งออกสำเร็จ (${insertedCount + updatedCount} รายการ)`
      : `ส่งออกเสร็จสิ้น (พบข้อผิดพลาด ${failedCount} รายการ)`
  );

  onProgress?.({
    phase: 'DONE',
    phaseLabel: 'ซิงก์ข้อมูลแบบ Batch เสร็จสมบูรณ์!',
    completedItems: total,
    totalItems: total,
    percent: 100,
  });

  return {
    totalProcessed: total,
    insertedCount,
    updatedCount,
    skippedCount,
    failedCount,
    items: reportItems,
    timestamp: Date.now(),
    channelId: config.targetChannelId,
  };
}
