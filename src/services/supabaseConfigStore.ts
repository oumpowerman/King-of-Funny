import {
  SupabaseConnectionConfig,
  SupabaseRowDraftOverride,
  SupabaseSyncRowState,
} from '../types/supabaseSync.types';
import { firestoreService } from '../firebase/firestoreService';
import { isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import {
  idbStorageService,
  safeLocalStorageRemove,
  safeLocalStorageSet,
} from './idbStorageService';

const STORAGE_KEY = 'riangrueanglan_supabase_config_v1';
const ROW_DRAFTS_STORAGE_KEY = 'riangrueanglan_supabase_row_drafts_v1';
const ROW_DRAFTS_IDB_KEY = 'supabase_row_drafts_v1';

function normalizeKontentUrl(raw: string | undefined): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

function normalizeKontentAnonKey(raw: string | undefined): string {
  return (raw || '').trim();
}

function hasValidKontentCreds(url: string, anonKey: string): boolean {
  return Boolean(
    url &&
      /^https?:\/\/.+/i.test(url) &&
      anonKey &&
      anonKey.length > 15
  );
}

export const DEFAULT_SUPABASE_CONFIG: SupabaseConnectionConfig = {
  url: normalizeKontentUrl(import.meta.env.VITE_SUPABASE_URL as string),
  anonKey: normalizeKontentAnonKey(import.meta.env.VITE_SUPABASE_ANON_KEY as string),
  targetChannelId: '',
  channels: [
    {
      id: '',
      name: 'เรียงเรื่องลั่น (ช่องหลัก)',
      isDefault: true,
    },
  ],
  defaultStatus: '01_IDEA/DRAFT_💡',
  defaultTargetPlatforms: ['YOUTUBE', 'FACEBOOK', 'TIKTOK', 'INSTAGRAM'],
  defaultIncludeAssets: true,
  defaultIncludePillar: false,
  defaultIncludeCategory: false,
  defaultDescriptionMode: 'AUTO',
  autoCheckOnModalOpen: false,
};

export function isKontentSupabaseEnvConfigured(): boolean {
  return hasValidKontentCreds(
    DEFAULT_SUPABASE_CONFIG.url,
    DEFAULT_SUPABASE_CONFIG.anonKey
  );
}

export function getSafeKontentSupabaseHost(
  config: SupabaseConnectionConfig = loadSupabaseConfig()
): string | null {
  const url = normalizeKontentUrl(config.url);
  if (!url) return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

/**
 * Normalizes a partial or raw Supabase config object.
 * Always prioritizes Vercel VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY when configured.
 */
export function normalizeSupabaseConfig(
  parsed: Partial<SupabaseConnectionConfig> | null | undefined
): SupabaseConnectionConfig {
  if (!parsed) return DEFAULT_SUPABASE_CONFIG;

  const status =
    parsed.defaultStatus === 'TODO' || !parsed.defaultStatus
      ? '01_IDEA/DRAFT_💡'
      : parsed.defaultStatus;

  let platforms = parsed.defaultTargetPlatforms;
  if (
    !Array.isArray(platforms) ||
    platforms.length === 0 ||
    platforms.includes('YOUTUBE_SHORTS') ||
    platforms.includes('FACEBOOK_REELS')
  ) {
    platforms = ['YOUTUBE', 'FACEBOOK', 'TIKTOK', 'INSTAGRAM'];
  }

  const envLocked = isKontentSupabaseEnvConfigured();
  const resolvedUrl = envLocked
    ? DEFAULT_SUPABASE_CONFIG.url
    : normalizeKontentUrl(parsed.url) || DEFAULT_SUPABASE_CONFIG.url;
  const resolvedAnonKey = envLocked
    ? DEFAULT_SUPABASE_CONFIG.anonKey
    : normalizeKontentAnonKey(parsed.anonKey) || DEFAULT_SUPABASE_CONFIG.anonKey;

  return {
    ...DEFAULT_SUPABASE_CONFIG,
    ...parsed,
    url: resolvedUrl,
    anonKey: resolvedAnonKey,
    defaultStatus: status,
    defaultTargetPlatforms: platforms,
    defaultIncludePillar: Boolean(parsed.defaultIncludePillar),
    defaultIncludeCategory: Boolean(parsed.defaultIncludeCategory),
    autoCheckOnModalOpen: Boolean(parsed.autoCheckOnModalOpen),
    lastDedupCheckedAt:
      typeof parsed.lastDedupCheckedAt === 'string' && parsed.lastDedupCheckedAt
        ? parsed.lastDedupCheckedAt
        : undefined,
    lastExportSyncedAt:
      typeof parsed.lastExportSyncedAt === 'string' && parsed.lastExportSyncedAt
        ? parsed.lastExportSyncedAt
        : undefined,
    channels:
      Array.isArray(parsed.channels) && parsed.channels.length > 0
        ? parsed.channels
        : DEFAULT_SUPABASE_CONFIG.channels,
  };
}

/**
 * Loads Supabase configuration from localStorage with strict Vercel ENV priority
 */
export function loadSupabaseConfig(): SupabaseConnectionConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConnectionConfig>;
      return normalizeSupabaseConfig(parsed);
    }
  } catch (err) {
    console.warn('Failed to parse Supabase config from localStorage:', err);
  }
  return DEFAULT_SUPABASE_CONFIG;
}

/**
 * Persists Supabase configuration to localStorage and active Cloud settings store
 */
