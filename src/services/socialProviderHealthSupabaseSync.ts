import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import {
  SOCIAL_PROVIDER_HEALTH_SCOPE,
  SOCIAL_PROVIDER_HEALTH_TABLE,
  SOCIAL_PROVIDER_RECORD_RPC,
  SOCIAL_PROVIDER_RESET_RPC,
} from '../constants/socialProviderHealthSql';
import {
  bootstrapCmsSupabaseConfigFromCloud,
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
  loadCmsSupabaseDbConfig,
} from '../firebase/cmsSupabaseConfig';
import type {
  ProviderAttemptReport,
  ProviderHealthState,
  ProviderStabilityRecord,
  RapidApiQuotaSnapshot,
  RapidApiQuotaStatus,
  SocialExtractErrorCode,
  SocialProviderHealthSnapshot,
  SocialProviderId,
} from './socialProviderHealthService';

export type ProviderCloudSyncStatus =
  | 'IDLE'
  | 'SYNCING'
  | 'SYNCED'
  | 'NOT_CONFIGURED'
  | 'SCHEMA_MISSING'
  | 'ERROR';

export interface ProviderCloudSyncMeta {
  status: ProviderCloudSyncStatus;
  lastSyncedAt: string | null;
  targetHost?: string;
  errorMessage?: string;
}

export interface SupabaseProviderHealthRow {
  id: string;
  scope_key: string;
  provider_id: SocialProviderId;
  success_count: number | string;
  fail_count: number | string;
  consecutive_failures: number;
  avg_latency_ms: number | null;
  last_latency_ms: number | null;
  last_status: ProviderHealthState;
  last_error_code: string | null;
  last_error_message: string | null;
  last_checked_at: string | null;
  last_success_at: string | null;
  recent_outcomes: boolean[] | null;
  quota_limit: number | null;
  quota_remaining: number | null;
  quota_reset_seconds: number | null;
  quota_reset_at: string | null;
  quota_status: RapidApiQuotaStatus | null;
  quota_http_status: number | null;
  quota_message: string | null;
  quota_updated_at: string | null;
  version: number | string;
  updated_at: string;
}

export interface SupabaseHealthSyncResult {
  ok: boolean;
  status: ProviderCloudSyncStatus;
  snapshot?: SocialProviderHealthSnapshot;
  syncedAt?: string;
  targetHost?: string;
  errorMessage?: string;
}

const VALID_PROVIDERS: SocialProviderId[] = ['TIKWM', 'RAPIDAPI', 'COBALT'];

const VALID_ERROR_CODES = new Set<SocialExtractErrorCode>([
  'RAPIDAPI_QUOTA_EXCEEDED',
  'RAPIDAPI_AUTH_INVALID',
  'TIKWM_RATE_LIMITED',
  'COBALT_ERROR',
  'DRIVE_AUTH_EXPIRED',
  'STREAM_BLOCKED_403',
  'PRIVATE_OR_UNAVAILABLE',
  'TIMEOUT_OR_NETWORK',
  'CONFIG_MISSING',
  'UNKNOWN_ERROR',
]);

function toNonNegInt(value: number | string | null | undefined): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return Math.max(0, Math.round(parsed));
    }
  }
  return 0;
}

function toNullableNonNegInt(
  value: number | string | null | undefined
): number | null {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.round(parsed);
}

function createDefaultRecord(
  provider: SocialProviderId
): ProviderStabilityRecord {
  return {
    provider,
    successCount: 0,
    failCount: 0,
    consecutiveFailures: 0,
    avgLatencyMs: null,
    lastLatencyMs: null,
    lastStatus: 'UNKNOWN',
    lastCheckedAt: null,
    lastSuccessAt: null,
    recentOutcomes: [],
  };
}

function normalizeErrorCode(
  raw: string | null | undefined
): SocialExtractErrorCode | undefined {
  if (!raw) return undefined;
  return VALID_ERROR_CODES.has(raw as SocialExtractErrorCode)
    ? (raw as SocialExtractErrorCode)
    : undefined;
}

