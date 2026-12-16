import React, { useCallback, useEffect, useMemo } from 'react';
import {
  BuilderPreselectRequest,
  CategoryMatrixStat,
} from '../../../context/CMSContext';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryGroup, CategoryTag } from '../../../types/tag.types';
import {
  MixRecipeId,
  generateSmartMixByRecipe,
} from '../../../utils/collisionDetector';
import {
  BuilderSeriesCatalogItem,
  BuilderStepNumber,
  RecipeShortfallNotice,
  TagLiveStockSummary,
} from './builder.types';
import { buildScopeSummaryLabel } from './builderPoolFilter';
import {
  buildRankingsFromPickedFootage,
  computeActiveCategoryStat,
} from './builderRankingsHelpers';
import { buildCanonicalSeriesKeyFromName } from './builderSeriesEngine';
import {
  buildSeriesLookbackBlocklist,
  getSeriesOrderedEpisodes,
} from './seriesLookbackEngine';

interface UseBuilderStep1CategoryAndPreselectParams {
  categoryGroups: CategoryGroup[];
  categoryGroupMap: Record<string, CategoryGroup>;
  tagMap: Record<string, CategoryTag>;
  categoryMatrix: CategoryMatrixStat[];
  computedFootage: ComputedFootage[];
  episodes: Episode[];
  seriesLookbackCount?: number;
  tagStockMap: Record<string, TagLiveStockSummary>;
  selectedGroupId: string;
  setSelectedGroupId: React.Dispatch<React.SetStateAction<string>>;
  mainCategoryTagId: string;
  setMainCategoryTagId: React.Dispatch<React.SetStateAction<string>>;
  productionTarget: EpisodeProductionTarget;
  setProductionTarget: React.Dispatch<
    React.SetStateAction<EpisodeProductionTarget>
  >;
  targetSubcategoryId: string | null;
  setTargetSubcategoryId: React.Dispatch<React.SetStateAction<string | null>>;
  categoryEpisodeScope: 'MAIN_CATEGORY' | 'SUBCATEGORY';
  setCategoryEpisodeScope: React.Dispatch<
    React.SetStateAction<'MAIN_CATEGORY' | 'SUBCATEGORY'>
  >;
  selectedFacetTagIds: string[];
  setSelectedFacetTagIds: React.Dispatch<React.SetStateAction<string[]>>;
  scopeMatchMode: 'AND' | 'OR';
  setScopeMatchMode: (mode: 'AND' | 'OR') => void;
  currentSubcategories: CategoryTag[];
  sortedCategories: CategoryMatrixStat[];
  resolveTagGroupId: (tag: CategoryTag | null | undefined) => string;
  activeRecipe: MixRecipeId;
  setActiveRecipe: React.Dispatch<React.SetStateAction<MixRecipeId>>;
  applyRecipeForCategory: (
    tagId: string,
    recipeId: MixRecipeId,
    overrideFacetIds?: string[],
    overrideMatchMode?: 'AND' | 'OR',
    overrideAllowCrossCategory?: boolean
  ) => void;
  setRankings: React.Dispatch<React.SetStateAction<EpisodeRankingSlot[]>>;
  setActiveBuilderStep: React.Dispatch<React.SetStateAction<BuilderStepNumber>>;
  setPoolCoTagFilterIds: React.Dispatch<React.SetStateAction<string[]>>;
  setAllowCrossCategory: React.Dispatch<React.SetStateAction<boolean>>;
  setRecipeShortfallNotice: React.Dispatch<
    React.SetStateAction<RecipeShortfallNotice | null>
  >;
  setPickerPage: React.Dispatch<React.SetStateAction<number>>;
  setPreselectNotice: React.Dispatch<React.SetStateAction<string | null>>;
  selectExistingSeries: (
    seriesKey: string,
    overrideEpisodeNo?: number
  ) => BuilderSeriesCatalogItem | null;
  switchToNewSeries: (
    initialCustomName?: string,
    overrideEpisodeNo?: number
  ) => void;
  syncDefaultForPrimaryTag: (primaryTagId: string) => void;
  applyCustomPreselectTitle: (customTitle: string) => void;
  builderPreselectRequest: BuilderPreselectRequest | null;
  clearBuilderPreselectRequest: () => void;
}

