/**
 * Idempotent PostgreSQL Migration Script for Server-Side Search, Filtering,
 * Normalized SQL Columns, Indexes, Cooldown SQL View, and Pagination RPC
 * on `public.cms_footages` (with zero disruption to existing JSONB rows).
 */
export const CMS_SUPABASE_FOOTAGE_SERVER_SEARCH_SQL = `-- ============================================================================
-- เรียงเรื่องลั่น CMS — สคริปต์อัปเกรด Server-Side Search & Pagination (คลังฟุตเทจ)
-- คุณสมบัติ:
--   1. แยกคอลัมน์ SQL ปกติ + Audit + Soft Delete (deleted_at) บน cms_footages (คง JSONB เดิมไว้)
--   2. Trigger ซิงก์ข้อมูลจาก data JSONB -> คอลัมน์ SQL อัตโนมัติ + Backfill ข้อมูลเดิม
--   3. สร้าง Index (GIN Tags, pg_trgm Search, Composite Filter Indexes) รองรับ 10,000+ รายการ
--   4. สร้าง SQL View (cms_footage_with_metrics) คำนวณจำนวนครั้งที่ใช้และสถานะวันพัก 4 สี
--   5. สร้าง RPC (search_cms_footages_page) ค้นหา กรอง นับยอด และแบ่งหน้าจาก Server ใน 1 Query
-- วิธีใช้: คัดลอกทั้งหมดไปวางใน Supabase SQL Editor แล้วกด Run (รันซ้ำได้อย่างปลอดภัย)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- 1. Helper Functions (ต้องตรงกับ Logic ฝั่ง Frontend)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cms_has_real_drive_link(raw_url TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_url IS NULL OR BTRIM(raw_url) = '' THEN FALSE
    WHEN LOWER(BTRIM(raw_url)) IN ('-', '#', 'none', 'null', 'undefined', 'n/a') THEN FALSE
    WHEN BTRIM(raw_url) ILIKE 'MISSING-DRIVE-%' THEN FALSE
    ELSE TRUE
  END;
$$;

CREATE OR REPLACE FUNCTION public.cms_is_auto_placeholder_note(raw_text TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN raw_text IS NULL OR BTRIM(raw_text) = '' THEN TRUE
    WHEN BTRIM(raw_text) IN ('-', '—', 'ไม่มี') THEN TRUE
    WHEN BTRIM(raw_text) ~* '^(พักรอจัดหมวดหมู่|นำเข้าจากโฟลเดอร์|นำเข้าแบบข้อความ|ส่งลิงก์ผ่าน\s*LINE\s*OA|บันทึกด่วนจาก\s+|หั่นจากโฟลเดอร์|ช็อตจากโฟลเดอร์ย่อย|ซิงค์จากตาราง|EP\s*:)' THEN TRUE
    ELSE FALSE
  END;
$$;

CREATE OR REPLACE FUNCTION public.cms_has_real_punchline(
  has_explicit_punchline BOOLEAN,
  punchline_note TEXT,
  mascot_notes TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_clean TEXT;
  v_raw TEXT;
  v_match TEXT[];
BEGIN
  IF has_explicit_punchline THEN
    v_clean := BTRIM(COALESCE(punchline_note, ''));
    IF v_clean = '' THEN
      RETURN FALSE;
    END IF;
    RETURN NOT public.cms_is_auto_placeholder_note(v_clean);
  END IF;

  v_raw := BTRIM(COALESCE(mascot_notes, ''));
  IF v_raw = '' THEN
    RETURN FALSE;
  END IF;

  v_match := regexp_match(v_raw, 'คำสร้อย\s*:\s*([^·|\n]+)', 'i');
  IF v_match IS NOT NULL AND array_length(v_match, 1) >= 1 THEN
    RETURN NOT public.cms_is_auto_placeholder_note(BTRIM(v_match[1]));
  END IF;

  IF v_raw ~* 'ชื่ออันดับ\s*:\s*([^·|\n]+)' THEN
    RETURN FALSE;
  END IF;

  RETURN NOT public.cms_is_auto_placeholder_note(v_raw);
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_safe_parse_date(raw_text TEXT)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_match TEXT[];
BEGIN
  IF raw_text IS NULL OR BTRIM(raw_text) = '' THEN
    RETURN NULL;
  END IF;
  v_match := regexp_match(BTRIM(raw_text), '^(\d{4}-\d{2}-\d{2})');
  IF v_match IS NOT NULL AND array_length(v_match, 1) >= 1 THEN
    BEGIN
      RETURN v_match[1]::DATE;
    EXCEPTION WHEN OTHERS THEN
      RETURN NULL;
    END;
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.cms_extract_numeric_id_order(raw_id TEXT)
RETURNS BIGINT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    NULLIF((regexp_match(COALESCE(raw_id, ''), '(\d+)$'))[1], '')::BIGINT,
    9223372036854775807
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. เพิ่มคอลัมน์ SQL ปกติ + Audit & Soft Delete บน cms_footages และ cms_episodes
-- ----------------------------------------------------------------------------
ALTER TABLE public.cms_footages
  ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS standard_file_name TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rank_title TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS punchline_note TEXT NULL,
  ADD COLUMN IF NOT EXISTS ingestion_flow TEXT NOT NULL DEFAULT 'DIRECT_1_TO_1',
  ADD COLUMN IF NOT EXISTS source_id TEXT NULL,
  ADD COLUMN IF NOT EXISTS tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS real_tag_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS is_staging BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS has_drive_link BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS has_punchline BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS created_date DATE NULL,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS created_by UUID NULL,
  ADD COLUMN IF NOT EXISTS updated_by UUID NULL,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;

ALTER TABLE public.cms_episodes
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;

-- ----------------------------------------------------------------------------
-- 3. Trigger ซิงก์คอลัมน์ SQL จาก data JSONB อัตโนมัติทุกการเพิ่ม/แก้ไข
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cms_sync_footage_sql_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tags TEXT[];
  v_real_tags TEXT[];
BEGIN
  IF NEW.data IS NULL THEN
    NEW.data := '{}'::jsonb;
  END IF;

  NEW.title := COALESCE(NEW.data->>'title', '');
  NEW.standard_file_name := COALESCE(NEW.data->>'standardFileName', '');
  NEW.rank_title := COALESCE(NEW.data->>'rankTitle', '');
  NEW.punchline_note := CASE
    WHEN NEW.data ? 'punchlineNote' THEN NEW.data->>'punchlineNote'
    ELSE NULL
  END;
  NEW.ingestion_flow := CASE
    WHEN COALESCE(NEW.data->>'ingestionFlow', '') = 'SPLIT_1_TO_N' THEN 'SPLIT_1_TO_N'
    ELSE 'DIRECT_1_TO_1'
  END;
  NEW.source_id := NULLIF(BTRIM(COALESCE(NEW.data->>'sourceId', '')), '');

  SELECT COALESCE(
    ARRAY(
      SELECT DISTINCT BTRIM(t)
      FROM jsonb_array_elements_text(COALESCE(NEW.data->'tags', '[]'::jsonb)) AS t
      WHERE BTRIM(t) <> ''
    ),
    ARRAY[]::TEXT[]
  ) INTO v_tags;

  SELECT COALESCE(
    ARRAY(
      SELECT x FROM unnest(v_tags) AS x WHERE x <> 'TAG-STAGING'
    ),
    ARRAY[]::TEXT[]
  ) INTO v_real_tags;

  NEW.tags := v_tags;
  NEW.real_tag_count := COALESCE(array_length(v_real_tags, 1), 0);
  NEW.is_staging := (NEW.real_tag_count = 0) OR ('TAG-STAGING' = ANY(v_tags));
  NEW.has_drive_link := public.cms_has_real_drive_link(NEW.data->>'driveFileUrl');
  NEW.has_punchline := public.cms_has_real_punchline(
    NEW.data ? 'punchlineNote',
    NEW.punchline_note,
    NEW.data->>'mascotNotes'
  );
  NEW.created_date := public.cms_safe_parse_date(NEW.data->>'createdAt');

  IF NEW.updated_at IS NULL THEN
    NEW.updated_at := NOW();
  END IF;
  IF NEW.created_at IS NULL THEN
    NEW.created_at := NEW.updated_at;
  END IF;
  IF NEW.version IS NULL OR NEW.version < 1 THEN
    NEW.version := 1;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cms_footages_sync_sql_columns ON public.cms_footages;
CREATE TRIGGER trg_cms_footages_sync_sql_columns
  BEFORE INSERT OR UPDATE ON public.cms_footages
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_sync_footage_sql_columns();

-- Backfill คอลัมน์ SQL จาก JSONB เดิมที่มีอยู่ทั้งหมด (ปลอดภัย รันซ้ำได้)
UPDATE public.cms_footages
SET data = data
WHERE title = ''
   OR created_date IS NULL
   OR (jsonb_array_length(COALESCE(data->'tags', '[]'::jsonb)) > 0 AND array_length(tags, 1) IS NULL);

-- ----------------------------------------------------------------------------
-- 4. Indexes สำหรับค้นหา กรอง และเรียงลำดับความเร็วสูง (10,000+ รายการ)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_cms_footages_tags_gin
  ON public.cms_footages USING GIN (tags)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_title_trgm
  ON public.cms_footages USING GIN (title gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_std_name_trgm
  ON public.cms_footages USING GIN (standard_file_name gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_rank_title_trgm
  ON public.cms_footages USING GIN (rank_title gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_id_trgm
  ON public.cms_footages USING GIN (id gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_filter_composite
  ON public.cms_footages (is_staging, ingestion_flow, has_drive_link, has_punchline, created_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_tag_count_date
  ON public.cms_footages (real_tag_count, created_date DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_source_id
  ON public.cms_footages (source_id)
  WHERE source_id IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_episodes_active_updated
  ON public.cms_episodes (updated_at DESC)
  WHERE deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 5. SQL View: คำนวณประวัติการใช้ฟุตเทจและสถานะวันพัก 4 สีแบบ Live บน PostgreSQL
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cms_footage_with_metrics
WITH (security_invoker = true)
AS
WITH rules AS (
  SELECT
    GREATEST(1, COALESCE((s.data->>'cooldownDays')::INTEGER, 14)) AS red_cooldown_days,
    GREATEST(
      GREATEST(1, COALESCE((s.data->>'cooldownDays')::INTEGER, 14)),
      COALESCE((s.data->>'greenReadyDays')::INTEGER, 30)
    ) AS green_ready_days,
    GREATEST(2, COALESCE((s.data->>'maxTotalUsageCount')::INTEGER, 8)) AS red_max_total_usage,
    GREATEST(1, COALESCE((s.data->>'maxUsagePer90Days')::INTEGER, 3)) AS yellow_usage_90d,
    GREATEST(1, COALESCE((s.data->>'yellowTotalUsageCount')::INTEGER, 4)) AS yellow_total_usage
  FROM (SELECT 1) AS dummy
  LEFT JOIN public.cms_system_settings s ON s.id = 'global_rules'
),
ep_dates AS (
  SELECT
    COALESCE(MAX(public.cms_safe_parse_date(e.data->>'publishDate')), DATE '2026-11-09') AS max_ep_date
  FROM public.cms_episodes e
  WHERE e.deleted_at IS NULL
),
ref_today AS (
  SELECT GREATEST(CURRENT_DATE, DATE '2026-11-09', ep_dates.max_ep_date) AS today_date
  FROM ep_dates
),
ep_slot_usages AS (
  SELECT DISTINCT
    e.id AS episode_id,
    BTRIM(slot->>'footageId') AS footage_id,
    public.cms_safe_parse_date(e.data->>'publishDate') AS publish_date
  FROM public.cms_episodes e
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(e.data->'rankings', '[]'::jsonb)) AS slot
  WHERE e.deleted_at IS NULL
    AND NULLIF(BTRIM(COALESCE(slot->>'footageId', '')), '') IS NOT NULL
),
usage_agg AS (
  SELECT
    u.footage_id,
    COUNT(*)::INTEGER AS total_usage_count,
    COUNT(*) FILTER (
      WHERE u.publish_date IS NOT NULL
        AND (rt.today_date - u.publish_date) <= 30
    )::INTEGER AS usage_last_30_days,
    COUNT(*) FILTER (
      WHERE u.publish_date IS NOT NULL
        AND (rt.today_date - u.publish_date) <= 90
    )::INTEGER AS usage_last_90_days,
    MAX(u.publish_date) AS last_used_date,
    CASE
      WHEN MAX(u.publish_date) IS NULL THEN NULL
      ELSE GREATEST(0, (rt.today_date - MAX(u.publish_date)))::INTEGER
    END AS days_since_last_used
  FROM ep_slot_usages u
  CROSS JOIN ref_today rt
  GROUP BY u.footage_id, rt.today_date
)
SELECT
  f.id,
  f.updated_at,
  f.version,
  f.data,
  f.title,
  f.standard_file_name,
  f.rank_title,
  f.punchline_note,
  f.ingestion_flow,
  f.source_id,
  f.tags,
  f.real_tag_count,
  f.is_staging,
  f.has_drive_link,
  f.has_punchline,
  f.created_date,
  COALESCE(ua.total_usage_count, 0) AS total_usage_count,
  COALESCE(ua.usage_last_30_days, 0) AS usage_last_30_days,
  COALESCE(ua.usage_last_90_days, 0) AS usage_last_90_days,
  ua.days_since_last_used,
  to_char(ua.last_used_date, 'YYYY-MM-DD') AS last_used_date,
  CASE
    WHEN COALESCE(ua.total_usage_count, 0) = 0 THEN 'NEW_UNTOUCHED'
    WHEN (ua.days_since_last_used IS NOT NULL AND ua.days_since_last_used < r.red_cooldown_days)
      OR COALESCE(ua.total_usage_count, 0) >= r.red_max_total_usage THEN 'RECENT_COOLDOWN'
    WHEN (ua.days_since_last_used IS NOT NULL AND ua.days_since_last_used < r.green_ready_days)
      OR COALESCE(ua.usage_last_90_days, 0) >= r.yellow_usage_90d
      OR COALESCE(ua.total_usage_count, 0) >= r.yellow_total_usage THEN 'HIGH_VELOCITY_WARNING'
    ELSE 'READY_FRESH'
  END AS cooldown_status
FROM public.cms_footages f
CROSS JOIN rules r
LEFT JOIN usage_agg ua ON ua.footage_id = f.id
WHERE f.deleted_at IS NULL;

-- ----------------------------------------------------------------------------
-- 6. RPC ค้นหา กรอง นับยอด และแบ่งหน้าฝั่ง Server (1 Round-Trip)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_cms_footages_page(
  p_search TEXT DEFAULT '',
  p_search_tag_ids TEXT[] DEFAULT NULL,
  p_tag_ids TEXT[] DEFAULT NULL,
  p_tag_match_mode TEXT DEFAULT 'AND',
  p_group_tag_ids TEXT[] DEFAULT NULL,
  p_staging_only BOOLEAN DEFAULT FALSE,
  p_status_filter TEXT DEFAULT 'ALL',
  p_flow_filter TEXT DEFAULT 'ALL',
  p_action_filter TEXT DEFAULT 'ALL',
  p_ready5_tag_ids TEXT[] DEFAULT NULL,
  p_all_new5_tag_ids TEXT[] DEFAULT NULL,
  p_smart_mix_tag_ids TEXT[] DEFAULT NULL,
  p_duplicate_ids TEXT[] DEFAULT NULL,
  p_punchline_filter TEXT DEFAULT 'ALL',
  p_tag_count_filter TEXT DEFAULT 'ALL',
  p_year TEXT DEFAULT 'ALL',
  p_month TEXT DEFAULT 'ALL',
  p_day TEXT DEFAULT 'ALL',
  p_subfolder TEXT DEFAULT 'ALL',
  p_sort_by TEXT DEFAULT 'REST_DAYS_DESC',
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 9
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_page INTEGER := GREATEST(1, COALESCE(p_page, 1));
  v_page_size INTEGER := LEAST(100, GREATEST(1, COALESCE(p_page_size, 9)));
  v_offset INTEGER := (v_page - 1) * v_page_size;
  v_tokens TEXT[];
  v_result JSONB;
BEGIN
  v_tokens := ARRAY(
    SELECT BTRIM(tok)
    FROM unnest(regexp_split_to_array(COALESCE(p_search, ''), '\s+')) AS tok
    WHERE BTRIM(tok) <> ''
  );

  WITH scoped AS (
    SELECT m.*
    FROM public.cms_footage_with_metrics m
    WHERE
      CASE
        WHEN p_staging_only THEN m.is_staging = TRUE
        WHEN p_tag_ids IS NOT NULL AND COALESCE(array_length(p_tag_ids, 1), 0) > 0 THEN
          m.is_staging = FALSE
          AND CASE
            WHEN UPPER(COALESCE(p_tag_match_mode, 'AND')) = 'OR' THEN m.tags && p_tag_ids
            ELSE m.tags @> p_tag_ids
          END
        WHEN p_group_tag_ids IS NOT NULL AND COALESCE(array_length(p_group_tag_ids, 1), 0) > 0 THEN
          m.is_staging = FALSE AND m.tags && p_group_tag_ids
        ELSE TRUE
      END
  ),
  scope_metrics AS (
    SELECT
      COUNT(*)::INTEGER AS total,
      COUNT(*) FILTER (WHERE cooldown_status IN ('NEW_UNTOUCHED', 'READY_FRESH'))::INTEGER AS usable,
      COUNT(*) FILTER (WHERE cooldown_status = 'NEW_UNTOUCHED')::INTEGER AS new_untouched,
      COUNT(*) FILTER (WHERE cooldown_status = 'READY_FRESH')::INTEGER AS ready_fresh,
      COUNT(*) FILTER (WHERE cooldown_status IN ('HIGH_VELOCITY_WARNING', 'RECENT_COOLDOWN'))::INTEGER AS in_cooldown
    FROM scoped
  ),
  pre_punchline AS (
    SELECT s.*
    FROM scoped s
    WHERE
      (p_year = 'ALL' OR (s.created_date IS NOT NULL AND to_char(s.created_date, 'YYYY') = p_year))
      AND (p_month = 'ALL' OR (s.created_date IS NOT NULL AND to_char(s.created_date, 'MM') = p_month))
      AND (
        p_day = 'ALL'
        OR (
          s.created_date IS NOT NULL
          AND p_day ~ '^\d+$'
          AND EXTRACT(DAY FROM s.created_date)::INTEGER = p_day::INTEGER
        )
      )
      AND (p_subfolder = 'ALL' OR s.ingestion_flow = p_subfolder)
      AND (p_flow_filter = 'ALL' OR s.ingestion_flow = p_flow_filter)
      AND (
        p_status_filter = 'ALL'
        OR (p_status_filter = 'RECENT_COOLDOWN' AND s.cooldown_status IN ('RECENT_COOLDOWN', 'HIGH_VELOCITY_WARNING'))
        OR (p_status_filter <> 'RECENT_COOLDOWN' AND s.cooldown_status = p_status_filter)
      )
      AND (
        p_action_filter = 'ALL'
        OR (p_action_filter = 'UNTAGGED_ONLY' AND s.is_staging = TRUE)
        OR (p_action_filter = 'MISSING_DRIVE_ONLY' AND s.has_drive_link = FALSE)
        OR (p_action_filter = 'HIGH_VELOCITY_WARNING' AND s.cooldown_status = 'HIGH_VELOCITY_WARNING')
        OR (p_action_filter = 'DUPLICATES_ONLY' AND p_duplicate_ids IS NOT NULL AND s.id = ANY(p_duplicate_ids))
        OR (
          p_action_filter = 'CATEGORY_READY_5'
          AND s.is_staging = FALSE
          AND s.cooldown_status IN ('NEW_UNTOUCHED', 'READY_FRESH')
          AND p_ready5_tag_ids IS NOT NULL
          AND s.tags && p_ready5_tag_ids
        )
        OR (
          p_action_filter = 'RECIPE_ALL_NEW'
          AND s.is_staging = FALSE
          AND s.cooldown_status = 'NEW_UNTOUCHED'
          AND p_all_new5_tag_ids IS NOT NULL
          AND s.tags && p_all_new5_tag_ids
        )
        OR (
          p_action_filter = 'RECIPE_SMART_MIX'
          AND s.is_staging = FALSE
          AND s.cooldown_status IN ('NEW_UNTOUCHED', 'READY_FRESH')
          AND p_smart_mix_tag_ids IS NOT NULL
          AND s.tags && p_smart_mix_tag_ids
        )
      )
      AND (
        COALESCE(array_length(v_tokens, 1), 0) = 0
        OR NOT EXISTS (
          SELECT 1
          FROM unnest(v_tokens) AS tok
          WHERE NOT (
            s.id ILIKE '%' || tok || '%'
            OR s.title ILIKE '%' || tok || '%'
            OR s.standard_file_name ILIKE '%' || tok || '%'
            OR s.rank_title ILIKE '%' || tok || '%'
            OR COALESCE(s.punchline_note, '') ILIKE '%' || tok || '%'
            OR COALESCE(s.data->>'mascotNotes', '') ILIKE '%' || tok || '%'
            OR COALESCE(s.source_id, '') ILIKE '%' || tok || '%'
            OR (p_search_tag_ids IS NOT NULL AND s.tags && p_search_tag_ids)
          )
        )
      )
  ),
  punchline_counts AS (
    SELECT
      COUNT(*)::INTEGER AS all_cnt,
      COUNT(*) FILTER (WHERE has_punchline = FALSE)::INTEGER AS missing_cnt,
      COUNT(*) FILTER (WHERE has_punchline = TRUE)::INTEGER AS has_cnt
    FROM pre_punchline
  ),
  after_punchline AS (
    SELECT p.*
    FROM pre_punchline p
    WHERE
      p_punchline_filter = 'ALL'
      OR (p_punchline_filter = 'MISSING' AND p.has_punchline = FALSE)
      OR (p_punchline_filter = 'HAS_PUNCHLINE' AND p.has_punchline = TRUE)
  ),
  tag_count_summary AS (
    SELECT
      COUNT(*)::INTEGER AS all_cnt,
      COUNT(*) FILTER (WHERE real_tag_count = 0)::INTEGER AS zero_cnt,
      COUNT(*) FILTER (WHERE real_tag_count = 1)::INTEGER AS one_cnt,
      COUNT(*) FILTER (WHERE real_tag_count = 2)::INTEGER AS two_cnt,
      COUNT(*) FILTER (WHERE real_tag_count >= 3)::INTEGER AS three_plus_cnt
    FROM after_punchline
  ),
  final_filtered AS (
    SELECT a.*
    FROM after_punchline a
    WHERE
      p_tag_count_filter = 'ALL'
      OR (p_tag_count_filter = 'ZERO' AND a.real_tag_count = 0)
      OR (p_tag_count_filter = 'ONE' AND a.real_tag_count = 1)
      OR (p_tag_count_filter = 'TWO' AND a.real_tag_count = 2)
      OR (p_tag_count_filter = 'THREE_PLUS' AND a.real_tag_count >= 3)
  ),
  total_meta AS (
    SELECT COUNT(*)::INTEGER AS total_count FROM final_filtered
  ),
  paged_items AS (
    SELECT
      jsonb_build_object(
        'data', f.data,
        'version', f.version,
        'updatedAt', f.updated_at,
        'totalUsageCount', f.total_usage_count,
        'usageLast30Days', f.usage_last_30_days,
        'usageLast90Days', f.usage_last_90_days,
        'daysSinceLastUsed', f.days_since_last_used,
        'lastUsedDate', f.last_used_date,
        'cooldownStatus', f.cooldown_status
      ) AS row_json
    FROM final_filtered f
    ORDER BY
      CASE WHEN p_sort_by = 'TAG_COUNT_ASC' THEN f.real_tag_count END ASC NULLS LAST,
      CASE WHEN p_sort_by = 'TAG_COUNT_DESC' THEN f.real_tag_count END DESC NULLS LAST,
      CASE WHEN p_sort_by = 'REST_DAYS_DESC' THEN COALESCE(f.days_since_last_used, 9999) END DESC,
      CASE WHEN p_sort_by = 'REST_DAYS_ASC' THEN COALESCE(f.days_since_last_used, -1) END ASC,
      CASE WHEN p_sort_by = 'USAGE_90D_ASC' THEN f.usage_last_90_days END ASC,
      CASE WHEN p_sort_by = 'USAGE_90D_DESC' THEN f.usage_last_90_days END DESC,
      CASE WHEN p_sort_by = 'NEWEST_CREATED' THEN f.created_date END DESC NULLS LAST,
      CASE WHEN p_sort_by = 'OLDEST_CREATED' THEN f.created_date END ASC NULLS LAST,
      CASE WHEN p_sort_by = 'TITLE_ASC' THEN f.title END ASC,
      CASE WHEN p_sort_by = 'TITLE_DESC' THEN f.title END DESC,
      CASE WHEN p_sort_by = 'ID_ASC' THEN public.cms_extract_numeric_id_order(f.id) END ASC,
      CASE WHEN p_sort_by = 'ID_DESC' THEN public.cms_extract_numeric_id_order(f.id) END DESC,
      public.cms_extract_numeric_id_order(f.id) DESC
    LIMIT v_page_size
    OFFSET v_offset
  )
  SELECT jsonb_build_object(
    'totalCount', (SELECT total_count FROM total_meta),
    'items', COALESCE((SELECT jsonb_agg(row_json) FROM paged_items), '[]'::jsonb),
    'scopeMetrics', (
      SELECT jsonb_build_object(
        'total', total,
        'usable', usable,
        'newUntouched', new_untouched,
        'readyFresh', ready_fresh,
        'inCooldown', in_cooldown
      ) FROM scope_metrics
    ),
    'punchlineCounts', (
      SELECT jsonb_build_object(
        'all', all_cnt,
        'missing', missing_cnt,
        'hasPunchline', has_cnt
      ) FROM punchline_counts
    ),
    'tagCountSummary', (
      SELECT jsonb_build_object(
        'all', all_cnt,
        'zero', zero_cnt,
        'one', one_cnt,
        'two', two_cnt,
        'threePlus', three_plus_cnt
      ) FROM tag_count_summary
    )
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.search_cms_footages_page(
  TEXT, TEXT[], TEXT[], TEXT, TEXT[], BOOLEAN, TEXT, TEXT, TEXT,
  TEXT[], TEXT[], TEXT[], TEXT[], TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.search_cms_footages_page(
  TEXT, TEXT[], TEXT[], TEXT, TEXT[], BOOLEAN, TEXT, TEXT, TEXT,
  TEXT[], TEXT[], TEXT[], TEXT[], TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, INTEGER
) TO authenticated, anon;

GRANT SELECT ON public.cms_footage_with_metrics TO authenticated, anon;
`;