function normalizeHealthState(
  raw: string | null | undefined
): ProviderHealthState {
  if (raw === 'HEALTHY' || raw === 'DEGRADED' || raw === 'DOWN') {
    return raw;
  }
  return 'UNKNOWN';
}

function normalizeQuotaStatus(
  raw: string | null | undefined
): RapidApiQuotaStatus | null {
  if (
    raw === 'OK' ||
    raw === 'LOW' ||
    raw === 'EXHAUSTED' ||
    raw === 'AUTH_ERROR'
  ) {
    return raw;
  }
  return null;
}

export function mapSupabaseRowsToHealthSnapshot(
  rows: SupabaseProviderHealthRow[]
): SocialProviderHealthSnapshot {
  const providers: Record<SocialProviderId, ProviderStabilityRecord> = {
    TIKWM: createDefaultRecord('TIKWM'),
    RAPIDAPI: createDefaultRecord('RAPIDAPI'),
    COBALT: createDefaultRecord('COBALT'),
  };

  let rapidApiQuota: RapidApiQuotaSnapshot | null = null;
  let latestUpdatedAt = new Date().toISOString();

  for (const row of rows) {
    if (!VALID_PROVIDERS.includes(row.provider_id)) continue;

    providers[row.provider_id] = {
      provider: row.provider_id,
      successCount: toNonNegInt(row.success_count),
      failCount: toNonNegInt(row.fail_count),
      consecutiveFailures: toNonNegInt(row.consecutive_failures),
      avgLatencyMs: toNullableNonNegInt(row.avg_latency_ms),
      lastLatencyMs: toNullableNonNegInt(row.last_latency_ms),
      lastStatus: normalizeHealthState(row.last_status),
      lastErrorCode: normalizeErrorCode(row.last_error_code),
      lastErrorMessage: row.last_error_message || undefined,
      lastCheckedAt: row.last_checked_at || null,
      lastSuccessAt: row.last_success_at || null,
      recentOutcomes: Array.isArray(row.recent_outcomes)
        ? row.recent_outcomes
            .filter((v): v is boolean => typeof v === 'boolean')
            .slice(-20)
        : [],
    };

    if (row.provider_id === 'RAPIDAPI') {
      const qStatus = normalizeQuotaStatus(row.quota_status);
      if (qStatus) {
        rapidApiQuota = {
          limit: toNullableNonNegInt(row.quota_limit),
          remaining: toNullableNonNegInt(row.quota_remaining),
          resetSeconds: toNullableNonNegInt(row.quota_reset_seconds),
          resetAtIso: row.quota_reset_at || null,
          updatedAt: row.quota_updated_at || row.updated_at || latestUpdatedAt,
          status: qStatus,
          lastHttpStatus: row.quota_http_status ?? null,
          lastMessage: row.quota_message || undefined,
        };
      }
    }

    if (row.updated_at && row.updated_at > latestUpdatedAt) {
      latestUpdatedAt = row.updated_at;
    }
  }

  return {
    rapidApiQuota,
    providers,
    updatedAt: latestUpdatedAt,
  };
}

function classifyPostgrestFailure(error: PostgrestError | null | undefined): {
  status: ProviderCloudSyncStatus;
  message: string;
} {
  if (!error) {
    return { status: 'ERROR', message: 'ไม่สามารถเชื่อมต่อ Supabase ได้' };
  }
  const code = (error.code || '').toUpperCase();
  const msg = (error.message || '').toLowerCase();

  const isMissingSchema =
    code === '42P01' ||
    code === '42883' ||
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('schema cache');

  if (isMissingSchema) {
    return {
      status: 'SCHEMA_MISSING',
      message: `ยังไม่ได้สร้างตาราง ${SOCIAL_PROVIDER_HEALTH_TABLE} หรือฟังก์ชัน RPC ในฐานข้อมูล CMS หลัก`,
    };
  }

  return {
    status: 'ERROR',
    message: error.message || 'ซิงก์ข้อมูลกับฐานข้อมูล CMS หลักไม่สำเร็จ',
  };
}

function extractSafeSupabaseHost(rawUrl: string): string | undefined {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return undefined;
  try {
    return new URL(trimmed).hostname || undefined;
  } catch {
    return undefined;
  }
}

