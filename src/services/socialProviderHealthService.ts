import { safeLocalStorageSet } from './idbStorageService';
import {
  ProviderCloudSyncMeta,
  ProviderCloudSyncStatus,
  fetchTeamProviderHealthFromSupabase,
  pushTelemetryToSupabaseAtomic,
  resetTeamProviderHealthInSupabase,
} from './socialProviderHealthSupabaseSync';

export type { ProviderCloudSyncMeta, ProviderCloudSyncStatus };

export type SocialProviderId = 'TIKWM' | 'RAPIDAPI' | 'COBALT';

export type SocialExtractErrorCode =
  | 'RAPIDAPI_QUOTA_EXCEEDED'
  | 'RAPIDAPI_AUTH_INVALID'
  | 'TIKWM_RATE_LIMITED'
  | 'COBALT_ERROR'
  | 'DRIVE_AUTH_EXPIRED'
  | 'STREAM_BLOCKED_403'
  | 'PRIVATE_OR_UNAVAILABLE'
  | 'TIMEOUT_OR_NETWORK'
  | 'CONFIG_MISSING'
  | 'UNKNOWN_ERROR';

export type RapidApiQuotaStatus = 'OK' | 'LOW' | 'EXHAUSTED' | 'AUTH_ERROR';

export interface RapidApiQuotaSnapshot {
  limit: number | null;
  remaining: number | null;
  resetSeconds: number | null;
  resetAtIso: string | null;
  updatedAt: string;
  status: RapidApiQuotaStatus;
  lastHttpStatus?: number | null;
  lastMessage?: string;
}

export interface ProviderAttemptReport {
  provider: SocialProviderId;
  ok: boolean;
  httpStatus?: number | null;
  errorCode?: SocialExtractErrorCode;
  errorMessage?: string;
  latencyMs: number;
}

export type ProviderHealthState = 'HEALTHY' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

export interface ProviderStabilityRecord {
  provider: SocialProviderId;
  successCount: number;
  failCount: number;
  consecutiveFailures: number;
  avgLatencyMs: number | null;
  lastLatencyMs: number | null;
  lastStatus: ProviderHealthState;
  lastErrorCode?: SocialExtractErrorCode;
  lastErrorMessage?: string;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  recentOutcomes: boolean[];
}

export interface SocialProviderHealthSnapshot {
  rapidApiQuota: RapidApiQuotaSnapshot | null;
  providers: Record<SocialProviderId, ProviderStabilityRecord>;
  updatedAt: string;
}

export class SocialExtractError extends Error {
  readonly errorCode: SocialExtractErrorCode;
  readonly httpStatus: number | null;
  readonly provider?: SocialProviderId;
  readonly rapidApiQuota?: RapidApiQuotaSnapshot | null;
  readonly providerAttempts?: ProviderAttemptReport[];

  constructor(
    message: string,
    options: {
      errorCode: SocialExtractErrorCode;
      httpStatus?: number | null;
      provider?: SocialProviderId;
      rapidApiQuota?: RapidApiQuotaSnapshot | null;
      providerAttempts?: ProviderAttemptReport[];
    }
  ) {
    super(message);
    this.name = 'SocialExtractError';
    this.errorCode = options.errorCode;
    this.httpStatus = options.httpStatus ?? null;
    this.provider = options.provider;
    this.rapidApiQuota = options.rapidApiQuota;
    this.providerAttempts = options.providerAttempts;
  }
}

const HEALTH_STORAGE_KEY = 'rrl_social_provider_health_v1';
const MAX_RECENT_OUTCOMES = 20;

const listeners = new Set<(snapshot: SocialProviderHealthSnapshot) => void>();
const syncMetaListeners = new Set<(meta: ProviderCloudSyncMeta) => void>();

let currentCloudSyncMeta: ProviderCloudSyncMeta = {
  status: 'IDLE',
  lastSyncedAt: null,
};
let inFlightHydration: Promise<ProviderCloudSyncMeta> | null = null;

function updateCloudSyncMeta(
  next: ProviderCloudSyncMeta
): ProviderCloudSyncMeta {
  currentCloudSyncMeta = next;
  for (const listener of syncMetaListeners) {
    try {
      listener(next);
    } catch {
      // ignore subscriber errors
    }
  }
  return next;
}

export function getProviderCloudSyncMeta(): ProviderCloudSyncMeta {
  return currentCloudSyncMeta;
}

