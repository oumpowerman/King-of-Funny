import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './config';
import { safeLocalStorageSet } from '../services/idbStorageService';

export interface CmsSupabaseDbConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
  updatedAt?: string;
}

const CMS_SUPABASE_DB_STORAGE_KEY = 'riangrueanglan_cms_supabase_db_config_v1';
const FIRESTORE_BOOTSTRAP_DOC_ID = 'cms_supabase_db_config';

export const DEFAULT_CMS_SUPABASE_DB_CONFIG: CmsSupabaseDbConfig = {
  url: (import.meta.env.VITE_CMS_SUPABASE_URL as string) || '',
  anonKey: (import.meta.env.VITE_CMS_SUPABASE_ANON_KEY as string) || '',
  enabled: true,
};

const cmsClientCache = new Map<string, SupabaseClient>();
let bootstrapAttempted = false;

const configListeners = new Set<(config: CmsSupabaseDbConfig) => void>();

export function loadCmsSupabaseDbConfig(): CmsSupabaseDbConfig {
  try {
    const raw = localStorage.getItem(CMS_SUPABASE_DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CmsSupabaseDbConfig>;
      return {
        url: (parsed.url || DEFAULT_CMS_SUPABASE_DB_CONFIG.url).trim(),
        anonKey: (parsed.anonKey || DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey).trim(),
        enabled: parsed.enabled !== undefined ? Boolean(parsed.enabled) : true,
        updatedAt: parsed.updatedAt,
      };
    }
  } catch (err) {
    console.warn('Failed to load CMS Supabase DB config:', err);
  }
  return DEFAULT_CMS_SUPABASE_DB_CONFIG;
}

export function saveCmsSupabaseDbConfig(
  config: CmsSupabaseDbConfig,
  syncToCloudBootstrap = true
): CmsSupabaseDbConfig {
  const normalized: CmsSupabaseDbConfig = {
    url: (config.url || '').trim().replace(/\/+$/, ''),
    anonKey: (config.anonKey || '').trim(),
    enabled: config.enabled !== undefined ? Boolean(config.enabled) : true,
    updatedAt: new Date().toISOString(),
  };
  safeLocalStorageSet(CMS_SUPABASE_DB_STORAGE_KEY, JSON.stringify(normalized));
  configListeners.forEach((fn) => {
    try {
      fn(normalized);
    } catch (e) {
      console.warn('CMS Supabase config listener error:', e);
    }
  });

  // Also store in Firestore bootstrap document so other browsers/devices can auto-discover it
  if (syncToCloudBootstrap && isCmsSupabaseConfigured(normalized)) {
    void setDoc(
      doc(db, 'system_settings', FIRESTORE_BOOTSTRAP_DOC_ID),
      normalized,
      { merge: true }
    ).catch(() => {});
  }

  return normalized;
}

/**
 * If this browser does not have a Supabase CMS config in localStorage yet,
 * attempts a single 1-read lookup from Firestore `system_settings/cms_supabase_db_config`
 * so peer devices automatically connect without re-typing the API key.
 */
export async function bootstrapCmsSupabaseConfigFromCloud(): Promise<CmsSupabaseDbConfig | null> {
  if (bootstrapAttempted) return null;
  bootstrapAttempted = true;

  const current = loadCmsSupabaseDbConfig();
  if (isCmsSupabaseConfigured(current)) {
    return current;
  }

  try {
    const snap = await getDoc(doc(db, 'system_settings', FIRESTORE_BOOTSTRAP_DOC_ID));
    if (snap.exists()) {
      const remote = snap.data() as Partial<CmsSupabaseDbConfig>;
      if (remote && remote.url && remote.anonKey) {
        return saveCmsSupabaseDbConfig(
          {
            url: remote.url,
            anonKey: remote.anonKey,
            enabled: remote.enabled !== undefined ? Boolean(remote.enabled) : true,
          },
          false
        );
      }
    }
  } catch {
    // Ignore if Firestore read quota is currently exhausted
  }
  return null;
}

export function subscribeCmsSupabaseDbConfig(
  listener: (config: CmsSupabaseDbConfig) => void
): () => void {
  configListeners.add(listener);
  listener(loadCmsSupabaseDbConfig());
  return () => {
    configListeners.delete(listener);
  };
}

export function isCmsSupabaseConfigured(
  config: CmsSupabaseDbConfig = loadCmsSupabaseDbConfig()
): boolean {
  return Boolean(
    config.enabled &&
      config.url &&
      /^https?:\/\/.+/i.test(config.url) &&
      config.anonKey &&
      config.anonKey.length > 15
  );
}

