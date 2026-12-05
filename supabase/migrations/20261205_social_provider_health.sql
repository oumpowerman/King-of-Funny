-- Migration: Team-shared Social Provider Health & RapidAPI Quota Telemetry
-- Target: Supabase PostgreSQL (1 summary row per provider per scope_key)
-- Concurrency: Atomic row-level locked RPCs prevent lost updates across concurrent devices.

CREATE TABLE IF NOT EXISTS public.social_provider_health (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_key TEXT NOT NULL DEFAULT 'global'
    CHECK (char_length(scope_key) BETWEEN 1 AND 64),
  provider_id TEXT NOT NULL
    CHECK (provider_id IN ('TIKWM', 'RAPIDAPI', 'COBALT')),

  -- Stability & latency metrics
  success_count BIGINT NOT NULL DEFAULT 0 CHECK (success_count >= 0),
  fail_count BIGINT NOT NULL DEFAULT 0 CHECK (fail_count >= 0),
  consecutive_failures INTEGER NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  avg_latency_ms INTEGER CHECK (avg_latency_ms IS NULL OR avg_latency_ms >= 0),
  last_latency_ms INTEGER CHECK (last_latency_ms IS NULL OR last_latency_ms >= 0),
  last_status TEXT NOT NULL DEFAULT 'UNKNOWN'
    CHECK (last_status IN ('HEALTHY', 'DEGRADED', 'DOWN', 'UNKNOWN')),
  last_error_code TEXT
    CHECK (last_error_code IS NULL OR char_length(last_error_code) <= 64),
  last_error_message TEXT
    CHECK (last_error_message IS NULL OR char_length(last_error_message) <= 300),
  last_checked_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  recent_outcomes BOOLEAN[] NOT NULL DEFAULT '{}'::BOOLEAN[],

  -- RapidAPI quota snapshot (populated on provider_id = 'RAPIDAPI')
  quota_limit INTEGER CHECK (quota_limit IS NULL OR quota_limit >= 0),
  quota_remaining INTEGER CHECK (quota_remaining IS NULL OR quota_remaining >= 0),
  quota_reset_seconds INTEGER CHECK (quota_reset_seconds IS NULL OR quota_reset_seconds >= 0),
  quota_reset_at TIMESTAMPTZ,
  quota_status TEXT
    CHECK (quota_status IS NULL OR quota_status IN ('OK', 'LOW', 'EXHAUSTED', 'AUTH_ERROR')),
  quota_http_status INTEGER
    CHECK (quota_http_status IS NULL OR (quota_http_status >= 100 AND quota_http_status <= 599)),
  quota_message TEXT
    CHECK (quota_message IS NULL OR char_length(quota_message) <= 300),
  quota_updated_at TIMESTAMPTZ,

  -- Enterprise audit, optimistic version & soft-delete
  version BIGINT NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL DEFAULT 'team' CHECK (char_length(created_by) <= 100),
  updated_by TEXT NOT NULL DEFAULT 'team' CHECK (char_length(updated_by) <= 100),
  deleted_at TIMESTAMPTZ NULL,

  CONSTRAINT uq_social_provider_health_scope_provider UNIQUE (scope_key, provider_id)
);

CREATE INDEX IF NOT EXISTS idx_social_provider_health_scope_active
  ON public.social_provider_health (scope_key, updated_at DESC)
  WHERE deleted_at IS NULL;

-- Seed default team rows idempotently
INSERT INTO public.social_provider_health (scope_key, provider_id)
VALUES
  ('global', 'TIKWM'),
  ('global', 'RAPIDAPI'),
  ('global', 'COBALT')
ON CONFLICT (scope_key, provider_id) DO NOTHING;

-- Enable Row Level Security (scoped strictly to active telemetry rows)
ALTER TABLE public.social_provider_health ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "social_provider_health_select_active" ON public.social_provider_health;
CREATE POLICY "social_provider_health_select_active"
  ON public.social_provider_health
  FOR SELECT
  TO anon, authenticated
  USING (deleted_at IS NULL);

DROP POLICY IF EXISTS "social_provider_health_insert_active" ON public.social_provider_health;
CREATE POLICY "social_provider_health_insert_active"
  ON public.social_provider_health
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (deleted_at IS NULL);

DROP POLICY IF EXISTS "social_provider_health_update_active" ON public.social_provider_health;
CREATE POLICY "social_provider_health_update_active"
  ON public.social_provider_health
  FOR UPDATE
  TO anon, authenticated
  USING (deleted_at IS NULL)
  WITH CHECK (deleted_at IS NULL);