export function subscribeProviderCloudSyncMeta(
  listener: (meta: ProviderCloudSyncMeta) => void
): () => void {
  syncMetaListeners.add(listener);
  return () => {
    syncMetaListeners.delete(listener);
  };
}

function createEmptyProviderRecord(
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

export function createEmptyHealthSnapshot(): SocialProviderHealthSnapshot {
  return {
    rapidApiQuota: null,
    providers: {
      TIKWM: createEmptyProviderRecord('TIKWM'),
      RAPIDAPI: createEmptyProviderRecord('RAPIDAPI'),
      COBALT: createEmptyProviderRecord('COBALT'),
    },
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeProviderRecord(
  provider: SocialProviderId,
  raw?: Partial<ProviderStabilityRecord>
): ProviderStabilityRecord {
  const base = createEmptyProviderRecord(provider);
  if (!raw || typeof raw !== 'object') return base;
  return {
    provider,
    successCount:
      typeof raw.successCount === 'number' && raw.successCount >= 0
        ? raw.successCount
        : 0,
    failCount:
      typeof raw.failCount === 'number' && raw.failCount >= 0
        ? raw.failCount
        : 0,
    consecutiveFailures:
      typeof raw.consecutiveFailures === 'number' &&
      raw.consecutiveFailures >= 0
        ? raw.consecutiveFailures
        : 0,
    avgLatencyMs:
      typeof raw.avgLatencyMs === 'number' && raw.avgLatencyMs >= 0
        ? Math.round(raw.avgLatencyMs)
        : null,
    lastLatencyMs:
      typeof raw.lastLatencyMs === 'number' && raw.lastLatencyMs >= 0
        ? Math.round(raw.lastLatencyMs)
        : null,
    lastStatus:
      raw.lastStatus === 'HEALTHY' ||
      raw.lastStatus === 'DEGRADED' ||
      raw.lastStatus === 'DOWN'
        ? raw.lastStatus
        : 'UNKNOWN',
    lastErrorCode: raw.lastErrorCode,
    lastErrorMessage:
      typeof raw.lastErrorMessage === 'string' ? raw.lastErrorMessage : undefined,
    lastCheckedAt:
      typeof raw.lastCheckedAt === 'string' ? raw.lastCheckedAt : null,
    lastSuccessAt:
      typeof raw.lastSuccessAt === 'string' ? raw.lastSuccessAt : null,
    recentOutcomes: Array.isArray(raw.recentOutcomes)
      ? raw.recentOutcomes
          .filter((v): v is boolean => typeof v === 'boolean')
          .slice(-MAX_RECENT_OUTCOMES)
      : [],
  };
}

export function loadSocialProviderHealth(): SocialProviderHealthSnapshot {
  try {
    const raw = localStorage.getItem(HEALTH_STORAGE_KEY);
    if (!raw) return createEmptyHealthSnapshot();
    const parsed = JSON.parse(raw) as Partial<SocialProviderHealthSnapshot>;
    const providersRaw = parsed.providers || ({} as Partial<Record<SocialProviderId, ProviderStabilityRecord>>);
    return {
      rapidApiQuota: parsed.rapidApiQuota || null,
      providers: {
        TIKWM: sanitizeProviderRecord('TIKWM', providersRaw.TIKWM),
        RAPIDAPI: sanitizeProviderRecord('RAPIDAPI', providersRaw.RAPIDAPI),
        COBALT: sanitizeProviderRecord('COBALT', providersRaw.COBALT),
      },
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return createEmptyHealthSnapshot();
  }
}

function persistAndNotify(
  next: SocialProviderHealthSnapshot
): SocialProviderHealthSnapshot {
  const stamped: SocialProviderHealthSnapshot = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  safeLocalStorageSet(HEALTH_STORAGE_KEY, JSON.stringify(stamped));
  for (const listener of listeners) {
    try {
      listener(stamped);
    } catch {
      // ignore subscriber errors
    }
  }
  return stamped;
}

export function subscribeSocialProviderHealth(
  listener: (snapshot: SocialProviderHealthSnapshot) => void
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function deriveProviderHealthState(
  record: ProviderStabilityRecord,
  lastAttempt: { ok: boolean; errorCode?: SocialExtractErrorCode }
): ProviderHealthState {
  if (
    lastAttempt.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
    lastAttempt.errorCode === 'RAPIDAPI_AUTH_INVALID'
  ) {
    return 'DOWN';
  }
  if (lastAttempt.ok) {
    const rate = computeProviderSuccessRate(record);
    if (rate !== null && rate < 70 && record.recentOutcomes.length >= 4) {
      return 'DEGRADED';
    }
    return 'HEALTHY';
  }
  if (record.consecutiveFailures >= 3) {
    return 'DOWN';
  }
  return 'DEGRADED';
}

function applyAttemptToRecord(
  current: ProviderStabilityRecord,
  attempt: ProviderAttemptReport,
  nowIso: string
): ProviderStabilityRecord {
  const safeLatency = Math.max(0, Math.round(attempt.latencyMs));
  const totalSamples = current.successCount + current.failCount;
  const nextAvgLatency =
    current.avgLatencyMs === null || totalSamples === 0
      ? safeLatency
      : Math.round(
          (current.avgLatencyMs * Math.min(totalSamples, 19) + safeLatency) /
            (Math.min(totalSamples, 19) + 1)
        );

  const nextOutcomes = [...current.recentOutcomes, attempt.ok].slice(
    -MAX_RECENT_OUTCOMES
  );

  const draft: ProviderStabilityRecord = {
    ...current,
    successCount: current.successCount + (attempt.ok ? 1 : 0),
    failCount: current.failCount + (attempt.ok ? 0 : 1),
    consecutiveFailures: attempt.ok ? 0 : current.consecutiveFailures + 1,
    avgLatencyMs: nextAvgLatency,
    lastLatencyMs: safeLatency,
    lastCheckedAt: nowIso,
    lastSuccessAt: attempt.ok ? nowIso : current.lastSuccessAt,
    lastErrorCode: attempt.ok ? undefined : attempt.errorCode,
    lastErrorMessage: attempt.ok ? undefined : attempt.errorMessage,
    recentOutcomes: nextOutcomes,
  };

  return {
    ...draft,
    lastStatus: deriveProviderHealthState(draft, attempt),
  };
}

export function deriveQuotaStatus(params: {
  limit: number | null;
  remaining: number | null;
  httpStatus?: number | null;
  errorCode?: SocialExtractErrorCode;
}): RapidApiQuotaStatus {
  if (
    params.errorCode === 'RAPIDAPI_AUTH_INVALID' ||
    params.httpStatus === 401 ||
    params.httpStatus === 403
  ) {
    return 'AUTH_ERROR';
  }
  if (
    params.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
    params.httpStatus === 429 ||
    (params.remaining !== null && params.remaining <= 0)
  ) {
    return 'EXHAUSTED';
  }
  if (params.remaining !== null) {
    const lowByRatio =
      params.limit !== null && params.limit > 0
        ? params.remaining / params.limit <= 0.15
        : false;
    if (params.remaining <= 10 || lowByRatio) {
      return 'LOW';
    }
  }
  return 'OK';
}

export function recordProviderTelemetry(params: {
  attempts?: ProviderAttemptReport[];
  rapidApiQuota?: RapidApiQuotaSnapshot | null;
}): SocialProviderHealthSnapshot {
  const current = loadSocialProviderHealth();
  const nowIso = new Date().toISOString();
  const nextProviders: Record<SocialProviderId, ProviderStabilityRecord> = {
    TIKWM: current.providers.TIKWM,
    RAPIDAPI: current.providers.RAPIDAPI,
    COBALT: current.providers.COBALT,
  };

  if (Array.isArray(params.attempts)) {
    for (const attempt of params.attempts) {
      if (!attempt || !nextProviders[attempt.provider]) continue;
      nextProviders[attempt.provider] = applyAttemptToRecord(
        nextProviders[attempt.provider],
        attempt,
        nowIso
      );
    }
  }

  let nextQuota = current.rapidApiQuota;
  if (params.rapidApiQuota) {
    nextQuota = {
      ...params.rapidApiQuota,
      updatedAt: params.rapidApiQuota.updatedAt || nowIso,
    };
  } else if (Array.isArray(params.attempts)) {
    const rapidAttempt = params.attempts.find((a) => a.provider === 'RAPIDAPI');
    if (
      rapidAttempt &&
      (rapidAttempt.errorCode === 'RAPIDAPI_AUTH_INVALID' ||
        rapidAttempt.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED')
    ) {
      nextQuota = {
        limit: current.rapidApiQuota?.limit ?? null,
        remaining:
          rapidAttempt.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED'
            ? 0
            : current.rapidApiQuota?.remaining ?? null,
        resetSeconds: current.rapidApiQuota?.resetSeconds ?? null,
        resetAtIso: current.rapidApiQuota?.resetAtIso ?? null,
        updatedAt: nowIso,
        status:
          rapidAttempt.errorCode === 'RAPIDAPI_AUTH_INVALID'
            ? 'AUTH_ERROR'
            : 'EXHAUSTED',
        lastHttpStatus: rapidAttempt.httpStatus ?? null,
        lastMessage: rapidAttempt.errorMessage,
      };
    }
  }

  const updatedSnapshot = persistAndNotify({
    rapidApiQuota: nextQuota,
    providers: nextProviders,
    updatedAt: nowIso,
  });

  // Fire-and-forget atomic Supabase sync so concurrent team devices stay aligned without blocking uploads
  const quotaToPush =
    params.rapidApiQuota ||
    (nextQuota && nextQuota !== current.rapidApiQuota ? nextQuota : null);

  void pushTelemetryToSupabaseAtomic({
    attempts: params.attempts,
    rapidApiQuota: quotaToPush,
  }).then((result) => {
    if (result.ok && result.snapshot) {
      persistAndNotify(result.snapshot);
      updateCloudSyncMeta({
        status: 'SYNCED',
        lastSyncedAt: result.syncedAt || new Date().toISOString(),
        targetHost: result.targetHost ?? currentCloudSyncMeta.targetHost,
      });
    } else if (result.status !== 'NOT_CONFIGURED') {
      updateCloudSyncMeta({
        status: result.status,
        lastSyncedAt: currentCloudSyncMeta.lastSyncedAt,
        targetHost: result.targetHost ?? currentCloudSyncMeta.targetHost,
        errorMessage: result.errorMessage,
      });
    } else {
      updateCloudSyncMeta({
        status: 'NOT_CONFIGURED',
        lastSyncedAt: null,
        targetHost: undefined,
      });
    }
  });

  return updatedSnapshot;
}

/**
 * Pulls the authoritative team-shared 3-row snapshot from Primary CMS Supabase and refreshes the localStorage warm cache.
 * Safe to call on modal open or manual refresh; degrades gracefully when CMS DB is unconfigured or schema is pending.
 */
export async function hydrateSocialProviderHealthFromCloud(): Promise<ProviderCloudSyncMeta> {
  if (inFlightHydration) {
    return inFlightHydration;
  }

  updateCloudSyncMeta({
    status: 'SYNCING',
    lastSyncedAt: currentCloudSyncMeta.lastSyncedAt,
    targetHost: currentCloudSyncMeta.targetHost,
  });

  inFlightHydration = fetchTeamProviderHealthFromSupabase()
    .then((result) => {
      if (result.ok && result.snapshot) {
        persistAndNotify(result.snapshot);
        return updateCloudSyncMeta({
          status: 'SYNCED',
          lastSyncedAt: result.syncedAt || new Date().toISOString(),
          targetHost: result.targetHost ?? currentCloudSyncMeta.targetHost,
        });
      }
      return updateCloudSyncMeta({
        status: result.status,
        lastSyncedAt:
          result.status === 'NOT_CONFIGURED'
            ? null
            : currentCloudSyncMeta.lastSyncedAt,
        targetHost:
          result.status === 'NOT_CONFIGURED'
            ? undefined
            : result.targetHost ?? currentCloudSyncMeta.targetHost,
        errorMessage: result.errorMessage,
      });
    })
    .finally(() => {
      inFlightHydration = null;
    });

  return inFlightHydration;
}

export function recordProviderProbeResult(params: {
  provider: SocialProviderId;
  ok: boolean;
  latencyMs: number;
  httpStatus?: number | null;
  errorCode?: SocialExtractErrorCode;
  errorMessage?: string;
}): SocialProviderHealthSnapshot {
  return recordProviderTelemetry({
    attempts: [
      {
        provider: params.provider,
        ok: params.ok,
        latencyMs: params.latencyMs,
        httpStatus: params.httpStatus,
        errorCode: params.errorCode,
        errorMessage: params.errorMessage,
      },
    ],
  });
}

export function resetSocialProviderHealth(): SocialProviderHealthSnapshot {
  const empty = persistAndNotify(createEmptyHealthSnapshot());

  void resetTeamProviderHealthInSupabase().then((result) => {
    if (result.ok && result.snapshot) {
      persistAndNotify(result.snapshot);
      updateCloudSyncMeta({
        status: 'SYNCED',
        lastSyncedAt: result.syncedAt || new Date().toISOString(),
        targetHost: result.targetHost ?? currentCloudSyncMeta.targetHost,
      });
    } else if (result.status !== 'NOT_CONFIGURED') {
      updateCloudSyncMeta({
        status: result.status,
        lastSyncedAt: currentCloudSyncMeta.lastSyncedAt,
        targetHost: result.targetHost ?? currentCloudSyncMeta.targetHost,
        errorMessage: result.errorMessage,
      });
    }
  });

  return empty;
}

export function computeProviderSuccessRate(
  record: ProviderStabilityRecord
): number | null {
  if (record.recentOutcomes.length > 0) {
    const okCount = record.recentOutcomes.filter(Boolean).length;
    return Math.round((okCount / record.recentOutcomes.length) * 100);
  }
  const total = record.successCount + record.failCount;
  if (total === 0) return null;
  return Math.round((record.successCount / total) * 100);
}

export function formatQuotaResetCountdown(
  quota: RapidApiQuotaSnapshot | null
): string | null {
  if (!quota) return null;
  let remainingSec: number | null = null;
  if (quota.resetAtIso) {
    const diffMs = new Date(quota.resetAtIso).getTime() - Date.now();
    if (!Number.isNaN(diffMs)) {
      remainingSec = Math.max(0, Math.round(diffMs / 1000));
    }
  } else if (typeof quota.resetSeconds === 'number' && quota.resetSeconds > 0) {
    const elapsedSec = Math.max(
      0,
      Math.round((Date.now() - new Date(quota.updatedAt).getTime()) / 1000)
    );
    remainingSec = Math.max(0, quota.resetSeconds - elapsedSec);
  }

  if (remainingSec === null) return null;
  if (remainingSec <= 60) return 'รีเซ็ตใน <1 นาที';
  const days = Math.floor(remainingSec / 86400);
  const hours = Math.floor((remainingSec % 86400) / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  if (days > 0) return `รีเซ็ตใน ${days} วัน ${hours} ชม.`;
  if (hours > 0) return `รีเซ็ตใน ${hours} ชม. ${mins} น.`;
  return `รีเซ็ตใน ${mins} นาที`;
}

export function isRapidApiBlockingErrorCode(
  code?: SocialExtractErrorCode
): boolean {
  return (
    code === 'RAPIDAPI_QUOTA_EXCEEDED' || code === 'RAPIDAPI_AUTH_INVALID'
  );
}

export function getFriendlyErrorLabel(code?: SocialExtractErrorCode): string {
  switch (code) {
    case 'RAPIDAPI_QUOTA_EXCEEDED':
      return 'โควตา RapidAPI หมด (HTTP 429)';
    case 'RAPIDAPI_AUTH_INVALID':
      return 'RapidAPI Key ไม่ถูกต้องหรือไม่ได้สมัครแพ็กเกจ (401/403)';
    case 'TIKWM_RATE_LIMITED':
      return 'TikWM ติดจำกัดความถี่ชั่วคราว (429)';
    case 'COBALT_ERROR':
      return 'Cobalt API ไม่สามารถดึงคลิปได้';
    case 'DRIVE_AUTH_EXPIRED':
      return 'สิทธิ์ Google Drive หมดอายุ';
    case 'STREAM_BLOCKED_403':
      return 'YouTube/CDN บล็อกการดึงไฟล์ (HTTP 403)';
    case 'PRIVATE_OR_UNAVAILABLE':
      return 'คลิปส่วนตัว ถูกลบ หรือเป็นโพสต์รูปภาพ';
    case 'TIMEOUT_OR_NETWORK':
      return 'เชื่อมต่อปลายทางหมดเวลาหรือเครือข่ายขัดข้อง';
    case 'CONFIG_MISSING':
      return 'ยังไม่ได้ตั้งค่า RAPIDAPI_KEY บน Vercel';
    default:
      return 'ไม่สามารถดึงวิดีโอจากต้นทางได้';
  }
}
