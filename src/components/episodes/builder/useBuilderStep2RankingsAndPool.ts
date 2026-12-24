import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import {
  BuiltInMixPreset,
  SavedMixPreset,
  SlotMixRule,
} from '../../../types/mixPreset.types';
import { MIX_PRESET_MIN_LOOKBACK_GUARD } from '../../../constants/mixPresetCatalog';
import { CategoryTag, SystemSettings } from '../../../types/tag.types';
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
import {
  buildScopeSummaryLabel,
  computeBuilderPoolPipeline,
} from './builderPoolFilter';
import {
  assignFootageToRankingsList,
  buildCustomSlotMixWithRetry,
  buildRecipeRankingsAndNotice,
  computeDuplicateSubcategories,
  swapRankingsSlotsList,
  updateSlotRankFieldInList,
} from './builderRankingsHelpers';
import {
  buildSeriesLookbackBlocklist,
  createDefaultSlotRulesForRecipe,
  findSeriesLookbackViolations,
  generateCustomSlotMix,
  getSeriesOrderedEpisodes,
} from './seriesLookbackEngine';

interface UseBuilderStep2RankingsAndPoolParams {
  computedFootage: ComputedFootage[];
  computedFootageMap: Record<string, ComputedFootage>;
  episodes: Episode[];
  tagMap: Record<string, CategoryTag>;
  settings: SystemSettings;
  updateSettings: (updates: Partial<SystemSettings>) => void;
  effectiveSeriesKey: string;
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
  settings,
  updateSettings,
  effectiveSeriesKey,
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
  const [appliedRecipeHighlight, setAppliedRecipeHighlight] =
    useState<MixRecipeId | null>(null);
  const [activeSlotRank, setActiveSlotRank] = useState<RankNumber>(1);
  const [recipeShortfallNotice, setRecipeShortfallNotice] =
    useState<RecipeShortfallNotice | null>(null);

  // Series Lookback Guard (Default: block clips from last 5 episodes in the active series)
  const [seriesLookbackCount, setSeriesLookbackCount] = useState<number>(5);
  const [showLookbackBlockedInPool, setShowLookbackBlockedInPool] =
    useState<boolean>(false);

  // Slot-by-Slot Custom Mix Recipe & Team Presets
  const [isCustomMixOpen, setIsCustomMixOpen] = useState<boolean>(false);
  const [customSlotRules, setCustomSlotRules] = useState<SlotMixRule[]>(() =>
    createDefaultSlotRulesForRecipe('FORMULA_2_NEW_3_FRESH')
  );
  const [activeCustomPresetId, setActiveCustomPresetId] = useState<
    string | null
  >(null);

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

  const footageToEpisodeIndex = useMemo(
    () => buildFootageToEpisodeIndex(episodes),
    [episodes]
  );

  // Ordered Series Episodes (newest -> oldest) + Lookback Blocklist
  const seriesEpisodes = useMemo(
    () => getSeriesOrderedEpisodes(episodes, effectiveSeriesKey, tagMap),
    [episodes, effectiveSeriesKey, tagMap]
  );

  const seriesLookbackResult = useMemo(
    () => buildSeriesLookbackBlocklist(seriesEpisodes, seriesLookbackCount),
    [seriesEpisodes, seriesLookbackCount]
  );

  // Soft-gate confirmation always checks at least the standard 5-EP Union Lookback window
  const guardLookbackResult = useMemo(
    () =>
      buildSeriesLookbackBlocklist(
        seriesEpisodes,
        Math.max(5, seriesLookbackCount)
      ),
    [seriesEpisodes, seriesLookbackCount]
  );

  const lookbackViolations = useMemo(
    () =>
      findSeriesLookbackViolations(
        rankings,
        guardLookbackResult.blockedEpisodeMap,
        computedFootageMap
      ),
    [rankings, guardLookbackResult.blockedEpisodeMap, computedFootageMap]
  );

  const missingSelectedSlots = useMemo(
    () =>
      rankings
        .filter(
          (slot): slot is EpisodeRankingSlot & { footageId: string } =>
            slot.footageId !== null && !computedFootageMap[slot.footageId]
        )
        .map((slot) => ({ rank: slot.rank, footageId: slot.footageId })),
    [rankings, computedFootageMap]
  );

  const lockedRanksMap = useMemo(() => {
    const map: Partial<Record<RankNumber, boolean>> = {};
    for (const rule of customSlotRules) {
      if (rule.locked) map[rule.rank] = true;
    }
    return map;
  }, [customSlotRules]);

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