export function getCmsSupabaseClient(
  overrideConfig?: CmsSupabaseDbConfig
): SupabaseClient | null {
  const cfg = overrideConfig || loadCmsSupabaseDbConfig();
  if (!isCmsSupabaseConfigured(cfg)) return null;

  const url = cfg.url.trim().replace(/\/+$/, '');
  const anonKey = cfg.anonKey.trim();
  const key = `${url}::${anonKey}`;
  const cached = cmsClientCache.get(key);
  if (cached) {
    return cached;
  }

  const client = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'rrl-cms-supabase-auth-v1',
    },
  });

  cmsClientCache.set(key, client);
  return client;
}

/**
 * Complete SQL Setup Script for creating the 7 CMS tables, B-Tree indexes on updated_at,
 * permissive anon/authenticated RLS policies, and enabling Realtime on cms_system_settings.
 */
export const CMS_SUPABASE_SQL_SCHEMA = `-- ============================================================================
-- เรียงเรื่องลั่น CMS — สคริปต์สร้างตารางฐานข้อมูลหลักบน Supabase (PostgreSQL)
-- วิธีใช้: คัดลอกโค้ดทั้งหมดนี้ไปวางในเมนู SQL Editor ของ Supabase แล้วกดปุ่ม Run
-- ============================================================================

-- 1. ตารางฟุตเทจ (cms_footages)
CREATE TABLE IF NOT EXISTS public.cms_footages (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_footages_updated_at ON public.cms_footages (updated_at);

-- 2. ตารางตอน 5 อันดับ (cms_episodes)
CREATE TABLE IF NOT EXISTS public.cms_episodes (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_episodes_updated_at ON public.cms_episodes (updated_at);

-- 3. ตารางคลิปต้นฉบับ 1:N (cms_sources)
CREATE TABLE IF NOT EXISTS public.cms_sources (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_sources_updated_at ON public.cms_sources (updated_at);

-- 4. ตารางหมวดหมู่ / แท็ก 3 ชั้น (cms_categories)
CREATE TABLE IF NOT EXISTS public.cms_categories (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_categories_updated_at ON public.cms_categories (updated_at);

-- 5. ตารางกลุ่มหมวดหมู่ (cms_category_groups)
CREATE TABLE IF NOT EXISTS public.cms_category_groups (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_category_groups_updated_at ON public.cms_category_groups (updated_at);

-- 6. ตารางตั้งค่าระบบและสัญญาณซิงก์เรียลไทม์ (cms_system_settings)
CREATE TABLE IF NOT EXISTS public.cms_system_settings (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);

-- 7. ตารางประวัติการซิงก์โฟลเดอร์ Google Drive (cms_drive_sync_records)
CREATE TABLE IF NOT EXISTS public.cms_drive_sync_records (
  id TEXT PRIMARY KEY,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  data JSONB NOT NULL
);

-- ============================================================================
-- เปิดสิทธิ์การเข้าถึง (RLS Policies) สำหรับทีมงานผ่าน API Key ของโปรเจกต์
-- ============================================================================
ALTER TABLE public.cms_footages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_category_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_drive_sync_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_footages_all_access" ON public.cms_footages;
CREATE POLICY "cms_footages_all_access" ON public.cms_footages FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_episodes_all_access" ON public.cms_episodes;
CREATE POLICY "cms_episodes_all_access" ON public.cms_episodes FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_sources_all_access" ON public.cms_sources;
CREATE POLICY "cms_sources_all_access" ON public.cms_sources FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_categories_all_access" ON public.cms_categories;
CREATE POLICY "cms_categories_all_access" ON public.cms_categories FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_category_groups_all_access" ON public.cms_category_groups;
CREATE POLICY "cms_category_groups_all_access" ON public.cms_category_groups FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_system_settings_all_access" ON public.cms_system_settings;
CREATE POLICY "cms_system_settings_all_access" ON public.cms_system_settings FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "cms_drive_sync_records_all_access" ON public.cms_drive_sync_records;
CREATE POLICY "cms_drive_sync_records_all_access" ON public.cms_drive_sync_records FOR ALL USING (true) WITH CHECK (true);

-- ============================================================================
-- เปิดใช้งาน Realtime บนตารางสัญญาณซิงก์และตารางข้อมูลหลักทั้งหมด (ซิงก์สดข้ามเครื่องทันที)
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'cms_system_settings',
    'cms_footages',
    'cms_episodes',
    'cms_sources',
    'cms_categories',
    'cms_category_groups'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;
`;
