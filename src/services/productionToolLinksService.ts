import { getCmsSupabaseClient } from '../firebase/cmsSupabaseConfig';
import {
  DEFAULT_PRODUCTION_TOOL_LINKS,
  normalizeProductionToolUrl,
  PRODUCTION_TOOL_ORDER,
  type ProductionToolKey,
  type ProductionToolLinkRecord,
  type ProductionToolLinksMap,
} from '../types/productionTools.types';

const TOOL_LINKS_TABLE = 'cms_production_tool_links';
const UPSERT_TOOL_LINK_RPC = 'upsert_cms_production_tool_link';

interface SupabaseToolLinkRow {
  tool_key: string;
  label: string;
  url: string | null;
  version: number | null;
  updated_at: string | null;
  updated_by_name: string | null;
}

export interface ProductionToolLinksFetchResult {
  links: ProductionToolLinksMap;
  usingDedicatedTable: boolean;
  needsSqlMigration: boolean;
}

export interface SaveProductionToolLinkResult {
  record: ProductionToolLinkRecord;
  usingDedicatedTable: boolean;
  needsSqlMigration: boolean;
}

function isMissingTableOrRpcError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const errObj = error as {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  };
  const code = (errObj.code || '').trim();
  const combined = `${code} ${errObj.message || ''} ${errObj.details || ''} ${errObj.hint || ''}`.toLowerCase();
  return (
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST202' ||
    code === 'PGRST205' ||
    combined.includes('could not find the table') ||
    combined.includes('could not find the function') ||
    combined.includes('does not exist') ||
    combined.includes('schema cache')
  );
}

function isValidToolKey(value: string): value is ProductionToolKey {
  return value === 'VOICEOVER' || value === 'COVER' || value === 'INTRO';
}

export function mergeWithDefaultToolLinks(
  partial?: Partial<ProductionToolLinksMap> | null
): ProductionToolLinksMap {
  const result: ProductionToolLinksMap = {
    VOICEOVER: { ...DEFAULT_PRODUCTION_TOOL_LINKS.VOICEOVER },
    COVER: { ...DEFAULT_PRODUCTION_TOOL_LINKS.COVER },
    INTRO: { ...DEFAULT_PRODUCTION_TOOL_LINKS.INTRO },
  };

  if (!partial) return result;

  for (const key of PRODUCTION_TOOL_ORDER) {
    const incoming = partial[key];
    if (!incoming) continue;
    const urlCheck = normalizeProductionToolUrl(incoming.url);
    result[key] = {
      toolKey: key,
      label:
        (incoming.label || '').trim() ||
        DEFAULT_PRODUCTION_TOOL_LINKS[key].label,
      url: urlCheck.valid ? urlCheck.normalizedUrl : null,
      version:
        typeof incoming.version === 'number' && incoming.version >= 1
          ? incoming.version
          : 1,
      updatedAt: incoming.updatedAt,
      updatedByName: incoming.updatedByName ?? null,
    };
  }

  return result;
}

/**
 * Fetches team-shared production tool links from Supabase `cms_production_tool_links`.
 * Falls back cleanly to `settingsFallback` (from `cms_system_settings`) if the SQL table
 * has not been created yet so the feature works immediately without errors.
 */
export async function fetchProductionToolLinks(
  settingsFallback?: Partial<ProductionToolLinksMap> | null
): Promise<ProductionToolLinksFetchResult> {
  const fallbackLinks = mergeWithDefaultToolLinks(settingsFallback);
  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      links: fallbackLinks,
      usingDedicatedTable: false,
      needsSqlMigration: false,
    };
  }

  try {
    const { data, error } = await client
      .from(TOOL_LINKS_TABLE)
      .select('tool_key, label, url, version, updated_at, updated_by_name')
      .is('deleted_at', null)
      .limit(10);

    if (error) {
      if (isMissingTableOrRpcError(error)) {
        return {
          links: fallbackLinks,
          usingDedicatedTable: false,
          needsSqlMigration: true,
        };
      }
      throw new Error(error.message);
    }

    const merged = mergeWithDefaultToolLinks(settingsFallback);
    const rows = (data || []) as SupabaseToolLinkRow[];
    for (const row of rows) {
      if (!row || !isValidToolKey(row.tool_key)) continue;
      const urlCheck = normalizeProductionToolUrl(row.url);
      merged[row.tool_key] = {
        toolKey: row.tool_key,
        label:
          (row.label || '').trim() ||
          DEFAULT_PRODUCTION_TOOL_LINKS[row.tool_key].label,
        url: urlCheck.valid ? urlCheck.normalizedUrl : null,
        version:
          typeof row.version === 'number' && row.version >= 1 ? row.version : 1,
        updatedAt: row.updated_at || undefined,
        updatedByName: row.updated_by_name ?? null,
      };
    }

    return {
      links: merged,
      usingDedicatedTable: true,
      needsSqlMigration: false,
    };
  } catch (err) {
    console.warn('[ProductionToolLinks] fetch fallback:', err);
    return {
      links: fallbackLinks,
      usingDedicatedTable: false,
      needsSqlMigration: false,
    };
  }
}

