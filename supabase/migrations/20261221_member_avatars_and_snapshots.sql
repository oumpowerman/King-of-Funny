-- ============================================================================
-- Migration: Member Profile Photos & Immutable Avatar Snapshots
-- Target: Supabase PostgreSQL (เรียงเรื่องลั่น CMS)
-- ============================================================================
-- วิธีใช้งานบน Supabase Dashboard:
--   คัดลอกสคริปต์นี้ทั้งหมดไปวางใน SQL Editor แล้วกด Run
--   สามารถรันซ้ำได้ปลอดภัย (Idempotent) ไม่กระทบข้อมูลเดิม
-- ============================================================================

-- 1. เพิ่มคอลัมน์รูปโปรไฟล์บนตารางสมาชิกทีม, ฟุตเทจ, Transaction และประวัติส่งต่อ Slot
ALTER TABLE public.cms_team_members
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NULL;

ALTER TABLE public.cms_footages
  ADD COLUMN IF NOT EXISTS created_by_avatar_url TEXT NULL;

ALTER TABLE public.cms_footage_transactions
  ADD COLUMN IF NOT EXISTS actor_avatar_url TEXT NULL;

ALTER TABLE public.cms_seat_handovers
  ADD COLUMN IF NOT EXISTS previous_holder_avatar_url TEXT NULL,
  ADD COLUMN IF NOT EXISTS new_holder_avatar_url TEXT NULL;

-- 2. อัปเดต Trigger ล็อกชื่อ + รูปผู้หาฟุตบน cms_footages (ประทับตอน INSERT และห้ามทับตอน UPDATE)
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
    -- UPDATE: ล็อกชื่อและรูปผู้หาฟุตเดิมไว้ถาวร ไม่ให้การส่งต่อบัญชีหรือการแก้ไขทับเครดิตเดิม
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

-- 3. อัปเดต Trigger ประทับชื่อ + รูปผู้ทำรายการบน cms_footage_transactions จาก auth.uid() อัตโนมัติ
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

-- 4. อัปเดต RPC สรุปยอดรายคนให้ส่งคืนรูป Snapshot ล่าสุดของแต่ละชื่อด้วย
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

-- 5. RPC สำหรับให้สมาชิกที่ได้รับอนุมัติอัปเดตหรือลบรูปโปรไฟล์ของตัวเองอย่างปลอดภัย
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
