import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  MixRecipeId,
  analyzeEpisodeCollisions,
  buildFootageToEpisodeIndex,
} from '../../../utils/collisionDetector';
import {
  DEFAULT_RANKINGS_1_TO_5,
  DuplicateSubcategoryWarning,
  PickerSortBy,
  PoolQuickFilter,
  RankNumber,
  RecipeShortfallNotice,
  SlotDropPayload,
} from './builder.types';
import { computeBuilderPoolPipeline } from './builderPoolFilter';
import {
  assignFootageToRankingsList,
  buildRecipeRankingsAndNotice,
  computeDuplicateSubcategories,
  swapRankingsSlotsList,
  updateSlotRankFieldInList,
} from './builderRankingsHelpers';

interface UseBuilderStep2RankingsAndPoolParams {
  computedFootage: ComputedFootage[];
  computedFootageMap: Record<string, ComputedFootage>;
  episodes: Episode[];
  tagMap: Record<string, CategoryTag>;
  selectedGroupId: string;
  mainCategoryTagId: string;
  productionTarget: EpisodeProductionTarget;
  rankings: EpisodeRankingSlot[];
  setRankings: React.Dispatch<React.SetStateAction<EpisodeRankingSlot[]>>;
  selectedFootageIds: string[];
  selectedFootageObjects: (ComputedFootage | null)[];
  selectedFacetTagIds: string[];
  scopeMatchMode: 'AND' | 'OR';
  setScopeMatchMode: (mode: 'AND' | 'OR') => void;
  activeScopeTagIds: string[];
  scopedFootages: ComputedFootage[];
  currentSubcategories: CategoryTag[];
  resolveTagGroupId: (tag: CategoryTag | null | undefined) => string;
}