  // Populate rankings 1..5 using a recipe and the active 3-Tier Scope (strictly respecting OR/AND, Series Lookback, Slot Locks, and 5-round collision retry)
  const applyRecipeForCategory = useCallback(
    (
      tagId: string,
      recipeId: MixRecipeId,
      overrideFacetIds?: string[],
      overrideMatchMode?: 'AND' | 'OR',
      overrideAllowCrossCategory?: boolean,
      extraExcludedFootageIds?: string[]
    ) => {
      setActiveRecipe(recipeId);
      setActiveCustomPresetId(null);
      setCustomSlotRules((prev) => {
        const nextDefaults = createDefaultSlotRulesForRecipe(recipeId);
        return nextDefaults.map((defRule) => {
          const prevRule = prev.find((r) => r.rank === defRule.rank);
          return prevRule?.locked ? prevRule : defRule;
        });
      });

      const facets = overrideFacetIds ?? selectedFacetTagIds;
      const cleanFacets = facets.filter((id) => Boolean(id) && id !== tagId);
      const mode = overrideMatchMode ?? scopeMatchMode;
      const effectiveAllowCross =
        overrideAllowCrossCategory ?? allowCrossCategory;
      const mergedExcludedIds = extraExcludedFootageIds?.length
        ? new Set<string>([
            ...seriesLookbackResult.blockedFootageIds,
            ...extraExcludedFootageIds,
          ])
        : seriesLookbackResult.blockedFootageIds;
      const { nextRankings, shortfallNotice } = buildRecipeRankingsAndNotice({
        computedFootage,
        recipeId,
        tagId,
        cleanFacets,
        mode,
        effectiveAllowCross,
        tagMap,
        excludedFootageIds: mergedExcludedIds,
        existingRankings: rankings,
        lockedRanks: lockedRanksMap,
        computedFootageMap,
        episodes,
        footageToEpisodeIndex,
        maxAutoRetryAttempts: 5,
      });

      setRankings(nextRankings);
      const hasAnySelectedClip = nextRankings.some((s) => Boolean(s.footageId));
      setAppliedRecipeHighlight(hasAnySelectedClip ? recipeId : null);
      setRecipeShortfallNotice(shortfallNotice);
    },
    [
      allowCrossCategory, computedFootage, computedFootageMap, episodes,
      footageToEpisodeIndex, lockedRanksMap, rankings, scopeMatchMode,
      selectedFacetTagIds, seriesLookbackResult.blockedFootageIds, setRankings, tagMap,
    ]
  );

  const handleToggleSlotLock = useCallback((rank: RankNumber) => {
    setCustomSlotRules((prev) =>
      prev.map((rule) =>
        rule.rank === rank ? { ...rule, locked: !rule.locked } : rule
      )
    );
  }, []);

  const handleUpdateSlotRule = useCallback(
    (rank: RankNumber, patch: Partial<SlotMixRule>) => {
      setActiveCustomPresetId(null);
      setCustomSlotRules((prev) =>
        prev.map((rule) => (rule.rank === rank ? { ...rule, ...patch } : rule))
      );
    },
    []
  );

  const handleApplyRuleToAllSlots = useCallback((sourceRule: SlotMixRule) => {
    setActiveCustomPresetId(null);
    setCustomSlotRules((prev) =>
      prev.map((rule) =>
        rule.locked
          ? rule
          : {
              ...rule,
              sourceType: sourceRule.sourceType,
              minRestDays: sourceRule.minRestDays,
              seriesLookbackCount: sourceRule.seriesLookbackCount,
              targetRankFilter: sourceRule.targetRankFilter,
              crossCategory: sourceRule.crossCategory,
            }
      )
    );
  }, []);

