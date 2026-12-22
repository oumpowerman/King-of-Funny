import { useCallback, useRef, useState } from 'react';
import { EpisodeProductionTarget } from '../../types/episode.types';
import { RawSource } from '../../types/source.types';
import { MixRecipeId } from '../../utils/collisionDetector';
import { SupabaseSyncFilterPreset } from '../../types/supabaseSync.types';
import {
  type AppRouteSnapshot,
  type AppViewModalKey,
  getViewModalSlugIfActive,
  parseAppRouteFromLocation,
} from '../../utils/appRouteUrl';
import {
  ActiveNavTab,
  BuilderPreselectRequest,
  BuilderSeriesLaunchOptions,
  FootageVaultFilterRequest,
} from './cms.types';
import {
  hasUnreadReleaseNote,
  markLatestReleaseSeen,
} from '../../constants/releaseNotes';
import { FEATURE_FLAGS } from '../../constants/featureFlags';

export function useCMSNavigationState() {
  const initialRouteRef = useRef<AppRouteSnapshot | null>(null);
  if (!initialRouteRef.current) {
    initialRouteRef.current = parseAppRouteFromLocation();
  }
  const initialRoute = initialRouteRef.current;

  const [activeTab, setActiveTabRaw] = useState<ActiveNavTab>(
    initialRoute.activeTab
  );
  const [selectedTagFilter, setSelectedTagFilter] = useState<string[]>([]);

  // Unified Tag Studio & Cooldown Rules Modal state
  const [isThreeTierManagerOpen, setIsThreeTierManagerOpen] = useState(
    initialRoute.modalSlug === 'tags' || initialRoute.modalSlug === 'cooldown'
  );
  const [threeTierStudioTab, setThreeTierStudioTab] = useState<
    'STUDIO_3TIER' | 'COOLDOWN_RULES'
  >(
    initialRoute.modalSlug === 'cooldown' ? 'COOLDOWN_RULES' : 'STUDIO_3TIER'
  );

  const openThreeTierStudio = useCallback(
    (tab: 'STUDIO_3TIER' | 'COOLDOWN_RULES' = 'STUDIO_3TIER') => {
      setThreeTierStudioTab(tab);
      setIsThreeTierManagerOpen(true);
    },
    []
  );

  const isStatusRuleModalOpen =
    isThreeTierManagerOpen && threeTierStudioTab === 'COOLDOWN_RULES';
  const setIsStatusRuleModalOpen = useCallback(
    (open: boolean) => {
      if (open) {
        openThreeTierStudio('COOLDOWN_RULES');
      } else {
        setIsThreeTierManagerOpen(false);
      }
    },
    [openThreeTierStudio]
  );

  const [isClearClipsModalOpen, setIsClearClipsModalOpen] = useState(
    initialRoute.modalSlug === 'clear-clips'
  );
  const [isSyncCenterModalOpen, setIsSyncCenterModalOpen] = useState(
    initialRoute.modalSlug === 'sync'
  );
  const [isWhatsNewModalOpen, setIsWhatsNewModalOpen] = useState(false);
  const [hasUnreadReleaseNotes, setHasUnreadReleaseNotes] = useState<boolean>(
    () => hasUnreadReleaseNote()
  );
  const markReleaseNotesSeen = useCallback(() => {
    markLatestReleaseSeen();
    setHasUnreadReleaseNotes(false);
  }, []);
  const [isDirectFootageModalOpen, setIsDirectFootageModalOpen] = useState(
    initialRoute.modalSlug === 'add-footage'
  );
  const [isGoogleDriveBatchModalOpen, setIsGoogleDriveBatchModalOpen] =
    useState(initialRoute.modalSlug === 'drive-import');
  const [isBatchAssignCategoryModalOpen, setIsBatchAssignCategoryModalOpen] =
    useState(initialRoute.modalSlug === 'batch-assign');
  const [isSheetTagImportModalOpen, setIsSheetTagImportModalOpen] = useState(
    initialRoute.modalSlug === 'sheet-import'
  );
  const [isYouTubeDateSyncModalOpen, setIsYouTubeDateSyncModalOpen] = useState(
    initialRoute.modalSlug === 'youtube-sync'
  );
  const [isSupabaseSyncModalOpen, setIsSupabaseSyncModalOpen] = useState(
    initialRoute.modalSlug === 'supabase-sync'
  );
  const [supabaseSyncPresetFilter, setSupabaseSyncPresetFilter] =
    useState<SupabaseSyncFilterPreset | null>(null);
  const [isSupabaseConfigModalOpen, setIsSupabaseConfigModalOpen] = useState(
    initialRoute.modalSlug === 'supabase-config'
  );
  const [selectedFootageIdsForBatch, setSelectedFootageIdsForBatch] = useState<
    string[]
  >([]);
  const [activeDragFootageIds, setActiveDragFootageIds] = useState<string[]>(
    []
  );
  const [lastSelectedFootageId, setLastSelectedFootageId] = useState<
    string | null
  >(null);

  const [isSourceSplitterModalOpen, setIsSourceSplitterModalOpenRaw] = useState(
    Boolean(initialRoute.sourceId)
  );
  const [activeSourceForSplitting, setActiveSourceForSplitting] =
    useState<RawSource | null>(null);
  const [activeSourceIdForSplitting, setActiveSourceIdForSplitting] = useState<
    string | null
  >(
    initialRoute.sourceId && initialRoute.sourceId !== 'new'
      ? initialRoute.sourceId
      : null
  );

  const [traceabilityFootageId, setTraceabilityFootageId] = useState<
    string | null
  >(initialRoute.clipId);
  const [previewFootageId, setPreviewFootageId] = useState<string | null>(
    initialRoute.previewId
  );
  const [selectedEpisodeDetailId, setSelectedEpisodeDetailId] = useState<
    string | null
  >(initialRoute.episodeId);
  const [activeViewModal, setActiveViewModal] =
    useState<AppViewModalKey | null>(
      getViewModalSlugIfActive(initialRoute.modalSlug)
    );

  const [builderPreselectRequest, setBuilderPreselectRequest] =
    useState<BuilderPreselectRequest | null>(null);
  const [footageVaultFilterRequest, setFootageVaultFilterRequest] =
    useState<FootageVaultFilterRequest | null>(null);

  const setActiveTab = useCallback((nextTab: ActiveNavTab) => {
    const safeNextTab: ActiveNavTab =
      !FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && nextTab === 'SOURCE_SPLITTER'
        ? 'DASHBOARD'
        : nextTab;
    setActiveTabRaw((prevTab) => {
      if (prevTab !== safeNextTab) {
        setActiveViewModal(null);
      }
      return safeNextTab;
    });
  }, []);

  const setIsSourceSplitterModalOpen = useCallback((open: boolean) => {
    if (!FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && open) {
      return;
    }
    setIsSourceSplitterModalOpenRaw(open);
    if (!open) {
      setActiveSourceForSplitting(null);
      setActiveSourceIdForSplitting(null);
    }
  }, []);

  const openSourceSplitterFor = useCallback((source: RawSource | null) => {
    if (!FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED) {
      return;
    }
    setActiveSourceForSplitting(source);
    setActiveSourceIdForSplitting(source?.id || null);
    setIsSourceSplitterModalOpenRaw(true);
  }, []);

  const applyAppRoute = useCallback((route: AppRouteSnapshot) => {
    const safeTab: ActiveNavTab =
      !FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED &&
      route.activeTab === 'SOURCE_SPLITTER'
        ? 'DASHBOARD'
        : route.activeTab;
    setActiveTabRaw(safeTab);
    setSelectedEpisodeDetailId(route.episodeId);
    setTraceabilityFootageId(route.clipId);
    setPreviewFootageId(route.previewId);

    if (FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && route.sourceId) {
      setIsSourceSplitterModalOpenRaw(true);
      setActiveSourceIdForSplitting(
        route.sourceId === 'new' ? null : route.sourceId
      );
      if (route.sourceId === 'new') {
        setActiveSourceForSplitting(null);
      }
    } else {
      setIsSourceSplitterModalOpenRaw(false);
      setActiveSourceForSplitting(null);
      setActiveSourceIdForSplitting(null);
    }

    const slug = route.modalSlug;
    setIsDirectFootageModalOpen(slug === 'add-footage');
    setIsThreeTierManagerOpen(slug === 'tags' || slug === 'cooldown');
    if (slug === 'cooldown') {
      setThreeTierStudioTab('COOLDOWN_RULES');
    } else if (slug === 'tags') {
      setThreeTierStudioTab('STUDIO_3TIER');
    }
    setIsSyncCenterModalOpen(slug === 'sync');
    setIsClearClipsModalOpen(slug === 'clear-clips');
    setIsGoogleDriveBatchModalOpen(slug === 'drive-import');
    setIsSheetTagImportModalOpen(slug === 'sheet-import');
    setIsYouTubeDateSyncModalOpen(slug === 'youtube-sync');
    setIsSupabaseSyncModalOpen(slug === 'supabase-sync');
    setIsSupabaseConfigModalOpen(slug === 'supabase-config');
    setIsBatchAssignCategoryModalOpen(slug === 'batch-assign');
    setActiveViewModal(getViewModalSlugIfActive(slug));
  }, []);

  const launchEpisodeBuilderForCategory = useCallback(
    (
      tagId: string,
      recipeId: MixRecipeId = 'FORMULA_2_NEW_3_FRESH',
      productionTarget?: EpisodeProductionTarget,
      targetSubcategoryId?: string | null,
      seriesOptions?: BuilderSeriesLaunchOptions
    ) => {
      setBuilderPreselectRequest({
        tagId,
        recipeId,
        productionTarget,
        targetSubcategoryId,
        seriesKey: seriesOptions?.seriesKey,
        seriesName: seriesOptions?.seriesName,
        matchedTagIds: seriesOptions?.matchedTagIds,
        targetEpisodeNo: seriesOptions?.targetEpisodeNo,
        timestamp: Date.now(),
      });
      setActiveTab('EPISODE_BUILDER');
    },
    [setActiveTab]
  );

  const launchEpisodeBuilderWithCustomClips = useCallback(
    (
      footageIds: string[],
      tagId = 'TAG-0001',
      customEpisodeTitle?: string
    ) => {
      setBuilderPreselectRequest({
        tagId,
        recipeId: 'FORMULA_2_NEW_3_FRESH',
        customFootageIds: footageIds.slice(0, 5),
        customEpisodeTitle,
        timestamp: Date.now(),
      });
      setActiveTab('EPISODE_BUILDER');
    },
    [setActiveTab]
  );

  const clearBuilderPreselectRequest = useCallback(() => {
    setBuilderPreselectRequest(null);
  }, []);

  const openFootageVaultMissingDrive = useCallback(() => {
    setFootageVaultFilterRequest({
      actionFilter: 'MISSING_DRIVE_ONLY',
      timestamp: Date.now(),
    });
    setActiveTab('FOOTAGE_LIBRARY');
  }, [setActiveTab]);

  const clearFootageVaultFilterRequest = useCallback(() => {
    setFootageVaultFilterRequest(null);
  }, []);

  const clearSupabaseSyncPresetFilter = useCallback(() => {
    setSupabaseSyncPresetFilter(null);
  }, []);

  const openSupabaseSyncWithFilter = useCallback(
    (preset?: SupabaseSyncFilterPreset | null) => {
      setSupabaseSyncPresetFilter(preset || null);
      setIsSupabaseSyncModalOpen(true);
    },
    []
  );

  return {
    activeTab,
    setActiveTab,
    selectedTagFilter,
    setSelectedTagFilter,
    // Both isTagManagerOpen and isThreeTierManagerOpen route to the unified Studio Modal
    isTagManagerOpen: isThreeTierManagerOpen,
    setIsTagManagerOpen: setIsThreeTierManagerOpen,
    isThreeTierManagerOpen,
    setIsThreeTierManagerOpen,
    threeTierStudioTab,
    setThreeTierStudioTab,
    openThreeTierStudio,
    isStatusRuleModalOpen,
    setIsStatusRuleModalOpen,
    isClearClipsModalOpen,
    setIsClearClipsModalOpen,
    isSyncCenterModalOpen,
    setIsSyncCenterModalOpen,
    isWhatsNewModalOpen,
    setIsWhatsNewModalOpen,
    hasUnreadReleaseNotes,
    markReleaseNotesSeen,
    isDirectFootageModalOpen,
    setIsDirectFootageModalOpen,
    isGoogleDriveBatchModalOpen,
    setIsGoogleDriveBatchModalOpen,
    isBatchAssignCategoryModalOpen,
    setIsBatchAssignCategoryModalOpen,
    isSheetTagImportModalOpen,
    setIsSheetTagImportModalOpen,
    isYouTubeDateSyncModalOpen,
    setIsYouTubeDateSyncModalOpen,
    isSupabaseSyncModalOpen,
    setIsSupabaseSyncModalOpen,
    supabaseSyncPresetFilter,
    clearSupabaseSyncPresetFilter,
    openSupabaseSyncWithFilter,
    isSupabaseConfigModalOpen,
    setIsSupabaseConfigModalOpen,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    setActiveDragFootageIds,
    lastSelectedFootageId,
    setLastSelectedFootageId,
    isSourceSplitterModalOpen,
    setIsSourceSplitterModalOpen,
    activeSourceForSplitting,
    activeSourceIdForSplitting,
    openSourceSplitterFor,
    traceabilityFootageId,
    setTraceabilityFootageId,
    previewFootageId,
    setPreviewFootageId,
    selectedEpisodeDetailId,
    setSelectedEpisodeDetailId,
    activeViewModal,
    setActiveViewModal,
    applyAppRoute,
    builderPreselectRequest,
    clearBuilderPreselectRequest,
    launchEpisodeBuilderForCategory,
    launchEpisodeBuilderWithCustomClips,
    footageVaultFilterRequest,
    openFootageVaultMissingDrive,
    clearFootageVaultFilterRequest,
  };
}
