-- ============================================================================
-- Migration: Invite-Only Studio Authentication, Team Allowlist & Strict RLS
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
-- 1) ไปที่ Authentication -> Providers -> Email -> ปิด "Allow new users to sign up"
-- 2) นำสคริปต์นี้ไปวางใน SQL Editor แล้วกด Run
-- 3) ไปที่ Authentication -> Users -> Add user เพื่อสร้างบัญชี Admin คนแรก
-- 4) รันคำสั่ง Bootstrap Admin ที่ด้านล่างสุดของไฟล์นี้ (แทนที่อีเมลของคุณ)
-- ============================================================================

-- 1. ตาราง Allowlist และสิทธิ์ทีมงาน (cms_team_members)
CREATE TABLE IF NOT EXISTS public.cms_team_members (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE
    CHECK (char_length(TRIM(email)) BETWEEN 3 AND 254),
  display_name TEXT NOT NULL
    CHECK (char_length(TRIM(display_name)) BETWEEN 1 AND 120),
  role TEXT NOT NULL DEFAULT 'EDITOR'
    CHECK (role IN ('ADMIN', 'EDITOR')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,

  -- Enterprise audit & soft-delete columns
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

CREATE UNIQUE INDEX IF NOT EXISTS uq_cms_team_members_lower_email
  ON public.cms_team_members (LOWER(email))
  WHERE deleted_at IS NULL;

-- 2. Security-Definer Helper Functions (ตรวจ Allowlist + Role ระดับฐานข้อมูล)
CREATE OR REPLACE FUNCTION public.is_approved_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cms_team_members m
    WHERE m.user_id = auth.uid()
      AND m.is_active = TRUE
      AND m.deleted_at IS NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_studio_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cms_team_members m
    WHERE m.user_id = auth.uid()
      AND m.is_active = TRUE
      AND m.deleted_at IS NULL
      AND m.role = 'ADMIN'
  );
$$;

REVOKE ALL ON FUNCTION public.is_approved_member() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_studio_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_approved_member() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_studio_admin() TO authenticated, service_role;

-- 3. RLS สำหรับตาราง cms_team_members
--    - อ่านได้เฉพาะแถวของตัวเอง หรือ Admin อ่านได้ทั้งหมด
--    - การเพิ่ม/แก้สิทธิ์/ระงับสมาชิกทำผ่าน Server API (service_role) เท่านั้น ป้องกันการแก้ Role ตัวเองจากฝั่ง Browser
ALTER TABLE public.cms_team_members ENABLE ROW LEVEL SECURITY;

REVOKE INSERT, UPDATE, DELETE ON TABLE public.cms_team_members FROM anon, authenticated;
GRANT SELECT ON TABLE public.cms_team_members TO authenticated;

DROP POLICY IF EXISTS "cms_team_members_select_self_or_admin" ON public.cms_team_members;
CREATE POLICY "cms_team_members_select_self_or_admin"
  ON public.cms_team_members
  FOR SELECT
  TO authenticated
  USING (
    deleted_at IS NULL
    AND (user_id = auth.uid() OR public.is_studio_admin())
  );

-- 4. ยกระดับ RLS Policies ของตาราง CMS หลักทั้ง 7 ตาราง (ปิดการเข้าถึงจาก anon ทั้งหมด)
ALTER TABLE public.cms_footages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_category_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_drive_sync_records ENABLE ROW LEVEL SECURITY;

-- cms_footages
DROP POLICY IF EXISTS "cms_footages_all_access" ON public.cms_footages;
DROP POLICY IF EXISTS "cms_footages_approved_member_access" ON public.cms_footages;
CREATE POLICY "cms_footages_approved_member_access"
  ON public.cms_footages
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- cms_episodes
DROP POLICY IF EXISTS "cms_episodes_all_access" ON public.cms_episodes;
DROP POLICY IF EXISTS "cms_episodes_approved_member_access" ON public.cms_episodes;
CREATE POLICY "cms_episodes_approved_member_access"
  ON public.cms_episodes
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- cms_sources
DROP POLICY IF EXISTS "cms_sources_all_access" ON public.cms_sources;
DROP POLICY IF EXISTS "cms_sources_approved_member_access" ON public.cms_sources;
CREATE POLICY "cms_sources_approved_member_access"
  ON public.cms_sources
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- cms_categories
DROP POLICY IF EXISTS "cms_categories_all_access" ON public.cms_categories;
DROP POLICY IF EXISTS "cms_categories_approved_member_access" ON public.cms_categories;
CREATE POLICY "cms_categories_approved_member_access"
  ON public.cms_categories
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- cms_category_groups
DROP POLICY IF EXISTS "cms_category_groups_all_access" ON public.cms_category_groups;
DROP POLICY IF EXISTS "cms_category_groups_approved_member_access" ON public.cms_category_groups;
CREATE POLICY "cms_category_groups_approved_member_access"
  ON public.cms_category_groups
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- cms_system_settings (ป้องกันการอ่าน/เขียนแถว vault ลับของ server จากฝั่ง client)
DROP POLICY IF EXISTS "cms_system_settings_all_access" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_select" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_write" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_approved_member_update" ON public.cms_system_settings;
DROP POLICY IF EXISTS "cms_system_settings_admin_delete" ON public.cms_system_settings;

CREATE POLICY "cms_system_settings_approved_member_select"
  ON public.cms_system_settings
  FOR SELECT
  TO authenticated
  USING (
    public.is_approved_member()
    AND id <> 'google_drive_oauth_vault'
  );

CREATE POLICY "cms_system_settings_approved_member_write"
  ON public.cms_system_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_approved_member()
    AND id <> 'google_drive_oauth_vault'
  );

