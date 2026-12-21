import React, { useEffect, useRef, useState } from 'react';
import {
  ArchiveSummaryStats,
  CLIENT_INSTANCE_ID,
  firestoreService,
  flushOutboxQueue,
  registerOnPulseEmitted,
  reloadOutboxFromStorage,
  ServerCollectionCounts,
  updateCachedSyncPulse,
} from '../../firebase/firestoreService';
import { applyOutboxOverlayToCollection } from '../../utils/outboxOverlayUtils';
import {
  bootstrapCmsSupabaseConfigFromCloud,
  isCmsSupabaseConfigured,
  isCmsSupabaseEnvConfigured,
  loadCmsSupabaseDbConfig,
  subscribeCmsSupabaseDbConfig,
} from '../../firebase/cmsSupabaseConfig';
import { subscribeCmsRealtimeTableEvents } from '../../firebase/cmsSupabaseBackend';
import { applyCmsRealtimeRowEvent } from './applyCmsRealtimeRowEvent';
import { applyIncrementalCloudDeltaMerge } from './applyIncrementalCloudDeltaMerge';
import { cmsRepository } from '../../services/cmsRepository';
import { idbStorageService } from '../../services/idbStorageService';
import {
  broadcastLocalCollectionsUpdated,
  MultiTabCollectionKey,
  subscribeMultiTabSync,
} from '../../services/multiTabSyncBus';
import { INITIAL_SETTINGS } from '../../services/seedData';
import { Episode } from '../../types/episode.types';
import { Footage } from '../../types/footage.types';
import { RawSource } from '../../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../../types/tag.types';
import { useCMSAdminCloudActions } from './useCMSAdminCloudActions';
import { useCMSManualSyncActions } from './useCMSManualSyncActions';
import { useCMSSyncHealth } from './useCMSSyncHealth';
import {
  APP_BUILD_LABEL,
  APP_SCHEMA_EPOCH,
  APP_VERSION,
  compareAppVersions,
} from '../../constants/appVersion';

