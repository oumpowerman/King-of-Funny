-- ============================================================================
-- Public Channel Brand Projection RPC (Phase 3: Seasonal Config, Schedule & Custom Slot)
-- Exposes ONLY public display identity fields (name, subtitle, logo URL,
-- seasonalTheme, seasonalConfig) from cms_system_settings ('global_rules').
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
GRANT EXECUTE ON FUNCTION public.get_public_channel_brand() TO anon, authenticated;
