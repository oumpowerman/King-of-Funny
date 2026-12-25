-- ============================================================================
-- Migration: Scalable Footage Duplicate & Trigram Similarity Search (10,000+ rows)
-- Target: Supabase PostgreSQL (Multi-Channel CMS)
-- Safe to run multiple times (100% Idempotent)
-- ============================================================================
-- สิ่งที่สคริปต์นี้ทำ:
--   1. เปิดใช้งาน pg_trgm extension และสร้าง GIN Trigram Index บน cms_footages.title
--   2. สร้าง B-Tree Expression Indexes สำหรับ Drive File ID และ Original URL เพื่อตรวจลิงก์ซ้ำใน O(log N)
--   3. สร้างฟังก์ชัน RPC `search_similar_footages` (จำกัดผลลัพธ์สูงสุด 30 แถว, ตรวจสิทธิ์ is_approved_member)
--      รองรับการกด "ตรวจฐานข้อมูลกลาง (Cloud)" จากตารางเปรียบเทียบฟุตเทจ
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- 1. Helper Functions (IMMUTABLE for expression indexing)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cms_extract_drive_file_id(raw_url TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT COALESCE(
    NULLIF(substring(COALESCE(raw_url, '') FROM '/(?:file/d|d|folders)/([A-Za-z0-9_-]{10,})'), ''),
    NULLIF(substring(COALESCE(raw_url, '') FROM '[?&]id=([A-Za-z0-9_-]{10,})'), '')
  );
$$;

CREATE OR REPLACE FUNCTION public.cms_normalize_media_url(raw_url TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT NULLIF(
    regexp_replace(
      lower(btrim(split_part(COALESCE(raw_url, ''), '#', 1))),
      '/+$',
      ''
    ),
    ''
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Scalable Indexes on public.cms_footages (Active Non-Deleted Rows Only)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_cms_footages_title_trgm_active
  ON public.cms_footages
  USING GIN (lower(title) gin_trgm_ops)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_drive_id_active
  ON public.cms_footages (public.cms_extract_drive_file_id(data->>'driveFileUrl'))
  WHERE deleted_at IS NULL
    AND public.cms_extract_drive_file_id(data->>'driveFileUrl') IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_cms_footages_orig_url_active
  ON public.cms_footages (public.cms_normalize_media_url(data->>'originalUrl'))
  WHERE deleted_at IS NULL
    AND public.cms_normalize_media_url(data->>'originalUrl') IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. RPC: search_similar_footages
--    Bounded server-side duplicate & similarity lookup (max 30 rows)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.search_similar_footages(
  p_title TEXT DEFAULT '',
  p_original_url TEXT DEFAULT '',
  p_drive_url TEXT DEFAULT '',
  p_limit INT DEFAULT 25
)
RETURNS TABLE (
  id TEXT,
  title TEXT,
  original_url TEXT,
  drive_file_url TEXT,
  duration_sec INT,
  tags TEXT[],
  thumbnail_url TEXT,
  punchline_note TEXT,
  created_at TIMESTAMPTZ,
  created_by_name TEXT,
  similarity_score INT,
  match_kind TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_title TEXT := lower(btrim(COALESCE(p_title, '')));
  v_norm_orig_url TEXT := public.cms_normalize_media_url(p_original_url);
  v_norm_drive_url TEXT := public.cms_normalize_media_url(p_drive_url);
  v_drive_id TEXT := COALESCE(
    public.cms_extract_drive_file_id(p_drive_url),
    public.cms_extract_drive_file_id(p_original_url)
  );
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 30);
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_approved_member() THEN
    RAISE EXCEPTION 'Forbidden: บัญชีนี้ไม่ได้รับอนุญาตให้เข้าถึงคลังฟุตเทจ'
      USING ERRCODE = '42501';
  END IF;

  IF v_clean_title = '' AND v_norm_orig_url IS NULL AND v_drive_id IS NULL AND v_norm_drive_url IS NULL THEN
    RETURN;
  END IF;

  -- Lower pg_trgm threshold locally for this transaction so GIN index (`%`) catches Thai partial matches
  PERFORM set_config('pg_trgm.similarity_threshold', '0.22', true);

  RETURN QUERY
  WITH candidate_matches AS (
    -- A. Exact Google Drive File ID or Drive URL
    SELECT
      f.id,
      f.title,
      NULLIF(btrim(COALESCE(f.data->>'originalUrl', '')), '') AS original_url,
      NULLIF(btrim(COALESCE(f.data->>'driveFileUrl', '')), '') AS drive_file_url,
      CASE
        WHEN (f.data->>'durationSec') ~ '^[0-9]+$' THEN (f.data->>'durationSec')::INT
        ELSE NULL
      END AS duration_sec,
      COALESCE(f.tags, ARRAY[]::TEXT[]) AS tags,
      NULLIF(btrim(COALESCE(f.data->>'thumbnailUrl', '')), '') AS thumbnail_url,
      COALESCE(f.punchline_note, NULLIF(btrim(COALESCE(f.data->>'punchlineNote', '')), '')) AS punchline_note,
      f.created_at,
      COALESCE(f.created_by_name, NULLIF(btrim(COALESCE(f.data->>'createdByName', '')), '')) AS created_by_name,
      100::INT AS similarity_score,
      'DRIVE_LINK'::TEXT AS match_kind
    FROM public.cms_footages f
    WHERE f.deleted_at IS NULL
      AND (
        (v_drive_id IS NOT NULL AND public.cms_extract_drive_file_id(f.data->>'driveFileUrl') = v_drive_id)
        OR (v_norm_drive_url IS NOT NULL AND public.cms_normalize_media_url(f.data->>'driveFileUrl') = v_norm_drive_url)
      )

    UNION ALL

    -- B. Exact Normalized Original URL
    SELECT
      f.id,
      f.title,
      NULLIF(btrim(COALESCE(f.data->>'originalUrl', '')), '') AS original_url,
      NULLIF(btrim(COALESCE(f.data->>'driveFileUrl', '')), '') AS drive_file_url,
      CASE
        WHEN (f.data->>'durationSec') ~ '^[0-9]+$' THEN (f.data->>'durationSec')::INT
        ELSE NULL
      END AS duration_sec,
      COALESCE(f.tags, ARRAY[]::TEXT[]) AS tags,
      NULLIF(btrim(COALESCE(f.data->>'thumbnailUrl', '')), '') AS thumbnail_url,
      COALESCE(f.punchline_note, NULLIF(btrim(COALESCE(f.data->>'punchlineNote', '')), '')) AS punchline_note,
      f.created_at,
      COALESCE(f.created_by_name, NULLIF(btrim(COALESCE(f.data->>'createdByName', '')), '')) AS created_by_name,
      100::INT AS similarity_score,
      'ORIGINAL_LINK'::TEXT AS match_kind
    FROM public.cms_footages f
    WHERE f.deleted_at IS NULL
      AND v_norm_orig_url IS NOT NULL
      AND public.cms_normalize_media_url(f.data->>'originalUrl') = v_norm_orig_url

    UNION ALL

    -- C. Exact or Trigram Similar Title (uses GIN trigram index via `%`)
    SELECT
      f.id,
      f.title,
      NULLIF(btrim(COALESCE(f.data->>'originalUrl', '')), '') AS original_url,
      NULLIF(btrim(COALESCE(f.data->>'driveFileUrl', '')), '') AS drive_file_url,
      CASE
        WHEN (f.data->>'durationSec') ~ '^[0-9]+$' THEN (f.data->>'durationSec')::INT
        ELSE NULL
      END AS duration_sec,
      COALESCE(f.tags, ARRAY[]::TEXT[]) AS tags,
      NULLIF(btrim(COALESCE(f.data->>'thumbnailUrl', '')), '') AS thumbnail_url,
      COALESCE(f.punchline_note, NULLIF(btrim(COALESCE(f.data->>'punchlineNote', '')), '')) AS punchline_note,
      f.created_at,
      COALESCE(f.created_by_name, NULLIF(btrim(COALESCE(f.data->>'createdByName', '')), '')) AS created_by_name,
      CASE
        WHEN lower(btrim(COALESCE(f.title, ''))) = v_clean_title THEN 96::INT
        ELSE LEAST(94, GREATEST(30, ROUND(similarity(lower(f.title), v_clean_title) * 100)::INT))
      END AS similarity_score,
      CASE
        WHEN lower(btrim(COALESCE(f.title, ''))) = v_clean_title THEN 'TITLE_EXACT'::TEXT
        ELSE 'TITLE_SIMILAR'::TEXT
      END AS match_kind
    FROM public.cms_footages f
    WHERE f.deleted_at IS NULL
      AND char_length(v_clean_title) >= 3
      AND (
        lower(f.title) % v_clean_title
        OR lower(btrim(COALESCE(f.title, ''))) = v_clean_title
      )
  ),
  deduped AS (
    SELECT DISTINCT ON (c.id)
      c.id,
      c.title,
      c.original_url,
      c.drive_file_url,
      c.duration_sec,
      c.tags,
      c.thumbnail_url,
      c.punchline_note,
      c.created_at,
      c.created_by_name,
      c.similarity_score,
      c.match_kind
    FROM candidate_matches c
    ORDER BY c.id, c.similarity_score DESC
  )
  SELECT
    d.id,
    d.title,
    d.original_url,
    d.drive_file_url,
    d.duration_sec,
    d.tags,
    d.thumbnail_url,
    d.punchline_note,
    d.created_at,
    d.created_by_name,
    d.similarity_score,
    d.match_kind
  FROM deduped d
  ORDER BY d.similarity_score DESC, d.created_at DESC NULLS LAST
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.search_similar_footages(TEXT, TEXT, TEXT, INT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.search_similar_footages(TEXT, TEXT, TEXT, INT) FROM anon;
GRANT EXECUTE ON FUNCTION public.search_similar_footages(TEXT, TEXT, TEXT, INT) TO authenticated, service_role;