export function useBuilderStep2RankingsAndPool({
  computedFootage,
  computedFootageMap,
  episodes,
  tagMap,
  selectedGroupId,
  mainCategoryTagId,
  productionTarget,
  rankings,
  setRankings,
  selectedFootageIds,
  selectedFootageObjects,
  selectedFacetTagIds,
  scopeMatchMode,
  setScopeMatchMode,
  activeScopeTagIds,
  scopedFootages,
  currentSubcategories,
  resolveTagGroupId,
}: UseBuilderStep2RankingsAndPoolParams) {
  // Step 2: Active Recipe State & Active Slot Rank
  const [activeRecipe, setActiveRecipe] = useState<MixRecipeId>(
    'FORMULA_2_NEW_3_FRESH'
  );
  const [activeSlotRank, setActiveSlotRank] = useState<RankNumber>(1);
  const [recipeShortfallNotice, setRecipeShortfallNotice] =
    useState<RecipeShortfallNotice | null>(null);

  // Right Pool Filter & Pagination State
  const [allowCrossCategory, setAllowCrossCategory] = useState(false);
  const [poolFilterGroupId, setPoolFilterGroupId] = useState<string>('ALL');
  const [poolCoTagFilterIds, setPoolCoTagFilterIds] = useState<string[]>([]);
  const [poolCoTagMatchMode, setPoolCoTagMatchMode] = useState<'AND' | 'OR'>(
    'AND'
  );
  const [poolQuickFilter, setPoolQuickFilter] =
    useState<PoolQuickFilter>('AVAILABLE_USABLE');
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSortBy, setPickerSortBy] =
    useState<PickerSortBy>('REST_DAYS_DESC');
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerPageSize, setPickerPageSize] = useState(6);

  // Diversity Collision Guard
  const duplicateSubcategories = useMemo<DuplicateSubcategoryWarning[]>(
    () =>
      computeDuplicateSubcategories({
        productionTarget,
        rankings,
        computedFootageMap,
        currentSubcategories,
      }),
    [productionTarget, rankings, computedFootageMap, currentSubcategories]
  );

  // Populate rankings 1..5 using a recipe and the active 3-Tier Scope (strictly respecting OR/AND)
  const applyRecipeForCategory = useCallback(
    (
      tagId: string,
      recipeId: MixRecipeId,
      overrideFacetIds?: string[],
      overrideMatchMode?: 'AND' | 'OR',
      overrideAllowCrossCategory?: boolean
    ) => {
      setActiveRecipe(recipeId);
      const facets = overrideFacetIds ?? selectedFacetTagIds;
      const cleanFacets = facets.filter((id) => Boolean(id) && id !== tagId);
      const mode = overrideMatchMode ?? scopeMatchMode;
      const effectiveAllowCross =
        overrideAllowCrossCategory ?? allowCrossCategory;
      const { nextRankings, shortfallNotice } = buildRecipeRankingsAndNotice({
        computedFootage,
        recipeId,
        tagId,
        cleanFacets,
        mode,
        effectiveAllowCross,
        tagMap,
      });

      setRankings(nextRankings);
      setRecipeShortfallNotice(shortfallNotice);
    },
    [
      allowCrossCategory,
      computedFootage,
      scopeMatchMode,
      selectedFacetTagIds,
      setRankings,
      tagMap,
    ]
  );

  const handleSwitchToOrAndRefill = useCallback(() => {
    setScopeMatchMode('OR');
    setAllowCrossCategory(false);
    applyRecipeForCategory(
      mainCategoryTagId,
      activeRecipe,
      selectedFacetTagIds,
      'OR',
      false
    );
  }, [
    setScopeMatchMode,
    applyRecipeForCategory,
    mainCategoryTagId,
    activeRecipe,
    selectedFacetTagIds,
  ]);

  const handleEnableCrossCategoryAndRefill = useCallback(() => {
    setAllowCrossCategory(true);
    applyRecipeForCategory(
      mainCategoryTagId,
      activeRecipe,
      selectedFacetTagIds,
      scopeMatchMode,
      true
    );
  }, [
    applyRecipeForCategory,
    mainCategoryTagId,
    activeRecipe,
    selectedFacetTagIds,
    scopeMatchMode,
  ]);

  const handleTogglePoolCoTag = useCallback((tagId: string) => {
    setPoolCoTagFilterIds((prev) =>
      prev.includes(tagId)
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId]
    );
  }, []);

  const handleClearPoolCoTags = useCallback(() => {
    setPoolCoTagFilterIds([]);
  }, []);

  useEffect(() => {
    setPickerPage(1);
  }, [
    selectedGroupId,
    mainCategoryTagId,
    selectedFacetTagIds,
    scopeMatchMode,
    allowCrossCategory,
    poolFilterGroupId,
    poolCoTagFilterIds,
    poolCoTagMatchMode,
    poolQuickFilter,
    pickerSearch,
    pickerSortBy,
  ]);

  const footageToEpisodeIndex = useMemo(
    () => buildFootageToEpisodeIndex(episodes),
    [episodes]
  );

  const validationReport = useMemo(
    () =>
      analyzeEpisodeCollisions(
        rankings,
        computedFootageMap,
        episodes,
        null,
        footageToEpisodeIndex
      ),
    [rankings, computedFootageMap, episodes, footageToEpisodeIndex]
  );

  const assignFootageToRank = (targetRank: RankNumber, footageId: string) => {
    setRankings((prev) =>
      assignFootageToRankingsList({
        prevRankings: prev,
        targetRank,
        footageId,
        computedFootageMap,
      })
    );

    const nextFilledCount = new Set(
      rankings
        .map((s) => (s.rank === targetRank ? footageId : s.footageId))
        .filter(Boolean)
    ).size;
    if (nextFilledCount >= 5) {
      setRecipeShortfallNotice(null);
    }

    const nextEmpty = rankings.find(
      (s) => s.rank !== targetRank && s.footageId === null
    );
    if (nextEmpty) {
      setActiveSlotRank(nextEmpty.rank);
    } else if (targetRank < 5) {
      setActiveSlotRank((targetRank + 1) as RankNumber);
    }
  };

  const swapRankSlots = (fromRank: RankNumber, toRank: RankNumber) => {
    setRankings((prev) => swapRankingsSlotsList(prev, fromRank, toRank));
  };

  const handleDropItemOnSlot = (
    targetRank: RankNumber,
    payload: SlotDropPayload
  ) => {
    if (payload.type === 'SLOT') {
      swapRankSlots(payload.fromRank, targetRank);
    } else if (payload.type === 'FOOTAGE') {
      assignFootageToRank(targetRank, payload.footageId);
    }
  };

  const handleMoveSlotByIndex = (index: number, direction: 'UP' | 'DOWN') => {
    const targetIndex = direction === 'UP' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= rankings.length) return;
    swapRankSlots(rankings[index].rank, rankings[targetIndex].rank);
  };

  const clearSlotByRank = (rank: RankNumber) => {
    setRankings((prev) =>
      prev.map((s) =>
        s.rank === rank
          ? {
              ...s,
              footageId: null,
              rankTitle: '',
              punchlineNote: '',
              isCustomOverride: false,
              mascotScript: '',
              snapshotNote: '',
            }
          : s
      )
    );
  };

  const clearAllSlots = () => {
    setRankings(DEFAULT_RANKINGS_1_TO_5);
    setRecipeShortfallNotice(null);
  };

  const updateSlotScript = (rank: RankNumber, script: string) => {
    setRankings((prev) =>
      prev.map((s) => (s.rank === rank ? { ...s, mascotScript: script } : s))
    );
  };

  const updateSlotRankFields = (
    rank: RankNumber,
    field: 'rankTitle' | 'punchlineNote' | 'mascotScript' | 'isCustomOverride',
    value: string | boolean
  ) => {
    setRankings((prev) =>
      updateSlotRankFieldInList({
        prevRankings: prev,
        rank,
        field,
        value,
        computedFootageMap,
      })
    );
  };

  const footageToAssignedRankMap = useMemo(() => {
    const map: Record<string, RankNumber> = {};
    for (const slot of rankings) {
      if (slot.footageId) {
        map[slot.footageId] = slot.rank;
      }
    }
    return map;
  }, [rankings]);

  // Unified Step 2 Candidate Pool Pipeline (Single Source of Truth for candidates, 4 tab counts, and co-tag chips)
  const { pickerCandidates, poolTabCounts, poolCoTagChips, coTagAllCount } =
    useMemo(
      () =>
        computeBuilderPoolPipeline({
          computedFootage,
          scopedFootages,
          allowCrossCategory,
          poolFilterGroupId,
          poolCoTagFilterIds,
          poolCoTagMatchMode,
          poolQuickFilter,
          pickerSearch,
          pickerSortBy,
          selectedFootageIds,
          activeScopeTagIds,
          tagMap,
          resolveTagGroupId,
        }),
      [
        computedFootage,
        scopedFootages,
        allowCrossCategory,
        poolFilterGroupId,
        poolCoTagFilterIds,
        poolCoTagMatchMode,
        poolQuickFilter,
        pickerSearch,
        pickerSortBy,
        selectedFootageIds,
        activeScopeTagIds,
        tagMap,
        resolveTagGroupId,
      ]
    );

  const paginatedPickerCandidates = useMemo(() => {
    const start = (pickerPage - 1) * pickerPageSize;
    return pickerCandidates.slice(start, start + pickerPageSize);
  }, [pickerCandidates, pickerPage, pickerPageSize]);

  return {
    activeRecipe,
    setActiveRecipe,
    selectedFootageObjects,
    applyRecipeForCategory,
    recipeShortfallNotice,
    setRecipeShortfallNotice,
    handleSwitchToOrAndRefill,
    handleEnableCrossCategoryAndRefill,

    duplicateSubcategories,
    validationReport,

    rankings,
    selectedFootageIds,
    activeSlotRank,
    setActiveSlotRank,
    assignFootageToRank,
    handleDropItemOnSlot,
    handleMoveSlotByIndex,
    clearSlotByRank,
    clearAllSlots,
    updateSlotScript,
    updateSlotRankFields,
    footageToAssignedRankMap,

    allowCrossCategory,
    setAllowCrossCategory,
    poolFilterGroupId,
    setPoolFilterGroupId,
    poolCoTagFilterIds,
    setPoolCoTagFilterIds,
    poolCoTagMatchMode,
    setPoolCoTagMatchMode,
    handleTogglePoolCoTag,
    handleClearPoolCoTags,
    poolQuickFilter,
    setPoolQuickFilter,
    pickerSearch,
    setPickerSearch,
    pickerSortBy,
    setPickerSortBy,
    pickerPage,
    setPickerPage,
    pickerPageSize,
    setPickerPageSize,
    pickerCandidates,
    poolTabCounts,
    poolCoTagChips,
    coTagAllCount,
    paginatedPickerCandidates,
  };
}