export function useBuilderStep1CategoryAndPreselect({
  categoryGroups,
  categoryGroupMap,
  tagMap,
  categoryMatrix,
  computedFootage,
  episodes,
  seriesLookbackCount = 5,
  tagStockMap,
  selectedGroupId,
  setSelectedGroupId,
  mainCategoryTagId,
  setMainCategoryTagId,
  productionTarget,
  setProductionTarget,
  targetSubcategoryId,
  setTargetSubcategoryId,
  categoryEpisodeScope,
  setCategoryEpisodeScope,
  selectedFacetTagIds,
  setSelectedFacetTagIds,
  scopeMatchMode,
  setScopeMatchMode,
  currentSubcategories,
  sortedCategories,
  resolveTagGroupId,
  activeRecipe,
  setActiveRecipe,
  applyRecipeForCategory,
  setRankings,
  setActiveBuilderStep,
  setPoolCoTagFilterIds,
  setAllowCrossCategory,
  setRecipeShortfallNotice,
  setPickerPage,
  setPreselectNotice,
  selectExistingSeries,
  switchToNewSeries,
  syncDefaultForPrimaryTag,
  applyCustomPreselectTitle,
  builderPreselectRequest,
  clearBuilderPreselectRequest,
}: UseBuilderStep1CategoryAndPreselectParams) {
  const activeGroup = useMemo(
    () => categoryGroupMap[selectedGroupId] || categoryGroups[0] || null,
    [categoryGroupMap, selectedGroupId, categoryGroups]
  );

  const activeSubcategory = useMemo(
    () => (targetSubcategoryId ? tagMap[targetSubcategoryId] || null : null),
    [targetSubcategoryId, tagMap]
  );

  // Active Category Stat (works for Tier 1, Tier 2, or Tier 3 tags)
  const activeCategoryStat = useMemo(
    () =>
      computeActiveCategoryStat({
        categoryMatrix,
        mainCategoryTagId,
        tagMap,
        tagStockMap,
        computedFootage,
      }),
    [
      categoryMatrix,
      mainCategoryTagId,
      tagMap,
      tagStockMap,
      computedFootage,
    ]
  );

  const scopeSummaryLabel = useMemo(
    () =>
      buildScopeSummaryLabel(
        mainCategoryTagId,
        selectedFacetTagIds,
        scopeMatchMode,
        tagMap
      ),
    [mainCategoryTagId, selectedFacetTagIds, scopeMatchMode, tagMap]
  );

  // Select Primary Series Tag (clears stale facet tags by default; preserveFacets=true swaps primary within current mix)
  const handleSelectCategory = (
    tagId: string,
    autoFillWithRecipe = false,
    options?: { preserveFacets?: boolean }
  ) => {
    const tagObj = tagMap[tagId];
    if (tagObj) {
      setSelectedGroupId(resolveTagGroupId(tagObj));
    }

    let nextFacets: string[] = [];
    if (options?.preserveFacets) {
      const remaining = selectedFacetTagIds.filter((id) => id !== tagId);
      if (mainCategoryTagId && mainCategoryTagId !== tagId) {
        nextFacets = Array.from(new Set([mainCategoryTagId, ...remaining]));
      } else {
        nextFacets = remaining;
      }
    }

    setMainCategoryTagId(tagId);
    setSelectedFacetTagIds(nextFacets);
    setPoolCoTagFilterIds([]);
    setProductionTarget(
      nextFacets.length === 1
        ? 'SINGLE_SUBCATEGORY_SPECIAL'
        : 'MAIN_CATEGORY_VARIETY'
    );
    setTargetSubcategoryId(nextFacets.length === 1 ? nextFacets[0] : null);
    setAllowCrossCategory(false);
    setRecipeShortfallNotice(null);
    setPickerPage(1);
    syncDefaultForPrimaryTag(tagId);

    if (autoFillWithRecipe) {
      applyRecipeForCategory(
        tagId,
        activeRecipe,
        nextFacets,
        scopeMatchMode,
        false
      );
    }
  };

  // Step 1: Pick an existing Series -> lock Series, auto-run max(EP)+1, and apply its bound 3-Tier tags
  const handleSelectExistingSeriesInStep1 = useCallback(
    (seriesKey: string) => {
      const pickedSeries = selectExistingSeries(seriesKey);
      if (!pickedSeries) return;

      const validTagIds = pickedSeries.matchedTagIds.filter((id) =>
        Boolean(tagMap[id])
      );
      if (validTagIds.length > 0) {
        const primaryId = validTagIds[0];
        const facetIds = validTagIds.slice(1);
        const primaryTag = tagMap[primaryId];
        if (primaryTag) {
          setSelectedGroupId(resolveTagGroupId(primaryTag));
        }
        setMainCategoryTagId(primaryId);
        setSelectedFacetTagIds(facetIds);
        setScopeMatchMode('OR');
        setPoolCoTagFilterIds([]);
        setProductionTarget(
          facetIds.length === 1
            ? 'SINGLE_SUBCATEGORY_SPECIAL'
            : 'MAIN_CATEGORY_VARIETY'
        );
        setTargetSubcategoryId(facetIds.length === 1 ? facetIds[0] : null);
        setAllowCrossCategory(false);
        setRecipeShortfallNotice(null);
        setPickerPage(1);
      }
    },
    [
      selectExistingSeries,
      tagMap,
      resolveTagGroupId,
      setSelectedGroupId,
      setMainCategoryTagId,
      setSelectedFacetTagIds,
      setScopeMatchMode,
      setPoolCoTagFilterIds,
      setProductionTarget,
      setTargetSubcategoryId,
      setAllowCrossCategory,
      setRecipeShortfallNotice,
      setPickerPage,
    ]
  );

  // Toggle an additional Facet Tag across Tier 1 / Tier 2 / Tier 3
  const handleToggleFacetTag = (tagId: string) => {
    if (tagId === mainCategoryTagId) return;
    setRecipeShortfallNotice(null);
    setSelectedFacetTagIds((prev) => {
      const exists = prev.includes(tagId);
      const next = exists
        ? prev.filter((id) => id !== tagId)
        : [...prev, tagId];
      if (next.length === 1 && !exists) {
        setTargetSubcategoryId(tagId);
        setProductionTarget('SINGLE_SUBCATEGORY_SPECIAL');
      } else if (next.length === 0) {
        setTargetSubcategoryId(null);
        setProductionTarget('MAIN_CATEGORY_VARIETY');
      }
      return next;
    });
    setPickerPage(1);
  };

  const handleClearFacetTags = () => {
    setSelectedFacetTagIds([]);
    setTargetSubcategoryId(null);
    setProductionTarget('MAIN_CATEGORY_VARIETY');
    setRecipeShortfallNotice(null);
    setPickerPage(1);
  };

  const handleChangeScopeMatchMode = useCallback(
    (mode: 'AND' | 'OR') => {
      setScopeMatchMode(mode);
      setRecipeShortfallNotice(null);
    },
    [setScopeMatchMode, setRecipeShortfallNotice]
  );

  const handleSelectGroup = (groupId: string) => {
    setSelectedGroupId(groupId);
    const groupCategories = sortedCategories.filter(
      (stat) => resolveTagGroupId(stat.tag) === groupId
    );
    const isCurrentInGroup = groupCategories.some(
      (stat) => stat.tag.id === mainCategoryTagId
    );
    if (!isCurrentInGroup && groupCategories.length > 0) {
      handleSelectCategory(groupCategories[0].tag.id, true);
    }
  };

  const handleSelectVarietyMode = () => {
    handleClearFacetTags();
  };

  const handleSelectSoloMode = () => {
    setProductionTarget('SINGLE_SUBCATEGORY_SPECIAL');
    const firstSub = currentSubcategories[0];
    if (firstSub) {
      setTargetSubcategoryId(firstSub.id);
      setSelectedFacetTagIds([firstSub.id]);
    }
  };

  const handleSelectSubcategory = (subId: string) => {
    setTargetSubcategoryId(subId);
    setSelectedFacetTagIds([subId]);
    setProductionTarget('SINGLE_SUBCATEGORY_SPECIAL');
    setPickerPage(1);
  };

  const handleToggleEpisodeScope = (
    scope: 'MAIN_CATEGORY' | 'SUBCATEGORY'
  ) => {
    setCategoryEpisodeScope(scope);
    if (
      scope === 'SUBCATEGORY' &&
      targetSubcategoryId &&
      tagMap[targetSubcategoryId]
    ) {
      switchToNewSeries(tagMap[targetSubcategoryId].name);
    } else {
      syncDefaultForPrimaryTag(mainCategoryTagId);
    }
  };

  // Handle cross-view category or Series pre-selection from Master Archive, Footage Vault, or Source Mining Studio
  useEffect(() => {
    if (!builderPreselectRequest) return;
    const {
      tagId,
      recipeId,
      productionTarget: reqTarget,
      targetSubcategoryId: reqSubId,
      customFootageIds,
      customEpisodeTitle,
      seriesKey: reqSeriesKey,
      seriesName: reqSeriesName,
      matchedTagIds: reqMatchedTagIds,
      targetEpisodeNo: reqTargetEpisodeNo,
    } = builderPreselectRequest;

    const validSeriesTags = (reqMatchedTagIds || []).filter((id) =>
      Boolean(tagMap[id])
    );
    const resolvedPrimaryId =
      validSeriesTags[0] || (tagMap[tagId] ? tagId : mainCategoryTagId);
    const targetTag = tagMap[resolvedPrimaryId];
    if (targetTag) {
      setSelectedGroupId(resolveTagGroupId(targetTag));
    }
    setMainCategoryTagId(resolvedPrimaryId);

    const nextFacets =
      validSeriesTags.length > 1
        ? validSeriesTags.slice(1)
        : reqSubId && reqSubId !== resolvedPrimaryId
          ? [reqSubId]
          : [];
    const preselectMode: 'AND' | 'OR' =
      validSeriesTags.length > 1 ? 'OR' : nextFacets.length > 0 ? 'AND' : 'OR';

    setSelectedFacetTagIds(nextFacets);
    setScopeMatchMode(preselectMode);
    setPoolCoTagFilterIds([]);
    setProductionTarget(reqTarget || 'MAIN_CATEGORY_VARIETY');
    setTargetSubcategoryId(reqSubId || null);
    setAllowCrossCategory(false);
    setRecipeShortfallNotice(null);
    setActiveRecipe(recipeId);

    // Lock Series target when launched from Master Archive Series Shelf/Drawer
    let resolvedSeriesKey = reqSeriesKey || '';
    let preselectLabel = `#${targetTag?.name || resolvedPrimaryId}`;
    const hasTargetEpOverride =
      typeof reqTargetEpisodeNo === 'number' &&
      Number.isFinite(reqTargetEpisodeNo) &&
      reqTargetEpisodeNo >= 1;

    if (reqSeriesKey) {
      const matched = selectExistingSeries(reqSeriesKey, reqTargetEpisodeNo);
      if (matched) {
        resolvedSeriesKey = matched.seriesKey;
        const activeEpNo = hasTargetEpOverride
          ? Math.floor(reqTargetEpisodeNo)
          : matched.nextEpisodeNo;
        preselectLabel = hasTargetEpOverride
          ? `${matched.fullSeriesTitle} (เติมตอนที่ขาด EP.${activeEpNo})`
          : `${matched.fullSeriesTitle} (EP.${activeEpNo})`;
      } else if (reqSeriesName) {
        resolvedSeriesKey = buildCanonicalSeriesKeyFromName(reqSeriesName);
        switchToNewSeries(reqSeriesName, reqTargetEpisodeNo);
        preselectLabel = `5 อันดับ ${reqSeriesName}`;
      }
    } else if (reqSeriesName) {
      resolvedSeriesKey = buildCanonicalSeriesKeyFromName(reqSeriesName);
      switchToNewSeries(reqSeriesName, reqTargetEpisodeNo);
      preselectLabel = `5 อันดับ ${reqSeriesName}`;
    } else {
      resolvedSeriesKey = buildCanonicalSeriesKeyFromName(
        targetTag?.name || resolvedPrimaryId
      );
      syncDefaultForPrimaryTag(resolvedPrimaryId);
    }

    if (customEpisodeTitle) {
      applyCustomPreselectTitle(customEpisodeTitle);
    }

    const filterTagIds = [resolvedPrimaryId, ...nextFacets];
    const seriesEps = getSeriesOrderedEpisodes(
      episodes,
      resolvedSeriesKey,
      tagMap
    );
    const lookbackExcludedIds = buildSeriesLookbackBlocklist(
      seriesEps,
      seriesLookbackCount
    ).blockedFootageIds;

    if (customFootageIds && customFootageIds.length > 0) {
      const customPicked = customFootageIds
        .map((fid) => computedFootage.find((f) => f.id === fid) || null)
        .filter((f): f is NonNullable<typeof f> => f !== null);

      const fallbackPicked = generateSmartMixByRecipe(
        computedFootage.filter((f) => !customFootageIds.includes(f.id)),
        recipeId,
        filterTagIds,
        false,
        'AND',
        lookbackExcludedIds
      );

      const combinedPicked = [...customPicked, ...fallbackPicked].slice(0, 5);
      setRankings(
        buildRankingsFromPickedFootage(combinedPicked, customFootageIds)
      );
      setActiveBuilderStep(2);
      setPreselectNotice(
        `ส่งช็อตที่เลือกจากไลฟ์สด (${customPicked.length} ฟุต) เข้าช่องจัด 5 อันดับเรียบร้อยแล้ว!`
      );
      clearBuilderPreselectRequest();
      return;
    }

    const autoPicked = generateSmartMixByRecipe(
      computedFootage,
      recipeId,
      filterTagIds,
      false,
      preselectMode,
      lookbackExcludedIds
    );
    setRankings(buildRankingsFromPickedFootage(autoPicked));
    setActiveBuilderStep(2);
    setPreselectNotice(
      `เตรียมวัตถุดิบสำหรับ ${preselectLabel} จัดเรียงช่องอันดับ 1–5 ครบ ${autoPicked.length}/5 อันดับอัตโนมัติแล้ว!`
    );
    clearBuilderPreselectRequest();
  }, [
    builderPreselectRequest,
    tagMap,
    computedFootage,
    episodes,
    seriesLookbackCount,
    mainCategoryTagId,
    clearBuilderPreselectRequest,
    resolveTagGroupId,
    selectExistingSeries,
    switchToNewSeries,
    syncDefaultForPrimaryTag,
    applyCustomPreselectTitle,
    setSelectedGroupId,
    setMainCategoryTagId,
    setSelectedFacetTagIds,
    setScopeMatchMode,
    setPoolCoTagFilterIds,
    setProductionTarget,
    setTargetSubcategoryId,
    setAllowCrossCategory,
    setRecipeShortfallNotice,
    setActiveRecipe,
    setRankings,
    setActiveBuilderStep,
    setPreselectNotice,
  ]);

  return {
    activeGroup,
    activeSubcategory,
    activeCategoryStat,
    scopeSummaryLabel,
    categoryEpisodeScope,
    setCategoryEpisodeScope,
    handleSelectCategory,
    handleSelectExistingSeriesInStep1,
    handleToggleFacetTag,
    handleClearFacetTags,
    handleChangeScopeMatchMode,
    handleSelectGroup,
    handleSelectVarietyMode,
    handleSelectSoloMode,
    handleSelectSubcategory,
    handleToggleEpisodeScope,
  };
}
