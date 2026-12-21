// Copyable SQL Migration Script for Footage Creator Snapshot, Transaction Log & Seat Handover
// Mirrors supabase/migrations/20261220_footage_transactions_and_seat_handover.sql

export const CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL = `-- ============================================================================
-- Migration: Footage Creator Attribution, Transaction Log & 5-Seat Handover
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================

-- 1. เพิ่มคอลัมน์ session_epoch บน cms_team_members เพื่อรองรับการส่งต่อ Slot และเตะเครื่องเก่า
ALTER TABLE public.cms_team_members
  ADD COLUMN IF NOT EXISTS session_epoch BIGINT NOT NULL DEFAULT 1;

-- 2. เพิ่มคอลัมน์ผู้หาฟุตแบบถาวร (Immutable Creator Snapshot) บน cms_footages
ALTER TABLE public.cms_footages
  ADD COLUMN IF NOT EXISTS created_by UUID NULL,
  ADD COLUMN IF NOT EXISTS created_by_name TEXT NULL,
  ADD COLUMN IF NOT EXISTS created_by_email TEXT NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_created_by_name
  ON public.cms_footages (created_by_name);

UPDATE public.cms_footages
SET
  created_by = COALESCE(created_by, updated_by),
  created_by_name = COALESCE(
    NULLIF(TRIM(created_by_name), ''),
    NULLIF(TRIM(data->>'createdByName'), ''),
    NULLIF(TRIM(updated_by_name), '')
  ),
  created_by_email = COALESCE(
    NULLIF(TRIM(created_by_email), ''),
    NULLIF(TRIM(data->>'createdByEmail'), ''),
    NULLIF(TRIM(updated_by_email), '')
  )
WHERE created_by_name IS NULL
   OR created_by_email IS NULL
   OR created_by IS NULL;

UPDATE public.cms_footages
SET data = COALESCE(data, '{}'::jsonb) || jsonb_strip_nulls(
  jsonb_build_object(
    'createdByUserId', CASE WHEN created_by IS NOT NULL THEN created_by::text ELSE NULL END,
    'createdByName', created_by_name,
    'createdByEmail', created_by_email
  )
)
WHERE (created_by_name IS NOT NULL AND NOT (COALESCE(data, '{}'::jsonb) ? 'createdByName'))
   OR (created_by_email IS NOT NULL AND NOT (COALESCE(data, '{}'::jsonb) ? 'createdByEmail'));

-- 3. Trigger ล็อกชื่อผู้หาฟุตบน cms_footages (ประทับตอน INSERT และห้ามทับตอน UPDATE)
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
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_uid IS NOT NULL THEN
      SELECT m.display_name, m.email
      INTO v_member_name, v_member_email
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
    END IF;
  ELSE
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
  END IF;

  NEW.data := COALESCE(NEW.data, '{}'::jsonb) || jsonb_strip_nulls(
    jsonb_build_object(
      'createdByUserId', CASE WHEN NEW.created_by IS NOT NULL THEN NEW.created_by::text ELSE NULL END,
      'createdByName', NEW.created_by_name,
      'createdByEmail', NEW.created_by_email
    )
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cms_footages_z_creator_lock ON public.cms_footages;
CREATE TRIGGER trg_cms_footages_z_creator_lock
  BEFORE INSERT OR UPDATE ON public.cms_footages
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_lock_footage_creator_metadata();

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

-- 4. ตาราง Transaction Log (Append-Only Audit Trail สำหรับทุกความเคลื่อนไหวของฟุตเทจ)
CREATE TABLE IF NOT EXISTS public.cms_footage_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  footage_id TEXT NOT NULL,
  footage_title TEXT NOT NULL DEFAULT '',
  action_type TEXT NOT NULL CHECK (action_type IN ('CREATE', 'UPDATE', 'TAG_MOVE', 'DELETE')),
  source_flow TEXT NULL,
  actor_user_id UUID NULL,
  actor_display_name TEXT NOT NULL,
  actor_email TEXT NULL,
  summary TEXT NOT NULL DEFAULT '',
  changes JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_created_at
  ON public.cms_footage_transactions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_footage_id
  ON public.cms_footage_transactions (footage_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_actor_name
  ON public.cms_footage_transactions (actor_display_name, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_action_type
  ON public.cms_footage_transactions (action_type, created_at DESC);

CREATE OR REPLACE FUNCTION public.cms_stamp_footage_tx_actor()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_member_name TEXT := NULL;
  v_member_email TEXT := NULL;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT m.display_name, m.email
    INTO v_member_name, v_member_email
    FROM public.cms_team_members m
    WHERE m.user_id = v_uid
      AND m.deleted_at IS NULL
    LIMIT 1;

    NEW.actor_user_id := v_uid;
    NEW.actor_display_name := COALESCE(
      NULLIF(TRIM(v_member_name), ''),
      NULLIF(TRIM(NEW.actor_display_name), ''),
      COALESCE(v_member_email, 'สมาชิกสตูดิโอ')
    );
    NEW.actor_email := COALESCE(
      NULLIF(TRIM(v_member_email), ''),
      NULLIF(TRIM(NEW.actor_email), '')
    );
  ELSE
    NEW.actor_display_name := COALESCE(
      NULLIF(TRIM(NEW.actor_display_name), ''),
      'ระบบอัตโนมัติ'
    );
  END IF;

  NEW.footage_title := COALESCE(NEW.footage_title, '');
  NEW.summary := COALESCE(NEW.summary, '');
  NEW.changes := COALESCE(NEW.changes, '{}'::jsonb);
  NEW.created_at := COALESCE(NEW.created_at, NOW());

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cms_footage_tx_stamp_actor ON public.cms_footage_transactions;
CREATE TRIGGER trg_cms_footage_tx_stamp_actor
  BEFORE INSERT ON public.cms_footage_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_stamp_footage_tx_actor();

ALTER TABLE public.cms_footage_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_footage_tx_member_select" ON public.cms_footage_transactions;
CREATE POLICY "cms_footage_tx_member_select"
  ON public.cms_footage_transactions
  FOR SELECT
  TO authenticated
  USING (public.is_approved_member());

DROP POLICY IF EXISTS "cms_footage_tx_member_insert" ON public.cms_footage_transactions;
CREATE POLICY "cms_footage_tx_member_insert"
  ON public.cms_footage_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_approved_member());

DROP POLICY IF EXISTS "cms_footage_tx_member_update" ON public.cms_footage_transactions;
DROP POLICY IF EXISTS "cms_footage_tx_member_delete" ON public.cms_footage_transactions;

-- 5. ตารางประวัติการส่งต่อ Slot บัญชีกลางบริษัท (Admin Audit Trail)
CREATE TABLE IF NOT EXISTS public.cms_seat_handovers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seat_user_id UUID NOT NULL,
  seat_email TEXT NOT NULL,
  previous_holder_name TEXT NOT NULL,
  new_holder_name TEXT NOT NULL,
  performed_by UUID NULL,
  performed_by_name TEXT NULL,
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_seat_handovers_created_at
  ON public.cms_seat_handovers (created_at DESC);

ALTER TABLE public.cms_seat_handovers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_seat_handovers_admin_select" ON public.cms_seat_handovers;
CREATE POLICY "cms_seat_handovers_admin_select"
  ON public.cms_seat_handovers
  FOR SELECT
  TO authenticated
  USING (public.is_studio_admin());

-- 6. RPC สรุปยอดการหาฟุตและกิจกรรมแยกตาม "ชื่อ Snapshot"
CREATE OR REPLACE FUNCTION public.get_footage_finder_summary(
  p_since TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  actor_display_name TEXT,
  seat_emails TEXT[],
  created_count BIGINT,
  updated_count BIGINT,
  tag_move_count BIGINT,
  deleted_count BIGINT,
  last_activity_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึงข้อมูลสตูดิโอ'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    tx.actor_display_name,
    ARRAY_REMOVE(ARRAY_AGG(DISTINCT tx.actor_email), NULL) AS seat_emails,
    COUNT(*) FILTER (WHERE tx.action_type = 'CREATE')::BIGINT AS created_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'UPDATE')::BIGINT AS updated_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'TAG_MOVE')::BIGINT AS tag_move_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'DELETE')::BIGINT AS deleted_count,
    MAX(tx.created_at) AS last_activity_at
  FROM public.cms_footage_transactions tx
  WHERE (p_since IS NULL OR tx.created_at >= p_since)
  GROUP BY tx.actor_display_name
  ORDER BY created_count DESC, last_activity_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) TO authenticated, service_role;

-- 7. RPC เตะเครื่องเก่าออกจากระบบทันที (สงวนสิทธิ์เฉพาะ service_role บนเซิร์ฟเวอร์)
CREATE OR REPLACE FUNCTION public.revoke_studio_user_sessions(
  p_user_id UUID
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_deleted_sessions INTEGER := 0;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN 0;
  END IF;

  BEGIN
    IF to_regclass('auth.refresh_tokens') IS NOT NULL THEN
      DELETE FROM auth.refresh_tokens
      WHERE user_id = p_user_id::text;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  BEGIN
    IF to_regclass('auth.sessions') IS NOT NULL THEN
      DELETE FROM auth.sessions
      WHERE user_id = p_user_id;
      GET DIAGNOSTICS v_deleted_sessions = ROW_COUNT;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_deleted_sessions := 0;
  END;

  RETURN v_deleted_sessions;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_studio_user_sessions(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_studio_user_sessions(UUID) FROM anon;
REVOKE ALL ON FUNCTION public.revoke_studio_user_sessions(UUID) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_studio_user_sessions(UUID) TO service_role;
`;

