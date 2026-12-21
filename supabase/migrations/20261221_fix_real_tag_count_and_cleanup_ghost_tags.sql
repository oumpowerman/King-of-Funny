-- ============================================================================
-- Migration: แก้ระบบนับจำนวนแท็กจริง (0 / 1 / 2 / 3+) & ล้างรหัสแท็กผีในคลังฟุตเทจ
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================
-- สิ่งที่สคริปต์นี้ทำ (รันซ้ำได้ปลอดภัย 100% / Idempotent):
--   1. เพิ่มฟังก์ชัน cms_is_staging_tag_id ตัดทั้ง TAG-STAGING และ cat_staging ออก
--   2. อัปเดต Trigger cms_sync_footage_sql_columns ให้คำนวณ real_tag_count เฉพาะแท็กที่มีอยู่จริงใน cms_categories
--   3. เพิ่ม Trigger บน cms_categories เมื่อลบหมวดหมู่ในอนาคต จะถอดรหัสแท็กนั้นออกจากทุกคลิปให้อัตโนมัติ
--   4. ล้างรหัสแท็กผี / แท็กซ้ำ / cat_staging ที่ค้างอยู่ในคลิปเก่าทั้งหมดในครั้งเดียว
--      (ไม่กระทบแท็กจริงที่ยังใช้งานอยู่ และย้ายคลิปที่เหลือ 0 แท็กจริงเป็น ["TAG-STAGING"])
--   5. อัปเดต SQL View (cms_footage_with_metrics) ให้คำนวณจำนวนแท็กจริงแบบ Live เทียบกับ cms_categories
-- วิธีใช้: คัดลอกทั้งหมดไปวางใน Supabase SQL Editor แล้วกด Run
-- ============================================================================

-- 1. Helper ตรวจรหัสแท็กพักทั้งเวอร์ชันปัจจุบันและรุ่นเก่า
CREATE OR REPLACE FUNCTION public.cms_is_staging_tag_id(raw_tag TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(BTRIM(raw_tag), '') IN ('TAG-STAGING', 'cat_staging');
$$;

-- 2. อัปเดต Trigger ซิงก์คอลัมน์ SQL ของ cms_footages ให้ตรวจสอบกับ cms_categories
CREATE OR REPLACE FUNCTION public.cms_sync_footage_sql_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tags_jsonb JSONB;
  v_tags TEXT[];
  v_real_tags TEXT[];
  v_has_categories BOOLEAN := FALSE;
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

  v_tags_jsonb := CASE
    WHEN jsonb_typeof(NEW.data->'tags') = 'array' THEN NEW.data->'tags'
    ELSE '[]'::jsonb
  END;

  SELECT COALESCE(
    ARRAY(
      SELECT tag_id
      FROM (
        SELECT BTRIM(elem) AS tag_id, MIN(ord) AS first_ord
        FROM jsonb_array_elements_text(v_tags_jsonb) WITH ORDINALITY AS t(elem, ord)
        WHERE BTRIM(elem) <> ''
        GROUP BY BTRIM(elem)
      ) dedup
      ORDER BY first_ord
    ),
    ARRAY[]::TEXT[]
  ) INTO v_tags;

  SELECT EXISTS (
    SELECT 1
    FROM public.cms_categories c
    WHERE NOT public.cms_is_staging_tag_id(c.id)
  ) INTO v_has_categories;

  SELECT COALESCE(
    ARRAY(
      SELECT u.x
      FROM unnest(v_tags) WITH ORDINALITY AS u(x, ord)
      WHERE NOT public.cms_is_staging_tag_id(u.x)
        AND (
          NOT v_has_categories
          OR EXISTS (
            SELECT 1
            FROM public.cms_categories c
            WHERE c.id = u.x
          )
        )
      ORDER BY u.ord
    ),
    ARRAY[]::TEXT[]
  ) INTO v_real_tags;

  NEW.tags := v_tags;
  NEW.real_tag_count := COALESCE(array_length(v_real_tags, 1), 0);
  NEW.is_staging := (NEW.real_tag_count = 0);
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

-- 3. Trigger อัตโนมัติเมื่อลบหมวดหมู่ใน cms_categories -> ถอดรหัสแท็กนั้นออกจากทุกคลิปทันที
CREATE OR REPLACE FUNCTION public.cms_cleanup_footages_on_category_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.id IS NULL OR public.cms_is_staging_tag_id(OLD.id) THEN
    RETURN OLD;
  END IF;

  WITH target_rows AS (
    SELECT
      f.id,
      COALESCE(
        ARRAY(
          SELECT tag_id
          FROM (
            SELECT BTRIM(elem) AS tag_id, MIN(ord) AS first_ord
            FROM jsonb_array_elements_text(
              CASE
                WHEN jsonb_typeof(f.data->'tags') = 'array' THEN f.data->'tags'
                ELSE '[]'::jsonb
              END
            ) WITH ORDINALITY AS t(elem, ord)
            WHERE BTRIM(elem) <> ''
              AND BTRIM(elem) <> OLD.id
              AND NOT public.cms_is_staging_tag_id(elem)
              AND EXISTS (
                SELECT 1
                FROM public.cms_categories c
                WHERE c.id = BTRIM(elem)
              )
            GROUP BY BTRIM(elem)
          ) cleaned
          ORDER BY first_ord
        ),
        ARRAY[]::TEXT[]
      ) AS remaining_tags
    FROM public.cms_footages f
    WHERE f.deleted_at IS NULL
      AND f.tags @> ARRAY[OLD.id]
  )
  UPDATE public.cms_footages f
  SET
    data = jsonb_set(
      COALESCE(f.data, '{}'::jsonb),
      '{tags}',
      CASE
        WHEN COALESCE(array_length(tr.remaining_tags, 1), 0) > 0 THEN to_jsonb(tr.remaining_tags)
        ELSE '["TAG-STAGING"]'::jsonb
      END,
      true
    ),
    updated_at = NOW()
  FROM target_rows tr
  WHERE f.id = tr.id;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_cms_categories_cleanup_deleted_tag ON public.cms_categories;
CREATE TRIGGER trg_cms_categories_cleanup_deleted_tag
  AFTER DELETE ON public.cms_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.cms_cleanup_footages_on_category_delete();

-- 4. ล้างรหัสแท็กผี / cat_staging / แท็กซ้ำ ในคลิปเก่าทั้งหมดในครั้งเดียว (Idempotent)
-- นิรภัย: ทำงานเฉพาะเมื่อตาราง cms_categories มีหมวดหมู่จริงอยู่แล้วเท่านั้น
DO $$
DECLARE
  v_has_categories BOOLEAN := FALSE;
  v_cleaned_count INTEGER := 0;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM public.cms_categories c
    WHERE NOT public.cms_is_staging_tag_id(c.id)
  ) INTO v_has_categories;

  IF NOT v_has_categories THEN
    RAISE NOTICE '[cms_footages cleanup] ข้ามการล้างแท็กผี เนื่องจากตาราง cms_categories ยังไม่มีหมวดหมู่จริง';
    RETURN;
  END IF;

  WITH computed AS (
    SELECT
      f.id,
      CASE
        WHEN COALESCE(array_length(clean.active_tags, 1), 0) > 0 THEN to_jsonb(clean.active_tags)
        ELSE '["TAG-STAGING"]'::jsonb
      END AS target_tags_jsonb,
      COALESCE(array_length(clean.active_tags, 1), 0) AS target_real_tag_count,
      (COALESCE(array_length(clean.active_tags, 1), 0) = 0) AS target_is_staging
    FROM public.cms_footages f
    CROSS JOIN LATERAL (
      SELECT COALESCE(
        ARRAY(
          SELECT tag_id
          FROM (
            SELECT BTRIM(elem) AS tag_id, MIN(ord) AS first_ord
            FROM jsonb_array_elements_text(
              CASE
                WHEN jsonb_typeof(f.data->'tags') = 'array' THEN f.data->'tags'
                ELSE '[]'::jsonb
              END
            ) WITH ORDINALITY AS t(elem, ord)
            WHERE BTRIM(elem) <> ''
              AND NOT public.cms_is_staging_tag_id(elem)
              AND EXISTS (
                SELECT 1
                FROM public.cms_categories c
                WHERE c.id = BTRIM(elem)
              )
            GROUP BY BTRIM(elem)
          ) dedup
          ORDER BY first_ord
        ),
        ARRAY[]::TEXT[]
      ) AS active_tags
    ) clean
    WHERE f.deleted_at IS NULL
  )
  UPDATE public.cms_footages f
  SET
    data = jsonb_set(COALESCE(f.data, '{}'::jsonb), '{tags}', c.target_tags_jsonb, true),
    updated_at = NOW()
  FROM computed c
  WHERE f.id = c.id
    AND (
      COALESCE(f.data->'tags', '[]'::jsonb) IS DISTINCT FROM c.target_tags_jsonb
      OR f.real_tag_count IS DISTINCT FROM c.target_real_tag_count
      OR f.is_staging IS DISTINCT FROM c.target_is_staging
    );

  GET DIAGNOSTICS v_cleaned_count = ROW_COUNT;
  RAISE NOTICE '[cms_footages cleanup] ล้างรหัสแท็กผีและรีคำนวณจำนวนแท็กจริงเรียบร้อยแล้ว % รายการ', v_cleaned_count;
