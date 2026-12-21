-- ============================================================================
-- Migration: Transaction Log Archive Rollups & Atomic Admin Prune
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================

-- 1. ตารางเก็บยอดสรุปรายคน (Rollup) จาก Log เก่าที่ถูกล้างออกแล้ว
CREATE TABLE IF NOT EXISTS public.cms_footage_tx_archive_rollups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL,
  archived_before TIMESTAMPTZ NOT NULL,
  actor_display_name TEXT NOT NULL,
  actor_avatar_url TEXT NULL,
  seat_emails TEXT[] NOT NULL DEFAULT '{}'::text[],
  created_count BIGINT NOT NULL DEFAULT 0,
  updated_count BIGINT NOT NULL DEFAULT 0,
  tag_move_count BIGINT NOT NULL DEFAULT 0,
  deleted_count BIGINT NOT NULL DEFAULT 0,
  first_activity_at TIMESTAMPTZ NULL,
  last_activity_at TIMESTAMPTZ NULL,
  pruned_row_count BIGINT NOT NULL DEFAULT 0,
  note TEXT NULL,
  performed_by UUID NULL,
  performed_by_name TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_cms_tx_archive_rollups_batch
  ON public.cms_footage_tx_archive_rollups (batch_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_tx_archive_rollups_actor
  ON public.cms_footage_tx_archive_rollups (actor_display_name);

CREATE INDEX IF NOT EXISTS idx_cms_tx_archive_rollups_before
  ON public.cms_footage_tx_archive_rollups (archived_before DESC, created_at DESC);

-- เปิด RLS: สมาชิกที่ได้รับอนุมัติอ่านได้เท่านั้น ห้ามเขียนตรงจากฝั่ง Client (ต้องผ่าน Admin RPC เท่านั้น)
ALTER TABLE public.cms_footage_tx_archive_rollups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "cms_tx_archive_rollups_member_select" ON public.cms_footage_tx_archive_rollups;
CREATE POLICY "cms_tx_archive_rollups_member_select"
  ON public.cms_footage_tx_archive_rollups
  FOR SELECT
  TO authenticated
  USING (public.is_approved_member());

DROP POLICY IF EXISTS "cms_tx_archive_rollups_insert" ON public.cms_footage_tx_archive_rollups;
DROP POLICY IF EXISTS "cms_tx_archive_rollups_update" ON public.cms_footage_tx_archive_rollups;
DROP POLICY IF EXISTS "cms_tx_archive_rollups_delete" ON public.cms_footage_tx_archive_rollups;

-- 2. อัปเดต RPC get_footage_finder_summary ให้รวมยอดจาก Log ปัจจุบัน + ตาราง Rollup ในโหมด "ทั้งหมด" (p_since IS NULL)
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

  IF p_since IS NOT NULL THEN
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
    WHERE tx.created_at >= p_since
    GROUP BY tx.actor_display_name
    ORDER BY created_count DESC, last_activity_at DESC NULLS LAST;
    RETURN;
  END IF;

  RETURN QUERY
  WITH live_agg AS (
    SELECT
      tx.actor_display_name,
      (
        ARRAY_AGG(tx.actor_avatar_url ORDER BY tx.created_at DESC)
        FILTER (WHERE tx.actor_avatar_url IS NOT NULL AND char_length(TRIM(tx.actor_avatar_url)) > 0)
      )[1] AS actor_avatar_url,
      COUNT(*) FILTER (WHERE tx.action_type = 'CREATE')::BIGINT AS created_count,
      COUNT(*) FILTER (WHERE tx.action_type = 'UPDATE')::BIGINT AS updated_count,
      COUNT(*) FILTER (WHERE tx.action_type = 'TAG_MOVE')::BIGINT AS tag_move_count,
      COUNT(*) FILTER (WHERE tx.action_type = 'DELETE')::BIGINT AS deleted_count,
      MAX(tx.created_at) AS last_activity_at,
      1 AS source_priority
    FROM public.cms_footage_transactions tx
    GROUP BY tx.actor_display_name
  ),
  rollup_agg AS (
    SELECT
      r.actor_display_name,
      (
        ARRAY_AGG(r.actor_avatar_url ORDER BY COALESCE(r.last_activity_at, r.created_at) DESC)
        FILTER (WHERE r.actor_avatar_url IS NOT NULL AND char_length(TRIM(r.actor_avatar_url)) > 0)
      )[1] AS actor_avatar_url,
      COALESCE(SUM(r.created_count), 0)::BIGINT AS created_count,
      COALESCE(SUM(r.updated_count), 0)::BIGINT AS updated_count,
      COALESCE(SUM(r.tag_move_count), 0)::BIGINT AS tag_move_count,
      COALESCE(SUM(r.deleted_count), 0)::BIGINT AS deleted_count,
      MAX(COALESCE(r.last_activity_at, r.created_at)) AS last_activity_at,
      2 AS source_priority
    FROM public.cms_footage_tx_archive_rollups r
    GROUP BY r.actor_display_name
  ),
  emails_by_actor AS (
    SELECT
      u.actor_display_name,
      ARRAY_AGG(DISTINCT u.email) AS seat_emails
    FROM (
      SELECT tx.actor_display_name, tx.actor_email AS email
      FROM public.cms_footage_transactions tx
      WHERE tx.actor_email IS NOT NULL AND char_length(TRIM(tx.actor_email)) > 0
      UNION
      SELECT r.actor_display_name, e AS email
      FROM public.cms_footage_tx_archive_rollups r,
           LATERAL unnest(COALESCE(r.seat_emails, '{}'::text[])) AS e
      WHERE e IS NOT NULL AND char_length(TRIM(e)) > 0
    ) u
    GROUP BY u.actor_display_name
  ),
  combined AS (
    SELECT * FROM live_agg
    UNION ALL
    SELECT * FROM rollup_agg
  )
  SELECT
    c.actor_display_name,
    (
      ARRAY_AGG(c.actor_avatar_url ORDER BY c.source_priority ASC, c.last_activity_at DESC NULLS LAST)
      FILTER (WHERE c.actor_avatar_url IS NOT NULL AND char_length(TRIM(c.actor_avatar_url)) > 0)
    )[1] AS actor_avatar_url,
    COALESCE(eb.seat_emails, '{}'::text[]) AS seat_emails,
    SUM(c.created_count)::BIGINT AS created_count,
    SUM(c.updated_count)::BIGINT AS updated_count,
    SUM(c.tag_move_count)::BIGINT AS tag_move_count,
    SUM(c.deleted_count)::BIGINT AS deleted_count,
    MAX(c.last_activity_at) AS last_activity_at
  FROM combined c
  LEFT JOIN emails_by_actor eb
    ON eb.actor_display_name = c.actor_display_name
  GROUP BY c.actor_display_name, eb.seat_emails
  ORDER BY created_count DESC, last_activity_at DESC NULLS LAST;
END;
$$;

REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_footage_finder_summary(TIMESTAMPTZ) TO authenticated, service_role;

-- 3. RPC ล้าง Log เก่าแบบ Atomic พร้อมบันทึกยอด Rollup รายคน (สงวนสิทธิ์เฉพาะ Admin เท่านั้น)
CREATE OR REPLACE FUNCTION public.archive_and_prune_footage_transactions(
  p_before TIMESTAMPTZ,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_admin_name TEXT := NULL;
  v_clean_note TEXT := NULLIF(LEFT(TRIM(COALESCE(p_note, '')), 300), '');
  v_batch_id UUID := gen_random_uuid();
  v_pruned_count BIGINT := 0;
  v_actor_count INTEGER := 0;
BEGIN
  IF v_uid IS NULL OR NOT public.is_studio_admin() THEN
    RAISE EXCEPTION 'Forbidden: เฉพาะ Admin เท่านั้นที่สามารถสำรองและล้าง Log เก่าได้'
      USING ERRCODE = '42501';
  END IF;

  IF p_before IS NULL THEN
    RAISE EXCEPTION 'กรุณาระบุวันที่ขอบเขตสำหรับการล้าง Log เก่า'
      USING ERRCODE = '22023';
  END IF;

  IF p_before > NOW() THEN
    RAISE EXCEPTION 'วันที่ขอบเขตต้องไม่เกินเวลาปัจจุบัน'
      USING ERRCODE = '22023';
  END IF;

  -- ป้องกัน Admin กดล้างซ้อนกันพร้อมกันในเสี้ยววินาที
  PERFORM pg_advisory_xact_lock(hashtext('cms_footage_tx_archive_prune'));

  SELECT COALESCE(NULLIF(TRIM(m.display_name), ''), m.email)
  INTO v_admin_name
  FROM public.cms_team_members m
  WHERE m.user_id = v_uid
    AND m.deleted_at IS NULL
  LIMIT 1;

  -- ลบแถวเก่าและสรุปยอดเข้าตาราง Rollup ในคำสั่งเดียว (Atomic CTE ป้องกันข้อมูลหายหรือนับเบิ้ล)
  WITH deleted_rows AS (
    DELETE FROM public.cms_footage_transactions
    WHERE created_at < p_before
    RETURNING
      actor_display_name,
      actor_avatar_url,
      actor_email,
      action_type,
      created_at
  ),
  grouped_rollup AS (
    SELECT
      d.actor_display_name,
      (
        ARRAY_AGG(d.actor_avatar_url ORDER BY d.created_at DESC)
        FILTER (WHERE d.actor_avatar_url IS NOT NULL AND char_length(TRIM(d.actor_avatar_url)) > 0)
      )[1] AS actor_avatar_url,
      ARRAY_REMOVE(ARRAY_AGG(DISTINCT d.actor_email), NULL) AS seat_emails,
      COUNT(*) FILTER (WHERE d.action_type = 'CREATE')::BIGINT AS created_count,
      COUNT(*) FILTER (WHERE d.action_type = 'UPDATE')::BIGINT AS updated_count,
      COUNT(*) FILTER (WHERE d.action_type = 'TAG_MOVE')::BIGINT AS tag_move_count,
      COUNT(*) FILTER (WHERE d.action_type = 'DELETE')::BIGINT AS deleted_count,
      MIN(d.created_at) AS first_activity_at,
      MAX(d.created_at) AS last_activity_at,
      COUNT(*)::BIGINT AS pruned_row_count
    FROM deleted_rows d
    GROUP BY d.actor_display_name
  ),
  inserted_rollups AS (
    INSERT INTO public.cms_footage_tx_archive_rollups (
      batch_id,
      archived_before,
      actor_display_name,
      actor_avatar_url,
      seat_emails,
      created_count,
      updated_count,
      tag_move_count,
      deleted_count,
      first_activity_at,
      last_activity_at,
      pruned_row_count,
      note,
      performed_by,
      performed_by_name
    )
    SELECT
      v_batch_id,
      p_before,
      g.actor_display_name,
      g.actor_avatar_url,
      COALESCE(g.seat_emails, '{}'::text[]),
      g.created_count,
      g.updated_count,
      g.tag_move_count,
      g.deleted_count,
      g.first_activity_at,
      g.last_activity_at,
      g.pruned_row_count,
      v_clean_note,
      v_uid,
      COALESCE(v_admin_name, 'Admin')
    FROM grouped_rollup g
    RETURNING pruned_row_count
  )
  SELECT
    COALESCE(SUM(pruned_row_count), 0)::BIGINT,
    COUNT(*)::INTEGER
  INTO v_pruned_count, v_actor_count
  FROM inserted_rollups;

  RETURN jsonb_build_object(
    'batchId', v_batch_id,
    'prunedCount', v_pruned_count,
    'rollupActors', v_actor_count,
    'archivedBefore', p_before,
    'performedByName', COALESCE(v_admin_name, 'Admin')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.archive_and_prune_footage_transactions(TIMESTAMPTZ, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.archive_and_prune_footage_transactions(TIMESTAMPTZ, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.archive_and_prune_footage_transactions(TIMESTAMPTZ, TEXT) TO authenticated, service_role;
