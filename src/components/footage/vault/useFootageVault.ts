import { useEffect, useMemo, useState } from 'react';
import { useCMS } from '../../../context/CMSContext';
import { useDebounce } from '../../../hooks/useDebounce';
import {
  STAGING_GROUP_ID,
  STAGING_TAG_ID,
  isFootageInStaging,
  isStagingGroupId,
  isStagingTagId,
} from '../../../services/seedData';
import { CooldownStatus, IngestionFlow } from '../../../types/footage.types';
import { scanDuplicateFootageClusters } from '../../../utils/duplicateClusterScanner';
import { parseSmartSearchQuery } from '../../../utils/smartSearchEngine';
import {
  DEFAULT_DATE_HIERARCHY_FILTER,
  DateHierarchyFilterState,
  isDateHierarchyFilterActive,
} from '../../../utils/thaiDateHierarchy';
import {
  FootageActionFilter,
  FootageLibrarySortBy,
} from '../../ui/SearchFilterBar';
import {
  ActiveScopeDescription,
  CategoryGroupOverviewItem,
  MainCategoryOverviewItem,
  VaultMetricsSummary,
  VaultViewMode,
} from './vault.types';
import {
  buildCategoryGroupsOverview,
  buildMainCategoriesOverview,
  buildNonStagingFootagesByTagId,
  buildVaultActiveScopeDescription,
  filterPrePunchlineVaultFootage,
  sortVaultFootageItems,
} from './vaultFilterSortHelpers';
import {
  FootagePunchlineFilter,
  computeVaultPunchlineCounts,
  hasRealVaultPunchline,
} from './vaultPunchlineFilter';
import {
  FootageTagCountFilter,
  computeVaultTagCountSummary,
  getFootageRealTagCount,
  matchesFootageTagCountFilter,
} from './vaultTagCountFilter';

export type TagFilterMatchMode = 'AND' | 'OR';