export function persistSupabaseConfigBase(
  config: SupabaseConnectionConfig,
  syncToCloud = true
): SupabaseConnectionConfig {
  const normalized = normalizeSupabaseConfig(config);
  safeLocalStorageSet(STORAGE_KEY, JSON.stringify(normalized));

  if (
    syncToCloud &&
    (isCmsSupabaseConfigured() || !isKontentSupabaseEnvConfigured())
  ) {
    void firestoreService.saveSupabaseConfigToCloud(normalized);
  }
  return normalized;
}

/**
 * Loads per-row draft overrides synchronously from localStorage (fast initial hydration)
 */
export function loadSupabaseRowDrafts(): Record<string, SupabaseRowDraftOverride> {
  try {
    const raw = localStorage.getItem(ROW_DRAFTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as Record<string, SupabaseRowDraftOverride>;
      }
    }
  } catch (err) {
    console.warn('Failed to parse Supabase row drafts from localStorage:', err);
  }
  return {};
}

/**
 * Loads per-row draft overrides asynchronously from IndexedDB, falling back to localStorage.
 */
export async function loadSupabaseRowDraftsAsync(): Promise<
  Record<string, SupabaseRowDraftOverride>
> {
  try {
    const idbDrafts = await idbStorageService.getMeta<
      Record<string, SupabaseRowDraftOverride>
    >(ROW_DRAFTS_IDB_KEY);
    if (idbDrafts && typeof idbDrafts === 'object' && Object.keys(idbDrafts).length > 0) {
      return idbDrafts;
    }
  } catch (err) {
    console.warn('Failed to load Supabase row drafts from IndexedDB:', err);
  }
  return loadSupabaseRowDrafts();
}

/**
 * Saves per-row draft overrides safely to IndexedDB + localStorage and optionally to Cloud
 */
export function saveSupabaseRowDrafts(
  overrides: Record<string, SupabaseRowDraftOverride>,
  syncToCloud = true
): void {
  const serialized = JSON.stringify(overrides);
  if (serialized.length <= 2 * 1024 * 1024) {
    safeLocalStorageSet(ROW_DRAFTS_STORAGE_KEY, serialized);
  } else {
    safeLocalStorageRemove(ROW_DRAFTS_STORAGE_KEY);
  }
  void idbStorageService.setMeta(ROW_DRAFTS_IDB_KEY, overrides);

  if (
    syncToCloud &&
    (isCmsSupabaseConfigured() || !isKontentSupabaseEnvConfigured())
  ) {
    void firestoreService.saveSupabaseRowDraftsToCloud(overrides);
  }
}

/**
 * Clears all saved per-row draft overrides in localStorage, IndexedDB, and Cloud
 */
export function clearSupabaseRowDrafts(syncToCloud = true): void {
  safeLocalStorageRemove(ROW_DRAFTS_STORAGE_KEY);
  void idbStorageService.setMeta(ROW_DRAFTS_IDB_KEY, {});

  if (
    syncToCloud &&
    (isCmsSupabaseConfigured() || !isKontentSupabaseEnvConfigured())
  ) {
    void firestoreService.saveSupabaseRowDraftsToCloud({});
  }
}

/**
 * Extracts ONLY the fields that actually differ from the default row state
 * so per-row overrides stay compact for Cloud sync.
 */
export function extractRowDraftOverride(
  row: SupabaseSyncRowState,
  config: SupabaseConnectionConfig
): SupabaseRowDraftOverride | null {
  const defaultChannelId = config.targetChannelId || '';
  const defaultStatus = config.defaultStatus || '01_IDEA/DRAFT_💡';
  const defaultPlatforms =
    config.defaultTargetPlatforms && config.defaultTargetPlatforms.length > 0
      ? config.defaultTargetPlatforms
      : ['YOUTUBE', 'FACEBOOK', 'TIKTOK', 'INSTAGRAM'];
  const defaultIncludeAssets = config.defaultIncludeAssets;
  const defaultIncludePillar = Boolean(config.defaultIncludePillar);
  const defaultIncludeCategory = Boolean(config.defaultIncludeCategory);

  const platformsChanged =
    row.targetPlatforms.length !== defaultPlatforms.length ||
    row.targetPlatforms.some((p) => !defaultPlatforms.includes(p));

  const override: SupabaseRowDraftOverride = {};
  let hasDiff = false;

  if (row.channelId !== defaultChannelId) {
    override.channelId = row.channelId;
    hasDiff = true;
  }
  if (row.status !== defaultStatus) {
    override.status = row.status;
    hasDiff = true;
  }
  if (platformsChanged) {
    override.targetPlatforms = row.targetPlatforms;
    hasDiff = true;
  }
  if (row.includeAssets !== defaultIncludeAssets) {
    override.includeAssets = row.includeAssets;
    hasDiff = true;
  }
  if (row.includePillar !== defaultIncludePillar) {
    override.includePillar = row.includePillar;
    hasDiff = true;
  }
  if (row.includeCategory !== defaultIncludeCategory) {
    override.includeCategory = row.includeCategory;
    hasDiff = true;
  }
  if (row.description && row.description.trim()) {
    override.description = row.description;
    hasDiff = true;
  }
  if (row.upsertMode !== 'SKIP') {
    override.upsertMode = row.upsertMode;
    hasDiff = true;
  }

  return hasDiff ? override : null;
}
