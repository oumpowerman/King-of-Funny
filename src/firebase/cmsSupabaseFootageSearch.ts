import { getCmsSupabaseClient, isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  ComputedFootage,
  CooldownStatus,
  Footage,
  IngestionFlow,
} from '../types/footage.types';
import type {
  FootageActionFilter,
  FootageLibrarySortBy,
} from '../components/ui/SearchFilterBar';
import type { FootagePunchlineFilter, VaultPunchlineCounts } from '../components/footage/vault/vaultPunchlineFilter';
import type { FootageTagCountFilter, VaultTagCountSummary } from '../components/footage/vault/vaultTagCountFilter';
import type { VaultMetricsSummary } from '../components/footage/vault/vault.types';
import type { DateHierarchyFilterState } from '../utils/thaiDateHierarchy';
import { calculateDaysDiff, getReferenceTodayDate } from '../utils/cooldownCalculator';

export interface ServerFootageSearchParams {
  searchQuery: string;
  searchMatchedTagIds: string[];
  tagIds: string[];
  tagMatchMode: 'AND' | 'OR';
  groupTagIds: string[];
  stagingOnly: boolean;
  statusFilter: CooldownStatus | 'ALL';
  flowFilter: IngestionFlow | 'ALL';
  actionFilter: FootageActionFilter;
  ready5TagIds: string[];
  allNew5TagIds: string[];
  smartMixTagIds: string[];
  duplicateIds: string[];
  punchlineFilter: FootagePunchlineFilter;
  tagCountFilter: FootageTagCountFilter;
  dateHierarchyFilter: DateHierarchyFilterState;
  sortBy: FootageLibrarySortBy;
  page: number;
  pageSize: number;
}

export interface ServerFootageSearchResult {
  items: ComputedFootage[];
  totalCount: number;
  scopeMetrics: VaultMetricsSummary;
  punchlineCounts: VaultPunchlineCounts;
  tagCountSummary: VaultTagCountSummary;
}

interface RawServerFootageRow {
  data?: Footage;
  version?: number;
  updatedAt?: string;
  totalUsageCount?: number;
  usageLast30Days?: number;
  usageLast90Days?: number;
  daysSinceLastUsed?: number | null;
  lastUsedDate?: string | null;
  cooldownStatus?: CooldownStatus;
}

interface RawServerSearchRpcPayload {
  totalCount?: number;
  items?: RawServerFootageRow[];
  scopeMetrics?: VaultMetricsSummary;
  punchlineCounts?: VaultPunchlineCounts;
  tagCountSummary?: VaultTagCountSummary;
}

export type FootageServerSearchAvailability =
  | 'unknown'
  | 'ready'
  | 'migration_required'
  | 'unconfigured';

let cachedAvailability: FootageServerSearchAvailability = 'unknown';

function isSearchRpcMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string; hint?: string };
  const code = (e.code || '').toUpperCase();
  const combined = `${code} ${e.message || ''} ${e.details || ''} ${e.hint || ''}`.toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    code === '42P01' ||
    combined.includes('could not find the function') ||
    combined.includes('search_cms_footages_page') ||
    combined.includes('cms_footage_with_metrics')
  );
}

export function getFootageServerSearchAvailability(): FootageServerSearchAvailability {
  if (!isCmsSupabaseConfigured()) return 'unconfigured';
  return cachedAvailability;
}

export function resetFootageServerSearchAvailability(): void {
  cachedAvailability = 'unknown';
}

export async function probeFootageServerSearchReady(): Promise<boolean> {
  if (!isCmsSupabaseConfigured()) {
    cachedAvailability = 'unconfigured';
    return false;
  }
  const client = getCmsSupabaseClient();
  if (!client) {
    cachedAvailability = 'unconfigured';
    return false;
  }

  try {
    const { error } = await client.rpc('search_cms_footages_page', {
      p_search: '',
      p_page: 1,
      p_page_size: 1,
    });
    if (error) {
      if (isSearchRpcMissingError(error)) {
        cachedAvailability = 'migration_required';
      }
      return false;
    }
    cachedAvailability = 'ready';
    return true;
  } catch {
    return false;
  }
}