-- Atomic RPC: record a single provider attempt + optional RapidAPI quota safely under concurrency
CREATE OR REPLACE FUNCTION public.record_social_provider_telemetry(
  p_provider_id TEXT,
  p_ok BOOLEAN DEFAULT NULL,
  p_latency_ms INTEGER DEFAULT NULL,
  p_error_code TEXT DEFAULT NULL,
  p_error_message TEXT DEFAULT NULL,
  p_quota_limit INTEGER DEFAULT NULL,
  p_quota_remaining INTEGER DEFAULT NULL,
  p_quota_reset_seconds INTEGER DEFAULT NULL,
  p_quota_reset_at TIMESTAMPTZ DEFAULT NULL,
  p_quota_status TEXT DEFAULT NULL,
  p_quota_http_status INTEGER DEFAULT NULL,
  p_quota_message TEXT DEFAULT NULL,
  p_quota_updated_at TIMESTAMPTZ DEFAULT NULL,
  p_scope_key TEXT DEFAULT 'global',
  p_actor TEXT DEFAULT 'team'
)
RETURNS public.social_provider_health
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_row public.social_provider_health;
  v_now TIMESTAMPTZ := NOW();
  v_scope TEXT := COALESCE(NULLIF(TRIM(p_scope_key), ''), 'global');
  v_actor TEXT := LEFT(COALESCE(NULLIF(TRIM(p_actor), ''), 'team'), 100);
  v_err_code TEXT := LEFT(NULLIF(TRIM(COALESCE(p_error_code, '')), ''), 64);
  v_err_msg TEXT := LEFT(NULLIF(TRIM(COALESCE(p_error_message, '')), ''), 300);
  v_quota_msg TEXT := LEFT(NULLIF(TRIM(COALESCE(p_quota_message, '')), ''), 300);
  v_safe_latency INTEGER;
  v_total_samples BIGINT;
  v_next_avg INTEGER;
  v_outcomes BOOLEAN[];
  v_ok_count INTEGER;
  v_len INTEGER;
  v_success_rate INTEGER;
  v_next_consecutive INTEGER;
  v_next_status TEXT;
  v_apply_quota BOOLEAN := FALSE;
BEGIN
  IF p_provider_id NOT IN ('TIKWM', 'RAPIDAPI', 'COBALT') THEN
    RAISE EXCEPTION 'Invalid provider_id: %', p_provider_id;
  END IF;

  INSERT INTO public.social_provider_health (scope_key, provider_id, created_by, updated_by)
  VALUES (v_scope, p_provider_id, v_actor, v_actor)
  ON CONFLICT (scope_key, provider_id) DO NOTHING;

  SELECT *
    INTO v_row
    FROM public.social_provider_health
   WHERE scope_key = v_scope
     AND provider_id = p_provider_id
   FOR UPDATE;

  IF p_ok IS NOT NULL THEN
    v_safe_latency := GREATEST(0, COALESCE(p_latency_ms, 0));
    v_total_samples := v_row.success_count + v_row.fail_count;

    IF v_row.avg_latency_ms IS NULL OR v_total_samples = 0 THEN
      v_next_avg := v_safe_latency;
    ELSE
      v_next_avg := ROUND(
        (v_row.avg_latency_ms * LEAST(v_total_samples, 19) + v_safe_latency)::NUMERIC
        / (LEAST(v_total_samples, 19) + 1)
      )::INTEGER;
    END IF;

    v_outcomes := array_append(COALESCE(v_row.recent_outcomes, '{}'::BOOLEAN[]), p_ok);
    v_len := COALESCE(array_length(v_outcomes, 1), 0);
    IF v_len > 20 THEN
      v_outcomes := v_outcomes[(v_len - 19):v_len];
      v_len := 20;
    END IF;

    SELECT COUNT(*)
      INTO v_ok_count
      FROM unnest(v_outcomes) AS outcome
     WHERE outcome = TRUE;

    v_success_rate := CASE
      WHEN v_len > 0 THEN ROUND((v_ok_count::NUMERIC / v_len) * 100)::INTEGER
      ELSE NULL
    END;

    v_next_consecutive := CASE
      WHEN p_ok THEN 0
      ELSE v_row.consecutive_failures + 1
    END;

    IF v_err_code IN ('RAPIDAPI_QUOTA_EXCEEDED', 'RAPIDAPI_AUTH_INVALID') THEN
      v_next_status := 'DOWN';
    ELSIF p_ok THEN
      IF v_success_rate IS NOT NULL AND v_success_rate < 70 AND v_len >= 4 THEN
        v_next_status := 'DEGRADED';
      ELSE
        v_next_status := 'HEALTHY';
      END IF;
    ELSIF v_next_consecutive >= 3 THEN
      v_next_status := 'DOWN';
    ELSE
      v_next_status := 'DEGRADED';
    END IF;

    v_row.success_count := v_row.success_count + CASE WHEN p_ok THEN 1 ELSE 0 END;
    v_row.fail_count := v_row.fail_count + CASE WHEN p_ok THEN 0 ELSE 1 END;
    v_row.consecutive_failures := v_next_consecutive;
    v_row.avg_latency_ms := v_next_avg;
    v_row.last_latency_ms := v_safe_latency;
    v_row.last_status := v_next_status;
    v_row.last_error_code := CASE WHEN p_ok THEN NULL ELSE v_err_code END;
    v_row.last_error_message := CASE WHEN p_ok THEN NULL ELSE v_err_msg END;
    v_row.last_checked_at := v_now;
    IF p_ok THEN
      v_row.last_success_at := v_now;
    END IF;
    v_row.recent_outcomes := v_outcomes;
  END IF;

  -- Monotonic RapidAPI quota update: ignore stale older responses from concurrent devices
  IF p_provider_id = 'RAPIDAPI' AND p_quota_status IS NOT NULL THEN
    IF v_row.quota_updated_at IS NULL
       OR COALESCE(p_quota_updated_at, v_now) >= v_row.quota_updated_at THEN
      v_apply_quota := TRUE;
    END IF;
  END IF;

  IF v_apply_quota THEN
    v_row.quota_limit := COALESCE(p_quota_limit, v_row.quota_limit);
    v_row.quota_remaining := COALESCE(p_quota_remaining, v_row.quota_remaining);
    v_row.quota_reset_seconds := COALESCE(p_quota_reset_seconds, v_row.quota_reset_seconds);
    v_row.quota_reset_at := COALESCE(p_quota_reset_at, v_row.quota_reset_at);
    v_row.quota_status := p_quota_status;
    v_row.quota_http_status := p_quota_http_status;
    v_row.quota_message := v_quota_msg;
    v_row.quota_updated_at := COALESCE(p_quota_updated_at, v_now);
  END IF;

  UPDATE public.social_provider_health
     SET success_count = v_row.success_count,
         fail_count = v_row.fail_count,
         consecutive_failures = v_row.consecutive_failures,
         avg_latency_ms = v_row.avg_latency_ms,
         last_latency_ms = v_row.last_latency_ms,
         last_status = v_row.last_status,
         last_error_code = v_row.last_error_code,
         last_error_message = v_row.last_error_message,
         last_checked_at = v_row.last_checked_at,
         last_success_at = v_row.last_success_at,
         recent_outcomes = v_row.recent_outcomes,
         quota_limit = v_row.quota_limit,
         quota_remaining = v_row.quota_remaining,
         quota_reset_seconds = v_row.quota_reset_seconds,
         quota_reset_at = v_row.quota_reset_at,
         quota_status = v_row.quota_status,
         quota_http_status = v_row.quota_http_status,
         quota_message = v_row.quota_message,
         quota_updated_at = v_row.quota_updated_at,
         version = v_row.version + 1,
         updated_at = v_now,
         updated_by = v_actor,
         deleted_at = NULL
   WHERE id = v_row.id
   RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Atomic RPC: reset all provider telemetry & quota counters for the shared team scope