  const handleApplyCustomSlotMix = useCallback(
    (
      overrideRules?: SlotMixRule[],
      overrideLookbackGuard?: number,
      enforceLookbackOnHistory = true
    ) => {
      const rulesToRun = overrideRules || customSlotRules;
      const cleanFacets = selectedFacetTagIds.filter(
        (id) => Boolean(id) && id !== mainCategoryTagId
      );
      const preferredTagIds = [mainCategoryTagId, ...cleanFacets].filter(Boolean);
      const effectiveBlockedIds =
        overrideLookbackGuard !== undefined
          ? buildSeriesLookbackBlocklist(seriesEpisodes, overrideLookbackGuard)
              .blockedFootageIds
          : seriesLookbackResult.blockedFootageIds;

      const { mixResult, nextRankings } = buildCustomSlotMixWithRetry({
        runOnce: () =>
          generateCustomSlotMix({
            allFootage: computedFootage,
            computedFootageMap,
            slotRules: rulesToRun,
            existingRankings: rankings,
            preferredTagIds,
            tagMatchMode: scopeMatchMode,
            globalAllowCrossCategory: allowCrossCategory,
            seriesEpisodes,
            seriesLookbackBlockedIds: effectiveBlockedIds,
            enforceLookbackOnHistory,
          }),
        existingRankings: rankings,
        computedFootageMap,
        episodes,
        footageToEpisodeIndex,
        maxAttempts: 5,
      });

      setRankings(nextRankings);
      setAppliedRecipeHighlight(null);
      if (!overrideRules) {
        setActiveCustomPresetId(null);
      }

      if (mixResult.matchedCount < 5) {
        setRecipeShortfallNotice({
          matchedCount: mixResult.matchedCount,
          missingCount: 5 - mixResult.matchedCount,
          scopeMatchMode,
          wasCrossCategory: allowCrossCategory,
          scopeSummaryLabel: buildScopeSummaryLabel(
            mainCategoryTagId,
            cleanFacets,
            scopeMatchMode,
            tagMap
          ),
          hasFacetTags: cleanFacets.length > 0,
        });
      } else {
        setRecipeShortfallNotice(null);
      }
    },
    [
      allowCrossCategory, computedFootage, computedFootageMap, customSlotRules,
      episodes, footageToEpisodeIndex, mainCategoryTagId, rankings, scopeMatchMode,
      selectedFacetTagIds, seriesEpisodes, seriesLookbackResult.blockedFootageIds,
      setRankings, tagMap,
    ]
  );

