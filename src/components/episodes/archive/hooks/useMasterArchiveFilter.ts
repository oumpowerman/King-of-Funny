import { useState, useMemo, useEffect, useCallback } from 'react';
import { useCMS } from '../../../../context/CMSContext';
import { useDebounce } from '../../../../hooks/useDebounce';
import {
  validateEpisodeStandard,
  auditEpisodesQuality,
  evaluateEpisodeCompleteness,
  EpisodeQualityAuditSummary,
  EpisodeCompletenessFilter,
  THAI_COLLATOR,
  NUMERIC_ID_COLLATOR,
} from '../../../../utils/episodeValidator';
import {
  getEpisodeAssetPresence,
  isEpisodePublishedOrUploaded,
  type EpisodeMissingAssetKey,
  type EpisodeMissingAssetMatchMode,
  type EpisodePublishStatusFilter,
} from '../../../../utils/episodeProductionReadiness';
import type {
  Episode,
  EpisodeProductionTarget,
} from '../../../../types/episode.types';
import type { CategoryTag } from '../../../../types/tag.types';
import type {
  CategoryRankingItem,
  EpisodeFootageMix,
} from './useMasterArchiveMetrics';
import type { EpisodeSequenceIssueInfo } from '../../../../utils/seriesSequenceAudit';

import {
  getEpisodeSmartSearchIndex,
  matchesSmartSearchTokens,
  normalizeCompactSearchText,
  parseSmartSearchQuery,
} from '../../../../utils/smartSearchEngine';

export type ArchiveTab = 'EPISODES' | 'SERIES_SHELF';
export type ViewMode = 'CARDS' | 'TABLE';
export type ShelfSequenceFilter = 'ALL' | 'ISSUES_ONLY' | 'CLEAN_ONLY';
export type SortOption =
  | 'DATE_DESC'
  | 'DATE_ASC'
  | 'ID_DESC'
  | 'ID_ASC'
  | 'TITLE_ASC'
  | 'TITLE_DESC'
  | 'SERIES_EP_DESC'
  | 'NEW_MIX_DESC';

interface UseMasterArchiveFilterProps {
  categoryRanking: CategoryRankingItem[];
  unproducedSeriesRanking: CategoryRankingItem[];
  episodeSeriesKeyMap: Record<string, string>;
  episodeSequenceIssueMap: Record<string, EpisodeSequenceIssueInfo>;
  episodeFootageTagsMap: Record<string, Set<string>>;
  getEpisodeFootageMix: (ep: Episode) => EpisodeFootageMix;
}