/**
 * Resolves the Primary CMS Supabase client exclusively (no fallback to Kontent OS).
 * Attempts a single cached Cloud bootstrap lookup if this browser has no local CMS DB config yet.
 */
async function resolvePrimaryCmsSupabaseClient(): Promise<{
  client: SupabaseClient | null;
  targetHost?: string;
}> {
  let config = loadCmsSupabaseDbConfig();
  if (!isCmsSupabaseConfigured(config)) {
    const bootstrapped = await bootstrapCmsSupabaseConfigFromCloud();
    if (bootstrapped) {
      config = bootstrapped;
    } else {
      config = loadCmsSupabaseDbConfig();
    }
  }

  if (!isCmsSupabaseConfigured(config)) {
    return { client: null, targetHost: undefined };
  }

  return {
    client: getCmsSupabaseClient(config),
    targetHost: extractSafeSupabaseHost(config.url),
  };
}

/**
 * Fetches the 3 team-shared provider summary rows from Primary CMS Supabase (`scope_key = 'global'`).
 * Always bounded with `.limit(10)`.
 */
export async function fetchTeamProviderHealthFromSupabase(): Promise<SupabaseHealthSyncResult> {
  const { client, targetHost } = await resolvePrimaryCmsSupabaseClient();
  if (!client) {
    return { ok: false, status: 'NOT_CONFIGURED', targetHost };
  }

  try {
    const { data, error } = await client
      .from(SOCIAL_PROVIDER_HEALTH_TABLE)
      .select(
        'id, scope_key, provider_id, success_count, fail_count, consecutive_failures, avg_latency_ms, last_latency_ms, last_status, last_error_code, last_error_message, last_checked_at, last_success_at, recent_outcomes, quota_limit, quota_remaining, quota_reset_seconds, quota_reset_at, quota_status, quota_http_status, quota_message, quota_updated_at, version, updated_at'
      )
      .eq('scope_key', SOCIAL_PROVIDER_HEALTH_SCOPE)
      .is('deleted_at', null)
      .limit(10);

    if (error) {
      const classified = classifyPostgrestFailure(error);
      return {
        ok: false,
        status: classified.status,
        targetHost,
        errorMessage: classified.message,
      };
    }

    const rows = Array.isArray(data)
      ? (data as SupabaseProviderHealthRow[])
      : [];

    return {
      ok: true,
      status: 'SYNCED',
      snapshot: mapSupabaseRowsToHealthSnapshot(rows),
      syncedAt: new Date().toISOString(),
      targetHost,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'ERROR',
      targetHost,
      errorMessage:
        err instanceof Error ? err.message : 'เชื่อมต่อฐานข้อมูล CMS หลักไม่สำเร็จ',
    };
  }
}

function sanitizeText(raw: string | undefined, maxLen: number): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

/**
 * Atomically records provider attempt(s) and optional RapidAPI quota in Supabase
 * via `record_social_provider_telemetry` RPC, then returns the fresh team-wide snapshot.
 */