  const handleSaveCustomMixPreset = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newPreset: SavedMixPreset = {
        id: `MIX-${Date.now().toString(36).toUpperCase()}`,
        name: trimmed,
        lookbackGuardCount: seriesLookbackCount,
        slotRules: customSlotRules.map((r) => ({ ...r, locked: false })),
        createdAt: new Date().toISOString(),
      };
      const existingPresets = settings.savedMixPresets || [];
      updateSettings({
        savedMixPresets: [...existingPresets, newPreset],
      });
      setActiveCustomPresetId(newPreset.id);
    },
    [customSlotRules, seriesLookbackCount, settings.savedMixPresets, updateSettings]
  );

  const handleApplyBuiltInMixPreset = useCallback(
    (preset: BuiltInMixPreset) => {
      const enforcedLookback = Math.max(
        MIX_PRESET_MIN_LOOKBACK_GUARD,
        preset.minLookbackGuard,
        seriesLookbackCount
      );
      if (enforcedLookback !== seriesLookbackCount) {
        setSeriesLookbackCount(enforcedLookback);
      }
      const mergedRules = customSlotRules.map((currentRule) => {
        if (currentRule.locked) return currentRule;
        const presetRule = preset.slotRules.find(
          (r) => r.rank === currentRule.rank
        );
        return presetRule
          ? { ...presetRule, locked: false }
          : currentRule;
      });
      setCustomSlotRules(mergedRules);
      setActiveCustomPresetId(preset.id);
      handleApplyCustomSlotMix(mergedRules, enforcedLookback, true);
    },
    [
      customSlotRules,
      handleApplyCustomSlotMix,
      seriesLookbackCount,
      setSeriesLookbackCount,
    ]
  );

  const handleApplySavedMixPreset = useCallback(
    (preset: SavedMixPreset, enforceMin5 = false) => {
      const effectiveGuard = enforceMin5
        ? Math.max(
            MIX_PRESET_MIN_LOOKBACK_GUARD,
            preset.lookbackGuardCount,
            seriesLookbackCount
          )
        : preset.lookbackGuardCount;
      setSeriesLookbackCount(effectiveGuard);
      const mergedRules = customSlotRules.map((currentRule) => {
        if (currentRule.locked) return currentRule;
        const presetRule = preset.slotRules.find(
          (r) => r.rank === currentRule.rank
        );
        return presetRule
          ? { ...presetRule, locked: false }
          : currentRule;
      });
      setCustomSlotRules(mergedRules);
      setActiveCustomPresetId(preset.id);
      handleApplyCustomSlotMix(
        mergedRules,
        effectiveGuard,
        enforceMin5 || effectiveGuard > 0
      );
    },
    [customSlotRules, handleApplyCustomSlotMix, seriesLookbackCount, setSeriesLookbackCount]
  );

  const handleDeleteSavedMixPreset = useCallback(
    (presetId: string) => {
      const existingPresets = settings.savedMixPresets || [];
      updateSettings({
        savedMixPresets: existingPresets.filter((p) => p.id !== presetId),
      });
      if (activeCustomPresetId === presetId) {
        setActiveCustomPresetId(null);
      }
    },
    [activeCustomPresetId, settings.savedMixPresets, updateSettings]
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
    effectiveSeriesKey,
    seriesLookbackCount,
    showLookbackBlockedInPool,
  ]);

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

  const EMPTY_SLOT_RESET = {
    footageId: null,
    rankTitle: '',
    punchlineNote: '',
    isCustomOverride: false,
    mascotScript: '',
    snapshotNote: '',
    isCallbackSlot: false,
    callbackSourceLabel: undefined,
  } as const;

  const clearSlotByRank = (rank: RankNumber) => {
    setRankings((prev) =>
      prev.map((s) => (s.rank === rank ? { ...s, ...EMPTY_SLOT_RESET } : s))
    );
  };

  const clearMissingSelectedSlots = useCallback(() => {
    setRankings((prev) =>
      prev.map((s) =>
        s.footageId && !computedFootageMap[s.footageId]
          ? { ...s, ...EMPTY_SLOT_RESET }
          : s
      )
    );
  }, [computedFootageMap, setRankings]);

  const clearAllSlots = () => {
    setRankings(DEFAULT_RANKINGS_1_TO_5);
    setCustomSlotRules((prev) => prev.map((r) => ({ ...r, locked: false })));
    setAppliedRecipeHighlight(null);
    setActiveCustomPresetId(null);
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
  const {
    pickerCandidates,
    poolTabCounts,
    poolCoTagChips,
    coTagAllCount,
    hiddenLookbackCount,
  } = useMemo(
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
        seriesLookbackBlockedIds: seriesLookbackResult.blockedFootageIds,
        showLookbackBlockedInPool,
      }),
    [
      computedFootage, scopedFootages, allowCrossCategory, poolFilterGroupId,
      poolCoTagFilterIds, poolCoTagMatchMode, poolQuickFilter, pickerSearch,
      pickerSortBy, selectedFootageIds, activeScopeTagIds, tagMap,
      resolveTagGroupId, seriesLookbackResult.blockedFootageIds, showLookbackBlockedInPool,
    ]
  );

  const paginatedPickerCandidates = useMemo(() => {
    const start = (pickerPage - 1) * pickerPageSize;
    return pickerCandidates.slice(start, start + pickerPageSize);
  }, [pickerCandidates, pickerPage, pickerPageSize]);

  return {
    activeRecipe,
    appliedRecipeHighlight:
      selectedFootageIds.length > 0 ? appliedRecipeHighlight : null,
    setActiveRecipe,
    selectedFootageObjects,
    applyRecipeForCategory,
    recipeShortfallNotice,
    setRecipeShortfallNotice,
    handleSwitchToOrAndRefill,
    handleEnableCrossCategoryAndRefill,

    seriesLookbackCount,
    setSeriesLookbackCount,
    showLookbackBlockedInPool,
    setShowLookbackBlockedInPool,
    hiddenLookbackCount,
    seriesBlockedEpisodeMap: seriesLookbackResult.blockedEpisodeMap,
    seriesEpisodesCount: seriesEpisodes.length,
    checkedLookbackEpisodesCount: seriesLookbackResult.checkedEpisodesCount,

    isCustomMixOpen,
    setIsCustomMixOpen,
    customSlotRules,
    lockedRanksMap,
    activeCustomPresetId:
      selectedFootageIds.length > 0 ? activeCustomPresetId : null,
    savedMixPresets: settings.savedMixPresets || [],
    handleToggleSlotLock,
    handleUpdateSlotRule,
    handleApplyRuleToAllSlots,
    handleApplyCustomSlotMix,
    handleSaveCustomMixPreset,
    handleApplyBuiltInMixPreset,
    handleApplySavedMixPreset,
    handleDeleteSavedMixPreset,

    duplicateSubcategories,
    validationReport,
    lookbackViolations,
    missingSelectedSlots,
    clearMissingSelectedSlots,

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