export function useMasterArchiveFilter({
  categoryRanking,
  unproducedSeriesRanking,
  episodeSeriesKeyMap,
  episodeSequenceIssueMap,
  episodeFootageTagsMap,
  getEpisodeFootageMix,
}: UseMasterArchiveFilterProps) {
  const { episodes, tags, tagMap, serverCounts, archiveSummaryStats } = useCMS();

  const [archiveTab, setArchiveTab] = useState<ArchiveTab>('EPISODES');
  const [selectedGroupId, setSelectedGroupId] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearchQuery = useDebounce(searchQuery, 250);

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [subcategoryFilter, setSubcategoryFilter] = useState<string>('ALL');
  const [productionTargetFilter, setProductionTargetFilter] = useState<
    'ALL' | EpisodeProductionTarget
  >('ALL');
  const [completenessFilter, setCompletenessFilter] =
    useState<EpisodeCompletenessFilter>('ALL');
  const [publishStatusFilter, setPublishStatusFilter] =
    useState<EpisodePublishStatusFilter>('ALL');
  const [missingAssetFilters, setMissingAssetFilters] = useState<
    EpisodeMissingAssetKey[]
  >([]);
  const [missingAssetMatchMode, setMissingAssetMatchMode] =
    useState<EpisodeMissingAssetMatchMode>('ANY');
  const [sortBy, setSortBy] = useState<SortOption>('DATE_DESC');
  const [viewMode, setViewMode] = useState<ViewMode>('CARDS');

  // 3-Tier Footage Tag Filter for Master Episodes
  const [selectedFootageTagIds, setSelectedFootageTagIds] = useState<string[]>(
    []
  );
  const [footageTagMatchMode, setFootageTagMatchMode] = useState<'AND' | 'OR'>(
    'AND'
  );

  // Series Shelf 0-EP Toggle & Sequence Filter
  const [showUnproducedSeries, setShowUnproducedSeries] = useState(false);
  const [shelfSequenceFilter, setShelfSequenceFilter] =
    useState<ShelfSequenceFilter>('ALL');
  const [onlySequenceIssues, setOnlySequenceIssues] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    setSubcategoryFilter('ALL');
  }, [categoryFilter, selectedGroupId]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    debouncedSearchQuery,
    categoryFilter,
    subcategoryFilter,
    productionTargetFilter,
    selectedGroupId,
    completenessFilter,
    publishStatusFilter,
    missingAssetFilters,
    missingAssetMatchMode,
    onlySequenceIssues,
    selectedFootageTagIds,
    footageTagMatchMode,
    sortBy,
    archiveTab,
  ]);

  // Overall Quality Audit Summary across all episodes
  const auditSummary = useMemo<EpisodeQualityAuditSummary>(() => {
    return auditEpisodesQuality(episodes);
  }, [episodes]);

  const handleToggleFootageTag = useCallback((tagId: string) => {
    setSelectedFootageTagIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId]
    );
  }, []);

  const handleClearFootageTags = useCallback(() => {
    setSelectedFootageTagIds([]);
  }, []);

  const handleChangePublishStatusFilter = useCallback(
    (nextStatus: EpisodePublishStatusFilter) => {
      setPublishStatusFilter(nextStatus);
      if (nextStatus === 'PUBLISHED') {
        setMissingAssetFilters([]);
      }
    },
    []
  );

  const handleToggleMissingAssetFilter = useCallback(
    (key: EpisodeMissingAssetKey) => {
      setMissingAssetFilters((prev) => {
        const exists = prev.includes(key);
        const next = exists ? prev.filter((item) => item !== key) : [...prev, key];
        if (!exists) {
          setPublishStatusFilter((currentPub) =>
            currentPub === 'PUBLISHED' ? 'UNPUBLISHED' : currentPub
          );
        }
        return next;
      });
    },
    []
  );

  const handleClearMissingAssetFilters = useCallback(() => {
    setMissingAssetFilters([]);
  }, []);

  // Series belonging to currently selected Archive Category (Active Series > 0 EP)
  const categoriesInGroup = useMemo(() => {
    if (selectedGroupId === 'ALL') return categoryRanking;
    return categoryRanking.filter(
      (item) => item.archiveCategoryId === selectedGroupId
    );
  }, [categoryRanking, selectedGroupId]);

  // Parse debounced search query into normalized tokens ONCE per search change
  const queryTokens = useMemo(
    () => parseSmartSearchQuery(debouncedSearchQuery),
    [debouncedSearchQuery]
  );

  // Series displayed in Series Shelf tab (Search + optional 0-EP Series + Sequence Issue Filter)
  const { shelfSeriesItems, shelfSequenceCounts } = useMemo(() => {
    const baseList = showUnproducedSeries
      ? [...categoryRanking, ...unproducedSeriesRanking]
      : categoryRanking;

    const searchedList =
      queryTokens.length === 0
        ? baseList
        : baseList.filter((item) => {
            const compactSeriesText = normalizeCompactSearchText(
              `${item.seriesName} ${item.fullSeriesTitle} ${item.matchedTagNames.join(' ')}`
            );
            return matchesSmartSearchTokens(compactSeriesText, queryTokens);
          });

    let issuesCount = 0;
    let cleanCount = 0;
    let totalMissingEps = 0;
    for (let i = 0; i < searchedList.length; i++) {
      const audit = searchedList[i].sequenceAudit;
      if (audit?.hasIssue) {
        issuesCount++;
        totalMissingEps += audit.missingEpisodeNos.length;
      } else {
        cleanCount++;
      }
    }

    const filteredList =
      shelfSequenceFilter === 'ISSUES_ONLY'
        ? searchedList.filter((item) => item.sequenceAudit?.hasIssue)
        : shelfSequenceFilter === 'CLEAN_ONLY'
        ? searchedList.filter((item) => !item.sequenceAudit?.hasIssue)
        : searchedList;

    return {
      shelfSeriesItems: filteredList,
      shelfSequenceCounts: {
        all: searchedList.length,
        issues: issuesCount,
        clean: cleanCount,
        totalMissingEps,
      },
    };
  }, [
    showUnproducedSeries,
    categoryRanking,
    unproducedSeriesRanking,
    queryTokens,
    shelfSequenceFilter,
  ]);

  const availableSubcategories = useMemo(() => {
    const allowedMainIds = new Set(
      categoryFilter !== 'ALL'
        ? [categoryFilter]
        : categoriesInGroup.map((c) => c.builderTargetTagId)
    );
    return tags.filter(
      (t: CategoryTag) => Boolean(t.parentId) && allowedMainIds.has(t.parentId!)
    );
  }, [tags, categoryFilter, categoriesInGroup]);

  // Lookup map: seriesKey -> archiveCategoryId
  const seriesKeyToArchiveCatMap = useMemo(() => {
    const map: Record<string, string> = {};
    categoryRanking.forEach((item) => {
      map[item.seriesKey] = item.archiveCategoryId;
    });
    return map;
  }, [categoryRanking]);

  // Step 1: Filter episodes by everything EXCEPT workflowStage
  const baseFilteredEpisodes = useMemo(() => {
    const hasQuery = queryTokens.length > 0;

    return episodes.filter((ep: Episode) => {
      const epSeriesKey = episodeSeriesKeyMap[ep.id];

      // 1. Filter by Master Archive Category
      if (selectedGroupId !== 'ALL') {
        const epArcCatId = epSeriesKey
          ? seriesKeyToArchiveCatMap[epSeriesKey]
          : undefined;
        if (epArcCatId !== selectedGroupId) return false;
      }

      // 2. Filter by Specific "5 อันดับ [ชื่อรายการ]" Series
      if (categoryFilter !== 'ALL') {
        if (categoryFilter.startsWith('SERIES::')) {
          if (epSeriesKey !== categoryFilter) return false;
        } else {
          const inMain = ep.mainCategoryTagId === categoryFilter;
          const inSub = ep.targetSubcategoryId === categoryFilter;
          const inSeries = ep.seriesId === categoryFilter;
          if (!inMain && !inSub && !inSeries) return false;
        }
      }

      const epTagSet = episodeFootageTagsMap[ep.id];

      // 3. Filter by 3-Tier Footage Tags present inside the Episode's 5 slots
      if (selectedFootageTagIds.length > 0) {
        if (!epTagSet) return false;
        if (footageTagMatchMode === 'AND') {
          const hasAll = selectedFootageTagIds.every((tid) =>
            epTagSet.has(tid)
          );
          if (!hasAll) return false;
        } else {
          const hasSome = selectedFootageTagIds.some((tid) =>
            epTagSet.has(tid)
          );
          if (!hasSome) return false;
        }
      }

      if (subcategoryFilter !== 'ALL') {
        if (ep.targetSubcategoryId !== subcategoryFilter) return false;
      }
      if (productionTargetFilter !== 'ALL') {
        const epTarget = ep.productionTarget || 'MAIN_CATEGORY_VARIETY';
        if (epTarget !== productionTargetFilter) return false;
      }
      if (hasQuery) {
        const compactIndex = getEpisodeSmartSearchIndex(ep, tagMap, epTagSet);
        return matchesSmartSearchTokens(compactIndex, queryTokens);
      }
      return true;
    });
  }, [
    episodes,
    episodeSeriesKeyMap,
    selectedGroupId,
    seriesKeyToArchiveCatMap,
    categoryFilter,
    selectedFootageTagIds,
    episodeFootageTagsMap,
    footageTagMatchMode,
    subcategoryFilter,
    productionTargetFilter,
    queryTokens,
    tagMap,
  ]);

  const hasBaseFilters =
    debouncedSearchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    subcategoryFilter !== 'ALL' ||
    productionTargetFilter !== 'ALL' ||
    selectedGroupId !== 'ALL' ||
    selectedFootageTagIds.length > 0;

  // Step 1.5: Compute Publish Status & Missing-Asset Counts (Published episodes are excluded from missing-file counts)
  const { publishStatusCounts, missingAssetCounts, publishFilteredEpisodes } =
    useMemo(() => {
      const pubCounts: Record<EpisodePublishStatusFilter, number> = {
        ALL: baseFilteredEpisodes.length,
        UNPUBLISHED: 0,
        PUBLISHED: 0,
      };
      const assetCounts: Record<EpisodeMissingAssetKey, number> = {
        MISSING_COVER: 0,
        MISSING_VOICEOVER: 0,
        MISSING_INTRO: 0,
      };
      const scoped: Episode[] = [];

      for (let i = 0; i < baseFilteredEpisodes.length; i++) {
        const ep = baseFilteredEpisodes[i];
        const isPub = isEpisodePublishedOrUploaded(ep);
        if (isPub) {
          pubCounts.PUBLISHED += 1;
        } else {
          pubCounts.UNPUBLISHED += 1;
          const presence = getEpisodeAssetPresence(ep);
          if (presence.missingCover) assetCounts.MISSING_COVER += 1;
          if (presence.missingVoiceover) assetCounts.MISSING_VOICEOVER += 1;
          if (presence.missingIntro) assetCounts.MISSING_INTRO += 1;
        }

        if (
          publishStatusFilter === 'ALL' ||
          (publishStatusFilter === 'PUBLISHED' && isPub) ||
          (publishStatusFilter === 'UNPUBLISHED' && !isPub)
        ) {
          scoped.push(ep);
        }
      }

      return {
        publishStatusCounts: pubCounts,
        missingAssetCounts: assetCounts,
        publishFilteredEpisodes: scoped,
      };
    }, [baseFilteredEpisodes, publishStatusFilter]);

  // Step 2: Compute live counts per completeness state (published/uploaded episodes are NOT counted as incomplete)
  const completenessCounts = useMemo<
    Record<EpisodeCompletenessFilter, number>
  >(() => {
    const counts: Record<EpisodeCompletenessFilter, number> = {
      ALL: publishFilteredEpisodes.length,
      COMPLETE: 0,
      INCOMPLETE: 0,
      INCOMPLETE_FOOTAGE: 0,
      NEEDS_STANDARD_FIX: 0,
    };
    for (let i = 0; i < publishFilteredEpisodes.length; i++) {
      const ep = publishFilteredEpisodes[i];
      const comp = evaluateEpisodeCompleteness(ep);
      const isPub = isEpisodePublishedOrUploaded(ep);
      if (comp.isComplete) {
        counts.COMPLETE += 1;
      } else if (!isPub) {
        counts.INCOMPLETE += 1;
      }
      if (!comp.hasFullFiveSlots && !isPub) {
        counts.INCOMPLETE_FOOTAGE += 1;
      }
      if (!validateEpisodeStandard(ep).isStandard && !isPub) {
        counts.NEEDS_STANDARD_FIX += 1;
      }
    }

    if (
      !hasBaseFilters &&
      publishStatusFilter === 'ALL' &&
      serverCounts &&
      serverCounts.totalEpisodes > episodes.length
    ) {
      counts.ALL = serverCounts.totalEpisodes;
      if (
        archiveSummaryStats &&
        archiveSummaryStats.totalEpisodes >= serverCounts.totalEpisodes
      ) {
        counts.COMPLETE = archiveSummaryStats.completeEpisodesCount;
        counts.INCOMPLETE = archiveSummaryStats.incompleteEpisodesCount;
        counts.INCOMPLETE_FOOTAGE =
          archiveSummaryStats.incompleteFootageEpisodesCount;
      }
    }

    return counts;
  }, [
    publishFilteredEpisodes,
    hasBaseFilters,
    publishStatusFilter,
    serverCounts,
    episodes.length,
    archiveSummaryStats,
  ]);

  const sequenceIssueEpisodeCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < publishFilteredEpisodes.length; i++) {
      if (episodeSequenceIssueMap[publishFilteredEpisodes[i].id]?.hasIssue) {
        count += 1;
      }
    }
    return count;
  }, [publishFilteredEpisodes, episodeSequenceIssueMap]);

  // Step 3: Apply missingAssetFilters, completenessFilter, onlySequenceIssues, and sortBy
  const sortedEpisodes = useMemo(() => {
    const assetFiltered =
      missingAssetFilters.length === 0
        ? publishFilteredEpisodes
        : publishFilteredEpisodes.filter((ep) => {
            // Always exclude published/uploaded-master episodes from missing-asset filtering
            if (isEpisodePublishedOrUploaded(ep)) return false;
            const presence = getEpisodeAssetPresence(ep);
            const matchesKey = (key: EpisodeMissingAssetKey) => {
              if (key === 'MISSING_COVER') return presence.missingCover;
              if (key === 'MISSING_VOICEOVER') return presence.missingVoiceover;
              return presence.missingIntro;
            };
            return missingAssetMatchMode === 'ALL'
              ? missingAssetFilters.every(matchesKey)
              : missingAssetFilters.some(matchesKey);
          });

    const completenessFiltered =
      completenessFilter === 'ALL'
        ? [...assetFiltered]
        : assetFiltered.filter((ep) => {
            if (completenessFilter === 'COMPLETE') {
              return evaluateEpisodeCompleteness(ep).isComplete;
            }
            if (isEpisodePublishedOrUploaded(ep)) return false;
            if (completenessFilter === 'NEEDS_STANDARD_FIX') {
              return !validateEpisodeStandard(ep).isStandard;
            }
            const comp = evaluateEpisodeCompleteness(ep);
            if (completenessFilter === 'INCOMPLETE_FOOTAGE') {
              return !comp.hasFullFiveSlots;
            }
            return !comp.isComplete;
          });

    const filtered = onlySequenceIssues
      ? completenessFiltered.filter(
          (ep) => episodeSequenceIssueMap[ep.id]?.hasIssue
        )
      : completenessFiltered;

    return filtered.sort((a, b) => {
      if (sortBy === 'TITLE_ASC') {
        const titleDiff = THAI_COLLATOR.compare(a.title, b.title);
        if (titleDiff !== 0) return titleDiff;
        return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
      }
      if (sortBy === 'TITLE_DESC') {
        const titleDiff = THAI_COLLATOR.compare(b.title, a.title);
        if (titleDiff !== 0) return titleDiff;
        return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
      }
      if (sortBy === 'ID_ASC') {
        return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
      }
      if (sortBy === 'ID_DESC') {
        return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
      }
      if (sortBy === 'SERIES_EP_DESC') {
        const epDiff = (b.categoryEpisodeNo || 0) - (a.categoryEpisodeNo || 0);
        if (epDiff !== 0) return epDiff;
      }
      if (sortBy === 'NEW_MIX_DESC') {
        const mixA = getEpisodeFootageMix(a).newCount;
        const mixB = getEpisodeFootageMix(b).newCount;
        if (mixB !== mixA) return mixB - mixA;
      }
      if (sortBy === 'DATE_ASC') {
        if (a.publishDate !== b.publishDate) {
          return a.publishDate > b.publishDate ? 1 : -1;
        }
        return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
      }
      // Default: DATE_DESC
      if (a.publishDate !== b.publishDate) {
        return b.publishDate > a.publishDate ? 1 : -1;
      }
      if (a.publishSlot !== b.publishSlot) {
        return b.publishSlot > a.publishSlot ? 1 : -1;
      }
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    });
  }, [
    publishFilteredEpisodes,
    missingAssetFilters,
    missingAssetMatchMode,
    completenessFilter,
    onlySequenceIssues,
    episodeSequenceIssueMap,
    sortBy,
    getEpisodeFootageMix,
  ]);

  const paginatedEpisodes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedEpisodes.slice(start, start + pageSize);
  }, [sortedEpisodes, currentPage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    subcategoryFilter !== 'ALL' ||
    productionTargetFilter !== 'ALL' ||
    selectedGroupId !== 'ALL' ||
    completenessFilter !== 'ALL' ||
    publishStatusFilter !== 'ALL' ||
    missingAssetFilters.length > 0 ||
    onlySequenceIssues ||
    selectedFootageTagIds.length > 0;

  const resetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setSubcategoryFilter('ALL');
    setProductionTargetFilter('ALL');
    setSelectedGroupId('ALL');
    setCompletenessFilter('ALL');
    setPublishStatusFilter('ALL');
    setMissingAssetFilters([]);
    setMissingAssetMatchMode('ANY');
    setOnlySequenceIssues(false);
    setSelectedFootageTagIds([]);
  };

  const onToggleSortColumn = (column: 'TITLE' | 'ID' | 'DATE') => {
    if (column === 'TITLE') {
      setSortBy((prev) => (prev === 'TITLE_ASC' ? 'TITLE_DESC' : 'TITLE_ASC'));
    } else if (column === 'ID') {
      setSortBy((prev) => (prev === 'ID_DESC' ? 'ID_ASC' : 'ID_DESC'));
    } else if (column === 'DATE') {
      setSortBy((prev) => (prev === 'DATE_DESC' ? 'DATE_ASC' : 'DATE_DESC'));
    }
  };

  return {
    archiveTab,
    setArchiveTab,
    selectedGroupId,
    setSelectedGroupId,
    searchQuery,
    debouncedSearchQuery,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    subcategoryFilter,
    setSubcategoryFilter,
    productionTargetFilter,
    setProductionTargetFilter,
    availableSubcategories,
    completenessFilter,
    setCompletenessFilter,
    completenessCounts,
    publishStatusFilter,
    setPublishStatusFilter: handleChangePublishStatusFilter,
    publishStatusCounts,
    missingAssetFilters,
    onToggleMissingAssetFilter: handleToggleMissingAssetFilter,
    onClearMissingAssetFilters: handleClearMissingAssetFilters,
    missingAssetMatchMode,
    setMissingAssetMatchMode,
    missingAssetCounts,
    onlySequenceIssues,
    setOnlySequenceIssues,
    sequenceIssueEpisodeCount,
    auditSummary,
    selectedFootageTagIds,
    handleToggleFootageTag,
    handleClearFootageTags,
    footageTagMatchMode,
    setFootageTagMatchMode,
    showUnproducedSeries,
    setShowUnproducedSeries,
    shelfSequenceFilter,
    setShelfSequenceFilter,
    shelfSequenceCounts,
    shelfSeriesItems,
    sortBy,
    setSortBy,
    onToggleSortColumn,
    viewMode,
    setViewMode,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    categoriesInGroup,
    sortedEpisodes,
    paginatedEpisodes,
    totalEpisodesCount:
      serverCounts && serverCounts.totalEpisodes > episodes.length
        ? serverCounts.totalEpisodes
        : episodes.length || archiveSummaryStats?.totalEpisodes || 0,
    hasActiveFilters,
    resetFilters,
  };
}
