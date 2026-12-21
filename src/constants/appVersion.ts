import { safeLocalStorageRemove, safeLocalStorageSet } from '../services/idbStorageService';

export interface AppBuildMetadata {
  baseVersion: string;
  version: string;
  shortVersion: string;
  displayLabel: string;
  buildEpochMs: number;
  buildIso: string;
  schemaEpoch: string;
  releaseId?: string | null;
  releaseHeadline?: string | null;
  commitSha?: string | null;
}

declare const __APP_BUILD_METADATA__: AppBuildMetadata | undefined;

const THAI_SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const FALLBACK_METADATA: AppBuildMetadata = {
  baseVersion: '3.7',
  version: '3.7.20261221.000000',
  shortVersion: 'v3.7',
  displayLabel: 'v3.7 (21 ธ.ค. 00:00)',
  buildEpochMs: 1797811200000,
  buildIso: '2026-12-21T00:00:00.000Z',
  schemaEpoch: 'rrl_schema_3.7.20261221.000000',
  releaseId: null,
  releaseHeadline: null,
  commitSha: null,
};

const ACTIVE_BUILD_METADATA: AppBuildMetadata =
  typeof __APP_BUILD_METADATA__ !== 'undefined' && __APP_BUILD_METADATA__?.version
    ? __APP_BUILD_METADATA__
    : FALLBACK_METADATA;

/**
 * Authoritative Application Build & Schema Version generated automatically on every Vite build/deploy.
 */
export const APP_VERSION = ACTIVE_BUILD_METADATA.version;
export const APP_SHORT_VERSION = ACTIVE_BUILD_METADATA.shortVersion || 'v3.7';
export const APP_BUILD_LABEL = ACTIVE_BUILD_METADATA.displayLabel;
export const APP_BUILD_EPOCH_MS = ACTIVE_BUILD_METADATA.buildEpochMs;
export const APP_BUILD_ISO = ACTIVE_BUILD_METADATA.buildIso;
export const APP_SCHEMA_EPOCH = ACTIVE_BUILD_METADATA.schemaEpoch;
export const APP_RELEASE_ID = ACTIVE_BUILD_METADATA.releaseId || null;
export const APP_RELEASE_HEADLINE = ACTIVE_BUILD_METADATA.releaseHeadline || null;
export const APP_COMMIT_SHA = ACTIVE_BUILD_METADATA.commitSha || null;

export const VERSION_STORAGE_KEYS = {
  LOCAL_SCHEMA_EPOCH: 'rrl_cms_local_schema_epoch_v1',
  LOCAL_FORCE_SYNC_EPOCH: 'rrl_cms_local_force_sync_epoch_v1',
  LAST_HARD_RELOAD_VERSION: 'rrl_cms_last_hard_reload_version_v1',
};

/**
 * Converts a semantic build version string like '3.6.20261130.232510' (or existing label)
 * into the human-readable Thai deploy format: 'v3.6 (30 พ.ย. 23:25)'.
 */
export function formatVersionDisplayLabel(
  versionOrLabel?: string | null,
  explicitLabel?: string | null
): string {
  if (explicitLabel && explicitLabel.includes('(')) {
    return explicitLabel;
  }
  if (!versionOrLabel) {
    return APP_BUILD_LABEL;
  }
  const trimmed = versionOrLabel.trim();
  if (trimmed.includes('(')) {
    return trimmed;
  }

  const clean = trimmed.replace(/^v/i, '');
  const parts = clean.split('.');
  // Format: 3.6.YYYYMMDD.HHmmss
  if (parts.length >= 4 && parts[2].length === 8 && parts[3].length >= 4) {
    const majorMinor = `${parts[0]}.${parts[1]}`;
    const ymd = parts[2];
    const hms = parts[3];
    const monthNum = parseInt(ymd.slice(4, 6), 10);
    const dayNum = parseInt(ymd.slice(6, 8), 10);
    const hourStr = hms.slice(0, 2);
    const minStr = hms.slice(2, 4);
    const thaiMonth = THAI_SHORT_MONTHS[(monthNum || 1) - 1] || 'พ.ย.';
    if (!Number.isNaN(dayNum)) {
      return `v${majorMinor} (${dayNum} ${thaiMonth} ${hourStr}:${minStr})`;
    }
  }

  return trimmed.startsWith('v') ? trimmed : `v${trimmed}`;
}

/**
 * Compares two semantic version strings (e.g. '3.6.20261130.231000' vs '3.6.20261130.232510').
 * Returns:
 *  -1 if vA < vB
 *   0 if vA === vB
 *   1 if vA > vB
 */
export function compareAppVersions(vA?: string | null, vB?: string | null): number {
  if (!vA && !vB) return 0;
  if (!vA) return -1;
  if (!vB) return 1;

  const cleanA = vA.trim().replace(/^v/i, '').split(/[-(]/)[0].trim();
  const cleanB = vB.trim().replace(/^v/i, '').split(/[-(]/)[0].trim();

  const partsA = cleanA.split('.').map((n) => parseInt(n, 10) || 0);
  const partsB = cleanB.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(partsA.length, partsB.length, 3);

  for (let i = 0; i < len; i++) {
    const numA = partsA[i] ?? 0;
    const numB = partsB[i] ?? 0;
    if (numA < numB) return -1;
    if (numA > numB) return 1;
  }
  return 0;
}

// Live Server Version Probe State (detects new deploys via /version.json or Service Worker)
const VERSION_PROBE_COOLDOWN_MS = 30_000;
let detectedServerBuild: AppBuildMetadata | null = null;
let swNeedRefreshFlag = false;
let inFlightVersionProbe: Promise<AppBuildMetadata | null> | null = null;
let lastVersionProbeAt = 0;
const versionListeners = new Set<() => void>();

function notifyVersionListeners() {
  versionListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore listener error
    }
  });
}

