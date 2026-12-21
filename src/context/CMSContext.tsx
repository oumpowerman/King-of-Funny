import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { ArchiveSummaryStats, firestoreService } from '../firebase/firestoreService';
import { idbStorageService } from '../services/idbStorageService';
import { cmsRepository } from '../services/cmsRepository';
import { evaluateEpisodeCompleteness } from '../utils/episodeValidator';
import { isEpisodePublishedOrUploaded } from '../utils/episodeProductionReadiness';
import { extractEpisodeSeriesInfo } from '../utils/seriesExtractor';
import { hasDuplicateTags, scanDuplicateTagGroups } from '../utils/tagDeduplicator';
import { APP_BUILD_LABEL, APP_VERSION } from '../constants/appVersion';
import {
  ActiveNavTab,
  BuilderPreselectRequest,
  CategoryMatrixStat,
  CMSContextType,
  QuickSortUndoRecord,
  SplitClipDraft,
  SubcategoryStat,
} from './cms/cms.types';
import { useCMSAnalytics } from './cms/useCMSAnalytics';
import { useCMSCategoryActions } from './cms/useCMSCategoryActions';
import { useCMSCloudAndStorageSync } from './cms/useCMSCloudAndStorageSync';
import { useCMSDuplicateMerge } from './cms/useCMSDuplicateMerge';
import { useCMSEpisodeActions } from './cms/useCMSEpisodeActions';
import { useCMSFootageActions } from './cms/useCMSFootageActions';
import { useCMSNavigationState } from './cms/useCMSNavigationState';
import { useCMSConflictResolution } from './cms/useCMSConflictResolution';
import { useAuth } from './AuthContext';
import { FootageActorSnapshot } from '../types/transaction.types';
import { syncActiveChannelBrandFromSettings } from '../utils/channelBrandUtils';

export type {
  ActiveNavTab,
  BuilderPreselectRequest,
  CategoryMatrixStat,
  CMSContextType,
  QuickSortUndoRecord,
  SplitClipDraft,
  SubcategoryStat,
};

const CMSContext = createContext<CMSContextType | undefined>(undefined);

