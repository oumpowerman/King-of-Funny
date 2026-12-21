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

function normalizeCmsUrl(raw: string | undefined): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

function normalizeCmsAnonKey(raw: string | undefined): string {
  return (raw || '').trim();
}

function hasValidCmsCreds(url: string, anonKey: string): boolean {
  return Boolean(
    url &&
      /^https?:\/\/.+/i.test(url) &&
      anonKey &&
      anonKey.length > 15
  );
}

export const DEFAULT_CMS_SUPABASE_DB_CONFIG: CmsSupabaseDbConfig = {
  url: normalizeCmsUrl(import.meta.env.VITE_CMS_SUPABASE_URL as string),
  anonKey: normalizeCmsAnonKey(import.meta.env.VITE_CMS_SUPABASE_ANON_KEY as string),
  enabled: true,
};

export function isCmsSupabaseEnvConfigured(): boolean {
  return hasValidCmsCreds(
    DEFAULT_CMS_SUPABASE_DB_CONFIG.url,
    DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey
  );
}

export function getSafeCmsSupabaseHost(
  config: CmsSupabaseDbConfig = loadCmsSupabaseDbConfig()
): string | null {
  const url = normalizeCmsUrl(config.url);
  if (!url) return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

const cmsClientCache = new Map<string, SupabaseClient>();
let bootstrapAttempted = false;

const configListeners = new Set<(config: CmsSupabaseDbConfig) => void>();

export function loadCmsSupabaseDbConfig(): CmsSupabaseDbConfig {
  // Always prioritize Vercel / build-time VITE_CMS_SUPABASE_* ENV over localStorage
  if (isCmsSupabaseEnvConfigured()) {
    return {
      url: DEFAULT_CMS_SUPABASE_DB_CONFIG.url,
      anonKey: DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey,
      enabled: true,
    };
  }

  try {
    const raw = localStorage.getItem(CMS_SUPABASE_DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CmsSupabaseDbConfig>;
      return {
        url: normalizeCmsUrl(parsed.url || DEFAULT_CMS_SUPABASE_DB_CONFIG.url),
        anonKey: normalizeCmsAnonKey(
          parsed.anonKey || DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey
        ),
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
  // When Vercel ENV is configured, lock credentials & active state to ENV and never touch Firestore
  if (isCmsSupabaseEnvConfigured()) {
    const lockedEnvConfig: CmsSupabaseDbConfig = {
      url: DEFAULT_CMS_SUPABASE_DB_CONFIG.url,
      anonKey: DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey,
      enabled: true,
      updatedAt: new Date().toISOString(),
    };
    configListeners.forEach((fn) => {
      try {
        fn(lockedEnvConfig);
      } catch (e) {
        console.warn('CMS Supabase config listener error:', e);
      }
    });
    return lockedEnvConfig;
  }

  const normalized: CmsSupabaseDbConfig = {
    url: normalizeCmsUrl(config.url),
    anonKey: normalizeCmsAnonKey(config.anonKey),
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

  // Also store in Firestore bootstrap document only when ENV is not configured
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
 * If neither Vercel ENV nor localStorage provides Supabase CMS credentials yet,
 * attempts a single 1-read lookup from Firestore `system_settings/cms_supabase_db_config`.
 * Completely skipped when Vercel ENV is configured.
 */
export async function bootstrapCmsSupabaseConfigFromCloud(): Promise<CmsSupabaseDbConfig | null> {
  if (isCmsSupabaseEnvConfigured()) {
    bootstrapAttempted = true;
    return loadCmsSupabaseDbConfig();
  }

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
  if (isCmsSupabaseEnvConfigured()) {
    return true;
  }
  return Boolean(
    config.enabled &&
      hasValidCmsCreds(normalizeCmsUrl(config.url), normalizeCmsAnonKey(config.anonKey))
  );
}

export function getCmsSupabaseClient(
  overrideConfig?: CmsSupabaseDbConfig
): SupabaseClient | null {
  const cfg = overrideConfig || loadCmsSupabaseDbConfig();
  if (!overrideConfig && isCmsSupabaseEnvConfigured()) {
    const envUrl = DEFAULT_CMS_SUPABASE_DB_CONFIG.url;
    const envKey = DEFAULT_CMS_SUPABASE_DB_CONFIG.anonKey;
    const cacheKey = `${envUrl}::${envKey}`;
    const cached = cmsClientCache.get(cacheKey);
    if (cached) return cached;
    const client = createClient(envUrl, envKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'rrl-cms-supabase-auth-v1',
      },
    });
    cmsClientCache.set(cacheKey, client);
    return client;
  }

  if (!hasValidCmsCreds(normalizeCmsUrl(cfg.url), normalizeCmsAnonKey(cfg.anonKey)) || !cfg.enabled) {
    return null;
  }

  const url = normalizeCmsUrl(cfg.url);
  const anonKey = normalizeCmsAnonKey(cfg.anonKey);
  const key = `${url}::${anonKey}`;
  const cached = cmsClientCache.get(key);
  if (cached) {
    return cached;
  }

  const client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'rrl-cms-supabase-auth-v1',
    },
  });

  cmsClientCache.set(key, client);
  return client;
}

/**
 * Invite-Only Studio Login & Allowlist RLS SQL Script.
 */
export const STUDIO_AUTH_ALLOWLIST_SQL = `-- ============================================================================
-- เรียงเรื่องลั่น CMS — สคริปต์เปิดระบบ Login แบบ Invite-Only (Allowlist + RLS)
-- 1) ปิด "Allow new users to sign up" ใน Authentication -> Providers -> Email
-- 2) รันสคริปต์นี้ใน SQL Editor
-- 3) สร้างผู้ใช้แรกใน Authentication -> Users แล้วรันคำสั่ง Bootstrap Admin ด้านล่างสุด
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.cms_team_members (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE CHECK (char_length(TRIM(email)) BETWEEN 3 AND 254),
  display_name TEXT NOT NULL CHECK (char_length(TRIM(display_name)) BETWEEN 1 AND 120),
  role TEXT NOT NULL DEFAULT 'EDITOR' CHECK (role IN ('ADMIN', 'EDITOR')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_team_members_active_role
  ON public.cms_team_members (is_active, role, updated_at DESC)
  WHERE deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.is_approved_member()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cms_team_members m
    WHERE m.user_id = auth.uid() AND m.is_active = TRUE AND m.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_studio_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.cms_team_members m
    WHERE m.user_id = auth.uid() AND m.is_active = TRUE AND m.deleted_at IS NULL AND m.role = 'ADMIN'
  );
$$;

REVOKE ALL ON FUNCTION public.is_approved_member() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_studio_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_member() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_studio_admin() TO authenticated, service_role;

ALTER TABLE public.cms_team_members ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.cms_team_members FROM anon, authenticated;
GRANT SELECT ON TABLE public.cms_team_members TO authenticated;

DROP POLICY IF EXISTS "cms_team_members_select_self_or_admin" ON public.cms_team_members;
CREATE POLICY "cms_team_members_select_self_or_admin"
  ON public.cms_team_members FOR SELECT TO authenticated
  USING (deleted_at IS NULL AND (user_id = auth.uid() OR public.is_studio_admin()));

-- ล็อกสิทธิ์ตาราง CMS หลักทั้ง 7 ตารางเฉพาะสมาชิกที่ล็อกอินและผ่าน Allowlist
DROP POLICY IF EXISTS "cms_footages_all_access" ON public.cms_footages;
DROP POLICY IF EXISTS "cms_footages_approved_member_access" ON public.cms_footages;
CREATE POLICY "cms_footages_approved_member_access" ON public.cms_footages FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_episodes_all_access" ON public.cms_episodes;
DROP POLICY IF EXISTS "cms_episodes_approved_member_access" ON public.cms_episodes;
CREATE POLICY "cms_episodes_approved_member_access" ON public.cms_episodes FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_sources_all_access" ON public.cms_sources;
DROP POLICY IF EXISTS "cms_sources_approved_member_access" ON public.cms_sources;
CREATE POLICY "cms_sources_approved_member_access" ON public.cms_sources FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_categories_all_access" ON public.cms_categories;
DROP POLICY IF EXISTS "cms_categories_approved_member_access" ON public.cms_categories;
CREATE POLICY "cms_categories_approved_member_access" ON public.cms_categories FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_category_groups_all_access" ON public.cms_category_groups;
DROP POLICY IF EXISTS "cms_category_groups_approved_member_access" ON public.cms_category_groups;
CREATE POLICY "cms_category_groups_approved_member_access" ON public.cms_category_groups FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_system_settings_all_access" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_select" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_write" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_update" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_admin_delete" ON public.cms_system_settings;
CREATE POLICY "cms_system_settings_approved_member_select" ON public.cms_system_settings FOR SELECT TO authenticated
  USING (public.is_approved_member() AND id <> 'google_drive_oauth_vault');
CREATE POLICY "cms_system_settings_approved_member_write" ON public.cms_system_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_approved_member() AND id <> 'google_drive_oauth_vault');
CREATE POLICY "cms_system_settings_approved_member_update" ON public.cms_system_settings FOR UPDATE TO authenticated
  USING (public.is_approved_member() AND id <> 'google_drive_oauth_vault')
  WITH CHECK (public.is_approved_member() AND id <> 'google_drive_oauth_vault');
CREATE POLICY "cms_system_settings_admin_delete" ON public.cms_system_settings FOR DELETE TO authenticated
  USING (public.is_studio_admin() AND id <> 'google_drive_oauth_vault');

DROP POLICY IF EXISTS "cms_drive_sync_records_all_access" ON public.cms_drive_sync_records;
DROP POLICY IF EXISTS "cms_drive_sync_records_approved_member_access" ON public.cms_drive_sync_records;
CREATE POLICY "cms_drive_sync_records_approved_member_access" ON public.cms_drive_sync_records FOR ALL TO authenticated
  USING (public.is_approved_member()) WITH CHECK (public.is_approved_member());

-- Bootstrap Admin คนแรก (แก้ไขอีเมลแล้วรันหลังสร้าง User ใน Authentication -> Users):
-- INSERT INTO public.cms_team_members (user_id, email, display_name, role, is_active)
-- SELECT id, LOWER(email), 'หัวหน้าสตูดิโอ (Admin)', 'ADMIN', TRUE
-- FROM auth.users WHERE LOWER(email) = LOWER('your-admin@example.com')
-- ON CONFLICT (user_id) DO UPDATE SET role = 'ADMIN', is_active = TRUE, deleted_at = NULL, updated_at = NOW();
`;

/**
 * Complete SQL Setup Script for creating the 7 CMS tables, B-Tree indexes on updated_at,
 * strict Allowlist RLS policies, and enabling Realtime on cms_* tables.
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

ALTER TABLE public.cms_footages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_category_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_drive_sync_records ENABLE ROW LEVEL SECURITY;

${STUDIO_AUTH_ALLOWLIST_SQL}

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
