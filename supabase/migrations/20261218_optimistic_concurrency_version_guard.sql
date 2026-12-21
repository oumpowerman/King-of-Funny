-- ============================================================================
-- Migration: Optimistic Concurrency Control (Version Guard) & Audit Metadata
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- Scope: cms_footages, cms_episodes, cms_sources
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
--   คัดลอกสคริปต์นี้ทั้งหมดไปวางใน SQL Editor แล้วกด Run
--   สามารถรันซ้ำได้ปลอดภัย (Idempotent) ไม่กระทบข้อมูลเดิม
-- ============================================================================

-- 1. เพิ่มคอลัมน์ version และข้อมูลผู้แก้ไขล่าสุดบน 3 ตารางหลัก
ALTER TABLE public.cms_footages
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_by UUID NULL,
  ADD COLUMN IF NOT EXISTS updated_by_email TEXT NULL,
  ADD COLUMN IF NOT EXISTS updated_by_name TEXT NULL;

ALTER TABLE public.cms_episodes
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_by UUID NULL,
  ADD COLUMN IF NOT EXISTS updated_by_email TEXT NULL,
  ADD COLUMN IF NOT EXISTS updated_by_name TEXT NULL;

ALTER TABLE public.cms_sources
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS updated_by UUID NULL,
  ADD COLUMN IF NOT EXISTS updated_by_email TEXT NULL,
  ADD COLUMN IF NOT EXISTS updated_by_name TEXT NULL;

-- 2. ซิงก์เลข version ปัจจุบันเข้าไปใน JSONB data สำหรับข้อมูลเดิมที่ยังไม่มีฟิลด์ version
UPDATE public.cms_footages
SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{version}', to_jsonb(version), true)
WHERE NOT (COALESCE(data, '{}'::jsonb) ? 'version');

UPDATE public.cms_episodes
SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{version}', to_jsonb(version), true)
WHERE NOT (COALESCE(data, '{}'::jsonb) ? 'version');

UPDATE public.cms_sources
SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{version}', to_jsonb(version), true)
WHERE NOT (COALESCE(data, '{}'::jsonb) ? 'version');