export const CMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { studioMember, currentUser, role } = useAuth();
  const isAdmin = role === 'ADMIN';
  const currentActorName =
    studioMember?.displayName || currentUser?.displayName || currentUser?.email || '';
  const currentActor: FootageActorSnapshot | null = useMemo(() => {
    const displayName =
      studioMember?.displayName?.trim() ||
      currentUser?.displayName?.trim() ||
      studioMember?.email?.trim() ||
      currentUser?.email?.trim() ||
      '';
    if (!displayName) return null;
    return {
      userId: studioMember?.userId || currentUser?.uid || null,
      displayName,
      email: studioMember?.email || currentUser?.email || null,
      avatarUrl: studioMember?.avatarUrl || null,
    };
  }, [studioMember, currentUser]);

  // 1. Navigation, Global Modals & Cross-View Builder Preselect State
  const navigationState = useCMSNavigationState();

  // 2. Core Data Entities, IndexedDB Persistence & Firestore Cloud Sync
  const {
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
  } = useCMSCloudAndStorageSync(navigationState.setSelectedTagFilter);

  // 2.5 Keep global channel brand, favicon, title, and script template store in sync with Supabase settings
  useEffect(() => {
    syncActiveChannelBrandFromSettings(settings);
  }, [settings]);

  // 3. Computed Analytics, Maps & 2-Tier Category Matrix
  const analytics = useCMSAnalytics({
    categoryGroups,
    tags,
    sources,
    footage,
    episodes,
    settings,
  });

  // 3.5 Background Central Summary Document Sync (system_settings/archive_summary_stats)
  // Publish KPI totals ONLY after THIS device performs an actual Cloud mutation (localMutationVersion > 0)
  // so a passive or stale device opening the app can NEVER overwrite authoritative Cloud totals or mask Drift Detection.
  const lastSyncedSummarySigRef = useRef<string>('');
  useEffect(() => {
    if (
      localMutationVersion === 0 ||
      !hasFullCloudEpisodesRef.current ||
      !hasFullCloudFootageRef.current ||
      !syncHealth.isOnline ||
      syncHealth.isQuotaExhausted ||
      syncHealth.outbox.count > 0
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      let completeEpisodesCount = 0;
      let incompleteEpisodesCount = 0;
      let incompleteFootageEpisodesCount = 0;
      const seriesKeys = new Set<string>();

      for (let i = 0; i < episodes.length; i++) {
        const ep = episodes[i];
        const comp = evaluateEpisodeCompleteness(ep);
        const isDonePublished = isEpisodePublishedOrUploaded(ep);
        if (comp.isComplete) {
          completeEpisodesCount++;
        } else if (!isDonePublished) {
          incompleteEpisodesCount++;
        }
        if (!comp.hasFullFiveSlots && !isDonePublished) {
          incompleteFootageEpisodesCount++;
        }
        seriesKeys.add(extractEpisodeSeriesInfo(ep, analytics.tagMap).seriesKey);
      }

      let usedFootageCount = 0;
      let readyFootageCount = 0;
      let newFootageCount = 0;
      let coolingFootageCount = 0;
      for (let i = 0; i < analytics.computedFootage.length; i++) {
        const ft = analytics.computedFootage[i];
        if (ft.totalUsageCount > 0) usedFootageCount++;
        if (ft.cooldownStatus === 'NEW_UNTOUCHED') newFootageCount++;
        else if (ft.cooldownStatus === 'READY_FRESH') readyFootageCount++;
        else coolingFootageCount++;
      }

      const nextStats: ArchiveSummaryStats = {
        totalEpisodes: episodes.length,
        completeEpisodesCount,
        incompleteEpisodesCount,
        incompleteFootageEpisodesCount,
        distinctSeriesCount: seriesKeys.size,
        totalFootage: analytics.computedFootage.length,
        usedFootageCount,
        readyFootageCount,
        newFootageCount,
        coolingFootageCount,
        untaggedFootageCount: analytics.untaggedFootages.length,
        missingDriveCount: analytics.missingDriveFootages.length,
        totalSources: sources.length,
        totalCategories: tags.length,
        minRequiredAppVersion: APP_VERSION,
        latestDeployLabel: APP_BUILD_LABEL,
        updatedAt: new Date().toISOString(),
      };

      const sig = [
        nextStats.totalEpisodes,
        nextStats.completeEpisodesCount,
        nextStats.incompleteEpisodesCount,
        nextStats.incompleteFootageEpisodesCount,
        nextStats.distinctSeriesCount,
        nextStats.totalFootage,
        nextStats.usedFootageCount,
        nextStats.readyFootageCount,
        nextStats.newFootageCount,
        nextStats.coolingFootageCount,
        nextStats.untaggedFootageCount,
        nextStats.missingDriveCount,
        nextStats.totalSources,
        nextStats.totalCategories,
      ].join('|');

      if (sig === lastSyncedSummarySigRef.current) return;
      lastSyncedSummarySigRef.current = sig;

      setArchiveSummaryStats((prev) => ({
        ...(prev || {}),
        ...nextStats,
      }));
      if (!cmsRepository.getLastCloudSyncTimestamp()) {
        cmsRepository.setLastCloudSyncTimestamp(nextStats.updatedAt);
      }
      void idbStorageService.setMeta('archive_summary_stats', nextStats);
      void firestoreService.saveArchiveSummaryStats(nextStats);
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    episodes,
    analytics.computedFootage,
    analytics.untaggedFootages.length,
    analytics.missingDriveFootages.length,
    analytics.tagMap,
    sources.length,
    tags.length,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    localMutationVersion,
    setArchiveSummaryStats,
    syncHealth.isOnline,
    syncHealth.isQuotaExhausted,
    syncHealth.outbox.count,
    syncHealth.drift.hasDrift,
  ]);

  // 4. Actions: Tier 0 Category Groups, Tier 1/2 Tags & System Settings
  const categoryActions = useCMSCategoryActions({
    categoryGroups,
    setCategoryGroups,
    tags,
    setTags,
    tagMap: analytics.tagMap,
    footage,
    setFootage,
    sources,
    setSources,
    episodes,
    setEpisodes,
    setSelectedTagFilter: navigationState.setSelectedTagFilter,
    settings,
    setSettings,
    isAdmin,
  });

  // 4.5 Automatic Duplicate Tag Merge when Cloud Sync settles & duplicate names exist
  const lastAutoDedupSigRef = useRef<string>('');
  const isAutoDedupRunningRef = useRef<boolean>(false);
  const deduplicateRef = useRef(categoryActions.deduplicateDuplicateTags);
  deduplicateRef.current = categoryActions.deduplicateDuplicateTags;

  useEffect(() => {
    if (
      !isCloudSynced ||
      isSeedingToCloud ||
      isClearingClips ||
      isAutoDedupRunningRef.current ||
      firestoreService.isBatchWriteInProgress() ||
      !hasDuplicateTags(tags)
    ) {
      return;
    }

    const dupGroups = scanDuplicateTagGroups(tags, footage, sources, episodes);
    if (dupGroups.length === 0) return;

    const sig = dupGroups
      .map((g) => `${g.winner.id}:${g.losers.map((l) => l.id).join(',')}`)
      .sort()
      .join('|');
    if (sig === lastAutoDedupSigRef.current) return;

    const timer = window.setTimeout(() => {
      if (
        isAutoDedupRunningRef.current ||
        firestoreService.isBatchWriteInProgress()
      ) {
        return;
      }
      isAutoDedupRunningRef.current = true;
      lastAutoDedupSigRef.current = sig;
      void deduplicateRef.current().finally(() => {
        isAutoDedupRunningRef.current = false;
      });
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    isCloudSynced,
    isSeedingToCloud,
    isClearingClips,
    tags,
    footage,
    sources,
    episodes,
  ]);

  // 5. Actions: Footage Ingestion (Flow A 1:1 & Flow B 1:N) & CRUD
  const footageActions = useCMSFootageActions({
    footage,
    setFootage,
    sources,
    setSources,
    tagMap: analytics.tagMap,
    currentActor,
    setSelectedFootageIdsForBatch: navigationState.setSelectedFootageIdsForBatch,
    setActiveDragFootageIds: navigationState.setActiveDragFootageIds,
  });

  // 6. Actions: Episodes & Master Archive CRUD
  const episodeActions = useCMSEpisodeActions({
    episodes,
    setEpisodes,
    defaultActorName: currentActorName,
  });

  // 7. Actions: Atomic Duplicate Footage Merge & Reference Migration
  const duplicateMergeActions = useCMSDuplicateMerge({
    footage,
    setFootage,
    episodes,
    setEpisodes,
    sources,
    setSources,
    setSelectedFootageIdsForBatch: navigationState.setSelectedFootageIdsForBatch,
  });

  // 8. Optimistic Concurrency Conflict Resolution Queue
  const conflictResolution = useCMSConflictResolution({
    setFootage,
    setEpisodes,
    setSources,
  });

  const resolvedActiveSourceForSplitting =
    navigationState.activeSourceForSplitting ||
    (navigationState.activeSourceIdForSplitting
      ? analytics.sourceMap[navigationState.activeSourceIdForSplitting] || null
      : null);

  return (
    <CMSContext.Provider
      value={{
        ...navigationState,
        activeSourceForSplitting: resolvedActiveSourceForSplitting,
        categoryGroups,
        tags,
        sources,
        episodes,
        settings,
        ...analytics,
        ...categoryActions,
        ...footageActions,
        ...episodeActions,
        ...duplicateMergeActions,
        ...conflictResolution,
        resetDemoData,
        clearAllClips,
        isClearingClips,
        isCloudConnected,
        isCloudSynced,
        isSeedingToCloud,
        seedToCloud,
        serverCounts,
        archiveSummaryStats,
        syncHealth,
        manualDeltaRefresh,
        manualFullPullFromCloud,
        broadcastForceSyncAll,
        flushOutboxNow,
        refreshAuthAndFlushOutboxNow,
        clearOutboxNow,
      }}
    >
      {children}
    </CMSContext.Provider>
  );
};

export function useCMS(): CMSContextType {
  const ctx = useContext(CMSContext);
  if (!ctx) {
    throw new Error('useCMS must be used inside a CMSProvider');
  }
  return ctx;
}
