-- ============================================================================
-- Migration Phase 2: Studio Avatar Storage Bucket + Transaction Trigram Indexes
-- Target: Supabase PostgreSQL + Supabase Storage (เรียงเรื่องลั่น CMS)
-- Safe to run multiple times (100% Idempotent)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- 1. Supabase Storage Bucket: studio-avatars (WebP/JPEG/PNG <= 512 KB)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'studio-avatars',
  'studio-avatars',
  true,
  524288,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Strict Storage RLS:
-- - SELECT: Public read on studio-avatars so immutable avatar URLs cache cleanly
-- - INSERT / UPDATE / DELETE: Approved studio members may only write inside their
--   own <auth.uid()>/ folder; Studio Admins may also manage any member folder.
DROP POLICY IF EXISTS "studio_avatars_public_read" ON storage.objects;
CREATE POLICY "studio_avatars_public_read"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'studio-avatars');

DROP POLICY IF EXISTS "studio_avatars_member_insert" ON storage.objects;
CREATE POLICY "studio_avatars_member_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'studio-avatars'
    AND public.is_approved_member()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_studio_admin()
    )
  );

DROP POLICY IF EXISTS "studio_avatars_member_update" ON storage.objects;
CREATE POLICY "studio_avatars_member_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'studio-avatars'
    AND public.is_approved_member()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_studio_admin()
    )
  )
  WITH CHECK (
    bucket_id = 'studio-avatars'
    AND public.is_approved_member()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_studio_admin()
    )
  );

DROP POLICY IF EXISTS "studio_avatars_member_delete" ON storage.objects;
CREATE POLICY "studio_avatars_member_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'studio-avatars'
    AND public.is_approved_member()
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_studio_admin()
    )
  );

-- ----------------------------------------------------------------------------
-- 2. Trigram (pg_trgm) GIN & Summary Indexes on cms_footage_transactions
--    Accelerates ILIKE '%keyword%' search & Finder Summary at 100,000+ rows
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_footage_id_trgm
  ON public.cms_footage_transactions
  USING GIN (footage_id gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_footage_title_trgm
  ON public.cms_footage_transactions
  USING GIN (footage_title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_actor_name_trgm
  ON public.cms_footage_transactions
  USING GIN (actor_display_name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_summary_trgm
  ON public.cms_footage_transactions
  USING GIN (summary gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_summary_agg
  ON public.cms_footage_transactions (created_at DESC, actor_display_name, action_type);

CREATE INDEX IF NOT EXISTS idx_cms_footage_tx_actor_latest_avatar
  ON public.cms_footage_transactions (actor_display_name, created_at DESC)
  WHERE actor_avatar_url IS NOT NULL AND char_length(TRIM(actor_avatar_url)) > 0;

-- ----------------------------------------------------------------------------
-- 3. Optimized get_footage_finder_summary (zero full-table avatar array sort)
--    Uses LATERAL + partial index to fetch only 1 latest avatar per person
-- ----------------------------------------------------------------------------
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
  WITH grouped AS (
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
  )
  SELECT
    g.actor_display_name,
    latest_av.actor_avatar_url,
    g.seat_emails,
    g.created_count,
    g.updated_count,
    g.tag_move_count,
    g.deleted_count,
    g.last_activity_at
  FROM grouped g
  LEFT JOIN LATERAL (
    SELECT t.actor_avatar_url
    FROM public.cms_footage_transactions t
    WHERE t.actor_display_name = g.actor_display_name
      AND (p_since IS NULL OR t.created_at >= p_since)
      AND t.actor_avatar_url IS NOT NULL
      AND char_length(TRIM(t.actor_avatar_url)) > 0
    ORDER BY t.created_at DESC
    LIMIT 1
  ) latest_av ON true
  ORDER BY g.created_count DESC, g.last_activity_at DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Upgrade update_my_studio_avatar:
--    - Strict HTTPS URL validation (blocks credentials/whitespace/control chars)
--    - Auto-compacts caller's own legacy Base64 rows in cms_footage_transactions
--      when saving a Storage HTTPS URL (preserves past seat-handover snapshots)
-- ----------------------------------------------------------------------------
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
  v_display_name TEXT := NULL;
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
      OR (
        char_length(v_clean) <= 2048
        AND v_clean ~ '^https://[^\s<>"''\\]+$'
        AND v_clean !~ '^https://[^/?#]*@'
      )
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
    AND deleted_at IS NULL
  RETURNING display_name INTO v_display_name;

  -- Shrink caller's own legacy Base64 transaction rows without touching past seat holders
  IF v_clean IS NOT NULL
     AND v_clean LIKE 'https://%'
     AND v_display_name IS NOT NULL THEN
    UPDATE public.cms_footage_transactions
    SET actor_avatar_url = v_clean
    WHERE actor_user_id = v_uid
      AND actor_display_name = v_display_name
      AND actor_avatar_url LIKE 'data:image/%';
  END IF;

  RETURN v_clean;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_studio_avatar(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_my_studio_avatar(TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_my_studio_avatar(TEXT) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Admin RPC: compact_legacy_base64_tx_avatars()
--    Replaces duplicated Base64 avatars in cms_footage_transactions with the
--    member's lightweight Storage HTTPS URL (matched by BOTH user_id & name so
--    historical seat-handover snapshots are never altered).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.compact_legacy_base64_tx_avatars()
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated BIGINT := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_studio_admin() THEN
    RAISE EXCEPTION 'Forbidden: เฉพาะ Admin เท่านั้นที่สามารถบีบอัดข้อมูลรูปประวัติได้'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.cms_footage_transactions tx
  SET actor_avatar_url = m.avatar_url
  FROM public.cms_team_members m
  WHERE tx.actor_user_id = m.user_id
    AND tx.actor_display_name = m.display_name
    AND m.deleted_at IS NULL
    AND m.avatar_url LIKE 'https://%'
    AND tx.actor_avatar_url LIKE 'data:image/%';

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.compact_legacy_base64_tx_avatars() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.compact_legacy_base64_tx_avatars() FROM anon;
GRANT EXECUTE ON FUNCTION public.compact_legacy_base64_tx_avatars() TO authenticated, service_role;

-- Run one safe compaction pass immediately for members already using HTTPS avatars
UPDATE public.cms_footage_transactions tx
SET actor_avatar_url = m.avatar_url
FROM public.cms_team_members m
WHERE tx.actor_user_id = m.user_id
  AND tx.actor_display_name = m.display_name
  AND m.deleted_at IS NULL
  AND m.avatar_url LIKE 'https://%'
  AND tx.actor_avatar_url LIKE 'data:image/%';