/**
 * Atomically saves a single production tool link to Supabase `cms_production_tool_links`
 * via the optimistic-concurrency RPC (`upsert_cms_production_tool_link`).
 * If the dedicated table/RPC is not yet created, signals `needsSqlMigration: true` so the
 * caller can persist via `updateSettings({ productionToolLinks })` in `cms_system_settings`.
 */
export async function saveProductionToolLinkToSupabase(params: {
  toolKey: ProductionToolKey;
  url: string | null;
  label?: string;
  expectedVersion?: number;
  fallbackActorName?: string | null;
}): Promise<SaveProductionToolLinkResult> {
  const urlValidation = normalizeProductionToolUrl(params.url);
  if (!urlValidation.valid) {
    throw new Error(urlValidation.error || 'รูปแบบลิงก์ไม่ถูกต้อง');
  }

  const cleanLabel =
    (params.label || '').trim().slice(0, 48) ||
    DEFAULT_PRODUCTION_TOOL_LINKS[params.toolKey].label;

  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      record: {
        toolKey: params.toolKey,
        label: cleanLabel,
        url: urlValidation.normalizedUrl,
        version: (params.expectedVersion || 1) + 1,
        updatedAt: new Date().toISOString(),
        updatedByName: params.fallbackActorName ?? null,
      },
      usingDedicatedTable: false,
      needsSqlMigration: false,
    };
  }

  const { data, error } = await client.rpc(UPSERT_TOOL_LINK_RPC, {
    p_tool_key: params.toolKey,
    p_url: urlValidation.normalizedUrl,
    p_label: cleanLabel,
    p_expected_version: params.expectedVersion ?? null,
  });

  if (error) {
    if (isMissingTableOrRpcError(error)) {
      return {
        record: {
          toolKey: params.toolKey,
          label: cleanLabel,
          url: urlValidation.normalizedUrl,
          version: (params.expectedVersion || 1) + 1,
          updatedAt: new Date().toISOString(),
          updatedByName: params.fallbackActorName ?? null,
        },
        usingDedicatedTable: false,
        needsSqlMigration: true,
      };
    }

    const msg = error.message || 'บันทึกลิงก์ไม่สำเร็จ';
    if (error.code === '42702' || msg.toLowerCase().includes('ambiguous')) {
      const outdatedErr = new Error(
        'ฟังก์ชัน SQL บน Supabase ยังเป็นเวอร์ชันเก่า — กดปุ่ม "คัดลอก SQL" ด้านล่างแล้วนำไป Run ทับใน Supabase SQL Editor ได้เลยครับ'
      );
      outdatedErr.name = 'ProductionToolSqlOutdatedError';
      throw outdatedErr;
    }
    if (msg.includes('CONFLICT_VERSION') || error.code === '40001') {
      throw new Error(
        'ลิงก์นี้เพิ่งถูกเพื่อนร่วมทีมแก้ไขไปก่อนหน้า กรุณากดโหลดใหม่แล้วบันทึกอีกครั้ง'
      );
    }
    throw new Error(msg);
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | SupabaseToolLinkRow
    | undefined;

  return {
    record: {
      toolKey: params.toolKey,
      label: (row?.label || cleanLabel).trim(),
      url: urlValidation.normalizedUrl,
      version:
        typeof row?.version === 'number' && row.version >= 1
          ? row.version
          : (params.expectedVersion || 1) + 1,
      updatedAt: row?.updated_at || new Date().toISOString(),
      updatedByName: row?.updated_by_name ?? params.fallbackActorName ?? null,
    },
    usingDedicatedTable: true,
    needsSqlMigration: false,
  };
}

/**
 * Subscribes to live Supabase Realtime updates on `cms_production_tool_links`
 * so edits by one teammate immediately reflect on all other teammates' screens.
 */
export function subscribeProductionToolLinksRealtime(
  onChanged: () => void
): () => void {
  const client = getCmsSupabaseClient();
  if (!client) return () => {};

  const channel = client
    .channel(`rrl-production-tool-links-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: TOOL_LINKS_TABLE,
      },
      () => {
        onChanged();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
