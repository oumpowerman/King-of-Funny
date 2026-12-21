-- ============================================================================
-- Migration: Production Tool Quick-Launch Links (เจนเสียง / ทำปก / ทำ Intro)
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
--   คัดลอกสคริปต์นี้ทั้งหมดไปวางใน SQL Editor แล้วกด Run
--   สามารถรันซ้ำได้ปลอดภัย (Idempotent) ไม่กระทบข้อมูลเดิม
-- ============================================================================

-- 1. สร้างตารางเก็บลิงก์ตัวช่วยผลิตคลิปของทีม (1 แถวต่อ 1 เครื่องมือ)
CREATE TABLE IF NOT EXISTS public.cms_production_tool_links (
  tool_key TEXT PRIMARY KEY CHECK (tool_key IN ('VOICEOVER', 'COVER', 'INTRO')),
  label TEXT NOT NULL,
  url TEXT NULL CHECK (
    url IS NULL
    OR (char_length(url) <= 2048 AND url ~* '^https?://')
  ),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NULL,
  updated_by UUID NULL,
  updated_by_name TEXT NULL,
  deleted_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_production_tool_links_updated_at
  ON public.cms_production_tool_links (updated_at DESC);

-- 2. เติมรายการเริ่มต้น 3 ปุ่ม (ไม่ทับลิงก์ที่ทีมบันทึกไว้แล้ว)
INSERT INTO public.cms_production_tool_links (tool_key, label, url)
VALUES
  ('VOICEOVER', 'เจนเสียง', NULL),
  ('COVER', 'ทำปก', NULL),
  ('INTRO', 'ทำ Intro', NULL)
ON CONFLICT (tool_key) DO NOTHING;

-- 3. เปิด Row Level Security (RLS) แบบเข้มงวดเฉพาะสมาชิกที่ผ่าน Allowlist
ALTER TABLE public.cms_production_tool_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_production_tool_links_approved_member_select"
  ON public.cms_production_tool_links;
DROP POLICY IF EXISTS "cms_production_tool_links_approved_member_insert"
  ON public.cms_production_tool_links;
DROP POLICY IF EXISTS "cms_production_tool_links_approved_member_update"
  ON public.cms_production_tool_links;
DROP POLICY IF EXISTS "cms_production_tool_links_admin_delete"
  ON public.cms_production_tool_links;

CREATE POLICY "cms_production_tool_links_approved_member_select"
  ON public.cms_production_tool_links
  FOR SELECT
  TO authenticated
  USING (public.is_approved_member() AND deleted_at IS NULL);

CREATE POLICY "cms_production_tool_links_approved_member_insert"
  ON public.cms_production_tool_links
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_approved_member());

CREATE POLICY "cms_production_tool_links_approved_member_update"
  ON public.cms_production_tool_links
  FOR UPDATE
  TO authenticated
  USING (public.is_approved_member())
  WITH CHECK (public.is_approved_member());

CREATE POLICY "cms_production_tool_links_admin_delete"
  ON public.cms_production_tool_links
  FOR DELETE
  TO authenticated
  USING (public.is_studio_admin());

