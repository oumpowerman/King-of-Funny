import { useEffect, useMemo, useState } from 'react';
import {
  ArchiveSummaryStats,
  clearOutboxQueue,
  flushOutboxQueue,
  getIsFirestoreQuotaExhausted,
  initOutboxAutoRetry,
  isBatchWriteInProgress,
  OutboxFlushResult,
  OutboxQueueSnapshot,
  refreshAuthAndFlushOutbox,
  ServerCollectionCounts,
  subscribeFirestoreQuotaChange,
  subscribeOutboxState,
} from '../../firebase/firestoreService';
import { isCmsSupabaseConfigured } from '../../firebase/cmsSupabaseConfig';
import { cmsRepository } from '../../services/cmsRepository';
import { syncHistoryService } from '../../services/syncHistoryService';
import {
  APP_BUILD_LABEL,
  APP_RELEASE_ID,
  APP_VERSION,
  compareAppVersions,
  formatVersionDisplayLabel,
  getDetectedServerBuild,
  isPreviewOrDevRuntime,
  probeServerDeployVersion,
  subscribeServerVersionChanges,
} from '../../constants/appVersion';

export type SyncHealthStatus =
  | 'synced'
  | 'syncing'
  | 'drift_detected'
  | 'outbox_pending'
  | 'offline_or_quota';

export interface SyncDriftSummary {
  hasDrift: boolean;
  hasRawMismatch: boolean;
  localFootage: number;
  cloudFootage: number | null;
  footageDiff: number;
  localEpisodes: number;
  cloudEpisodes: number | null;
  episodeDiff: number;
  localSources: number;
  cloudSources: number | null;
  sourceDiff: number;
  localCategories: number;
  cloudCategories: number | null;
  categoryDiff: number;
  totalAbsDiff: number;
}

export interface ManualSyncReport {
  mode: 'delta' | 'full' | 'outbox_flush' | 'push_seed';
  upsertedCount: number;
  deletedCount: number;
  syncedAt: string;
  ok: boolean;
  message: string;
  error?: string;
}

export interface SyncHealthState {
  status: SyncHealthStatus;
  isOnline: boolean;
  isQuotaExhausted: boolean;
  isManualSyncing: boolean;
  lastSyncedAt: string | null;
  appVersion: string;
  appVersionLabel: string;
  cloudRequiredVersion: string | null;
  cloudRequiredVersionLabel: string | null;
  cloudReleaseId: string | null;
  cloudReleaseHeadline: string | null;
  cloudCommitSha: string | null;
  hasNewReleaseAnnouncement: boolean;
  isOutdatedVersion: boolean;
  outbox: OutboxQueueSnapshot;
  drift: SyncDriftSummary;
  lastReport: ManualSyncReport | null;
}

interface UseCMSSyncHealthParams {
  localFootageCount: number;
  localEpisodesCount: number;
  localSourcesCount: number;
  localCategoriesCount: number;
  archiveSummaryStats: ArchiveSummaryStats | null;
  serverCounts?: ServerCollectionCounts | null;
  isIdbHydrated: boolean;
  isManualSyncing: boolean;
  isSeedingToCloud: boolean;
  isClearingClips: boolean;
  lastSyncedAt: string | null;
  lastReport: ManualSyncReport | null;
}

const DRIFT_SETTLE_DELAY_MS = 3_000;
const VERSION_PROBE_INTERVAL_MS = 2 * 60 * 1000; // Check /version.json every 2 minutes

