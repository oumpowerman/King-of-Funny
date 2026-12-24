-- ============================================================================
-- Migration: Atomic EP-xxxx Sequence & Server-Side Episode Identity Guard
-- Target: Supabase PostgreSQL (Studio CMS)
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
--   คัดลอกสคริปต์นี้ทั้งหมดไปวางใน SQL Editor แล้วกด Run
--   สามารถรันซ้ำได้ปลอดภัย (Idempotent) ไม่กระทบข้อมูลเดิม
-- ============================================================================

-- 1. รองรับ Soft Delete column บน cms_episodes (ถ้ายังไม่มี)
ALTER TABLE public.cms_episodes
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL;

CREATE INDEX IF NOT EXISTS idx_cms_episodes_active_updated
  ON public.cms_episodes (updated_at DESC)
  WHERE deleted_at IS NULL;

-- 2. ขยายตารางตัวนับรหัสกลาง cms_id_sequences ให้รองรับทั้ง 'FT' และ 'EP'
CREATE TABLE IF NOT EXISTS public.cms_id_sequences (
  prefix TEXT PRIMARY KEY,
  last_value BIGINT NOT NULL DEFAULT 0 CHECK (last_value >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DO $$
DECLARE
  v_constraint RECORD;
BEGIN
  FOR v_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cms_id_sequences'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%prefix%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.cms_id_sequences DROP CONSTRAINT IF EXISTS %I',
      v_constraint.conname
    );
  END LOOP;
END;
$$;

ALTER TABLE public.cms_id_sequences
  ADD CONSTRAINT cms_id_sequences_prefix_check CHECK (prefix IN ('FT', 'EP'));

ALTER TABLE public.cms_id_sequences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cms_id_sequences FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.cms_id_sequences TO authenticated, service_role;

DROP POLICY IF EXISTS "cms_id_sequences_select_approved" ON public.cms_id_sequences;
CREATE POLICY "cms_id_sequences_select_approved"
  ON public.cms_id_sequences
  FOR SELECT
  TO authenticated
  USING (public.is_approved_member());

-- Seed ค่าเริ่มต้นของ 'FT' และ 'EP' จากเลขสูงสุดที่มีอยู่จริงในคลัง (รวมแถวที่ถูกลบ เพื่อไม่นำเลขเก่ามาใช้ซ้ำ)
WITH max_ft AS (
  SELECT COALESCE(
    MAX((SUBSTRING(id FROM '^FT[-_]?(\d+)$'))::BIGINT),
    0
  ) AS max_num
  FROM public.cms_footages
  WHERE id ~ '^FT[-_]?\d+$'
)
INSERT INTO public.cms_id_sequences (prefix, last_value, updated_at)
SELECT 'FT', max_num, NOW()
FROM max_ft
ON CONFLICT (prefix) DO UPDATE
SET
  last_value = GREATEST(public.cms_id_sequences.last_value, EXCLUDED.last_value),
  updated_at = NOW();

WITH max_ep AS (
  SELECT COALESCE(
    MAX((SUBSTRING(id FROM '^EP[-_]?(\d+)$'))::BIGINT),
    0
  ) AS max_num
  FROM public.cms_episodes
  WHERE id ~ '^EP[-_]?\d+$'
)
INSERT INTO public.cms_id_sequences (prefix, last_value, updated_at)
SELECT 'EP', max_num, NOW()
FROM max_ep
ON CONFLICT (prefix) DO UPDATE
SET
  last_value = GREATEST(public.cms_id_sequences.last_value, EXCLUDED.last_value),
  updated_at = NOW();

-- 3. อัปเกรด RPC ออกรหัสแบบ Atomic (รองรับทั้ง FT-xxxx และ EP-xxxx)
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
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้ออกรหัสระบบ'
      USING ERRCODE = '42501';
  END IF;

  IF v_prefix NOT IN ('FT', 'EP') THEN
    RAISE EXCEPTION 'Unsupported ID prefix: % (supported: FT, EP)', v_prefix
      USING ERRCODE = '22023';
  END IF;

  IF v_count < 1 OR v_count > 5000 THEN
    RAISE EXCEPTION 'Invalid allocation count: % (must be 1..5000)', v_count
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.cms_id_sequences (prefix, last_value, updated_at)
  VALUES (v_prefix, 0, NOW())
  ON CONFLICT (prefix) DO NOTHING;

  SELECT last_value
  INTO v_start_val
  FROM public.cms_id_sequences
  WHERE prefix = v_prefix
  FOR UPDATE;

  -- Self-heal forward if any external/manual insert pushed max ID higher
  IF v_prefix = 'FT' THEN
    SELECT COALESCE(
      MAX((SUBSTRING(id FROM '^FT[-_]?(\d+)$'))::BIGINT),
      0
    )
    INTO v_max_existing
    FROM public.cms_footages
    WHERE id ~ '^FT[-_]?\d+$';
  ELSE
    SELECT COALESCE(
      MAX((SUBSTRING(id FROM '^EP[-_]?(\d+)$'))::BIGINT),
      0
    )
    INTO v_max_existing
    FROM public.cms_episodes
    WHERE id ~ '^EP[-_]?\d+$';
  END IF;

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

-- 4. ฟังก์ชันช่วยจัดรูปชื่อตอนและสกัดเลข EP ให้ตรงกับฝั่งแอปพลิเคชัน
CREATE OR REPLACE FUNCTION public.cms_normalize_episode_title(p_title TEXT)
RETURNS TEXT
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT LOWER(
    REGEXP_REPLACE(
      TRIM(COALESCE(p_title, '')),
      '[\s!?.。・\-_–—''"`“”‘’()\[\]{}:;|/\\,]+',
      '',
      'g'
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.cms_parse_positive_int(p_val TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := TRIM(COALESCE(p_val, ''));
  v_parsed BIGINT;
BEGIN
  IF v_clean ~ '^\d+$' THEN
    v_parsed := v_clean::BIGINT;
    IF v_parsed >= 1 AND v_parsed <= 999999 THEN
      RETURN v_parsed::INTEGER;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_parse_title_episode_no(p_title TEXT)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_clean TEXT := TRIM(COALESCE(p_title, ''));
  v_match TEXT[];
  v_num INTEGER;
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;

  -- Priority 1: Explicit EP / ตอน / # marker (e.g. "EP.12", "EP 12", "ตอนที่ 5", "#3")
  v_match := REGEXP_MATCH(v_clean, '(?:ep\.?\s*|ตอน(?:ที่)?\s*|#\s*)(\d{1,4})', 'i');
  IF v_match IS NOT NULL AND array_length(v_match, 1) >= 1 THEN
    v_num := public.cms_parse_positive_int(v_match[1]);
    IF v_num IS NOT NULL THEN
      RETURN v_num;
    END IF;
  END IF;

  -- Priority 2: Trailing standalone number (e.g. "5 อันดับคนไทยตลก 12")
  v_match := REGEXP_MATCH(v_clean, '\s(\d{1,4})\s*$');
  IF v_match IS NOT NULL AND array_length(v_match, 1) >= 1 THEN
    v_num := public.cms_parse_positive_int(v_match[1]);
    IF v_num IS NOT NULL THEN
      RETURN v_num;
    END IF;
  END IF;

  RETURN NULL;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_cms_episodes_norm_title
  ON public.cms_episodes ((public.cms_normalize_episode_title(data->>'title')))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_episodes_series_key
  ON public.cms_episodes (
    (LOWER(TRIM(COALESCE(NULLIF(data->>'seriesId', ''), NULLIF(data->>'mainCategoryTagId', '')))))
  )
  WHERE deleted_at IS NULL;

-- 5. อัปเกรด RPC upsert_cms_entity_with_version_guard เพิ่มด่านกันชื่อ/เลข EP ซ้ำพร้อมกันระดับฐานข้อมูล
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

  -- Episode concurrent identity guard variables
  v_incoming_norm_title TEXT := '';
  v_incoming_series_key TEXT := '';
  v_incoming_ep_no INTEGER := NULL;
  v_incoming_title_ep_no INTEGER := NULL;
  v_existing_norm_title TEXT := '';
  v_existing_series_key TEXT := '';
  v_existing_ep_no INTEGER := NULL;
  v_existing_title_ep_no INTEGER := NULL;
  v_should_check_ep_identity BOOLEAN := FALSE;
  v_title_conflict RECORD;
  v_ep_conflict RECORD;
  v_has_title_conflict BOOLEAN := FALSE;
  v_has_ep_conflict BOOLEAN := FALSE;
  v_conflict_kind TEXT := NULL;
  v_conflict_row RECORD;
  v_suggested_next_ep_no INTEGER := NULL;
  v_conflict_ep_no INTEGER := NULL;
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

  -- Serialize concurrent writes on cms_episodes to eliminate multi-device TOCTOU races
  IF p_table_name = 'cms_episodes' THEN
    PERFORM pg_advisory_xact_lock(hashtext('public.cms_episodes:identity_guard'));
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
    -- Create-Only Guard & Optimistic Version Guard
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
  END IF;

  -- Server-Side Episode Duplicate Identity Guard (normalized title + canonical seriesId/EP no)
  IF p_table_name = 'cms_episodes' THEN
    v_incoming_norm_title := public.cms_normalize_episode_title(p_payload->>'title');
    v_incoming_series_key := LOWER(
      TRIM(
        COALESCE(
          NULLIF(p_payload->>'seriesId', ''),
          NULLIF(p_payload->>'mainCategoryTagId', '')
        )
      )
    );
    v_incoming_ep_no := public.cms_parse_positive_int(p_payload->>'categoryEpisodeNo');
    v_incoming_title_ep_no := public.cms_parse_title_episode_no(p_payload->>'title');

    IF NOT COALESCE(v_found, FALSE) OR COALESCE(p_require_new, FALSE) THEN
      v_should_check_ep_identity := TRUE;
    ELSE
      v_existing_norm_title := public.cms_normalize_episode_title(v_existing_data->>'title');
      v_existing_series_key := LOWER(
        TRIM(
          COALESCE(
            NULLIF(v_existing_data->>'seriesId', ''),
            NULLIF(v_existing_data->>'mainCategoryTagId', '')
          )
        )
      );
      v_existing_ep_no := public.cms_parse_positive_int(v_existing_data->>'categoryEpisodeNo');
      v_existing_title_ep_no := public.cms_parse_title_episode_no(v_existing_data->>'title');

      -- Check on UPDATE only when identity fields changed (avoids blocking publish/link toggles on legacy rows)
      v_should_check_ep_identity :=
        (v_incoming_norm_title IS DISTINCT FROM v_existing_norm_title)
        OR (v_incoming_series_key IS DISTINCT FROM v_existing_series_key)
        OR (v_incoming_ep_no IS DISTINCT FROM v_existing_ep_no)
        OR (v_incoming_title_ep_no IS DISTINCT FROM v_existing_title_ep_no);
    END IF;

    IF v_should_check_ep_identity THEN
      -- 1) Normalized title collision across all active episodes
      IF v_incoming_norm_title <> '' THEN
        SELECT
          e.id,
          e.version,
          e.updated_at,
          e.updated_by_name,
          e.updated_by_email,
          e.data
        INTO v_title_conflict
        FROM public.cms_episodes e
        WHERE e.id <> p_entity_id
          AND e.deleted_at IS NULL
          AND public.cms_normalize_episode_title(e.data->>'title') = v_incoming_norm_title
        ORDER BY e.updated_at DESC
        LIMIT 1;

        v_has_title_conflict := FOUND;
      END IF;

      -- 2) Same canonical series + same EP number (explicit categoryEpisodeNo OR parsed from title)
      IF v_incoming_series_key <> ''
         AND (v_incoming_ep_no IS NOT NULL OR v_incoming_title_ep_no IS NOT NULL) THEN
        SELECT
          e.id,
          e.version,
          e.updated_at,
          e.updated_by_name,
          e.updated_by_email,
          e.data
        INTO v_ep_conflict
        FROM public.cms_episodes e
        WHERE e.id <> p_entity_id
          AND e.deleted_at IS NULL
          AND LOWER(
            TRIM(
              COALESCE(
                NULLIF(e.data->>'seriesId', ''),
                NULLIF(e.data->>'mainCategoryTagId', '')
              )
            )
          ) = v_incoming_series_key
          AND (
            (
              v_incoming_ep_no IS NOT NULL
              AND (
                public.cms_parse_positive_int(e.data->>'categoryEpisodeNo') = v_incoming_ep_no
                OR public.cms_parse_title_episode_no(e.data->>'title') = v_incoming_ep_no
              )
            )
            OR (
              v_incoming_title_ep_no IS NOT NULL
              AND (
                public.cms_parse_positive_int(e.data->>'categoryEpisodeNo') = v_incoming_title_ep_no
                OR public.cms_parse_title_episode_no(e.data->>'title') = v_incoming_title_ep_no
              )
            )
          )
        ORDER BY e.updated_at DESC
        LIMIT 1;

        v_has_ep_conflict := FOUND;
      END IF;

      IF v_has_title_conflict OR v_has_ep_conflict THEN
        IF v_has_title_conflict AND v_has_ep_conflict THEN
          v_conflict_kind := 'BOTH';
          v_conflict_row := v_ep_conflict;
        ELSIF v_has_ep_conflict THEN
          v_conflict_kind := 'EPISODE_NO';
          v_conflict_row := v_ep_conflict;
        ELSE
          v_conflict_kind := 'TITLE';
          v_conflict_row := v_title_conflict;
        END IF;

        IF v_incoming_series_key <> '' THEN
          SELECT COALESCE(
            MAX(
              GREATEST(
                COALESCE(public.cms_parse_positive_int(e.data->>'categoryEpisodeNo'), 0),
                COALESCE(public.cms_parse_title_episode_no(e.data->>'title'), 0)
              )
            ),
            0
          ) + 1
          INTO v_suggested_next_ep_no
          FROM public.cms_episodes e
          WHERE e.deleted_at IS NULL
            AND LOWER(
              TRIM(
                COALESCE(
                  NULLIF(e.data->>'seriesId', ''),
                  NULLIF(e.data->>'mainCategoryTagId', '')
                )
              )
            ) = v_incoming_series_key;
        END IF;

        v_conflict_ep_no := COALESCE(
          public.cms_parse_positive_int(v_conflict_row.data->>'categoryEpisodeNo'),
          public.cms_parse_title_episode_no(v_conflict_row.data->>'title')
        );

        RETURN jsonb_build_object(
          'conflict', TRUE,
          'reason', 'EPISODE_DUPLICATE_IDENTITY',
          'conflict_kind', v_conflict_kind,
          'conflicting_episode_id', v_conflict_row.id,
          'conflicting_episode_title', COALESCE(v_conflict_row.data->>'title', v_conflict_row.id),
          'conflicting_episode_no', v_conflict_ep_no,
          'suggested_next_episode_no', v_suggested_next_ep_no,
          'server_version', COALESCE(v_conflict_row.version, 1),
          'server_updated_at', to_char(COALESCE(v_conflict_row.updated_at, v_now) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'server_updated_by_name', v_conflict_row.updated_by_name,
          'server_updated_by_email', v_conflict_row.updated_by_email,
          'server_data', COALESCE(v_conflict_row.data, '{}'::jsonb) || jsonb_strip_nulls(
            jsonb_build_object(
              'id', v_conflict_row.id,
              'version', COALESCE(v_conflict_row.version, 1),
              'updatedAt', to_char(COALESCE(v_conflict_row.updated_at, v_now) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
              'updatedByName', v_conflict_row.updated_by_name,
              'updatedByEmail', v_conflict_row.updated_by_email
            )
          )
        );
      END IF;
    END IF;
  END IF;

  IF COALESCE(v_found, FALSE) THEN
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