END;
$$;

-- 5. อัปเดต SQL View ให้คำนวณ tags, real_tag_count และ is_staging แบบ Live เทียบกับ cms_categories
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
active_cat_meta AS (
  SELECT EXISTS (
    SELECT 1
    FROM public.cms_categories c
    WHERE NOT public.cms_is_staging_tag_id(c.id)
  ) AS has_active_categories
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
  CASE
    WHEN tag_calc.live_real_tag_count > 0 THEN tag_calc.live_active_tags
    ELSE ARRAY['TAG-STAGING']::TEXT[]
  END AS tags,
  tag_calc.live_real_tag_count AS real_tag_count,
  (tag_calc.live_real_tag_count = 0) AS is_staging,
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
CROSS JOIN active_cat_meta acm
CROSS JOIN LATERAL (
  SELECT
    COALESCE(array_agg(t.tag_id ORDER BY t.first_ord), ARRAY[]::TEXT[]) AS live_active_tags,
    COUNT(*)::INTEGER AS live_real_tag_count
  FROM (
    SELECT BTRIM(raw_tag) AS tag_id, MIN(ord) AS first_ord
    FROM unnest(COALESCE(f.tags, ARRAY[]::TEXT[])) WITH ORDINALITY AS u(raw_tag, ord)
    WHERE BTRIM(raw_tag) <> ''
      AND NOT public.cms_is_staging_tag_id(raw_tag)
      AND (
        NOT acm.has_active_categories
        OR EXISTS (
          SELECT 1
          FROM public.cms_categories c
          WHERE c.id = BTRIM(raw_tag)
        )
      )
    GROUP BY BTRIM(raw_tag)
  ) t
) tag_calc
LEFT JOIN usage_agg ua ON ua.footage_id = f.id
WHERE f.deleted_at IS NULL;

GRANT SELECT ON public.cms_footage_with_metrics TO authenticated, anon;