export function getDetectedServerBuild(): {
  metadata: AppBuildMetadata | null;
  swNeedRefresh: boolean;
} {
  return {
    metadata: detectedServerBuild,
    swNeedRefresh: swNeedRefreshFlag,
  };
}

export function markServiceWorkerUpdateAvailable(): void {
  if (!swNeedRefreshFlag) {
    swNeedRefreshFlag = true;
    notifyVersionListeners();
  }
}

export function subscribeServerVersionChanges(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

/**
 * Returns true when running in Vite dev mode or inside a preview/local hostname
 * (AI Studio .run.app, localhost, 127.0.0.1, .local, .internal, or git preview branches).
 * Returns false on Vercel Production domains.
 */
export function isPreviewOrDevRuntime(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  const host = (window.location.hostname || '').trim().toLowerCase();
  if (!host) return false;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.run.app') ||
    host.includes('-git-')
  );
}

/**
 * Fetches /version.json from the server with cache-busting query string
 * to detect if a new deployment occurred since this browser tab was opened.
 * Skipped during Vite local dev / Dev Preview to avoid hitting proxy rate limits,
 * and throttled with a 30s cooldown in production.
 */
export async function probeServerDeployVersion(): Promise<AppBuildMetadata | null> {
  if (
    isPreviewOrDevRuntime() ||
    typeof window === 'undefined' ||
    (typeof navigator !== 'undefined' && !navigator.onLine)
  ) {
    return detectedServerBuild;
  }

  if (inFlightVersionProbe) {
    return inFlightVersionProbe;
  }

  const now = Date.now();
  if (now - lastVersionProbeAt < VERSION_PROBE_COOLDOWN_MS) {
    return detectedServerBuild;
  }
  lastVersionProbeAt = now;

  const probePromise = (async (): Promise<AppBuildMetadata | null> => {
    try {
      const res = await fetch(`/version.json?_t=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      });
      if (!res.ok) return detectedServerBuild;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('json')) {
        return detectedServerBuild;
      }

      const data = (await res.json()) as Partial<AppBuildMetadata>;
      if (data && typeof data.version === 'string' && data.version.length > 0) {
        const normalized: AppBuildMetadata = {
          baseVersion: data.baseVersion || '3.7',
          version: data.version,
          shortVersion: data.shortVersion || 'v3.7',
          displayLabel:
            data.displayLabel || formatVersionDisplayLabel(data.version),
          buildEpochMs:
            typeof data.buildEpochMs === 'number' ? data.buildEpochMs : Date.now(),
          buildIso: data.buildIso || new Date().toISOString(),
          schemaEpoch: data.schemaEpoch || `rrl_schema_${data.version}`,
          releaseId:
            typeof data.releaseId === 'string' && data.releaseId.trim()
              ? data.releaseId.trim()
              : null,
          releaseHeadline:
            typeof data.releaseHeadline === 'string' && data.releaseHeadline.trim()
              ? data.releaseHeadline.trim()
              : null,
          commitSha:
            typeof data.commitSha === 'string' && data.commitSha.trim()
              ? data.commitSha.trim()
              : null,
        };

        const changed =
          !detectedServerBuild ||
          detectedServerBuild.version !== normalized.version ||
          detectedServerBuild.displayLabel !== normalized.displayLabel ||
          detectedServerBuild.releaseId !== normalized.releaseId ||
          detectedServerBuild.releaseHeadline !== normalized.releaseHeadline;
        detectedServerBuild = normalized;
        if (changed) {
          notifyVersionListeners();
        }
        return normalized;
      }
    } catch {
      // Ignore transient network errors when probing /version.json
    }
    return detectedServerBuild;
  })();

  inFlightVersionProbe = probePromise;
  try {
    return await probePromise;
  } finally {
    if (inFlightVersionProbe === probePromise) {
      inFlightVersionProbe = null;
    }
  }
}

/**
 * Purges Service Worker registrations, CacheStorage assets, and stale local sync markers,
 * then navigates with a cache-busting query string so Chrome / Edge / Safari cannot serve stale bundles.
 */
export async function hardReloadAndPurgeBrowserCaches(targetVersion?: string): Promise<void> {
  if (typeof window === 'undefined') return;

  try {
    if (targetVersion) {
      safeLocalStorageSet(VERSION_STORAGE_KEYS.LAST_HARD_RELOAD_VERSION, targetVersion);
    }
    // Clear local sync markers so the next boot performs a 100% full authoritative pull from Cloud
    safeLocalStorageRemove('rrl_cms_last_cloud_sync_ts_v1');
    safeLocalStorageRemove('rrl_cms_deleted_tag_ids_v1');
    safeLocalStorageRemove('rrl_cms_deleted_group_ids_v1');
    safeLocalStorageRemove(VERSION_STORAGE_KEYS.LOCAL_SCHEMA_EPOCH);
  } catch {
    // Ignore storage access errors
  }

  try {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.map(async (reg) => {
          try {
            await reg.update();
            await reg.unregister();
          } catch {
            // Ignore single SW unregister error
          }
        })
      );
    }
  } catch {
    // Ignore SW API errors
  }

  try {
    if ('caches' in window) {
      const cacheKeys = await window.caches.keys();
      await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore CacheStorage errors
  }

  // Navigate with a cache-busting query parameter so the browser fetches fresh index.html
  const url = new URL(window.location.href);
  url.searchParams.set('_v', `${targetVersion || APP_VERSION}_${Date.now()}`);
  window.location.replace(url.toString());
}
