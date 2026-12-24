-- ============================================================================
-- Migration: Atomic FT-xxxx ID Sequence, Create-Only Guard & Admin Creator Reassign
-- Target: Supabase PostgreSQL (Studio CMS)
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
--   คัดลอกสคริปต์นี้ทั้งหมดไปวางใน SQL Editor แล้วกด Run
--   สามารถรันซ้ำได้ปลอดภัย (Idempotent) ไม่กระทบข้อมูลเดิม
-- ============================================================================

-- 1. ตารางตัวนับรหัสกลาง (Single-row row-locked counter per prefix)
CREATE TABLE IF NOT EXISTS public.cms_id_sequences (
  prefix TEXT PRIMARY KEY CHECK (prefix IN ('FT')),
  last_value BIGINT NOT NULL DEFAULT 0 CHECK (last_value >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.cms_id_sequences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cms_id_sequences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.cms_id_sequences TO authenticated, service_role;

DROP POLICY IF EXISTS "cms_id_sequences_select_approved" ON public.cms_id_sequences;
CREATE POLICY "cms_id_sequences_select_approved"
  ON public.cms_id_sequences
  FOR SELECT
  TO authenticated
  USING (public.is_approved_member());

-- Seed ค่าเริ่มต้นจากรหัส FT-xxxx สูงสุดที่มีอยู่จริงในคลัง (ไม่ลดเลขถอยหลังเมื่อรันซ้ำ)
WITH max_existing AS (
  SELECT COALESCE(
    MAX((SUBSTRING(id FROM '^FT[-_]?(\d+)$'))::BIGINT),
    0
  ) AS max_num
  FROM public.cms_footages
  WHERE id ~ '^FT[-_]?\d+$'
)
INSERT INTO public.cms_id_sequences (prefix, last_value, updated_at)
SELECT 'FT', max_num, NOW()
FROM max_existing
ON CONFLICT (prefix) DO UPDATE
SET
  last_value = GREATEST(public.cms_id_sequences.last_value, EXCLUDED.last_value),
  updated_at = NOW();

-- 2. RPC ออกรหัส FT-xxxx แบบไม่ซ้ำกันจากฐานข้อมูลกลาง (Atomic Row Lock)
CREATE OR REPLACE FUNCTION public.allocate_cms_entity_ids(
  p_prefix TEXT,
  p_count INTEGER DEFAULT 1
)
RETURNS TEXT[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prefix TEXT := UPPER(TRIM(COALESCE(p_prefix, '')));
  v_count INTEGER := COALESCE(p_count, 1);
  v_max_existing BIGINT := 0;
  v_start_val BIGINT;
  v_end_val BIGINT;
  v_result TEXT[] := ARRAY[]::TEXT[];
  v_i BIGINT;
BEGIN
  IF v_uid IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้ออกรหัสฟุตเทจ'
      USING ERRCODE = '42501';
  END IF;

  IF v_prefix <> 'FT' THEN
    RAISE EXCEPTION 'Unsupported ID prefix: % (supported: FT)', v_prefix
      USING ERRCODE = '22023';
  END IF;

  IF v_count < 1 OR v_count > 5000 THEN
    RAISE EXCEPTION 'Invalid allocation count: % (must be 1..5000)', v_count
      USING ERRCODE = '22023';
  END IF;

  -- Ensure sequence row exists and lock it for the duration of this transaction
  INSERT INTO public.cms_id_sequences (prefix, last_value, updated_at)
  VALUES (v_prefix, 0, NOW())
  ON CONFLICT (prefix) DO NOTHING;

  SELECT last_value
  INTO v_start_val
  FROM public.cms_id_sequences
  WHERE prefix = v_prefix
  FOR UPDATE;

  -- Self-heal forward if any external/manual insert pushed max FT-xxxx higher
  SELECT COALESCE(
    MAX((SUBSTRING(id FROM '^FT[-_]?(\d+)$'))::BIGINT),
    0
  )
  INTO v_max_existing
  FROM public.cms_footages
  WHERE id ~ '^FT[-_]?\d+$';

  v_start_val := GREATEST(COALESCE(v_start_val, 0), v_max_existing);
  v_end_val := v_start_val + v_count;

  UPDATE public.cms_id_sequences
  SET
    last_value = v_end_val,
    updated_at = NOW()
  WHERE prefix = v_prefix;

  FOR v_i IN (v_start_val + 1)..v_end_val LOOP
    v_result := array_append(
      v_result,
      v_prefix || '-' || LPAD(v_i::TEXT, GREATEST(4, char_length(v_i::TEXT)), '0')
    );
  END LOOP;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.allocate_cms_entity_ids(TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.allocate_cms_entity_ids(TEXT, INTEGER) FROM anon;
GRANT EXECUTE ON FUNCTION public.allocate_cms_entity_ids(TEXT, INTEGER) TO authenticated, service_role;

-- 3. อัปเกรด Trigger ล็อกผู้หาฟุตถาวรให้รองรับเฉพาะคำสั่ง Override โดย Admin ใน Transaction เดียวกัน
CREATE OR REPLACE FUNCTION public.cms_lock_footage_creator_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_member_name TEXT := NULL;
  v_member_email TEXT := NULL;
  v_member_avatar TEXT := NULL;
  v_allow_reassign BOOLEAN :=
    COALESCE(current_setting('app.allow_creator_reassign', true), 'false') = 'true'
    AND (v_uid IS NULL OR public.is_studio_admin());
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_uid IS NOT NULL THEN
      SELECT m.display_name, m.email, m.avatar_url
      INTO v_member_name, v_member_email, v_member_avatar
      FROM public.cms_team_members m
      WHERE m.user_id = v_uid
        AND m.deleted_at IS NULL
      LIMIT 1;

      NEW.created_by := v_uid;
      NEW.created_by_name := COALESCE(
        NULLIF(TRIM(v_member_name), ''),
        NULLIF(TRIM(NEW.created_by_name), ''),
        NULLIF(TRIM(NEW.data->>'createdByName'), '')
      );
      NEW.created_by_email := COALESCE(
        NULLIF(TRIM(v_member_email), ''),
        NULLIF(TRIM(NEW.created_by_email), ''),
        NULLIF(TRIM(NEW.data->>'createdByEmail'), '')
      );
      NEW.created_by_avatar_url := COALESCE(
        NULLIF(TRIM(v_member_avatar), ''),
        NULLIF(TRIM(NEW.created_by_avatar_url), ''),
        NULLIF(TRIM(NEW.data->>'createdByAvatarUrl'), '')
      );
    ELSE
      NEW.created_by := COALESCE(NEW.created_by, NEW.updated_by);
      NEW.created_by_name := COALESCE(
        NULLIF(TRIM(NEW.created_by_name), ''),
        NULLIF(TRIM(NEW.data->>'createdByName'), ''),
        NULLIF(TRIM(NEW.updated_by_name), '')
      );
      NEW.created_by_email := COALESCE(
        NULLIF(TRIM(NEW.created_by_email), ''),
        NULLIF(TRIM(NEW.data->>'createdByEmail'), ''),
        NULLIF(TRIM(NEW.updated_by_email), '')
      );
      NEW.created_by_avatar_url := COALESCE(
        NULLIF(TRIM(NEW.created_by_avatar_url), ''),
        NULLIF(TRIM(NEW.data->>'createdByAvatarUrl'), '')
      );
    END IF;
  ELSIF NOT v_allow_reassign THEN
    -- UPDATE ปกติ: ล็อกชื่อและรูปผู้หาฟุตเดิมไว้ถาวร
    NEW.created_by := COALESCE(OLD.created_by, NEW.created_by);
    NEW.created_by_name := COALESCE(
      NULLIF(TRIM(OLD.created_by_name), ''),
      NULLIF(TRIM(NEW.created_by_name), ''),
      NULLIF(TRIM(OLD.data->>'createdByName'), ''),
      NULLIF(TRIM(NEW.data->>'createdByName'), '')
    );
    NEW.created_by_email := COALESCE(
      NULLIF(TRIM(OLD.created_by_email), ''),
      NULLIF(TRIM(NEW.created_by_email), ''),
      NULLIF(TRIM(OLD.data->>'createdByEmail'), ''),
      NULLIF(TRIM(NEW.data->>'createdByEmail'), '')
    );
    NEW.created_by_avatar_url := COALESCE(
      NULLIF(TRIM(OLD.created_by_avatar_url), ''),
      NULLIF(TRIM(NEW.created_by_avatar_url), ''),
      NULLIF(TRIM(OLD.data->>'createdByAvatarUrl'), ''),
      NULLIF(TRIM(NEW.data->>'createdByAvatarUrl'), '')
    );
  END IF;

  NEW.data := COALESCE(NEW.data, '{}'::jsonb) || jsonb_strip_nulls(
    jsonb_build_object(
      'createdByUserId', CASE WHEN NEW.created_by IS NOT NULL THEN NEW.created_by::text ELSE NULL END,
      'createdByName', NEW.created_by_name,
      'createdByEmail', NEW.created_by_email,
      'createdByAvatarUrl', NEW.created_by_avatar_url
    )
  );

  RETURN NEW;
END;
$$;

-- 4. อัปเกรด RPC upsert_cms_entity_with_version_guard เพิ่มโหมด Create-Only (p_require_new)
--    ลบ overload 5 อาร์กิวเมนต์เดิมก่อน เพื่อไม่ให้เกิดความกำกวมตอนเรียกด้วย DEFAULT
DROP FUNCTION IF EXISTS public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.upsert_cms_entity_with_version_guard(
  p_table_name TEXT,
  p_entity_id TEXT,
  p_payload JSONB,
  p_expected_version BIGINT DEFAULT NULL,
  p_force_overwrite BOOLEAN DEFAULT FALSE,
  p_require_new BOOLEAN DEFAULT FALSE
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
  IF v_uid IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้แก้ไขข้อมูลสตูดิโอ'
      USING ERRCODE = '42501';
  END IF;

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
    -- Create-Only Guard: ห้ามการ "เพิ่มใหม่" เขียนทับรหัสที่มีอยู่แล้วเด็ดขาด
    IF COALESCE(p_require_new, FALSE)
       OR (
         NOT COALESCE(p_force_overwrite, FALSE)
         AND p_expected_version IS NOT NULL
         AND v_existing_version <> p_expected_version
       ) THEN
      RETURN jsonb_build_object(
        'conflict', TRUE,
        'reason', CASE WHEN COALESCE(p_require_new, FALSE) THEN 'ID_ALREADY_EXISTS' ELSE 'VERSION_MISMATCH' END,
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
      'UPDATE public.%I SET updated_at = $1, version = $2, updated_by = $3, updated_by_name = $4, updated_by_email = $5, data = $6 WHERE id = $7 RETURNING data',
      p_table_name
    )
    INTO v_final_data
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
      'INSERT INTO public.%I (id, updated_at, version, updated_by, updated_by_name, updated_by_email, data) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING data',
      p_table_name
    )
    INTO v_final_data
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

REVOKE ALL ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN, BOOLEAN) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN, BOOLEAN) FROM anon;
GRANT EXECUTE ON FUNCTION public.upsert_cms_entity_with_version_guard(TEXT, TEXT, JSONB, BIGINT, BOOLEAN, BOOLEAN) TO authenticated, service_role;

-- 5. RPC สำหรับให้เฉพาะ Admin แก้ไขชื่อผู้หาฟุตถาวร พร้อมบันทึกประวัติลง cms_footage_transactions
CREATE OR REPLACE FUNCTION public.admin_reassign_footage_creator(
  p_footage_id TEXT,
  p_target_member_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := NOW();
  v_now_iso TEXT := to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_admin_name TEXT := NULL;
  v_admin_email TEXT := NULL;
  v_target RECORD;
  v_existing RECORD;
  v_clean_reason TEXT := NULLIF(LEFT(TRIM(COALESCE(p_reason, '')), 240), '');
  v_next_version BIGINT;
  v_updated_data JSONB;
  v_summary TEXT;
BEGIN
  IF v_uid IS NULL OR NOT public.is_studio_admin() THEN
    RAISE EXCEPTION 'Forbidden: เฉพาะ Admin เท่านั้นที่แก้ไขชื่อผู้หาฟุตถาวรได้'
      USING ERRCODE = '42501';
  END IF;

  IF p_footage_id IS NULL OR char_length(TRIM(p_footage_id)) = 0 THEN
    RAISE EXCEPTION 'กรุณาระบุรหัสฟุตเทจ'
      USING ERRCODE = '22023';
  END IF;

  SELECT m.display_name, m.email
  INTO v_admin_name, v_admin_email
  FROM public.cms_team_members m
  WHERE m.user_id = v_uid
    AND m.deleted_at IS NULL
  LIMIT 1;

  SELECT m.id, m.user_id, m.display_name, m.email, m.avatar_url
  INTO v_target
  FROM public.cms_team_members m
  WHERE m.id = p_target_member_id
    AND m.deleted_at IS NULL
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบสมาชิกทีมปลายทางที่เลือก'
      USING ERRCODE = '22023';
  END IF;

  SELECT
    id,
    version,
    created_by,
    created_by_name,
    created_by_email,
    created_by_avatar_url,
    data
  INTO v_existing
  FROM public.cms_footages
  WHERE id = p_footage_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบฟุตเทจรหัส % ในระบบ', p_footage_id
      USING ERRCODE = 'P0002';
  END IF;

  v_next_version := GREATEST(COALESCE(v_existing.version, 1), 1) + 1;

  -- Transaction-local unlock flag checked inside cms_lock_footage_creator_metadata()
  PERFORM set_config('app.allow_creator_reassign', 'true', true);

  v_updated_data := COALESCE(v_existing.data, '{}'::jsonb) || jsonb_build_object(
    'version', v_next_version,
    'updatedAt', v_now_iso,
    'updatedByName', COALESCE(v_admin_name, v_admin_email),
    'updatedByEmail', v_admin_email,
    'createdByUserId', CASE WHEN v_target.user_id IS NOT NULL THEN v_target.user_id::text ELSE NULL END,
    'createdByName', v_target.display_name,
    'createdByEmail', v_target.email,
    'createdByAvatarUrl', v_target.avatar_url
  );

  UPDATE public.cms_footages
  SET
    created_by = v_target.user_id,
    created_by_name = v_target.display_name,
    created_by_email = v_target.email,
    created_by_avatar_url = v_target.avatar_url,
    updated_by = v_uid,
    updated_by_name = COALESCE(v_admin_name, v_admin_email),
    updated_by_email = v_admin_email,
    updated_at = v_now,
    version = v_next_version,
    data = v_updated_data
  WHERE id = p_footage_id
  RETURNING data INTO v_updated_data;

  -- Reset immediately within transaction for defense-in-depth
  PERFORM set_config('app.allow_creator_reassign', 'false', true);

  v_summary := format(
    'Admin แก้ผู้หาฟุตถาวร: %s → %s%s',
    COALESCE(NULLIF(TRIM(v_existing.created_by_name), ''), 'ไม่ระบุ'),
    v_target.display_name,
    CASE WHEN v_clean_reason IS NOT NULL THEN ' (' || v_clean_reason || ')' ELSE '' END
  );

  INSERT INTO public.cms_footage_transactions (
    footage_id,
    footage_title,
    action_type,
    source_flow,
    actor_user_id,
    actor_display_name,
    actor_email,
    summary,
    changes
  ) VALUES (
    p_footage_id,
    COALESCE(v_existing.data->>'title', ''),
    'UPDATE',
    'ADMIN_CREATOR_REASSIGN',
    v_uid,
    COALESCE(NULLIF(TRIM(v_admin_name), ''), NULLIF(TRIM(v_admin_email), ''), 'Admin'),
    v_admin_email,
    v_summary,
    jsonb_build_object(
      'fromCreatorName', v_existing.created_by_name,
      'fromCreatorEmail', v_existing.created_by_email,
      'toCreatorName', v_target.display_name,
      'toCreatorEmail', v_target.email,
      'reason', v_clean_reason
    )
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'footageId', p_footage_id,
    'version', v_next_version,
    'updatedAt', v_now_iso,
    'updatedByName', COALESCE(v_admin_name, v_admin_email),
    'updatedByEmail', v_admin_email,
    'createdByUserId', CASE WHEN v_target.user_id IS NOT NULL THEN v_target.user_id::text ELSE NULL END,
    'createdByName', v_target.display_name,
    'createdByEmail', v_target.email,
    'createdByAvatarUrl', v_target.avatar_url
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reassign_footage_creator(TEXT, UUID, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_reassign_footage_creator(TEXT, UUID, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.admin_reassign_footage_creator(TEXT, UUID, TEXT) TO authenticated, service_role;
