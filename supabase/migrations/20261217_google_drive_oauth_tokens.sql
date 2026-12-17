-- Migration: Server-only encrypted Google Drive OAuth Refresh Token vault
-- Target: Supabase PostgreSQL (strictly accessible by backend service_role only)

CREATE TABLE IF NOT EXISTS public.google_drive_oauth_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_key TEXT NOT NULL DEFAULT 'global'
    CHECK (char_length(scope_key) BETWEEN 1 AND 64),
  connected_email TEXT NOT NULL DEFAULT ''
    CHECK (char_length(connected_email) <= 254),
  encrypted_payload JSONB NOT NULL,

  -- Enterprise audit, optimistic version & soft-delete
  version BIGINT NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by TEXT NOT NULL DEFAULT 'server' CHECK (char_length(created_by) <= 120),
  updated_by TEXT NOT NULL DEFAULT 'server' CHECK (char_length(updated_by) <= 120),
  deleted_at TIMESTAMPTZ NULL,

  CONSTRAINT uq_google_drive_oauth_tokens_scope UNIQUE (scope_key)
);

CREATE INDEX IF NOT EXISTS idx_google_drive_oauth_tokens_scope_active
  ON public.google_drive_oauth_tokens (scope_key, updated_at DESC)
  WHERE deleted_at IS NULL;

-- Lock down table with Row Level Security: NO policies for anon or authenticated.
-- Only backend requests authenticated with SUPABASE_SERVICE_ROLE_KEY can read/write this vault.
ALTER TABLE public.google_drive_oauth_tokens ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.google_drive_oauth_tokens FROM PUBLIC;
REVOKE ALL ON TABLE public.google_drive_oauth_tokens FROM anon;
REVOKE ALL ON TABLE public.google_drive_oauth_tokens FROM authenticated;
