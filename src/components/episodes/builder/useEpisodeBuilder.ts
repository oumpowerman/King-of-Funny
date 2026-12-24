import { useMemo, useState } from 'react';
import { useCMS } from '../../../context/CMSContext';
import { isStagingTagId } from '../../../services/seedData';
import {
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { DEFAULT_TIER_SUBCATEGORIES } from '../../../types/tag.types';
import { generateNextId } from '../../../utils/fileNameGenerator';
import {
  BuilderStepNumber,
  DEFAULT_RANKINGS_1_TO_5,
} from './builder.types';
import { useBuilderSeriesTarget } from './useBuilderSeriesTarget';
import { useBuilderStep1CategoryAndPreselect } from './useBuilderStep1CategoryAndPreselect';
import { useBuilderStep2RankingsAndPool } from './useBuilderStep2RankingsAndPool';
import { useBuilderStep3SaveAndMetadata } from './useBuilderStep3SaveAndMetadata';
import { useBuilderThreeTierScope } from './useBuilderThreeTierScope';

export function useEpisodeBuilder() {
  const {
    categoryGroups,
    categoryGroupMap,
    tags,
    tagMap,
    categoryMatrix,
    computedFootage,
    computedFootageMap,
    episodes,
    settings,
    updateSettings,
    saveEpisode,
    setActiveTab,
    setIsStatusRuleModalOpen,
    setIsThreeTierManagerOpen,
    builderPreselectRequest,
    clearBuilderPreselectRequest,
  } = useCMS();

  const nextEpisodeId = generateNextId(
    'EP',
    episodes.map((e) => e.id)
  );

  // Determine initial primary tag (prefer highest-stock real tag)
  const initialDefaultTagId = useMemo(() => {
    const nonStaging = categoryMatrix
      .filter((c) => !isStagingTagId(c.tag.id))
      .sort((a, b) => b.usableCount - a.usableCount);
    return (
      nonStaging[0]?.tag.id ||
      tags.find((t) => !isStagingTagId(t.id))?.id ||
      'TAG-0004'
    );
  }, [categoryMatrix, tags]);

  // Step 1: Primary Tag & Legacy Group Compatibility State
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    categoryGroups[0]?.id || 'GRP-PERSON'
  );
  const [mainCategoryTagId, setMainCategoryTagId] =
    useState<string>(initialDefaultTagId);
  const [productionTarget, setProductionTarget] =
    useState<EpisodeProductionTarget>('MAIN_CATEGORY_VARIETY');
  const [targetSubcategoryId, setTargetSubcategoryId] = useState<string | null>(
    null
  );
  const [categoryEpisodeScope, setCategoryEpisodeScope] = useState<
    'MAIN_CATEGORY' | 'SUBCATEGORY'
  >('MAIN_CATEGORY');

  // Active Progressive Accordion Step (1 | 2 | 3)
  const [activeBuilderStep, setActiveBuilderStep] =
    useState<BuilderStepNumber>(1);
  const [preselectNotice, setPreselectNotice] = useState<string | null>(null);

  // Rankings 1..5 State (shared across Step 1 preselect, Step 2 workspace, and Step 3 save)
  const [rankings, setRankings] = useState<EpisodeRankingSlot[]>(
    DEFAULT_RANKINGS_1_TO_5
  );

  const selectedFootageIds = useMemo(
    () =>
      rankings
        .map((r) => r.footageId)
        .filter(
          (id): id is string => id !== null && Boolean(computedFootageMap[id])
        ),
    [rankings, computedFootageMap]
  );

  const selectedFootageObjects = useMemo(
    () =>
      rankings.map((r) =>
        r.footageId ? computedFootageMap[r.footageId] || null : null
      ),
    [rankings, computedFootageMap]
  );

  // 3-Tier Independent Scope & Stock Hook
  const {
    resolveTagGroupId,
    tagStockMap,
    tier1Groups,
    tier2Groups,
    tier3Groups,
    selectedFacetTagIds,
    setSelectedFacetTagIds,
    scopeMatchMode,
    setScopeMatchMode,
    step1SearchQuery,
    setStep1SearchQuery,
    tagClickMode,
    setTagClickMode,
    activeScopeTagIds,
    scopedFootages,
    liveCategoryStock,
    currentSubcategories,
    sortedCategories,
    groupStockStats,
    categoriesInSelectedGroup,
  } = useBuilderThreeTierScope({
    categoryGroups,
    categoryGroupMap,
    tags,
    tagMap,
    categoryMatrix,
    computedFootage,
    selectedFootageIds,
    tierSubCategories: settings.tierSubCategories || DEFAULT_TIER_SUBCATEGORIES,
    mainCategoryTagId,
    selectedGroupId,
  });

  // Unified Series Target & max(EP)+1 Auto-Runner Hook
  const {
    seriesCatalog,
    seriesMode,
    activeExistingSeries,
    customSeriesName,
    effectiveSeriesName,
    effectiveSeriesKey,
    effectiveSeriesTitle,
    autoEpisodeNo,
    effectiveEpisodeNo,
    isManualEpisodeNo,
    isDuplicateEpisodeNo,
    identityDuplicate,
    existingSeriesEpisodesCount,
    latestSeriesEpisodeNo,
    title,
    isTitleManuallyEdited,
    standardizedTitlePreview,
    matchingExistingSeriesForNewName,
    similarExistingSeriesForNewName,
    suggestedSeriesForActiveTag,
    selectExistingSeries,
    switchToNewSeries,
    updateCustomSeriesName,
    setEpisodeNo,
    resetAutoEpisodeNo,
    handleUserChangeTitle,
    applyCustomPreselectTitle,
    resetTitleToStandard,
    syncDefaultForPrimaryTag,
    prepareNextEpisodeAfterSave,
  } = useBuilderSeriesTarget({
    episodes,
    tags,
    tagMap,
    customSeriesTagMap: settings.seriesToTagIdsMap,
    mainCategoryTagId,
  });

  // Step 2 Sub-Hook: Rankings 1..5, Smart Mix Recipes, Collision Guard & Candidate Pool
  const step2 = useBuilderStep2RankingsAndPool({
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
  });

  // Step 1 Sub-Hook: Category Selection, 3-Tier Facets, Series Binding & Cross-View Preselect
  const step1 = useBuilderStep1CategoryAndPreselect({
    categoryGroups,
    categoryGroupMap,
    tagMap,
    categoryMatrix,
    computedFootage,
    episodes,
    seriesLookbackCount: step2.seriesLookbackCount,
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
    activeRecipe: step2.activeRecipe,
    setActiveRecipe: step2.setActiveRecipe,
    applyRecipeForCategory: step2.applyRecipeForCategory,
    setRankings,
    setActiveBuilderStep,
    setPoolCoTagFilterIds: step2.setPoolCoTagFilterIds,
    setAllowCrossCategory: step2.setAllowCrossCategory,
    setRecipeShortfallNotice: step2.setRecipeShortfallNotice,
    setPickerPage: step2.setPickerPage,
    setPreselectNotice,
    selectExistingSeries,
    switchToNewSeries,
    syncDefaultForPrimaryTag,
    applyCustomPreselectTitle,
    builderPreselectRequest,
    clearBuilderPreselectRequest,
  });

  // Step 3 Sub-Hook: Publish Metadata, Master Video Links, 100% Duplicate Guard & Episode Save
  const step3 = useBuilderStep3SaveAndMetadata({
    nextEpisodeId,
    title,
    isTitleManuallyEdited,
    setTitle: handleUserChangeTitle,
    setEpisodeNo,
    selectedGroupId,
    mainCategoryTagId,
    effectiveEpisodeNo,
    categoryEpisodeScope,
    effectiveSeriesKey,
    effectiveSeriesName,
    effectiveSeriesTitle,
    productionTarget,
    targetSubcategoryId,
    rankings,
    selectedFootageIds,
    missingSelectedSlots: step2.missingSelectedSlots,
    computedFootageMap,
    validationReport: step2.validationReport,
    identityDuplicate,
    lookbackViolations: step2.lookbackViolations,
    activeRecipe: step2.activeRecipe,
    saveEpisode,
    selectExistingSeries,
    prepareNextEpisodeAfterSave,
    clearAllSlots: step2.clearAllSlots,
    setActiveBuilderStep,
    applyRecipeForCategory: step2.applyRecipeForCategory,
    setPreselectNotice,
  });

  return {
    categoryGroups,
    categoryGroupMap,
    tagMap,
    computedFootage,
    computedFootageMap,
    settings,
    setActiveTab,
    setIsStatusRuleModalOpen,
    setIsThreeTierManagerOpen,

    nextEpisodeId,
    activeBuilderStep,
    setActiveBuilderStep,
    preselectNotice,
    setPreselectNotice,
    savedBannerMessage: step3.savedBannerMessage,

    // Step 1: 3-Tier Independent Scope & Actions
    tagStockMap,
    tier1Groups,
    tier2Groups,
    tier3Groups,
    selectedFacetTagIds,
    scopeMatchMode,
    setScopeMatchMode: step1.handleChangeScopeMatchMode,
    scopeSummaryLabel: step1.scopeSummaryLabel,
    step1SearchQuery,
    setStep1SearchQuery,
    tagClickMode,
    setTagClickMode,
    activeScopeTagIds,
    handleToggleFacetTag: step1.handleToggleFacetTag,
    handleClearFacetTags: step1.handleClearFacetTags,
    recipeShortfallNotice: step2.recipeShortfallNotice,
    setRecipeShortfallNotice: step2.setRecipeShortfallNotice,
    handleSwitchToOrAndRefill: step2.handleSwitchToOrAndRefill,
    handleEnableCrossCategoryAndRefill:
      step2.handleEnableCrossCategoryAndRefill,

    groupStockStats,
    selectedGroupId,
    activeGroup: step1.activeGroup,
    categoriesInSelectedGroup,
    sortedCategories,
    mainCategoryTagId,
    productionTarget,
    targetSubcategoryId,
    activeSubcategory: step1.activeSubcategory,
    currentSubcategories,
    activeCategoryStat: step1.activeCategoryStat,
    liveCategoryStock,
    handleSelectGroup: step1.handleSelectGroup,
    handleSelectCategory: step1.handleSelectCategory,
    handleSelectVarietyMode: step1.handleSelectVarietyMode,
    handleSelectSoloMode: step1.handleSelectSoloMode,
    handleSelectSubcategory: step1.handleSelectSubcategory,

    activeRecipe: step2.activeRecipe,
    appliedRecipeHighlight: step2.appliedRecipeHighlight,
    selectedFootageObjects: step2.selectedFootageObjects,
    applyRecipeForCategory: step2.applyRecipeForCategory,

    seriesLookbackCount: step2.seriesLookbackCount,
    setSeriesLookbackCount: step2.setSeriesLookbackCount,
    showLookbackBlockedInPool: step2.showLookbackBlockedInPool,
    setShowLookbackBlockedInPool: step2.setShowLookbackBlockedInPool,
    hiddenLookbackCount: step2.hiddenLookbackCount,
    seriesBlockedEpisodeMap: step2.seriesBlockedEpisodeMap,
    seriesEpisodesCount: step2.seriesEpisodesCount,
    checkedLookbackEpisodesCount: step2.checkedLookbackEpisodesCount,

    isCustomMixOpen: step2.isCustomMixOpen,
    setIsCustomMixOpen: step2.setIsCustomMixOpen,
    customSlotRules: step2.customSlotRules,
    lockedRanksMap: step2.lockedRanksMap,
    activeCustomPresetId: step2.activeCustomPresetId,
    savedMixPresets: step2.savedMixPresets,
    handleToggleSlotLock: step2.handleToggleSlotLock,
    handleUpdateSlotRule: step2.handleUpdateSlotRule,
    handleApplyRuleToAllSlots: step2.handleApplyRuleToAllSlots,
    handleApplyCustomSlotMix: step2.handleApplyCustomSlotMix,
    handleSaveCustomMixPreset: step2.handleSaveCustomMixPreset,
    handleApplyBuiltInMixPreset: step2.handleApplyBuiltInMixPreset,
    handleApplySavedMixPreset: step2.handleApplySavedMixPreset,
    handleDeleteSavedMixPreset: step2.handleDeleteSavedMixPreset,

    duplicateSubcategories: step2.duplicateSubcategories,
    validationReport: step2.validationReport,
    lookbackViolations: step2.lookbackViolations,
    missingSelectedSlots: step2.missingSelectedSlots,
    clearMissingSelectedSlots: step2.clearMissingSelectedSlots,
    duplicateConfirmModalOpen: step3.duplicateConfirmModalOpen,
    setDuplicateConfirmModalOpen: step3.setDuplicateConfirmModalOpen,

    rankings: step2.rankings,
    selectedFootageIds: step2.selectedFootageIds,
    activeSlotRank: step2.activeSlotRank,
    setActiveSlotRank: step2.setActiveSlotRank,
    assignFootageToRank: step2.assignFootageToRank,
    handleDropItemOnSlot: step2.handleDropItemOnSlot,
    handleMoveSlotByIndex: step2.handleMoveSlotByIndex,
    clearSlotByRank: step2.clearSlotByRank,
    clearAllSlots: step2.clearAllSlots,
    updateSlotScript: step2.updateSlotScript,
    updateSlotRankFields: step2.updateSlotRankFields,
    footageToAssignedRankMap: step2.footageToAssignedRankMap,
    allowCrossCategory: step2.allowCrossCategory,
    setAllowCrossCategory: step2.setAllowCrossCategory,
    poolFilterGroupId: step2.poolFilterGroupId,
    setPoolFilterGroupId: step2.setPoolFilterGroupId,
    poolCoTagFilterIds: step2.poolCoTagFilterIds,
    poolCoTagMatchMode: step2.poolCoTagMatchMode,
    setPoolCoTagMatchMode: step2.setPoolCoTagMatchMode,
    handleTogglePoolCoTag: step2.handleTogglePoolCoTag,
    handleClearPoolCoTags: step2.handleClearPoolCoTags,
    poolQuickFilter: step2.poolQuickFilter,
    setPoolQuickFilter: step2.setPoolQuickFilter,
    pickerSearch: step2.pickerSearch,
    setPickerSearch: step2.setPickerSearch,
    pickerSortBy: step2.pickerSortBy,
    setPickerSortBy: step2.setPickerSortBy,
    pickerPage: step2.pickerPage,
    setPickerPage: step2.setPickerPage,
    pickerPageSize: step2.pickerPageSize,
    setPickerPageSize: step2.setPickerPageSize,
    pickerCandidates: step2.pickerCandidates,
    poolTabCounts: step2.poolTabCounts,
    poolCoTagChips: step2.poolCoTagChips,
    coTagAllCount: step2.coTagAllCount,
    paginatedPickerCandidates: step2.paginatedPickerCandidates,

    // Series Target & Auto-EP State & Actions
    seriesCatalog,
    seriesMode,
    activeExistingSeries,
    customSeriesName,
    effectiveSeriesName,
    effectiveSeriesTitle,
    autoEpisodeNo,
    effectiveEpisodeNo,
    isManualEpisodeNo,
    isDuplicateEpisodeNo,
    identityDuplicate,
    existingSeriesEpisodesCount,
    latestSeriesEpisodeNo,
    isTitleManuallyEdited,
    standardizedTitlePreview,
    matchingExistingSeriesForNewName,
    similarExistingSeriesForNewName,
    suggestedSeriesForActiveTag,
    handleSelectExistingSeriesInStep1: step1.handleSelectExistingSeriesInStep1,
    handleSelectExistingSeriesInStep3: step3.handleSelectExistingSeriesInStep3,
    switchToNewSeries,
    updateCustomSeriesName,
    setEpisodeNo,
    resetAutoEpisodeNo,
    resetTitleToStandard,

    title,
    setTitle: handleUserChangeTitle,
    publishDate: step3.publishDate,
    setPublishDate: step3.setPublishDate,
    publishSlot: step3.publishSlot,
    setPublishSlot: step3.setPublishSlot,
    isOptionalMasterOpen: step3.isOptionalMasterOpen,
    setIsOptionalMasterOpen: step3.setIsOptionalMasterOpen,
    masterDriveUrl: step3.masterDriveUrl,
    setMasterDriveUrl: step3.setMasterDriveUrl,
    youtubeUrl: step3.youtubeUrl,
    setYoutubeUrl: step3.setYoutubeUrl,
    facebookUrl: step3.facebookUrl,
    setFacebookUrl: step3.setFacebookUrl,
    tiktokUrl: step3.tiktokUrl,
    setTiktokUrl: step3.setTiktokUrl,
    instagramUrl: step3.instagramUrl,
    setInstagramUrl: step3.setInstagramUrl,
    introMascotScript: step3.introMascotScript,
    setIntroMascotScript: step3.setIntroMascotScript,
    outroMascotScript: step3.outroMascotScript,
    setOutroMascotScript: step3.setOutroMascotScript,
    previewMasterFileName: step3.previewMasterFileName,
    serverSaveFeedback: step3.serverSaveFeedback,
    clearServerSaveFeedback: step3.clearServerSaveFeedback,
    handleApplySuggestedNextEpisodeNo: step3.handleApplySuggestedNextEpisodeNo,
    isSavingEpisode: step3.isSavingEpisode,
    handleSaveEpisode: step3.handleSaveEpisode,
    performActualSave: step3.performActualSave,

    categoryEpisodeNo: effectiveEpisodeNo,
    existingCategoryEpisodesCount: existingSeriesEpisodesCount,
    categoryEpisodeScope: step1.categoryEpisodeScope,
    setCategoryEpisodeScope: step1.setCategoryEpisodeScope,
    handleToggleEpisodeScope: step1.handleToggleEpisodeScope,
    newlyCreatedEpisode: step3.newlyCreatedEpisode,
    setNewlyCreatedEpisode: step3.setNewlyCreatedEpisode,
    handleContinueNextEpisodeInCategory:
      step3.handleContinueNextEpisodeInCategory,
  };
}