export async function pushTelemetryToSupabaseAtomic(params: {
  attempts?: ProviderAttemptReport[];
  rapidApiQuota?: RapidApiQuotaSnapshot | null;
}): Promise<SupabaseHealthSyncResult> {
  const { client, targetHost } = await resolvePrimaryCmsSupabaseClient();
  if (!client) {
    return { ok: false, status: 'NOT_CONFIGURED', targetHost };
  }

  const attempts = Array.isArray(params.attempts) ? params.attempts : [];
  let rapidQuotaSent = false;

  try {
    for (const attempt of attempts) {
      if (!VALID_PROVIDERS.includes(attempt.provider)) continue;
      const attachQuota =
        attempt.provider === 'RAPIDAPI' && Boolean(params.rapidApiQuota);
      const q = attachQuota ? params.rapidApiQuota : null;
      if (attachQuota) {
        rapidQuotaSent = true;
      }

      const { error } = await client.rpc(SOCIAL_PROVIDER_RECORD_RPC, {
        p_provider_id: attempt.provider,
        p_ok: Boolean(attempt.ok),
        p_latency_ms: Math.max(0, Math.round(attempt.latencyMs || 0)),
        p_error_code: attempt.ok
          ? null
          : sanitizeText(attempt.errorCode, 64),
        p_error_message: attempt.ok
          ? null
          : sanitizeText(attempt.errorMessage, 300),
        p_quota_limit: q?.limit ?? null,
        p_quota_remaining: q?.remaining ?? null,
        p_quota_reset_seconds: q?.resetSeconds ?? null,
        p_quota_reset_at: q?.resetAtIso ?? null,
        p_quota_status: q?.status ?? null,
        p_quota_http_status: q?.lastHttpStatus ?? null,
        p_quota_message: sanitizeText(q?.lastMessage, 300),
        p_quota_updated_at: q?.updatedAt ?? null,
        p_scope_key: SOCIAL_PROVIDER_HEALTH_SCOPE,
        p_actor: 'team',
      });

      if (error) {
        const classified = classifyPostgrestFailure(error);
        return {
          ok: false,
          status: classified.status,
          targetHost,
          errorMessage: classified.message,
        };
      }
    }

    if (params.rapidApiQuota && !rapidQuotaSent) {
      const q = params.rapidApiQuota;
      const { error } = await client.rpc(SOCIAL_PROVIDER_RECORD_RPC, {
        p_provider_id: 'RAPIDAPI',
        p_ok: null,
        p_latency_ms: null,
        p_error_code: null,
        p_error_message: null,
        p_quota_limit: q.limit ?? null,
        p_quota_remaining: q.remaining ?? null,
        p_quota_reset_seconds: q.resetSeconds ?? null,
        p_quota_reset_at: q.resetAtIso ?? null,
        p_quota_status: q.status,
        p_quota_http_status: q.lastHttpStatus ?? null,
        p_quota_message: sanitizeText(q.lastMessage, 300),
        p_quota_updated_at: q.updatedAt ?? new Date().toISOString(),
        p_scope_key: SOCIAL_PROVIDER_HEALTH_SCOPE,
        p_actor: 'team',
      });

      if (error) {
        const classified = classifyPostgrestFailure(error);
        return {
          ok: false,
          status: classified.status,
          targetHost,
          errorMessage: classified.message,
        };
      }
    }

    // Fetch authoritative 3-row snapshot so concurrent teammates' counts merge cleanly
    return await fetchTeamProviderHealthFromSupabase();
  } catch (err) {
    return {
      ok: false,
      status: 'ERROR',
      targetHost,
      errorMessage:
        err instanceof Error ? err.message : 'บันทึกสถิติขึ้นฐานข้อมูล CMS หลักไม่สำเร็จ',
    };
  }
}

/**
 * Atomically resets all 3 team-shared provider summary rows in Primary CMS Supabase.
 */
export async function resetTeamProviderHealthInSupabase(): Promise<SupabaseHealthSyncResult> {
  const { client, targetHost } = await resolvePrimaryCmsSupabaseClient();
  if (!client) {
    return { ok: false, status: 'NOT_CONFIGURED', targetHost };
  }

  try {
    const { data, error } = await client.rpc(SOCIAL_PROVIDER_RESET_RPC, {
      p_scope_key: SOCIAL_PROVIDER_HEALTH_SCOPE,
      p_actor: 'team',
    });

    if (error) {
      const classified = classifyPostgrestFailure(error);
      return {
        ok: false,
        status: classified.status,
        targetHost,
        errorMessage: classified.message,
      };
    }

    const rows = Array.isArray(data)
      ? (data as SupabaseProviderHealthRow[])
      : [];

    return {
      ok: true,
      status: 'SYNCED',
      snapshot: mapSupabaseRowsToHealthSnapshot(rows),
      syncedAt: new Date().toISOString(),
      targetHost,
    };
  } catch (err) {
    return {
      ok: false,
      status: 'ERROR',
      targetHost,
      errorMessage:
        err instanceof Error ? err.message : 'รีเซ็ตสถิติบนฐานข้อมูล CMS หลักไม่สำเร็จ',
    };
  }
}