export function useCMSSyncHealth({
  localFootageCount,
  localEpisodesCount,
  localSourcesCount,
  localCategoriesCount,
  archiveSummaryStats,
  serverCounts,
  isIdbHydrated,
  isManualSyncing,
  isSeedingToCloud,
  isClearingClips,
  lastSyncedAt,
  lastReport,
}: UseCMSSyncHealthParams) {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [isQuotaExhausted, setIsQuotaExhausted] = useState<boolean>(() =>
    isCmsSupabaseConfigured() ? false : getIsFirestoreQuotaExhausted()
  );
  const [outbox, setOutbox] = useState<OutboxQueueSnapshot>({
    items: [],
    count: 0,
    isFlushing: false,
    lastFlushAt: null,
    lastFlushError: null,
    authBlocked: false,
    authBlockedReason: null,
  });
  const [serverBuildState, setServerBuildState] = useState(() =>
    getDetectedServerBuild()
  );

  // Debounced drift latch so rapid in-flight writes never flash a false alarm
  const [settledDrift, setSettledDrift] = useState<boolean>(false);

  // 1. Online/Offline + Quota + Outbox + Live Server /version.json Probe subscriptions
  useEffect(() => {
    const isPreviewRuntime = isPreviewOrDevRuntime();
    const unsubAutoRetry = initOutboxAutoRetry();
    const unsubOutbox = subscribeOutboxState(setOutbox);
    const unsubQuota = isCmsSupabaseConfigured()
      ? () => {}
      : subscribeFirestoreQuotaChange(setIsQuotaExhausted);
    const unsubServerVersion = subscribeServerVersionChanges(() => {
      setServerBuildState(getDetectedServerBuild());
    });

    if (!isPreviewRuntime) {
      void probeServerDeployVersion();
    }
    const probeIntervalId =
      !isPreviewRuntime && typeof window !== 'undefined'
        ? window.setInterval(() => {
            void probeServerDeployVersion();
          }, VERSION_PROBE_INTERVAL_MS)
        : null;

    const handleOnline = () => {
      setIsOnline(true);
      if (!isPreviewRuntime) {
        void probeServerDeployVersion();
      }
    };
    const handleOffline = () => setIsOnline(false);
    const handleVisibilityChange = () => {
      if (
        !isPreviewRuntime &&
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        void probeServerDeployVersion();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      if (!isPreviewRuntime) {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }
    }

    return () => {
      unsubAutoRetry();
      unsubOutbox();
      unsubQuota();
      unsubServerVersion();
      if (probeIntervalId !== null && typeof window !== 'undefined') {
        window.clearInterval(probeIntervalId);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        if (!isPreviewRuntime) {
          document.removeEventListener('visibilitychange', handleVisibilityChange);
        }
      }
    };
  }, []);

  // 2. Compute raw count comparison against central server count or signal doc
  const rawDrift = useMemo(() => {
    // Prefer authoritative real collection counts from getCountFromServer (serverCounts)
    // over potentially stale archiveSummaryStats counters
    const cloudFootage =
      typeof serverCounts?.totalFootage === 'number'
        ? serverCounts.totalFootage
        : typeof archiveSummaryStats?.totalFootage === 'number'
        ? archiveSummaryStats.totalFootage
        : null;
    const cloudEpisodes =
      typeof serverCounts?.totalEpisodes === 'number'
        ? serverCounts.totalEpisodes
        : typeof archiveSummaryStats?.totalEpisodes === 'number'
        ? archiveSummaryStats.totalEpisodes
        : null;
    const cloudSources =
      typeof serverCounts?.totalSources === 'number'
        ? serverCounts.totalSources
        : typeof archiveSummaryStats?.totalSources === 'number'
        ? archiveSummaryStats.totalSources
        : null;
    const cloudCategories =
      typeof serverCounts?.totalCategories === 'number'
        ? serverCounts.totalCategories
        : typeof archiveSummaryStats?.totalCategories === 'number'
        ? archiveSummaryStats.totalCategories
        : null;

    const footageDiff = cloudFootage === null ? 0 : cloudFootage - localFootageCount;
    const episodeDiff = cloudEpisodes === null ? 0 : cloudEpisodes - localEpisodesCount;
    const sourceDiff = cloudSources === null ? 0 : cloudSources - localSourcesCount;
    const categoryDiff =
      cloudCategories === null ? 0 : cloudCategories - localCategoriesCount;
    const totalAbsDiff =
      Math.abs(footageDiff) +
      Math.abs(episodeDiff) +
      Math.abs(sourceDiff) +
      Math.abs(categoryDiff);

    return {
      cloudFootage,
      cloudEpisodes,
      cloudSources,
      cloudCategories,
      footageDiff,
      episodeDiff,
      sourceDiff,
      categoryDiff,
      totalAbsDiff,
      hasRawMismatch: totalAbsDiff > 0,
    };
  }, [
    serverCounts?.totalFootage,
    serverCounts?.totalEpisodes,
    serverCounts?.totalSources,
    serverCounts?.totalCategories,
    archiveSummaryStats?.totalFootage,
    archiveSummaryStats?.totalEpisodes,
    archiveSummaryStats?.totalSources,
    archiveSummaryStats?.totalCategories,
    localFootageCount,
    localEpisodesCount,
    localSourcesCount,
    localCategoriesCount,
  ]);

  // 3. Debounce drift alert by 3 seconds & suppress during active mutations/outbox
  useEffect(() => {
    const busyOrPending =
      !isIdbHydrated ||
      !archiveSummaryStats ||
      isManualSyncing ||
      isSeedingToCloud ||
      isClearingClips ||
      outbox.count > 0 ||
      isBatchWriteInProgress();

    if (busyOrPending || !rawDrift.hasRawMismatch) {
      setSettledDrift(false);
      return;
    }

    const timer = window.setTimeout(() => {
      if (!isBatchWriteInProgress()) {
        setSettledDrift(true);
      }
    }, DRIFT_SETTLE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [
    isIdbHydrated,
    archiveSummaryStats,
    isManualSyncing,
    isSeedingToCloud,
    isClearingClips,
    outbox.count,
    rawDrift.hasRawMismatch,
  ]);

  // 3.5 Browser tab-close guard: prompt before leaving when unsynced records remain in Outbox
  useEffect(() => {
    if (typeof window === 'undefined' || outbox.count === 0) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [outbox.count]);

  const drift: SyncDriftSummary = useMemo(
    () => ({
      hasDrift: settledDrift && rawDrift.hasRawMismatch,
      hasRawMismatch: rawDrift.hasRawMismatch,
      localFootage: localFootageCount,
      cloudFootage: rawDrift.cloudFootage,
      footageDiff: rawDrift.footageDiff,
      localEpisodes: localEpisodesCount,
      cloudEpisodes: rawDrift.cloudEpisodes,
      episodeDiff: rawDrift.episodeDiff,
      localSources: localSourcesCount,
      cloudSources: rawDrift.cloudSources,
      sourceDiff: rawDrift.sourceDiff,
      localCategories: localCategoriesCount,
      cloudCategories: rawDrift.cloudCategories,
      categoryDiff: rawDrift.categoryDiff,
      totalAbsDiff: rawDrift.totalAbsDiff,
    }),
    [
      settledDrift,
      rawDrift,
      localFootageCount,
      localEpisodesCount,
      localSourcesCount,
      localCategoriesCount,
    ]
  );

  // 3.6 Log detected conflict or mark resolved in Sync History
  useEffect(() => {
    if (drift.hasDrift) {
      syncHistoryService.recordConflict({
        localCounts: {
          footage: localFootageCount,
          episodes: localEpisodesCount,
          sources: localSourcesCount,
        },
        cloudCounts: {
          footage: rawDrift.cloudFootage,
          episodes: rawDrift.cloudEpisodes,
          sources: rawDrift.cloudSources,
        },
        diffSummary: `ตรวจพบยอดไม่ตรงกับ${isCmsSupabaseConfigured() ? ' Supabase' : ' Firestore'} (${rawDrift.totalAbsDiff} รายการ)`,
      });
    } else if (!rawDrift.hasRawMismatch && isIdbHydrated && !isManualSyncing) {
      syncHistoryService.resolveActiveConflicts(
        `ข้อมูลในเครื่องและ${isCmsSupabaseConfigured() ? ' Supabase' : ' Firestore'} ตรงกัน 100%`
      );
    }
  }, [
    drift.hasDrift,
    rawDrift.hasRawMismatch,
    rawDrift.totalAbsDiff,
    rawDrift.cloudFootage,
    rawDrift.cloudEpisodes,
    rawDrift.cloudSources,
    localFootageCount,
    localEpisodesCount,
    localSourcesCount,
    isIdbHydrated,
    isManualSyncing,
  ]);

  // Determine whether THIS host has a newer deployed build by comparing APP_VERSION
  // strictly against THIS host's own live /version.json (never let a different domain's
  // build timestamp written to Supabase/Firestore trap this host in an infinite reload loop).
  const {
    cloudRequiredVersion,
    cloudRequiredVersionLabel,
    cloudReleaseId,
    cloudReleaseHeadline,
    cloudCommitSha,
    hasNewReleaseAnnouncement,
    isOutdatedVersion,
  } = useMemo(() => {
      const serverVer = serverBuildState.metadata?.version || null;
      const serverLabel = serverBuildState.metadata?.displayLabel || null;
      const serverReleaseId = serverBuildState.metadata?.releaseId || null;
      const serverReleaseHeadline =
        serverBuildState.metadata?.releaseHeadline || null;
      const serverCommitSha = serverBuildState.metadata?.commitSha || null;

      const outdatedByServerManifest = Boolean(
        serverVer && compareAppVersions(APP_VERSION, serverVer) < 0
      );

      // If /version.json responded and confirms this tab already matches (or exceeds) the host's
      // deployed version, never trigger a false update alert from a stale SW controllerchange event.
      const outdatedBySw =
        !serverVer && serverBuildState.swNeedRefresh;

      const outdated = outdatedByServerManifest || outdatedBySw;

      const resolvedVersion = outdated ? serverVer : APP_VERSION;
      const resolvedLabel = outdated
        ? serverVer
          ? formatVersionDisplayLabel(serverVer, serverLabel)
          : 'เวอร์ชันใหม่บนเซิร์ฟเวอร์'
        : APP_BUILD_LABEL;

      const isNewAnnouncement = Boolean(
        outdated && serverReleaseId && serverReleaseId !== APP_RELEASE_ID
      );

      return {
        cloudRequiredVersion: resolvedVersion,
        cloudRequiredVersionLabel: resolvedLabel,
        cloudReleaseId: outdated ? serverReleaseId : APP_RELEASE_ID,
        cloudReleaseHeadline: isNewAnnouncement ? serverReleaseHeadline : null,
        cloudCommitSha: serverCommitSha,
        hasNewReleaseAnnouncement: isNewAnnouncement,
        isOutdatedVersion: outdated,
      };
    }, [serverBuildState]);

  const effectiveQuotaExhausted = isQuotaExhausted && !isCmsSupabaseConfigured();

  const status: SyncHealthStatus = useMemo(() => {
    if (isManualSyncing || outbox.isFlushing || isSeedingToCloud || isClearingClips) {
      return 'syncing';
    }
    if (!isOnline || effectiveQuotaExhausted) {
      return 'offline_or_quota';
    }
    if (outbox.count > 0) {
      return 'outbox_pending';
    }
    if (drift.hasDrift || isOutdatedVersion) {
      return 'drift_detected';
    }
    return 'synced';
  }, [
    isManualSyncing,
    outbox.isFlushing,
    outbox.count,
    isSeedingToCloud,
    isClearingClips,
    isOnline,
    effectiveQuotaExhausted,
    drift.hasDrift,
    isOutdatedVersion,
  ]);

  const effectiveLastSyncedAt =
    lastSyncedAt || cmsRepository.getLastCloudSyncTimestamp();

  const syncHealth: SyncHealthState = useMemo(
    () => ({
      status,
      isOnline,
      isQuotaExhausted: effectiveQuotaExhausted,
      isManualSyncing,
      lastSyncedAt: effectiveLastSyncedAt,
      appVersion: APP_VERSION,
      appVersionLabel: APP_BUILD_LABEL,
      cloudRequiredVersion,
      cloudRequiredVersionLabel,
      cloudReleaseId,
      cloudReleaseHeadline,
      cloudCommitSha,
      hasNewReleaseAnnouncement,
      isOutdatedVersion,
      outbox,
      drift,
      lastReport,
    }),
    [
      status,
      isOnline,
      effectiveQuotaExhausted,
      isManualSyncing,
      effectiveLastSyncedAt,
      cloudRequiredVersion,
      cloudRequiredVersionLabel,
      cloudReleaseId,
      cloudReleaseHeadline,
      cloudCommitSha,
      hasNewReleaseAnnouncement,
      isOutdatedVersion,
      outbox,
      drift,
      lastReport,
    ]
  );

  const flushOutboxNow = async (): Promise<OutboxFlushResult> => {
    return flushOutboxQueue(true);
  };

  const refreshAuthAndFlushOutboxNow = async (): Promise<OutboxFlushResult> => {
    return refreshAuthAndFlushOutbox();
  };

  const clearOutboxNow = async (): Promise<void> => {
    await clearOutboxQueue();
  };

  return {
    syncHealth,
    flushOutboxNow,
    refreshAuthAndFlushOutboxNow,
    clearOutboxNow,
  };
}