-- 4. RPC อัปเดตลิงก์แบบ Atomic พร้อมตรวจสิทธิ์, ตรวจรูปแบบ URL และกันข้อมูลทับกัน (Optimistic Version)
CREATE OR REPLACE FUNCTION public.upsert_cms_production_tool_link(
  p_tool_key TEXT,
  p_url TEXT DEFAULT NULL,
  p_label TEXT DEFAULT NULL,
  p_expected_version INTEGER DEFAULT NULL
)
RETURNS TABLE (
  tool_key TEXT,
  label TEXT,
  url TEXT,
  version INTEGER,
  updated_at TIMESTAMPTZ,
  updated_by_name TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  v_uid UUID := auth.uid();
  v_clean_key TEXT := UPPER(TRIM(COALESCE(p_tool_key, '')));
  v_clean_url TEXT := NULLIF(TRIM(COALESCE(p_url, '')), '');
  v_clean_label TEXT := NULLIF(TRIM(COALESCE(p_label, '')), '');
  v_default_label TEXT;
  v_member_name TEXT := NULL;
  v_existing_version INTEGER := NULL;
BEGIN
  IF v_uid IS NULL OR NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้แก้ไขลิงก์เครื่องมือ'
      USING ERRCODE = '42501';
  END IF;

  IF v_clean_key NOT IN ('VOICEOVER', 'COVER', 'INTRO') THEN
    RAISE EXCEPTION 'Invalid tool_key: รองรับเฉพาะ VOICEOVER, COVER, INTRO'
      USING ERRCODE = '22023';
  END IF;

  v_default_label := CASE v_clean_key
    WHEN 'VOICEOVER' THEN 'เจนเสียง'
    WHEN 'COVER' THEN 'ทำปก'
    ELSE 'ทำ Intro'
  END;

  IF v_clean_url IS NOT NULL THEN
    IF char_length(v_clean_url) > 2048 OR v_clean_url !~* '^https?://' THEN
      RAISE EXCEPTION 'รูปแบบลิงก์ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  IF v_clean_label IS NOT NULL AND char_length(v_clean_label) > 48 THEN
    v_clean_label := LEFT(v_clean_label, 48);
  END IF;

  SELECT m.display_name
  INTO v_member_name
  FROM public.cms_team_members m
  WHERE m.user_id = v_uid
    AND m.deleted_at IS NULL
  LIMIT 1;

  SELECT t.version
  INTO v_existing_version
  FROM public.cms_production_tool_links t
  WHERE t.tool_key = v_clean_key
  FOR UPDATE;

  IF v_existing_version IS NOT NULL
     AND p_expected_version IS NOT NULL
     AND v_existing_version <> p_expected_version THEN
    RAISE EXCEPTION 'CONFLICT_VERSION: ลิงก์นี้ถูกเพื่อนร่วมทีมแก้ไขไปก่อนหน้า กรุณาโหลดข้อมูลล่าสุดแล้วลองอีกครั้ง'
      USING ERRCODE = '40001';
  END IF;

  INSERT INTO public.cms_production_tool_links (
    tool_key,
    label,
    url,
    version,
    created_at,
    updated_at,
    created_by,
    updated_by,
    updated_by_name,
    deleted_at
  )
  VALUES (
    v_clean_key,
    COALESCE(v_clean_label, v_default_label),
    v_clean_url,
    1,
    NOW(),
    NOW(),
    v_uid,
    v_uid,
    COALESCE(NULLIF(TRIM(v_member_name), ''), 'สมาชิกสตูดิโอ'),
    NULL
  )
  ON CONFLICT ON CONSTRAINT cms_production_tool_links_pkey DO UPDATE SET
    label = COALESCE(v_clean_label, public.cms_production_tool_links.label, v_default_label),
    url = v_clean_url,
    version = public.cms_production_tool_links.version + 1,
    updated_at = NOW(),
    updated_by = v_uid,
    updated_by_name = COALESCE(NULLIF(TRIM(v_member_name), ''), 'สมาชิกสตูดิโอ'),
    deleted_at = NULL;

  RETURN QUERY
  SELECT
    t.tool_key,
    t.label,
    t.url,
    t.version,
    t.updated_at,
    t.updated_by_name
  FROM public.cms_production_tool_links t
  WHERE t.tool_key = v_clean_key;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_cms_production_tool_link(TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_cms_production_tool_link(TEXT, TEXT, TEXT, INTEGER) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_cms_production_tool_link(TEXT, TEXT, TEXT, INTEGER) TO authenticated, service_role;

-- 5. เปิด Realtime เพื่อซิงก์ลิงก์ให้เพื่อนร่วมทีมอัตโนมัติทันทีที่แก้ไข
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'cms_production_tool_links'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.cms_production_tool_links;
  END IF;
EXCEPTION
  WHEN undefined_object THEN
    NULL;
END $$;