function hydrateServerRowToComputedFootage(
  row: RawServerFootageRow,
  localComputedMap: Record<string, ComputedFootage>
): ComputedFootage | null {
  const base = row.data;
  if (!base || !base.id) return null;

  const localComputed = localComputedMap[base.id];
  const todayStr = getReferenceTodayDate();
  const daysSinceCreated = Math.max(1, calculateDaysDiff(base.createdAt || todayStr, todayStr));

  const totalUsageCount =
    typeof row.totalUsageCount === 'number'
      ? row.totalUsageCount
      : localComputed?.totalUsageCount ?? 0;
  const usageLast30Days =
    typeof row.usageLast30Days === 'number'
      ? row.usageLast30Days
      : localComputed?.usageLast30Days ?? 0;
  const usageLast90Days =
    typeof row.usageLast90Days === 'number'
      ? row.usageLast90Days
      : localComputed?.usageLast90Days ?? 0;
  const daysSinceLastUsed =
    row.daysSinceLastUsed !== undefined
      ? row.daysSinceLastUsed
      : localComputed?.daysSinceLastUsed ?? null;
  const lastUsedDate =
    row.lastUsedDate !== undefined
      ? row.lastUsedDate
      : localComputed?.lastUsedDate ?? null;
  const cooldownStatus: CooldownStatus =
    row.cooldownStatus || localComputed?.cooldownStatus || 'NEW_UNTOUCHED';

  const averageDaysBetweenUses =
    totalUsageCount > 0
      ? Math.max(1, Math.round(daysSinceCreated / totalUsageCount))
      : null;

  const velocitySummaryText =
    totalUsageCount === 0
      ? `ใช้ทั้งหมด 0 ครั้ง (ฟุตใหม่แกะกล่อง | อยู่ในคลังมาแล้ว ${daysSinceCreated} วัน)`
      : `ใช้สะสม ${totalUsageCount} ครั้ง (ในรอบ 90 วันใช้ไป ${usageLast90Days} ครั้ง | พักมาแล้ว ${daysSinceLastUsed ?? 0} วัน)`;

  return {
    ...base,
    version: typeof row.version === 'number' ? row.version : base.version,
    updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : base.updatedAt,
    totalUsageCount,
    usageCount: totalUsageCount,
    usageLast30Days,
    usageLast90Days,
    daysSinceLastUsed,
    daysSinceLastUse: daysSinceLastUsed,
    daysSinceCreated,
    averageDaysBetweenUses,
    lastUsedDate,
    usageHistory: localComputed?.usageHistory || [],
    coUsedWithMap: localComputed?.coUsedWithMap || {},
    cooldownStatus,
    velocitySummaryText,
  };
}

export async function searchCmsFootagesPage(
  params: ServerFootageSearchParams,
  localComputedMap: Record<string, ComputedFootage>
): Promise<ServerFootageSearchResult | null> {
  if (!isCmsSupabaseConfigured()) {
    cachedAvailability = 'unconfigured';
    return null;
  }
  const client = getCmsSupabaseClient();
  if (!client) {
    cachedAvailability = 'unconfigured';
    return null;
  }

  const { data, error } = await client.rpc('search_cms_footages_page', {
    p_search: params.searchQuery.trim(),
    p_search_tag_ids:
      params.searchMatchedTagIds.length > 0 ? params.searchMatchedTagIds : null,
    p_tag_ids: params.tagIds.length > 0 ? params.tagIds : null,
    p_tag_match_mode: params.tagMatchMode,
    p_group_tag_ids: params.groupTagIds.length > 0 ? params.groupTagIds : null,
    p_staging_only: params.stagingOnly,
    p_status_filter: params.statusFilter,
    p_flow_filter: params.flowFilter,
    p_action_filter: params.actionFilter,
    p_ready5_tag_ids: params.ready5TagIds.length > 0 ? params.ready5TagIds : null,
    p_all_new5_tag_ids: params.allNew5TagIds.length > 0 ? params.allNew5TagIds : null,
    p_smart_mix_tag_ids: params.smartMixTagIds.length > 0 ? params.smartMixTagIds : null,
    p_duplicate_ids: params.duplicateIds.length > 0 ? params.duplicateIds : null,
    p_punchline_filter: params.punchlineFilter,
    p_tag_count_filter: params.tagCountFilter,
    p_year: params.dateHierarchyFilter.year,
    p_month: params.dateHierarchyFilter.month,
    p_day: params.dateHierarchyFilter.day,
    p_subfolder: params.dateHierarchyFilter.subfolder,
    p_sort_by: params.sortBy,
    p_page: params.page,
    p_page_size: params.pageSize,
  });

  if (error) {
    if (isSearchRpcMissingError(error)) {
      cachedAvailability = 'migration_required';
      return null;
    }
    throw new Error(`[Supabase search_cms_footages_page] ${error.message}`);
  }

  cachedAvailability = 'ready';
  const payload = (data || {}) as RawServerSearchRpcPayload;
  const rawItems = Array.isArray(payload.items) ? payload.items : [];

  const items: ComputedFootage[] = [];
  for (let i = 0; i < rawItems.length; i++) {
    const hydrated = hydrateServerRowToComputedFootage(rawItems[i], localComputedMap);
    if (hydrated) items.push(hydrated);
  }

  return {
    items,
    totalCount: typeof payload.totalCount === 'number' ? payload.totalCount : items.length,
    scopeMetrics: payload.scopeMetrics || {
      total: 0,
      usable: 0,
      newUntouched: 0,
      readyFresh: 0,
      inCooldown: 0,
    },
    punchlineCounts: payload.punchlineCounts || {
      all: 0,
      missing: 0,
      hasPunchline: 0,
    },
    tagCountSummary: payload.tagCountSummary || {
      all: 0,
      zero: 0,
      one: 0,
      two: 0,
      threePlus: 0,
    },
  };
}
