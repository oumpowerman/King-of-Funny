/**
 * Optional 1-click SQL snippet for Supabase SQL Editor so the pre-login screen
 * (StudioAuthGate) on brand-new devices can fetch ONLY public channel display
 * fields (channelName, channelSubtitle, channelLogoUrl) before authentication.
 */
export const PUBLIC_CHANNEL_BRAND_RPC_SQL = `-- ============================================================================
-- Public Channel Brand RPC (แสดงชื่อช่องและโลโก้ตั้งแต่หน้า Login ก่อนเข้าสู่ระบบ)
-- ปลอดภัย: คืนค่าเฉพาะชื่อช่อง คำโปรย และ URL โลโก้เท่านั้น ไม่เปิดเผยการตั้งค่าอื่น
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_public_channel_brand()
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT COALESCE(
    (
      SELECT jsonb_build_object(
        'channelName', COALESCE(
          NULLIF(BTRIM(s.data->'brandProfile'->>'channelName'), ''),
          NULLIF(BTRIM(s.data->>'channelName'), '')
        ),
        'channelSubtitle', NULLIF(BTRIM(s.data->'brandProfile'->>'channelSubtitle'), ''),
        'channelLogoUrl', NULLIF(BTRIM(s.data->'brandProfile'->>'channelLogoUrl'), ''),
        'seasonalTheme', COALESCE(NULLIF(BTRIM(s.data->>'seasonalTheme'), ''), 'NONE'),
        'seasonalConfig', s.data->'seasonalConfig',
        'updatedAt', COALESCE(
          NULLIF(BTRIM(s.data->'brandProfile'->>'updatedAt'), ''),
          to_char(s.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        )
      )
      FROM public.cms_system_settings s
      WHERE s.id = 'global_rules'
      LIMIT 1
    ),
    '{}'::jsonb
  );
$$;

REVOKE ALL ON FUNCTION public.get_public_channel_brand() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_channel_brand() TO anon, authenticated;`;