export const useFootageVault = () => {
  const {
    computedFootage,
    categoryGroups,
    tags,
    tagMap,
    tierSubCategories,
    categoryMatrix,
    untaggedFootages,
    missingDriveFootages,
    selectedTagFilter,
    setSelectedTagFilter,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    setActiveDragFootageIds,
    lastSelectedFootageId,
    setLastSelectedFootageId,
    lastQuickSortUndoRecord,
    quickAssignCategoryToFootage,
    undoLastQuickSort,
    dismissQuickSortUndoRecord,
    setIsDirectFootageModalOpen,
    setIsGoogleDriveBatchModalOpen,
    isSheetTagImportModalOpen,
    setIsSheetTagImportModalOpen,
    setIsYouTubeDateSyncModalOpen,
    openSourceSplitterFor,
    setIsThreeTierManagerOpen,
    setIsStatusRuleModalOpen,
    setTraceabilityFootageId,
    launchEpisodeBuilderForCategory,
    launchEpisodeBuilderWithCustomClips,
    footageVaultFilterRequest,
    clearFootageVaultFilterRequest,
    activeViewModal,
    setActiveViewModal,
    settings,
    serverCounts,
    archiveSummaryStats,
  } = useCMS();

  const duplicateScan = useMemo(
    () => scanDuplicateFootageClusters(computedFootage),
    [computedFootage]
  );

  // Filter, Sort & View States
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 200);
  const [statusFilter, setStatusFilter] = useState<CooldownStatus | 'ALL'>('ALL');
  const [flowFilter, setFlowFilter] = useState<IngestionFlow | 'ALL'>('ALL');
  const [actionFilter, setActionFilter] = useState<FootageActionFilter>('ALL');
  const [punchlineFilter, setPunchlineFilter] =
    useState<FootagePunchlineFilter>('ALL');
  const [tagCountFilter, setTagCountFilter] =
    useState<FootageTagCountFilter>('ALL');
  const [dateHierarchyFilter, setDateHierarchyFilter] =
    useState<DateHierarchyFilterState>(DEFAULT_DATE_HIERARCHY_FILTER);
  const [sortBy, setSortBy] = useState<FootageLibrarySortBy>('REST_DAYS_DESC');
  const [viewMode, setViewMode] = useState<VaultViewMode>('GRID');

  // Multi-Tag Match Mode: Default to 'AND' (ต้องมีครบทุกแท็กที่กดเลือก) with toggle to 'OR'
  const [tagMatchMode, setTagMatchMode] = useState<TagFilterMatchMode>('AND');

  // 3-Tier Explorer State (collapsed by default)
  const [isCategoryInventoryExpanded, setIsCategoryInventoryExpanded] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Fullscreen 2-Pane Staging Triage Studio State (URL-synced via ?modal=staging-studio)
  const isFullscreenStudioOpen = activeViewModal === 'staging-studio';
  const setIsFullscreenStudioOpen = (open: boolean) => {
    setActiveViewModal(
      open
        ? 'staging-studio'
        : activeViewModal === 'staging-studio'
        ? null
        : activeViewModal
    );
  };

  // Pagination State (9 items fits a 3-column grid cleanly)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(9);

  // Reset page to 1 whenever any filter or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedSearchQuery,
    statusFilter,
    flowFilter,
    actionFilter,
    punchlineFilter,
    tagCountFilter,
    dateHierarchyFilter,
    sortBy,
    selectedTagFilter,
    selectedGroupId,
    tagMatchMode,
  ]);

  // Consume one-shot navigation filter requests (e.g., clicking Missing-Drive Noti badge in Sidebar)
  useEffect(() => {
    if (!footageVaultFilterRequest) return;
    if (footageVaultFilterRequest.actionFilter === 'MISSING_DRIVE_ONLY') {
      setSearchQuery('');
      setStatusFilter('ALL');
      setFlowFilter('ALL');
      setPunchlineFilter('ALL');
      setTagCountFilter('ALL');
      setDateHierarchyFilter(DEFAULT_DATE_HIERARCHY_FILTER);
      setSelectedGroupId(null);
      setSelectedTagFilter([]);
      setActionFilter('MISSING_DRIVE_ONLY');
      setCurrentPage(1);
    }
    clearFootageVaultFilterRequest();
  }, [
    footageVaultFilterRequest,
    clearFootageVaultFilterRequest,
    setSelectedTagFilter,
  ]);

  // Pre-bucket non-staging footages by tagId in a single O(F) pass
  const nonStagingFootagesByTagId = useMemo(
    () => buildNonStagingFootagesByTagId(computedFootage),
    [computedFootage]
  );

  // Overview of all tags for legacy/staging studio compatibility
  const mainCategoriesOverview = useMemo<MainCategoryOverviewItem[]>(
    () =>
      buildMainCategoriesOverview({
        tags,
        untaggedFootages,
        nonStagingFootagesByTagId,
      }),
    [tags, untaggedFootages, nonStagingFootagesByTagId]
  );

  const categoryGroupsOverview = useMemo<CategoryGroupOverviewItem[]>(
    () =>
      buildCategoryGroupsOverview({
        categoryGroups,
        mainCategoriesOverview,
        untaggedFootages,
        nonStagingFootagesByTagId,
        tagMap,
      }),
    [
      categoryGroups,
      mainCategoriesOverview,
      untaggedFootages,
      nonStagingFootagesByTagId,
      tagMap,
    ]
  );

  const activeMainCategory = useMemo<MainCategoryOverviewItem | null>(() => {
    if (selectedTagFilter.length === 0) return null;
    const firstSelected = tagMap[selectedTagFilter[0]];
    if (!firstSelected) return null;
    return mainCategoriesOverview.find((m) => m.mainTag.id === firstSelected.id) || null;
  }, [selectedTagFilter, tagMap, mainCategoriesOverview]);

  const activeSubcategory = useMemo(() => {
    if (selectedTagFilter.length <= 1) return null;
    return tagMap[selectedTagFilter[selectedTagFilter.length - 1]] || null;
  }, [selectedTagFilter, tagMap]);

  const activeGroupOverview = useMemo<CategoryGroupOverviewItem | null>(() => {
    if (!selectedGroupId) return null;
    return categoryGroupsOverview.find((g) => g.group.id === selectedGroupId) || null;
  }, [selectedGroupId, categoryGroupsOverview]);

  // Contextual Scoped Footage supporting Multi-Tag AND / OR Intersection Filtering!
  const categoryScopedFootage = useMemo(() => {
    // 0. If Staging Area is selected
    if (
      selectedTagFilter.some((tid) => isStagingTagId(tid)) ||
      isStagingGroupId(selectedGroupId)
    ) {
      return computedFootage.filter((ft) => isFootageInStaging(ft.tags));
    }

    // 1. If one or more independent tags are selected across Tier 1, Tier 2, Tier 3
    const realSelectedIds = selectedTagFilter.filter(
      (tid) => Boolean(tid) && !isStagingTagId(tid)
    );
    if (realSelectedIds.length > 0) {
      if (tagMatchMode === 'AND') {
        return computedFootage.filter(
          (ft) =>
            !isFootageInStaging(ft.tags) &&
            realSelectedIds.every((tid) => ft.tags.includes(tid))
        );
      } else {
        const allowedSet = new Set(realSelectedIds);
        return computedFootage.filter(
          (ft) =>
            !isFootageInStaging(ft.tags) &&
            ft.tags.some((tid) => allowedSet.has(tid))
        );
      }
    }

    // 2. If a Category Group is selected
    if (activeGroupOverview) {
      return computedFootage.filter(
        (ft) =>
          !isFootageInStaging(ft.tags) &&
          ft.tags.some((tid) => activeGroupOverview.groupFamilyTagIds.has(tid))
      );
    }

    // 3. Default: All footage in the vault
    return computedFootage;
  }, [
    computedFootage,
    selectedTagFilter,
    selectedGroupId,
    tagMatchMode,
    activeGroupOverview,
  ]);

  // Executive KPI Metrics (Dynamically reflects the selected Tag Combination; merges serverCounts when hydrating)
  const vaultMetrics = useMemo<VaultMetricsSummary>(() => {
    let newUntouched = 0;
    let readyFresh = 0;
    let inCooldown = 0;
    for (let i = 0; i < categoryScopedFootage.length; i++) {
      const st = categoryScopedFootage[i].cooldownStatus;
      if (st === 'NEW_UNTOUCHED') newUntouched++;
      else if (st === 'READY_FRESH') readyFresh++;
      else inCooldown++;
    }

    const isUnscopedAll =
      selectedTagFilter.length === 0 && !selectedGroupId;
    const isHydratingFootage =
      isUnscopedAll &&
      Boolean(serverCounts && serverCounts.totalFootage > computedFootage.length);

    if (isHydratingFootage) {
      const total = serverCounts!.totalFootage;
      if (
        archiveSummaryStats &&
        archiveSummaryStats.totalFootage >= serverCounts!.totalFootage
      ) {
        return {
          total,
          usable:
            archiveSummaryStats.newFootageCount +
            archiveSummaryStats.readyFootageCount,
          newUntouched: archiveSummaryStats.newFootageCount,
          readyFresh: archiveSummaryStats.readyFootageCount,
          inCooldown: archiveSummaryStats.coolingFootageCount,
        };
      }
      return {
        total,
        usable: newUntouched + readyFresh,
        newUntouched,
        readyFresh,
        inCooldown,
      };
    }

    return {
      total: categoryScopedFootage.length,
      usable: newUntouched + readyFresh,
      newUntouched,
      readyFresh,
      inCooldown,
    };
  }, [
    categoryScopedFootage,
    selectedTagFilter.length,
    selectedGroupId,
    serverCounts,
    computedFootage.length,
    archiveSummaryStats,
  ]);

  // Human-readable label describing what the 4 KPI cards at the top currently represent
  const activeScopeDescription = useMemo<ActiveScopeDescription>(
    () =>
      buildVaultActiveScopeDescription({
        selectedTagFilter,
        selectedGroupId,
        tagMap,
        tagMatchMode,
      }),
    [selectedTagFilter, selectedGroupId, tagMap, tagMatchMode]
  );

  // Handlers for 3-Tier Multi-Tag Selection
  const handleSelectGroup = (groupId: string) => {
    if (selectedGroupId === groupId && selectedTagFilter.length === 0) {
      setSelectedGroupId(null);
      setSelectedTagFilter([]);
    } else {
      setSelectedGroupId(groupId);
      setSelectedTagFilter([]);
    }
  };

  const handleToggleFacetTag = (tagId: string) => {
    if (isStagingTagId(tagId)) {
      handleToggleStagingFilter();
      return;
    }
    setSelectedGroupId(null);
    setSelectedTagFilter((prev) => {
      const cleanPrev = prev.filter((id) => !isStagingTagId(id));
      if (cleanPrev.includes(tagId)) {
        return cleanPrev.filter((id) => id !== tagId);
      }
      return [...cleanPrev, tagId];
    });
  };

  const handleSelectMainCategory = (mainTagId: string) => {
    handleToggleFacetTag(mainTagId);
  };

  const handleSelectSubcategory = (subTagId: string) => {
    handleToggleFacetTag(subTagId);
  };

  const handleClearHierarchySelection = () => {
    setSelectedGroupId(null);
    setSelectedTagFilter([]);
  };

  const handleToggleTag = (tagId: string) => {
    handleToggleFacetTag(tagId);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedGroupId(null);
    setSelectedTagFilter([]);
    setStatusFilter('ALL');
    setFlowFilter('ALL');
    setActionFilter('ALL');
    setPunchlineFilter('ALL');
    setTagCountFilter('ALL');
    setDateHierarchyFilter(DEFAULT_DATE_HIERARCHY_FILTER);
    setSortBy('REST_DAYS_DESC');
    setCurrentPage(1);
  };

  const isStagingFilterActive = useMemo(() => {
    return (
      selectedTagFilter.some((tid) => isStagingTagId(tid)) ||
      isStagingGroupId(selectedGroupId) ||
      actionFilter === 'UNTAGGED_ONLY'
    );
  }, [selectedTagFilter, selectedGroupId, actionFilter]);

  const handleToggleStagingFilter = () => {
    if (isStagingFilterActive) {
      setSelectedGroupId(null);
      setSelectedTagFilter([]);
      if (actionFilter === 'UNTAGGED_ONLY') {
        setActionFilter('ALL');
      }
    } else {
      setSelectedGroupId(STAGING_GROUP_ID);
      setSelectedTagFilter([STAGING_TAG_ID]);
      setStatusFilter('ALL');
      setFlowFilter('ALL');
      setActionFilter('ALL');
      setTagCountFilter('ALL');
    }
  };

  const handleLaunchEpisodeFromCurrentFilter = () => {
    const usableClips = categoryScopedFootage.filter(
      (ft) =>
        ft.cooldownStatus === 'NEW_UNTOUCHED' || ft.cooldownStatus === 'READY_FRESH'
    );
    const realSelected = selectedTagFilter.filter((tid) => !isStagingTagId(tid));
    const primaryTagId = realSelected[0] || '';

    if (usableClips.length >= 5) {
      const pickedIds = usableClips.slice(0, 5).map((f) => f.id);
      const comboTitle =
        realSelected.length > 0
          ? `5 อันดับ ${realSelected
              .map((id) => tagMap[id]?.name)
              .filter(Boolean)
              .join(' x ')}`
          : undefined;
      launchEpisodeBuilderWithCustomClips(pickedIds, primaryTagId, comboTitle);
    } else if (primaryTagId) {
      launchEpisodeBuilderForCategory(primaryTagId, 'FORMULA_2_NEW_3_FRESH');
    }
  };

  const ready5CategoryIds = useMemo(
    () =>
      new Set(
        categoryMatrix
          .filter((c) => !isStagingTagId(c.tag.id) && c.usableCount >= 5)
          .map((c) => c.tag.id)
      ),
    [categoryMatrix]
  );

  const allNew5CategoryIds = useMemo(
    () =>
      new Set(
        categoryMatrix
          .filter((c) => !isStagingTagId(c.tag.id) && c.canMakeAllNew5)
          .map((c) => c.tag.id)
      ),
    [categoryMatrix]
  );

  const smartMixCategoryIds = useMemo(
    () =>
      new Set(
        categoryMatrix
          .filter((c) => !isStagingTagId(c.tag.id) && c.canMakeMix2New3Fresh)
          .map((c) => c.tag.id)
      ),
    [categoryMatrix]
  );

  const queryTokens = useMemo(
    () => parseSmartSearchQuery(debouncedSearchQuery),
    [debouncedSearchQuery]
  );

  // Stage 1: Filter by tags, status, flow, 4-tier date/workflow hierarchy, action, and search
  const prePunchlineFilteredFootage = useMemo(
    () =>
      filterPrePunchlineVaultFootage({
        categoryScopedFootage,
        dateHierarchyFilter,
        statusFilter,
        flowFilter,
        actionFilter,
        queryTokens,
        tagMap,
        ready5CategoryIds,
        allNew5CategoryIds,
        smartMixCategoryIds,
        duplicateScan,
      }),
    [
      categoryScopedFootage,
      dateHierarchyFilter,
      statusFilter,
      flowFilter,
      actionFilter,
      queryTokens,
      tagMap,
      ready5CategoryIds,
      allNew5CategoryIds,
      smartMixCategoryIds,
      duplicateScan,
    ]
  );

  const punchlineCounts = useMemo(
    () => computeVaultPunchlineCounts(prePunchlineFilteredFootage),
    [prePunchlineFilteredFootage]
  );

  // Stage 2A: Apply independent punchlineFilter
  const punchlineFilteredFootage = useMemo(() => {
    return punchlineFilter === 'ALL'
      ? prePunchlineFilteredFootage
      : prePunchlineFilteredFootage.filter((ft) =>
          punchlineFilter === 'MISSING'
            ? !hasRealVaultPunchline(ft)
            : hasRealVaultPunchline(ft)
        );
  }, [prePunchlineFilteredFootage, punchlineFilter]);

  // Cross-facet live tag-count summary (computed before applying tagCountFilter itself)
  const tagCountSummary = useMemo(
    () => computeVaultTagCountSummary(punchlineFilteredFootage, tagMap),
    [punchlineFilteredFootage, tagMap]
  );

  // Stage 2B: Apply exact tag-count filter and sort
  const filteredAndSortedFootage = useMemo(() => {
    const filtered =
      tagCountFilter === 'ALL'
        ? punchlineFilteredFootage
        : punchlineFilteredFootage.filter((ft) =>
            matchesFootageTagCountFilter(
              getFootageRealTagCount(ft, tagMap),
              tagCountFilter
            )
          );

    return sortVaultFootageItems({
      items: filtered,
      sortBy,
      actionFilter,
      duplicateScan,
      tagMap,
    });
  }, [
    punchlineFilteredFootage,
    tagCountFilter,
    tagMap,
    actionFilter,
    sortBy,
    duplicateScan,
  ]);

  const paginatedFootage = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredAndSortedFootage.slice(start, start + pageSize);
  }, [filteredAndSortedFootage, currentPage, pageSize]);

  const hasHierarchySelection = Boolean(
    selectedGroupId ||
      selectedTagFilter.length > 0 ||
      isDateHierarchyFilterActive(dateHierarchyFilter)
  );

  const resultsTransitionKey = useMemo(() => {
    const dateKey = `${dateHierarchyFilter.year}_${dateHierarchyFilter.month}_${dateHierarchyFilter.day}_${dateHierarchyFilter.subfolder}`;
    return `${activeScopeDescription.key}__${dateKey}__${statusFilter}__${flowFilter}__${actionFilter}__${punchlineFilter}__${tagCountFilter}__${sortBy}__p${currentPage}`;
  }, [
    activeScopeDescription.key,
    dateHierarchyFilter,
    statusFilter,
    flowFilter,
    actionFilter,
    punchlineFilter,
    tagCountFilter,
    sortBy,
    currentPage,
  ]);

  const isDraggingClips = activeDragFootageIds.length > 0;

  const handleStartDragFootage = (footageId: string): string[] => {
    const batchIds = selectedFootageIdsForBatch.includes(footageId)
      ? selectedFootageIdsForBatch
      : [footageId];
    setActiveDragFootageIds(batchIds);
    return batchIds;
  };

  const handleEndDragFootage = () => {
    setActiveDragFootageIds([]);
  };

  const handleQuickAssignCategory = (footageIds: string[], targetTagId: string) => {
    if (!footageIds.length) return;
    quickAssignCategoryToFootage(footageIds, targetTagId);
  };

  const handleSelectWithRange = (footageId: string, shiftKey = false) => {
    if (shiftKey && lastSelectedFootageId && lastSelectedFootageId !== footageId) {
      const startIndex = filteredAndSortedFootage.findIndex(
        (ft) => ft.id === lastSelectedFootageId
      );
      const endIndex = filteredAndSortedFootage.findIndex((ft) => ft.id === footageId);

      if (startIndex !== -1 && endIndex !== -1) {
        const minIdx = Math.min(startIndex, endIndex);
        const maxIdx = Math.max(startIndex, endIndex);
        const rangeIds = filteredAndSortedFootage
          .slice(minIdx, maxIdx + 1)
          .map((ft) => ft.id);

        setSelectedFootageIdsForBatch((prev) =>
          Array.from(new Set([...prev, ...rangeIds]))
        );
        setLastSelectedFootageId(footageId);
        return;
      }
    }

    setSelectedFootageIdsForBatch((prev) =>
      prev.includes(footageId)
        ? prev.filter((id) => id !== footageId)
        : [...prev, footageId]
    );
    setLastSelectedFootageId(footageId);
  };

  const isAllPaginatedSelected = useMemo(() => {
    return (
      paginatedFootage.length > 0 &&
      paginatedFootage.every((ft) => selectedFootageIdsForBatch.includes(ft.id))
    );
  }, [paginatedFootage, selectedFootageIdsForBatch]);

  const handleToggleSelectAllInPage = () => {
    if (paginatedFootage.length === 0) return;
    const pageIds = paginatedFootage.map((f) => f.id);
    if (isAllPaginatedSelected) {
      const pageIdSet = new Set(pageIds);
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      setSelectedFootageIdsForBatch((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const isAllStagingSelected = useMemo(() => {
    return (
      untaggedFootages.length > 0 &&
      untaggedFootages.every((ft) => selectedFootageIdsForBatch.includes(ft.id))
    );
  }, [untaggedFootages, selectedFootageIdsForBatch]);

  const handleSelectAllInStaging = () => {
    if (untaggedFootages.length === 0) return;
    const stagingIds = untaggedFootages.map((f) => f.id);
    if (isAllStagingSelected) {
      const stagingSet = new Set(stagingIds);
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !stagingSet.has(id)));
    } else {
      setSelectedFootageIdsForBatch((prev) =>
        Array.from(new Set([...prev, ...stagingIds]))
      );
    }
  };

  const handleClearBatchSelection = () => {
    setSelectedFootageIdsForBatch([]);
    setLastSelectedFootageId(null);
  };

  return {
    // Raw & Computed Data
    computedFootage,
    tags,
    tagMap,
    tierSubCategories,
    categoryMatrix,
    untaggedFootages,
    missingDriveFootages,
    duplicateScan,
    settings,
    mainCategoriesOverview,
    categoryGroupsOverview,
    activeGroupOverview,
    activeMainCategory,
    activeSubcategory,
    categoryScopedFootage,
    vaultMetrics,
    activeScopeDescription,
    filteredAndSortedFootage,
    paginatedFootage,
    hasHierarchySelection,
    resultsTransitionKey,

    // UI & Filter States
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    flowFilter,
    setFlowFilter,
    actionFilter,
    setActionFilter,
    punchlineFilter,
    setPunchlineFilter,
    punchlineCounts,
    tagCountFilter,
    setTagCountFilter,
    tagCountSummary,
    dateHierarchyFilter,
    setDateHierarchyFilter,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
    tagMatchMode,
    setTagMatchMode,
    isCategoryInventoryExpanded,
    setIsCategoryInventoryExpanded,
    selectedGroupId,
    selectedTagFilter,
    setSelectedTagFilter,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    isFullscreenStudioOpen,
    setIsFullscreenStudioOpen,

    // Multi-Select, Drag & Drop & Quick-Sort States
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    isDraggingClips,
    isAllPaginatedSelected,
    isAllStagingSelected,
    lastQuickSortUndoRecord,
    handleStartDragFootage,
    handleEndDragFootage,
    handleQuickAssignCategory,
    undoLastQuickSort,
    dismissQuickSortUndoRecord,
    handleSelectWithRange,
    handleToggleSelectAllInPage,
    handleSelectAllInStaging,
    handleClearBatchSelection,

    // Handlers & Modal Actions
    isStagingFilterActive,
    handleToggleStagingFilter,
    handleSelectGroup,
    handleToggleFacetTag,
    handleSelectMainCategory,
    handleSelectSubcategory,
    handleClearHierarchySelection,
    handleToggleTag,
    handleResetFilters,
    handleLaunchEpisodeFromCurrentFilter,
    setIsDirectFootageModalOpen,
    setIsGoogleDriveBatchModalOpen,
    isSheetTagImportModalOpen,
    setIsSheetTagImportModalOpen,
    setIsYouTubeDateSyncModalOpen,
    openSourceSplitterFor,
    setIsThreeTierManagerOpen,
    setIsStatusRuleModalOpen,
    setTraceabilityFootageId,
    launchEpisodeBuilderForCategory,
  };
};