-- 3. Trigger อัตโนมัติสำหรับขยับเลข version + ประทับชื่อผู้แก้ไขแม้จะเขียนผ่าน Batch/Webhook
CREATE OR REPLACE FUNCTION public.cms_sync_version_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_editor_name TEXT;
  v_editor_email TEXT;
  v_now TIMESTAMPTZ := COALESCE(NEW.updated_at, NOW());
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT m.display_name, m.email
    INTO v_editor_name, v_editor_email
    FROM public.cms_team_members m
    WHERE m.user_id = v_uid
      AND m.deleted_at IS NULL
    LIMIT 1;
  END IF;

  NEW.updated_at := v_now;

  IF TG_OP = 'INSERT' THEN
    NEW.version := GREATEST(COALESCE(NEW.version, 1), 1);
  ELSE
    IF NEW.version IS NULL OR NEW.version <= OLD.version THEN
      NEW.version := OLD.version + 1;
    END IF;
  END IF;

  IF v_uid IS NOT NULL THEN
    NEW.updated_by := v_uid;
  END IF;
  IF v_editor_name IS NOT NULL AND NEW.updated_by_name IS NULL THEN
    NEW.updated_by_name := v_editor_name;
  END IF;
  IF v_editor_email IS NOT NULL AND NEW.updated_by_email IS NULL THEN
    NEW.updated_by_email := v_editor_email;
  END IF;

  NEW.data := COALESCE(NEW.data, '{}'::jsonb) || jsonb_strip_nulls(
    jsonb_build_object(
      'version', NEW.version,
      'updatedAt', to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'updatedByName', NEW.updated_by_name,
      'updatedByEmail', NEW.updated_by_email
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cms_footages_version_sync ON public.cms_footages;
CREATE TRIGGER trg_cms_footages_version_sync
  BEFORE INSERT OR UPDATE ON public.cms_footages
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_sync_version_metadata();

DROP TRIGGER IF EXISTS trg_cms_episodes_version_sync ON public.cms_episodes;
CREATE TRIGGER trg_cms_episodes_version_sync
  BEFORE INSERT OR UPDATE ON public.cms_episodes
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_sync_version_metadata();

DROP TRIGGER IF EXISTS trg_cms_sources_version_sync ON public.cms_sources;
CREATE TRIGGER trg_cms_sources_version_sync
  BEFORE INSERT OR UPDATE ON public.cms_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_sync_version_metadata();

-- 4. Atomic Version-Guarded Upsert RPC (ใช้ Row-Level Lock: SELECT ... FOR UPDATE)
CREATE OR REPLACE FUNCTION public.upsert_cms_entity_with_version_guard(
  p_table_name TEXT,
  p_entity_id TEXT,
  p_payload JSONB,
  p_expected_version BIGINT DEFAULT NULL,
  p_force_overwrite BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_editor_name TEXT := NULL;
  v_editor_email TEXT := NULL;
  v_now TIMESTAMPTZ := NOW();
  v_now_iso TEXT := to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_found BOOLEAN := FALSE;
  v_existing_version BIGINT := 0;
  v_existing_updated_at TIMESTAMPTZ := NULL;
  v_existing_updated_by_name TEXT := NULL;
  v_existing_updated_by_email TEXT := NULL;
  v_existing_data JSONB := NULL;
  v_next_version BIGINT := 1;
  v_final_data JSONB;
BEGIN
  -- ตรวจสิทธิ์สมาชิกทีมที่ได้รับอนุมัติ (Allowlist)
  IF v_uid IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้แก้ไขข้อมูลสตูดิโอ'
      USING ERRCODE = '42501';
  END IF;

  -- จำกัดเฉพาะ 3 ตารางหลักที่อนุญาตเท่านั้น (ป้องกัน SQL injection)
  IF p_table_name NOT IN ('cms_footages', 'cms_episodes', 'cms_sources') THEN
    RAISE EXCEPTION 'Invalid table name: %', p_table_name
      USING ERRCODE = '22023';
  END IF;

  IF p_entity_id IS NULL OR char_length(TRIM(p_entity_id)) = 0 THEN
    RAISE EXCEPTION 'Entity ID is required'
      USING ERRCODE = '22023';
  END IF;

  IF v_uid IS NOT NULL THEN
    SELECT m.display_name, m.email
    INTO v_editor_name, v_editor_email
    FROM public.cms_team_members m
    WHERE m.user_id = v_uid
      AND m.deleted_at IS NULL
    LIMIT 1;
  END IF;

  -- ล็อกแถวเป้าหมายแบบอะตอมมิก (FOR UPDATE)
  EXECUTE format(
    'SELECT TRUE, version, updated_at, updated_by_name, updated_by_email, data FROM public.%I WHERE id = $1 FOR UPDATE',
    p_table_name
  )
  INTO
    v_found,
    v_existing_version,
    v_existing_updated_at,
    v_existing_updated_by_name,
    v_existing_updated_by_email,
    v_existing_data
  USING p_entity_id;

  IF COALESCE(v_found, FALSE) THEN
    -- ตรวจจับ Version Conflict (กรณีเพื่อนเพิ่งบันทึกเวอร์ชันใหม่กว่าตัดหน้า)
    IF NOT COALESCE(p_force_overwrite, FALSE)
       AND p_expected_version IS NOT NULL
       AND v_existing_version <> p_expected_version THEN
      RETURN jsonb_build_object(
        'conflict', TRUE,
        'server_version', v_existing_version,
        'server_updated_at', to_char(COALESCE(v_existing_updated_at, v_now) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'server_updated_by_name', v_existing_updated_by_name,
        'server_updated_by_email', v_existing_updated_by_email,
        'server_data', COALESCE(v_existing_data, '{}'::jsonb) || jsonb_strip_nulls(
          jsonb_build_object(
            'version', v_existing_version,
            'updatedAt', to_char(COALESCE(v_existing_updated_at, v_now) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
            'updatedByName', v_existing_updated_by_name,
            'updatedByEmail', v_existing_updated_by_email
          )
        )
      );
    END IF;

    v_next_version := GREATEST(COALESCE(v_existing_version, 1), 1) + 1;
    v_final_data := COALESCE(p_payload, '{}'::jsonb) || jsonb_strip_nulls(
      jsonb_build_object(
        'version', v_next_version,
        'updatedAt', v_now_iso,
        'updatedByName', v_editor_name,
        'updatedByEmail', v_editor_email
      )
    );

    EXECUTE format(
      'UPDATE public.%I SET updated_at = $1, version = $2, updated_by = $3, updated_by_name = $4, updated_by_email = $5, data = $6 WHERE id = $7',
      p_table_name
    )
    USING v_now, v_next_version, v_uid, v_editor_name, v_editor_email, v_final_data, p_entity_id;

    RETURN jsonb_build_object(
      'conflict', FALSE,
      'version', v_next_version,
      'updated_at', v_now_iso,
      'updated_by_name', v_editor_name,
      'updated_by_email', v_editor_email,
      'data', v_final_data
    );
  ELSE
    v_next_version := 1;
    v_final_data := COALESCE(p_payload, '{}'::jsonb) || jsonb_strip_nulls(
      jsonb_build_object(
        'version', v_next_version,
        'updatedAt', v_now_iso,
        'updatedByName', v_editor_name,
        'updatedByEmail', v_editor_email
      )
    );

    EXECUTE format(
      'INSERT INTO public.%I (id, updated_at, version, updated_by, updated_by_name, updated_by_email, data) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      p_table_name
    )
    USING p_entity_id, v_now, v_next_version, v_uid, v_editor_name, v_editor_email, v_final_data;

    RETURN jsonb_build_object(
      'conflict', FALSE,
      'version', v_next_version,
      'updated_at', v_now_iso,
      'updated_by_name', v_editor_name,
      'updated_by_email', v_editor_email,
      'data', v_final_data
    );
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN) TO authenticated, service_role;