export const CMS_SUPABASE_MEMBER_AVATARS_SQL = `-- ============================================================================
-- Migration: Member Profile Photos & Immutable Avatar Snapshots
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================

ALTER TABLE public.cms_team_members
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;

ALTER TABLE public.cms_footages
  ADD COLUMN IF NOT EXISTS created_by_avatar_url TEXT NULL;

ALTER TABLE public.cms_footage_transactions
  ADD COLUMN IF NOT EXISTS actor_avatar_url TEXT NULL;

ALTER TABLE public.cms_seat_handovers
  ADD COLUMN IF NOT EXISTS previous_holder_avatar_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS new_holder_avatar_url TEXT NULL;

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
  ELSE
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

CREATE OR REPLACE FUNCTION public.cms_stamp_footage_tx_actor()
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
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT m.display_name, m.email, m.avatar_url
    INTO v_member_name, v_member_email, v_member_avatar
    FROM public.cms_team_members m
    WHERE m.user_id = v_uid
      AND m.deleted_at IS NULL
    LIMIT 1;

    NEW.actor_user_id := v_uid;
    NEW.actor_display_name := COALESCE(
      NULLIF(TRIM(v_member_name), ''),
      NULLIF(TRIM(NEW.actor_display_name), ''),
      COALESCE(v_member_email, 'สมาชิกสตูดิโอ')
    );
    NEW.actor_email := COALESCE(
      NULLIF(TRIM(v_member_email), ''),
      NULLIF(TRIM(NEW.actor_email), '')
    );
    NEW.actor_avatar_url := COALESCE(
      NULLIF(TRIM(v_member_avatar), ''),
      NULLIF(TRIM(NEW.actor_avatar_url), '')
    );
  ELSE
    NEW.actor_display_name := COALESCE(
      NULLIF(TRIM(NEW.actor_display_name), ''),
      'ระบบอัตโนมัติ'
    );
    NEW.actor_avatar_url := NULLIF(TRIM(NEW.actor_avatar_url), '');
  END IF;

  NEW.footage_title := COALESCE(NEW.footage_title, '');
  NEW.summary := COALESCE(NEW.summary, '');
  NEW.changes := COALESCE(NEW.changes, '{}'::jsonb);
  NEW.created_at := COALESCE(NEW.created_at, NOW());

  RETURN NEW;
END;
$$;

DROP FUNCTION IF EXISTS public.get_footage_finder_summary(TIMESTAMPTZ);

CREATE FUNCTION public.get_footage_finder_summary(
  p_since TIMESTAMPTZ DEFAULT NULL
)
RETURNS TABLE (
  actor_display_name TEXT,
  actor_avatar_url TEXT,
  seat_emails TEXT[],
  created_count BIGINT,
  updated_count BIGINT,
  tag_move_count BIGINT,
  deleted_count BIGINT,
  last_activity_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึงข้อมูลสตูดิโอ'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    tx.actor_display_name,
    (
      ARRAY_AGG(tx.actor_avatar_url ORDER BY tx.created_at DESC)
      FILTER (WHERE tx.actor_avatar_url IS NOT NULL AND char_length(TRIM(tx.actor_avatar_url)) > 0)
    )[1] AS actor_avatar_url,
    ARRAY_REMOVE(ARRAY_AGG(DISTINCT tx.actor_email), NULL) AS seat_emails,
    COUNT(*) FILTER (WHERE tx.action_type = 'CREATE')::BIGINT AS created_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'UPDATE')::BIGINT AS updated_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'TAG_MOVE')::BIGINT AS tag_move_count,
    COUNT(*) FILTER (WHERE tx.action_type = 'DELETE')::BIGINT AS deleted_count,
    MAX(tx.created_at) AS last_activity_at
  FROM public.cms_footage_transactions tx
  WHERE (p_since IS NULL OR tx.created_at >= p_since)
  GROUP BY tx.actor_display_name
  ORDER BY created_count DESC, last_activity_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.update_my_studio_avatar(
  p_avatar_url TEXT DEFAULT NULL
)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_clean TEXT := NULLIF(TRIM(COALESCE(p_avatar_url, '')), '');
BEGIN
  IF v_uid IS NULL OR NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้แก้ไขโปรไฟล์'
      USING ERRCODE = '42501';
  END IF;

  IF v_clean IS NOT NULL THEN
    IF char_length(v_clean) > 65000 THEN
      RAISE EXCEPTION 'รูปโปรไฟล์มีขนาดใหญ่เกินกำหนด'
        USING ERRCODE = '22023';
    END IF;

    IF NOT (
      v_clean ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$'
      OR (char_length(v_clean) <= 2048 AND v_clean ~ '^https://')
    ) THEN
      RAISE EXCEPTION 'รูปแบบไฟล์รูปโปรไฟล์ไม่ถูกต้อง (รองรับเฉพาะ WebP, JPEG, PNG หรือลิงก์ HTTPS)'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  UPDATE public.cms_team_members
  SET
    avatar_url = v_clean,
    updated_by = v_uid,
    updated_at = NOW(),
    version = COALESCE(version, 1) + 1
  WHERE user_id = v_uid
    AND deleted_at IS NULL;

  RETURN v_clean;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_studio_avatar(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_my_studio_avatar(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_my_studio_avatar(TEXT) TO authenticated, service_role;
`;