export function useCMSCloudAndStorageSync(
  setSelectedTagFilter: React.Dispatch<React.SetStateAction<string[]>>
) {
  cmsRepository.ensureProductionCleanSlate();

  const [categoryGroups, setCategoryGroups] = useState<CategoryGroup[]>(() =>
    cmsRepository.getCategoryGroups()
  );
  const [tags, setTags] = useState<CategoryTag[]>(() => cmsRepository.getTags());
  const [sources, setSources] = useState<RawSource[]>(() => cmsRepository.getSources());
  const [footage, setFootage] = useState<Footage[]>(() => cmsRepository.getFootage());
  const [episodes, setEpisodes] = useState<Episode[]>(() => cmsRepository.getEpisodes());
  const [settings, setSettings] = useState<SystemSettings>(() => cmsRepository.getSettings());

  const [serverCounts, setServerCounts] = useState<ServerCollectionCounts | null>(null);
  const [archiveSummaryStats, setArchiveSummaryStats] =
    useState<ArchiveSummaryStats | null>(null);

  const [isCloudConnected, setIsCloudConnected] = useState(false);
  const [isCloudSynced, setIsCloudSynced] = useState(false);
  const [isIdbHydrated, setIsIdbHydrated] = useState(false);
  const [localMutationVersion, setLocalMutationVersion] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() =>
    cmsRepository.getLastCloudSyncTimestamp()
  );
  const [cloudBackendKey, setCloudBackendKey] = useState<string>(() => {
    const cfg = loadCmsSupabaseDbConfig();
    return isCmsSupabaseConfigured(cfg) ? `supabase::${cfg.url}::${cfg.anonKey}` : 'firestore';
  });

  useEffect(() => {
    if (!isCmsSupabaseEnvConfigured()) {
      void bootstrapCmsSupabaseConfigFromCloud();
    }
    return subscribeCmsSupabaseDbConfig((cfg) => {
      const nextKey = isCmsSupabaseConfigured(cfg)
        ? `supabase::${cfg.url}::${cfg.anonKey}`
        : 'firestore';
      setCloudBackendKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, []);

  const isWipingCloudRef = useRef<boolean>(false);
  const isApplyingMultiTabRef = useRef<boolean>(false);
  const onIdbHydratedRef = useRef<(() => void) | null>(null);

  const isIdbHydratedRef = useRef<boolean>(false);
  const hasFullCloudSourcesRef = useRef<boolean>(false);
  const hasFullCloudFootageRef = useRef<boolean>(false);
  const hasFullCloudEpisodesRef = useRef<boolean>(false);

  const episodesCountRef = useRef<number>(episodes.length);
  episodesCountRef.current = episodes.length;
  const footageCountRef = useRef<number>(footage.length);
  footageCountRef.current = footage.length;
  const sourcesCountRef = useRef<number>(sources.length);
  sourcesCountRef.current = sources.length;
  const tagsCountRef = useRef<number>(tags.length);
  tagsCountRef.current = tags.length;

  // 1. Zero-Wait Local Hydration from IndexedDB on startup
  useEffect(() => {
    let cancelled = false;

    Promise.all([
      cmsRepository.loadSourcesAsync(),
      cmsRepository.loadFootageAsync(),
      cmsRepository.loadEpisodesAsync(),
      idbStorageService.getMeta<ArchiveSummaryStats>('archive_summary_stats'),
    ])
      .then(([idbSources, idbFootage, idbEpisodes, cachedSummary]) => {
        if (cancelled) return;

        if (!hasFullCloudSourcesRef.current && idbSources.length > 0) {
          sourcesCountRef.current = idbSources.length;
          setSources(idbSources);
        }
        if (!hasFullCloudFootageRef.current && idbFootage.length > 0) {
          footageCountRef.current = idbFootage.length;
          setFootage(idbFootage);
        }
        if (!hasFullCloudEpisodesRef.current && idbEpisodes.length > 0) {
          episodesCountRef.current = idbEpisodes.length;
          setEpisodes(idbEpisodes);
        }
        if (cachedSummary) {
          setArchiveSummaryStats((prev) => prev || cachedSummary);
        }

        isIdbHydratedRef.current = true;
        setIsIdbHydrated(true);
        onIdbHydratedRef.current?.();
      })
      .catch((err) => {
        isIdbHydratedRef.current = true;
        setIsIdbHydrated(true);
        onIdbHydratedRef.current?.();
        console.warn('IndexedDB initial hydration warning:', err);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 1.5 Zero-Read Same-Device Multi-Tab Sync via BroadcastChannel
  useEffect(() => {
    const unsubMultiTab = subscribeMultiTabSync((msg) => {
      if (msg.type === 'OUTBOX_CHANGED') {
        void reloadOutboxFromStorage();
        return;
      }

      if (msg.type !== 'LOCAL_DATA_UPDATED' || !msg.collections?.length) {
        return;
      }

      const cols = new Set<MultiTabCollectionKey>(msg.collections);
      isApplyingMultiTabRef.current = true;

      const jobs: Promise<void>[] = [];
      if (cols.has('footage')) {
        jobs.push(cmsRepository.loadFootageAsync().then((loaded) => setFootage(loaded)));
      }
      if (cols.has('episodes')) {
        jobs.push(cmsRepository.loadEpisodesAsync().then((loaded) => setEpisodes(loaded)));
      }
      if (cols.has('sources')) {
        jobs.push(cmsRepository.loadSourcesAsync().then((loaded) => setSources(loaded)));
      }
      if (cols.has('tags')) {
        setTags(cmsRepository.getTags());
      }
      if (cols.has('categoryGroups')) {
        setCategoryGroups(cmsRepository.getCategoryGroups());
      }
      if (cols.has('settings')) {
        setSettings(cmsRepository.getSettings());
      }
      if (msg.syncTs) {
        setLastSyncedAt(msg.syncTs);
      }

      void Promise.all(jobs).finally(() => {
        window.setTimeout(() => {
          isApplyingMultiTabRef.current = false;
        }, 400);
      });
    });

    return () => {
      unsubMultiTab();
    };
  }, []);

  // 2. Authoritative Firestore Realtime Subscriptions + Smart Schema & Count Reconciliation
  useEffect(() => {
    firestoreService
      .fetchServerCollectionCounts()
      .then((counts) => {
        if (counts) {
          setServerCounts(counts);
        }
      })
      .catch(() => {});

    let isDeltaSyncing = false;
    let queuedSummary: ArchiveSummaryStats | null = null;

    const handleSubError = (sourceName: string, err: Error) => {
      setIsCloudConnected(false);
      setIsCloudSynced(false);
      console.warn(`Firestore ${sourceName} subscription note:`, err?.message || err);
    };

    const unsubPulseEmitted = registerOnPulseEmitted((mutationIso) => {
      cmsRepository.setLastCloudSyncTimestamp(mutationIso);
      setLastSyncedAt(mutationIso);
      setLocalMutationVersion((v) => v + 1);
    });

    const performSmartSync = async (cloudSummary: ArchiveSummaryStats) => {
      if (
        !isIdbHydratedRef.current ||
        isWipingCloudRef.current ||
        firestoreService.isBatchWriteInProgress()
      ) {
        queuedSummary = cloudSummary;
        return;
      }
      if (isDeltaSyncing) {
        queuedSummary = cloudSummary;
        return;
      }
      isDeltaSyncing = true;

      try {
        // 0a. If THIS browser tab is running a newer deploy than what's recorded on Cloud,
        // announce the new deploy version & Thai timestamp label to Cloud so older tabs on Chrome/Edge
        // immediately show the orange "มีเวอร์ชันใหม่ · กดเพื่ออัปเดต" notice.
        if (
          !cloudSummary.minRequiredAppVersion ||
          compareAppVersions(APP_VERSION, cloudSummary.minRequiredAppVersion) > 0
        ) {
          cloudSummary.minRequiredAppVersion = APP_VERSION;
          cloudSummary.latestDeployLabel = APP_BUILD_LABEL;
          void firestoreService.saveArchiveSummaryStats({
            ...cloudSummary,
            minRequiredAppVersion: APP_VERSION,
            latestDeployLabel: APP_BUILD_LABEL,
          });
        }

        const localSyncTs = cmsRepository.getLastCloudSyncTimestamp();
        const hasLocalFootage = footageCountRef.current > 0;
        const hasLocalEpisodes = episodesCountRef.current > 0;
        const isFreshMachine = !hasLocalFootage && !hasLocalEpisodes;
        const cloudMutationTs = cloudSummary.lastMutationAt || cloudSummary.updatedAt;

        setServerCounts((prev) => ({
          totalEpisodes: cloudSummary.totalEpisodes,
          totalFootage: cloudSummary.totalFootage,
          totalSources: cloudSummary.totalSources,
          totalCategories:
            typeof cloudSummary.totalCategories === 'number'
              ? cloudSummary.totalCategories
              : prev?.totalCategories,
          fetchedAt: cloudSummary.updatedAt || new Date().toISOString(),
        }));

        // Check schema epoch, remote force-sync broadcast, and count mismatch (even when localSyncTs exists!)
        const needsSchemaUpgrade =
          cmsRepository.getLocalSchemaEpoch() !== APP_SCHEMA_EPOCH;
        const hasRemoteForceSync = Boolean(
          cloudSummary.forceFullSyncEpoch &&
            cloudSummary.forceFullSyncEpoch !== cmsRepository.getLocalForceSyncEpoch()
        );
        const hasCountMismatch =
          !isFreshMachine &&
          ((typeof cloudSummary.totalFootage === 'number' &&
            footageCountRef.current !== cloudSummary.totalFootage) ||
            (typeof cloudSummary.totalEpisodes === 'number' &&
              episodesCountRef.current !== cloudSummary.totalEpisodes) ||
            (typeof cloudSummary.totalSources === 'number' &&
              sourcesCountRef.current !== cloudSummary.totalSources) ||
            (typeof cloudSummary.totalCategories === 'number' &&
              tagsCountRef.current !== cloudSummary.totalCategories));

        const isAdminSeedMutation =
          cloudSummary.lastMutationType === 'admin:seed' ||
          cloudSummary.lastMutationType === 'admin:force_sync';

        const requiresAuthoritativeFullPull =
          isFreshMachine ||
          needsSchemaUpgrade ||
          hasRemoteForceSync ||
          hasCountMismatch ||
          isAdminSeedMutation;

        // 0b. Self-echo guard: only skip if local counts & schema epoch are already 100% in sync
        if (
          !requiresAuthoritativeFullPull &&
          cloudSummary.lastMutationBy === CLIENT_INSTANCE_ID &&
          cloudMutationTs
        ) {
          cmsRepository.setLastCloudSyncTimestamp(cloudMutationTs);
          setIsCloudConnected(true);
          setIsCloudSynced(true);
          hasFullCloudEpisodesRef.current = true;
          hasFullCloudFootageRef.current = true;
          hasFullCloudSourcesRef.current = true;
          return;
        }

        // 1. Exact timestamp match AND no count/schema mismatch -> 0 collection reads!
        if (
          !requiresAuthoritativeFullPull &&
          localSyncTs &&
          cloudMutationTs &&
          localSyncTs >= cloudMutationTs
        ) {
          setIsCloudConnected(true);
          setIsCloudSynced(true);
          hasFullCloudEpisodesRef.current = true;
          hasFullCloudFootageRef.current = true;
          hasFullCloudSourcesRef.current = true;
          return;
        }

        // 2. Authoritative Full Pull across all 5 collections whenever machine is fresh,
        // upgraded to a new APP_SCHEMA_EPOCH, received a remote Force-Sync signal, or has ANY count mismatch!
        // OUTBOX-FIRST GUARD: Always attempt to flush pending local Outbox items first and overlay
        // any remaining unsent items onto the Cloud snapshot so upgrades can NEVER wipe unsynced local work.
        if (requiresAuthoritativeFullPull) {
          const pendingBeforePull = await idbStorageService.getAllOutboxRecords();
          let flushBlockedByAuth = false;
          if (
            pendingBeforePull.length > 0 &&
            (typeof navigator === 'undefined' || navigator.onLine)
          ) {
            const flushRes = await flushOutboxQueue(false).catch(() => null);
            flushBlockedByAuth = Boolean(flushRes?.authBlocked);
          }

          const [rawFootages, rawEpisodes, rawSources, rawCats, rawGroups] =
            await Promise.all([
              firestoreService.fetchFootagesDelta(),
              firestoreService.fetchEpisodesDelta(),
              firestoreService.fetchSourcesDelta(),
              firestoreService.fetchCategoriesDelta(),
              firestoreService.fetchCategoryGroupsDelta(),
            ]);

          const remainingOutbox = await idbStorageService.getAllOutboxRecords();

          // Fail-safe: if Auth/RLS blocked our session and Cloud returned completely empty tables
          // while this device holds local records, never clobber local IndexedDB with an empty RLS result.
          const cloudLooksEmptyDueToAuth =
            flushBlockedByAuth &&
            rawFootages.length === 0 &&
            rawEpisodes.length === 0 &&
            rawSources.length === 0 &&
            (footageCountRef.current > 0 ||
              episodesCountRef.current > 0 ||
              remainingOutbox.length > 0);

          if (cloudLooksEmptyDueToAuth) {
            setIsCloudConnected(false);
            setIsCloudSynced(false);
            return;
          }

          const allFootages = applyOutboxOverlayToCollection(
            rawFootages,
            remainingOutbox,
            'footages'
          );
          const allEpisodes = applyOutboxOverlayToCollection(
            rawEpisodes,
            remainingOutbox,
            'episodes'
          );
          const allSources = applyOutboxOverlayToCollection(
            rawSources,
            remainingOutbox,
            'sources'
          );
          const allCats = applyOutboxOverlayToCollection(
            rawCats,
            remainingOutbox,
            'categories'
          );
          const allGroups = applyOutboxOverlayToCollection(
            rawGroups,
            remainingOutbox,
            'category_groups'
          );

          const shouldReplaceEvenIfEmpty =
            hasCountMismatch ||
            needsSchemaUpgrade ||
            hasRemoteForceSync ||
            isAdminSeedMutation;

          if (allFootages.length > 0 || shouldReplaceEvenIfEmpty) {
            footageCountRef.current = allFootages.length;
            setFootage(allFootages);
            void idbStorageService.saveFootage(allFootages, true);
            hasFullCloudFootageRef.current = true;
          }
          if (allEpisodes.length > 0 || shouldReplaceEvenIfEmpty) {
            episodesCountRef.current = allEpisodes.length;
            setEpisodes(allEpisodes);
            void idbStorageService.saveEpisodes(allEpisodes, true);
            hasFullCloudEpisodesRef.current = true;
          }
          if (allSources.length > 0 || shouldReplaceEvenIfEmpty) {
            sourcesCountRef.current = allSources.length;
            setSources(allSources);
            void idbStorageService.saveSources(allSources, true);
            hasFullCloudSourcesRef.current = true;
          }
          if (allCats.length > 0 || shouldReplaceEvenIfEmpty) {
            // Purge stale browser-local deleted tag/group tombstones so Chrome & Edge always converge 1:1
            cmsRepository.clearDeletedTagIds();
            cmsRepository.clearDeletedGroupIds();
            if (allCats.length > 0) {
              cmsRepository.setCategoriesWiped(false);
            }
            const normalizedCats =
              allCats.length > 0
                ? cmsRepository.normalizeAndRepairTags(allCats, allCats.length <= 1)
                : [];
            tagsCountRef.current = normalizedCats.length;
            setTags(normalizedCats);
            cmsRepository.saveTags(normalizedCats);
          }
          if (allGroups.length > 0 || shouldReplaceEvenIfEmpty) {
            const sortedGroups = [...allGroups].sort(
              (a, b) => (a.order ?? 99) - (b.order ?? 99)
            );
            setCategoryGroups(sortedGroups);
            cmsRepository.saveCategoryGroups(sortedGroups);
          }

          const resolvedTs = cloudMutationTs || new Date().toISOString();
          cmsRepository.setLastCloudSyncTimestamp(resolvedTs);
          cmsRepository.setLocalSchemaEpoch(APP_SCHEMA_EPOCH);
          if (cloudSummary.forceFullSyncEpoch) {
            cmsRepository.setLocalForceSyncEpoch(cloudSummary.forceFullSyncEpoch);
          }
          setLastSyncedAt(resolvedTs);
          setIsCloudConnected(true);
          setIsCloudSynced(true);
          return;
        }

        // 4. Incremental Multi-Device Delta Sync + 60-Second Clock-Skew Buffer + Tombstone Deletions
        const effectiveSinceTs =
          localSyncTs || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        if (effectiveSinceTs) {
          await applyIncrementalCloudDeltaMerge({
            cloudSummary,
            effectiveSinceTs,
            setFootage,
            setEpisodes,
            setSources,
            setTags,
            setCategoryGroups,
            footageCountRef,
            episodesCountRef,
            sourcesCountRef,
            tagsCountRef,
          });
        }

        // Advance local sync timestamp to latest cloud mutation marker
        if (cloudMutationTs) {
          cmsRepository.setLastCloudSyncTimestamp(cloudMutationTs);
          setLastSyncedAt(cloudMutationTs);
        }
        hasFullCloudEpisodesRef.current = true;
        hasFullCloudFootageRef.current = true;
        hasFullCloudSourcesRef.current = true;
        setIsCloudConnected(true);
        setIsCloudSynced(true);
      } catch (err) {
        console.warn('SmartSync error:', err);
      } finally {
        isDeltaSyncing = false;
        // Drain queued rapid pulse if another update arrived mid-sync
        if (queuedSummary && !isWipingCloudRef.current && !firestoreService.isBatchWriteInProgress()) {
          const nextSummary = queuedSummary;
          queuedSummary = null;
          void performSmartSync(nextSummary);
        }
      }
    };

    const drainQueuedSummary = () => {
      if (
        queuedSummary &&
        isIdbHydratedRef.current &&
        !isWipingCloudRef.current &&
        !firestoreService.isBatchWriteInProgress() &&
        !isDeltaSyncing
      ) {
        const nextSummary = queuedSummary;
        queuedSummary = null;
        void performSmartSync(nextSummary);
      }
    };

    onIdbHydratedRef.current = drainQueuedSummary;

    const unsubBatchComplete = firestoreService.onBatchWriteComplete(() => {
      drainQueuedSummary();
    });

    // Single document subscription: system_settings/archive_summary_stats (1 read!)
    const unsubSummaryStats = firestoreService.subscribeArchiveSummaryStats(
      (cloudSummary) => {
        if (cloudSummary) {
          updateCachedSyncPulse(cloudSummary);
          setArchiveSummaryStats(cloudSummary);
          void idbStorageService.setMeta('archive_summary_stats', cloudSummary);
          void performSmartSync(cloudSummary);
        } else {
          // If archive_summary_stats has not been initialized yet on Supabase (e.g. fresh DB or direct SQL/Bot rows),
          // trigger an authoritative pull if this browser has no local data yet or cloud has rows.
          if (isCmsSupabaseConfigured()) {
            void firestoreService.fetchServerCollectionCounts().then((counts) => {
              if (!counts) {
                setIsCloudConnected(true);
                setIsCloudSynced(true);
                return;
              }
              setServerCounts(counts);
              const hasCloudData =
                counts.totalFootage > 0 ||
                counts.totalEpisodes > 0 ||
                counts.totalSources > 0 ||
                (counts.totalCategories ?? 0) > 0;
              if (hasCloudData) {
                const syntheticSummary: ArchiveSummaryStats = {
                  totalEpisodes: counts.totalEpisodes,
                  completeEpisodesCount: 0,
                  incompleteEpisodesCount: 0,
                  incompleteFootageEpisodesCount: 0,
                  distinctSeriesCount: 0,
                  totalFootage: counts.totalFootage,
                  usedFootageCount: 0,
                  readyFootageCount: 0,
                  newFootageCount: 0,
                  coolingFootageCount: 0,
                  untaggedFootageCount: 0,
                  missingDriveCount: 0,
                  totalSources: counts.totalSources,
                  totalCategories: counts.totalCategories,
                  updatedAt: counts.fetchedAt,
                  lastMutationAt: counts.fetchedAt,
                  lastMutationType: 'bootstrap:initial_pull',
                };
                void performSmartSync(syntheticSummary);
              } else {
                setIsCloudConnected(true);
                setIsCloudSynced(true);
              }
            });
          } else {
            setIsCloudConnected(true);
            setIsCloudSynced(true);
          }
        }
      },
      (err) => handleSubError('archive_summary_stats', err)
    );

    // Direct Supabase Realtime row events across all 5 core tables (sub-second cross-device updates, 0 extra reads)
    const unsubDirectTableEvents = isCmsSupabaseConfigured()
      ? subscribeCmsRealtimeTableEvents((event) => {
          if (isWipingCloudRef.current || firestoreService.isBatchWriteInProgress()) {
            return;
          }
          applyCmsRealtimeRowEvent(event, {
            setFootage,
            setEpisodes,
            setSources,
            setTags,
            setCategoryGroups,
            footageCountRef,
            episodesCountRef,
            sourcesCountRef,
            tagsCountRef,
            setLastSyncedAt,
            setIsCloudConnected,
            setIsCloudSynced,
          });
        })
      : () => {};

    // Single document subscription: system_settings/global_rules (1 read!)
    const unsubSettings = firestoreService.subscribeSettings(
      (cloudSettings) => {
        if (cloudSettings) {
          const mergedSettings = { ...INITIAL_SETTINGS, ...cloudSettings };
          setSettings(mergedSettings);
          cmsRepository.saveSettings(mergedSettings);
        }
        setIsCloudConnected(true);
        setIsCloudSynced(true);
      },
      (err) => handleSubError('settings', err)
    );

    return () => {
      onIdbHydratedRef.current = null;
      unsubBatchComplete();
      unsubPulseEmitted();
      unsubSummaryStats();
      unsubDirectTableEvents();
      unsubSettings();
    };
  }, [cloudBackendKey]);

  const {
    isManualSyncing,
    lastReport,
    setLastReport,
    manualDeltaRefresh,
    manualFullPullFromCloud,
    broadcastForceSyncAll,
  } = useCMSManualSyncActions({
    setCategoryGroups,
    setTags,
    setSources,
    setFootage,
    setEpisodes,
    setSettings,
    setArchiveSummaryStats,
    setServerCounts,
    setIsCloudConnected,
    setIsCloudSynced,
    setLastSyncedAt,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    hasFullCloudSourcesRef,
  });

  const {
    isSeedingToCloud,
    isClearingClips,
    seedToCloud,
    clearAllClips,
    resetDemoData,
  } = useCMSAdminCloudActions({
    tags,
    footage,
    episodes,
    settings,
    categoryGroups,
    sources,
    setSources,
    setFootage,
    setEpisodes,
    setSettings,
    setSelectedTagFilter,
    setServerCounts,
    setArchiveSummaryStats,
    setLastSyncedAt,
    setLocalMutationVersion,
    setIsCloudSynced,
    setLastReport,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    hasFullCloudSourcesRef,
    isWipingCloudRef,
  });

  const {
    syncHealth,
    flushOutboxNow,
    refreshAuthAndFlushOutboxNow,
    clearOutboxNow,
  } = useCMSSyncHealth({
    localFootageCount: footage.length,
    localEpisodesCount: episodes.length,
    localSourcesCount: sources.length,
    localCategoriesCount: tags.length,
    archiveSummaryStats,
    serverCounts,
    isIdbHydrated,
    isManualSyncing,
    isSeedingToCloud,
    isClearingClips,
    lastSyncedAt,
    lastReport,
  });

  useEffect(() => {
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveCategoryGroups(categoryGroups);
    broadcastLocalCollectionsUpdated(['categoryGroups']);
  }, [categoryGroups]);

  useEffect(() => {
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveTags(tags);
    broadcastLocalCollectionsUpdated(['tags']);
  }, [tags]);

  useEffect(() => {
    if (!isIdbHydratedRef.current && !hasFullCloudSourcesRef.current) return;
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveSources(sources);
    const t = window.setTimeout(() => {
      broadcastLocalCollectionsUpdated(['sources']);
    }, 340);
    return () => window.clearTimeout(t);
  }, [sources]);

  useEffect(() => {
    if (!isIdbHydratedRef.current && !hasFullCloudFootageRef.current) return;
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveFootage(footage);
    const t = window.setTimeout(() => {
      broadcastLocalCollectionsUpdated(['footage']);
    }, 340);
    return () => window.clearTimeout(t);
  }, [footage]);

  useEffect(() => {
    if (!isIdbHydratedRef.current && !hasFullCloudEpisodesRef.current) return;
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveEpisodes(episodes);
    const t = window.setTimeout(() => {
      broadcastLocalCollectionsUpdated(['episodes']);
    }, 340);
    return () => window.clearTimeout(t);
  }, [episodes]);

  useEffect(() => {
    if (isApplyingMultiTabRef.current) return;
    cmsRepository.saveSettings(settings);
    broadcastLocalCollectionsUpdated(['settings']);
  }, [settings]);

  return {
    categoryGroups,
    setCategoryGroups,
    tags,
    setTags,
    sources,
    setSources,
    footage,
    setFootage,
    episodes,
    setEpisodes,
    settings,
    setSettings,
    serverCounts,
    archiveSummaryStats,
    setArchiveSummaryStats,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    localMutationVersion,
    isCloudConnected,
    isCloudSynced,
    isSeedingToCloud,
    seedToCloud,
    resetDemoData,
    clearAllClips,
    isClearingClips,
    syncHealth,
    manualDeltaRefresh,
    manualFullPullFromCloud,
    broadcastForceSyncAll,
    flushOutboxNow,
    refreshAuthAndFlushOutboxNow,
    clearOutboxNow,
  };
}