CREATE OR REPLACE FUNCTION public.reset_social_provider_health(
  p_scope_key TEXT DEFAULT 'global',
  p_actor TEXT DEFAULT 'team'
)
RETURNS SETOF public.social_provider_health
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_scope TEXT := COALESCE(NULLIF(TRIM(p_scope_key), ''), 'global');
  v_actor TEXT := LEFT(COALESCE(NULLIF(TRIM(p_actor), ''), 'team'), 100);
  v_now TIMESTAMPTZ := NOW();
BEGIN
  INSERT INTO public.social_provider_health (scope_key, provider_id, created_by, updated_by)
  VALUES
    (v_scope, 'TIKWM', v_actor, v_actor),
    (v_scope, 'RAPIDAPI', v_actor, v_actor),
    (v_scope, 'COBALT', v_actor, v_actor)
  ON CONFLICT (scope_key, provider_id) DO NOTHING;

  RETURN QUERY
  UPDATE public.social_provider_health
     SET success_count = 0,
         fail_count = 0,
         consecutive_failures = 0,
         avg_latency_ms = NULL,
         last_latency_ms = NULL,
         last_status = 'UNKNOWN',
         last_error_code = NULL,
         last_error_message = NULL,
         last_checked_at = NULL,
         last_success_at = NULL,
         recent_outcomes = '{}'::BOOLEAN[],
         quota_limit = NULL,
         quota_remaining = NULL,
         quota_reset_seconds = NULL,
         quota_reset_at = NULL,
         quota_status = NULL,
         quota_http_status = NULL,
         quota_message = NULL,
         quota_updated_at = NULL,
         version = version + 1,
         updated_at = v_now,
         updated_by = v_actor,
         deleted_at = NULL
   WHERE scope_key = v_scope
   RETURNING *;
END;
$$;

GRANT EXECUTE ON FUNCTION public.record_social_provider_telemetry(
  TEXT, BOOLEAN, INTEGER, TEXT, TEXT,
  INTEGER, INTEGER, INTEGER, TIMESTAMPTZ, TEXT, INTEGER, TEXT, TIMESTAMPTZ,
  TEXT, TEXT
) TO anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reset_social_provider_health(
  TEXT, TEXT
) TO anon, authenticated;