CREATE POLICY "cms_system_settings_approved_member_update"
  ON public.cms_system_settings
  FOR UPDATE
  TO authenticated
  USING (
    public.is_approved_member()
    AND id <> 'google_drive_oauth_vault'
  )
  WITH CHECK (
    public.is_approved_member()
    AND id <> 'google_drive_oauth_vault'
  );

CREATE POLICY "cms_system_settings_admin_delete"
  ON public.cms_system_settings
  FOR DELETE
  TO authenticated
  USING (
    public.is_studio_admin()
    AND id <> 'google_drive_oauth_vault'
  );

-- cms_drive_sync_records
DROP POLICY IF EXISTS "cms_drive_sync_records_all_access" ON public.cms_drive_sync_records;
DROP POLICY IF EXISTS "cms_drive_sync_records_approved_member_access" ON public.cms_drive_sync_records;
CREATE POLICY "cms_drive_sync_records_approved_member_access"
  ON public.cms_drive_sync_records
  FOR ALL
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

-- 5. ยกระดับ RLS ของตาราง social_provider_health (ถ้ามีอยู่แล้ว)
DO $$
BEGIN
  IF to_regclass('public.social_provider_health') IS NOT NULL THEN
    EXECUTE 'ALTER TABLE public.social_provider_health ENABLE ROW LEVEL SECURITY';

    EXECUTE 'DROP POLICY IF EXISTS "social_provider_health_select_active" ON public.social_provider_health';
    EXECUTE 'CREATE POLICY "social_provider_health_select_active" ON public.social_provider_health FOR SELECT TO authenticated USING (deleted_at IS NULL AND public.is_approved_member())';

    EXECUTE 'DROP POLICY IF EXISTS "social_provider_health_insert_active" ON public.social_provider_health';
    EXECUTE 'CREATE POLICY "social_provider_health_insert_active" ON public.social_provider_health FOR INSERT TO authenticated WITH CHECK (deleted_at IS NULL AND public.is_approved_member())';

    EXECUTE 'DROP POLICY IF EXISTS "social_provider_health_update_active" ON public.social_provider_health';
    EXECUTE 'CREATE POLICY "social_provider_health_update_active" ON public.social_provider_health FOR UPDATE TO authenticated USING (deleted_at IS NULL AND public.is_approved_member()) WITH CHECK (deleted_at IS NULL AND public.is_approved_member())';
  END IF;
END $$;

DO $$
BEGIN
  IF to_regprocedure('public.record_social_provider_telemetry(text,boolean,integer,text,text,integer,integer,integer,timestamptz,text,integer,text,timestamptz,text,text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.record_social_provider_telemetry(
      TEXT, BOOLEAN, INTEGER, TEXT, TEXT,
      INTEGER, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, INTEGER, TEXT, TIMESTAMPTZ,
      TEXT, TEXT
    ) FROM anon;
    GRANT EXECUTE ON FUNCTION public.record_social_provider_telemetry(
      TEXT, BOOLEAN, INTEGER, TEXT, TEXT,
      INTEGER, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, INTEGER, TEXT, TIMESTAMPTZ,
      TEXT, TEXT
    ) TO authenticated, service_role;
  END IF;

  IF to_regprocedure('public.reset_social_provider_health(text,text)') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.reset_social_provider_health(TEXT, TEXT) FROM anon;
    GRANT EXECUTE ON FUNCTION public.reset_social_provider_health(TEXT, TEXT) TO authenticated, service_role;
  END IF;
END $$;

-- ============================================================================
-- 6. ตัวอย่างคำสั่ง Bootstrap Admin คนแรก (แก้ไขอีเมลแล้วรันหลังจาก Add User ใน Authentication)
-- ============================================================================
-- INSERT INTO public.cms_team_members (user_id, email, display_name, role, is_active)
-- SELECT id, LOWER(email), 'หัวหน้าสตูดิโอ (Admin)', 'ADMIN', TRUE
-- FROM auth.users
-- WHERE LOWER(email) = LOWER('your-admin@example.com')
-- ON CONFLICT (user_id) DO UPDATE
--   SET role = 'ADMIN',
--       is_active = TRUE,
--       deleted_at = NULL,
--       updated_at = NOW();
