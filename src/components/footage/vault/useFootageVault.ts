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
import type { DriveLinkAuditIssue } from '../../../types/driveLinkAudit.types';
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
  buildCreatorFilterOptions,
  buildMainCategoriesOverview,
  buildNonStagingFootagesByTagId,
  buildVaultActiveScopeDescription,
  computeLocalVaultMetrics,
  filterPrePunchlineVaultFootage,
  sortVaultFootageItems,
} from './vaultFilterSortHelpers';
import { FootagePunchlineFilter } from './vaultPunchlineFilter';
import {
  FootageDataQualityFilter,
  computeVaultDataQualitySummary,
  dataQualityToPunchlineFilter,
  matchesFootageDataQualityFilter,
  punchlineToDataQualityFilter,
  toVaultPunchlineCounts,
} from './vaultDataQualityFilter';
import {
  FootageTagCountFilter,
  computeVaultTagCountSummary,
  getFootageRealTagCount,
  matchesFootageTagCountFilter,
} from './vaultTagCountFilter';
import { useServerFootageVaultQuery } from './useServerFootageVaultQuery';
import { useVaultBatchSelection } from './useVaultBatchSelection';

export type TagFilterMatchMode = 'AND' | 'OR';

export const useFootageVault = (
  brokenDriveIssueById?: Record<string, DriveLinkAuditIssue>
) => {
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
  const [creatorFilter, setCreatorFilter] = useState<string>('ALL');
  const [dataQualityFilter, setDataQualityFilter] =
    useState<FootageDataQualityFilter>('ALL');
  const [tagCountFilter, setTagCountFilter] =
    useState<FootageTagCountFilter>('ALL');
  const [dateHierarchyFilter, setDateHierarchyFilter] =
    useState<DateHierarchyFilterState>(DEFAULT_DATE_HIERARCHY_FILTER);
  const [sortBy, setSortBy] = useState<FootageLibrarySortBy>('REST_DAYS_DESC');
  const [viewMode, setViewMode] = useState<VaultViewMode>('GRID');

  const punchlineFilter = dataQualityToPunchlineFilter(dataQualityFilter);
  const setPunchlineFilter = (next: FootagePunchlineFilter) => {
    setDataQualityFilter(punchlineToDataQualityFilter(next));
  };

  const creatorOptions = useMemo(
    () => buildCreatorFilterOptions(computedFootage),
    [computedFootage]
  );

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
    creatorFilter,
    dataQualityFilter,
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
      setDataQualityFilter('ALL');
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
  const vaultMetrics = useMemo<VaultMetricsSummary>(
    () =>
      computeLocalVaultMetrics({
        categoryScopedFootage,
        selectedTagFilterCount: selectedTagFilter.length,
        selectedGroupId,
        computedFootageCount: computedFootage.length,
        serverTotalFootage: serverCounts?.totalFootage,
        archiveSummary: archiveSummaryStats,
      }),
    [
      categoryScopedFootage,
      selectedTagFilter.length,
      selectedGroupId,
      serverCounts,
      computedFootage.length,
      archiveSummaryStats,
    ]
  );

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
    setCreatorFilter('ALL');
    setDataQualityFilter('ALL');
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

  const serverQuery = useServerFootageVaultQuery({
    debouncedSearchQuery,
    tags,
    selectedTagFilter,
    selectedGroupId,
    tagMatchMode,
    activeGroupOverview,
    statusFilter,
    flowFilter,
    actionFilter,
    punchlineFilter,
    tagCountFilter,
    dateHierarchyFilter,
    sortBy,
    currentPage,
    pageSize,
    ready5CategoryIds,
    allNew5CategoryIds,
    smartMixCategoryIds,
    duplicateScan,
    enabled: creatorFilter === 'ALL' && dataQualityFilter === 'ALL' && actionFilter !== 'BROKEN_DRIVE_ONLY',
  });

  const isServerModeActive =
    creatorFilter === 'ALL' &&
    dataQualityFilter === 'ALL' &&
    actionFilter !== 'BROKEN_DRIVE_ONLY' &&
    serverQuery.isServerModeActive &&
    Boolean(serverQuery.serverResult);

  // Stage 1: Filter by tags, status, flow, 4-tier date/workflow hierarchy, action, creator, and search
  // Computed across scoped footage so live Data Quality counts stay accurate in every view mode.
  const preQualityFilteredFootage = useMemo(
    () =>
      filterPrePunchlineVaultFootage({
        categoryScopedFootage,
        dateHierarchyFilter,
        statusFilter,
        flowFilter,
        actionFilter,
        creatorFilter,
        queryTokens,
        tagMap,
        ready5CategoryIds,
        allNew5CategoryIds,
        smartMixCategoryIds,
        duplicateScan,
        brokenDriveIssueById,
      }),
    [
      categoryScopedFootage,
      dateHierarchyFilter,
      statusFilter,
      flowFilter,
      actionFilter,
      creatorFilter,
      queryTokens,
      tagMap,
      ready5CategoryIds,
      allNew5CategoryIds,
      smartMixCategoryIds,
      duplicateScan,
      brokenDriveIssueById,
    ]
  );

  const dataQualitySummary = useMemo(
    () => computeVaultDataQualitySummary(preQualityFilteredFootage),
    [preQualityFilteredFootage]
  );
  const punchlineCounts = useMemo(
    () => toVaultPunchlineCounts(dataQualitySummary),
    [dataQualitySummary]
  );

  // Stage 2A: Apply unified Data Quality filter
  const qualityFilteredFootage = useMemo(() => {
    if (isServerModeActive) return [];
    return dataQualityFilter === 'ALL'
      ? preQualityFilteredFootage
      : preQualityFilteredFootage.filter((ft) =>
          matchesFootageDataQualityFilter(ft, dataQualityFilter)
        );
  }, [isServerModeActive, preQualityFilteredFootage, dataQualityFilter]);

  // Cross-facet live tag-count summary (computed before applying tagCountFilter itself)
  const tagCountSummary = useMemo(
    () => computeVaultTagCountSummary(qualityFilteredFootage, tagMap),
    [qualityFilteredFootage, tagMap]
  );

  // Stage 2B: Apply exact tag-count filter and sort
  const filteredAndSortedFootage = useMemo(() => {
    if (isServerModeActive) return [];
    const filtered =
      tagCountFilter === 'ALL'
        ? qualityFilteredFootage
        : qualityFilteredFootage.filter((ft) =>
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
    isServerModeActive,
    qualityFilteredFootage,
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

  const effectiveVaultMetrics = isServerModeActive
    ? serverQuery.serverResult!.scopeMetrics
    : vaultMetrics;
  const effectivePunchlineCounts = punchlineCounts;
  const effectiveTagCountSummary = isServerModeActive
    ? serverQuery.serverResult!.tagCountSummary
    : tagCountSummary;
  const effectiveFilteredCount = isServerModeActive
    ? serverQuery.serverResult!.totalCount
    : filteredAndSortedFootage.length;
  const effectivePaginatedFootage = isServerModeActive
    ? serverQuery.enrichedServerItems
    : paginatedFootage;
  const effectiveScopedTotalCount = isServerModeActive
    ? serverQuery.serverResult!.scopeMetrics.total
    : categoryScopedFootage.length;
  const effectiveTotalVaultCount = Math.max(
    computedFootage.length,
    serverCounts?.totalFootage ?? 0,
    archiveSummaryStats?.totalFootage ?? 0
  );

  useEffect(() => {
    if (!isServerModeActive || !serverQuery.serverResult) return;
    const maxPage = Math.max(
      1,
      Math.ceil(serverQuery.serverResult.totalCount / pageSize)
    );
    if (currentPage > maxPage) {
      setCurrentPage(maxPage);
    }
  }, [isServerModeActive, serverQuery.serverResult, currentPage, pageSize]);

  const hasHierarchySelection = Boolean(
    selectedGroupId ||
      selectedTagFilter.length > 0 ||
      isDateHierarchyFilterActive(dateHierarchyFilter)
  );

  const resultsTransitionKey = useMemo(() => {
    const dateKey = `${dateHierarchyFilter.year}_${dateHierarchyFilter.month}_${dateHierarchyFilter.day}_${dateHierarchyFilter.subfolder}`;
    return `${activeScopeDescription.key}__${dateKey}__${statusFilter}__${flowFilter}__${actionFilter}__${creatorFilter}__${dataQualityFilter}__${tagCountFilter}__${sortBy}__p${currentPage}`;
  }, [
    activeScopeDescription.key,
    dateHierarchyFilter,
    statusFilter,
    flowFilter,
    actionFilter,
    creatorFilter,
    dataQualityFilter,
    tagCountFilter,
    sortBy,
    currentPage,
  ]);

  const handleQuickAssignCategory = (footageIds: string[], targetTagId: string) => {
    if (!footageIds.length) return;
    quickAssignCategoryToFootage(footageIds, targetTagId);
  };

  const {
    isDraggingClips,
    isAllPaginatedSelected,
    isAllStagingSelected,
    handleStartDragFootage,
    handleEndDragFootage,
    handleSelectWithRange,
    handleToggleSelectAllInPage,
    handleSelectAllInStaging,
    handleClearBatchSelection,
  } = useVaultBatchSelection({
    visibleListForRange: isServerModeActive
      ? effectivePaginatedFootage
      : filteredAndSortedFootage,
    paginatedFootage: effectivePaginatedFootage,
    untaggedFootages,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    setActiveDragFootageIds,
    lastSelectedFootageId,
    setLastSelectedFootageId,
  });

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
    vaultMetrics: effectiveVaultMetrics,
    activeScopeDescription,
    filteredAndSortedFootage,
    filteredCount: effectiveFilteredCount,
    scopedTotalCount: effectiveScopedTotalCount,
    totalVaultCount: effectiveTotalVaultCount,
    paginatedFootage: effectivePaginatedFootage,
    hasHierarchySelection,
    resultsTransitionKey,
    isServerModeActive,
    isServerFetching: serverQuery.isServerFetching,
    isInitialServerLoading: serverQuery.isInitialServerLoading,
    serverError: serverQuery.serverError,
    retryServerQuery: serverQuery.retryServerQuery,

    // UI & Filter States
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    flowFilter,
    setFlowFilter,
    actionFilter,
    setActionFilter,
    creatorFilter,
    setCreatorFilter,
    creatorOptions,
    punchlineFilter,
    setPunchlineFilter,
    punchlineCounts: effectivePunchlineCounts,
    dataQualityFilter,
    setDataQualityFilter,
    dataQualitySummary,
    tagCountFilter,
    setTagCountFilter,
    tagCountSummary: effectiveTagCountSummary,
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
