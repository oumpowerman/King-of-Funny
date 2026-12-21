/**
 * Modular SQL block for active-category tag validation (`cms_categories`),
 * staging exclusion (`TAG-STAGING`, `cat_staging`), automatic category-delete cleanup,
 * and safe one-shot ghost-tag cleanup on `public.cms_footages`.
 */
export const CMS_SUPABASE_TAG_SYNC_AND_CLEANUP_SQL = `CREATE OR REPLACE FUNCTION public.cms_is_staging_tag_id(raw_tag TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(BTRIM(raw_tag), '') IN ('TAG-STAGING', 'cat_staging');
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
--    (นับเฉพาะแท็กที่มีตัวตนจริงใน cms_categories และตัด TAG-STAGING / cat_staging ออก)
-- ----------------------------------------------------------------------------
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

-- Trigger อัตโนมัติเมื่อลบหมวดหมู่ใน cms_categories -> ถอดรหัสแท็กนั้นออกจากทุกคลิปทันที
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

-- Backfill คอลัมน์ SQL จาก JSONB เดิม (เฉพาะแถวที่ยังไม่ได้ Backfill)
UPDATE public.cms_footages
SET data = data
WHERE deleted_at IS NULL
  AND (
    title = ''
    OR created_date IS NULL
    OR (
      jsonb_typeof(data->'tags') = 'array'
      AND jsonb_array_length(data->'tags') > 0
      AND array_length(tags, 1) IS NULL
    )
  );

-- ล้างรหัสแท็กผี / cat_staging / แท็กซ้ำ ในคลิปเก่าทั้งหมดอย่างปลอดภัย (Idempotent)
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
$$;`;
