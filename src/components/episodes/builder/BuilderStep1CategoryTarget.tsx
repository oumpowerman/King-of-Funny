import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Filter,
  Layers,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Target,
  Wand2,
  X,
} from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { CategoryTag, CategoryTier } from '../../../types/tag.types';
import { BUILDER_TIER_THEME_CONFIGS } from './builderTierThemes';
import {
  BuilderScopeMatchMode,
  BuilderSeriesCatalogItem,
  BuilderSeriesMode,
  BuilderTagClickActionMode,
  LiveCategoryStock,
  TagLiveStockSummary,
  TierSubCategoryGroup,
} from './builder.types';
import { SimilarSeriesSuggestion } from '../../../utils/episodeGuardEngine';
import { BuilderSeriesSelectorBar } from './BuilderSeriesSelectorBar';
import { BuilderTierColumn } from './BuilderTierColumn';

interface BuilderStep1CategoryTargetProps {
  isOpen: boolean;
  onToggle: () => void;
  onNextStep: () => void;
  onAutoFillAndNextStep?: () => void;
  mainCategoryTagId: string;
  activeCategoryStat: CategoryMatrixStat | null;
  liveCategoryStock: LiveCategoryStock;
  tagMap: Record<string, CategoryTag>;
  tagStockMap: Record<string, TagLiveStockSummary>;
  tier1Groups: TierSubCategoryGroup[];
  tier2Groups: TierSubCategoryGroup[];
  tier3Groups: TierSubCategoryGroup[];
  selectedFacetTagIds: string[];
  scopeMatchMode: BuilderScopeMatchMode;
  onChangeScopeMatchMode: (mode: BuilderScopeMatchMode) => void;
  step1SearchQuery: string;
  onChangeStep1SearchQuery: (q: string) => void;
  tagClickMode: BuilderTagClickActionMode;
  onChangeTagClickMode: (mode: BuilderTagClickActionMode) => void;
  onSelectCategory: (
    tagId: string,
    autoFillWithRecipe?: boolean,
    options?: { preserveFacets?: boolean }
  ) => void;
  onToggleFacetTag: (tagId: string) => void;
  onClearFacetTags: () => void;
  onOpenThreeTierManager?: () => void;
  seriesCatalog: BuilderSeriesCatalogItem[];
  seriesMode: BuilderSeriesMode;
  activeExistingSeries: BuilderSeriesCatalogItem | null;
  customSeriesName: string;
  effectiveSeriesName: string;
  autoEpisodeNo: number;
  effectiveEpisodeNo: number;
  isManualEpisodeNo: boolean;
  isDuplicateEpisodeNo: boolean;
  existingSeriesEpisodesCount: number;
  latestSeriesEpisodeNo: number;
  matchingExistingSeriesForNewName: BuilderSeriesCatalogItem | null;
  similarExistingSeriesForNewName?: SimilarSeriesSuggestion[];
  suggestedSeriesForActiveTag: BuilderSeriesCatalogItem[];
  onSelectExistingSeries: (seriesKey: string) => void;
  onSwitchToNewSeries: (initialName?: string) => void;
  onChangeCustomSeriesName: (val: string) => void;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const BuilderStep1CategoryTarget: React.FC<
  BuilderStep1CategoryTargetProps
> = ({
  isOpen,
  onToggle,
  onNextStep,
  onAutoFillAndNextStep,
  mainCategoryTagId,
  activeCategoryStat,
  liveCategoryStock,
  tagMap,
  tagStockMap,
  tier1Groups,
  tier2Groups,
  tier3Groups,
  selectedFacetTagIds,
  scopeMatchMode,
  onChangeScopeMatchMode,
  step1SearchQuery,
  onChangeStep1SearchQuery,
  tagClickMode,
  onChangeTagClickMode,
  onSelectCategory,
  onToggleFacetTag,
  onClearFacetTags,
  seriesCatalog,
  seriesMode,
  activeExistingSeries,
  customSeriesName,
  effectiveSeriesName,
  autoEpisodeNo,
  effectiveEpisodeNo,
  isManualEpisodeNo,
  isDuplicateEpisodeNo,
  existingSeriesEpisodesCount,
  latestSeriesEpisodeNo,
  matchingExistingSeriesForNewName,
  similarExistingSeriesForNewName = [],
  suggestedSeriesForActiveTag,
  onSelectExistingSeries,
  onSwitchToNewSeries,
  onChangeCustomSeriesName,
}) => {
  const [expandedSubKeys, setExpandedSubKeys] = useState<
    Record<string, boolean>
  >({});
  const [cascadeTier, setCascadeTier] = useState<CategoryTier | null>(null);
  const [expandedTierColumn, setExpandedTierColumn] =
    useState<CategoryTier | null>(null);
  const [isAdvancedModeOpen, setIsAdvancedModeOpen] = useState(false);

  const handleToggleTierSubs = (
    tier: CategoryTier,
    groups: TierSubCategoryGroup[]
  ) => {
    const tierKeys = groups.map((g) => `${tier}__${g.subCategory}`);
    const allExpandedInTier =
      tierKeys.length > 0 && tierKeys.every((k) => Boolean(expandedSubKeys[k]));

    setCascadeTier(!allExpandedInTier ? tier : null);

    setExpandedSubKeys((prev) => {
      const next = { ...prev };
      tierKeys.forEach((k) => {
        next[k] = !allExpandedInTier;
      });
      return next;
    });
  };

  const handleToggleSubCategory = (subKey: string) => {
    setCascadeTier(null);
    setExpandedSubKeys((prev) => ({
      ...prev,
      [subKey]: !prev[subKey],
    }));
  };

  const handleToggleExpandColumn = (tier: CategoryTier) => {
    setExpandedTierColumn((prev) => (prev === tier ? null : tier));
  };

  const handleExpandAndOpenSubCategory = (
    tier: CategoryTier,
    subKey: string
  ) => {
    setCascadeTier(null);
    setExpandedTierColumn(tier);
    setExpandedSubKeys((prev) => ({
      ...prev,
      [subKey]: true,
    }));
  };

  const primaryTag = tagMap[mainCategoryTagId] || activeCategoryStat?.tag || null;
  const primaryTier: CategoryTier =
    primaryTag?.tier === 2 || primaryTag?.tier === 3 ? primaryTag.tier : 1;
  const primaryTierTheme = BUILDER_TIER_THEME_CONFIGS[primaryTier];

  const totalScopeUsable =
    liveCategoryStock.totalNew + liveCategoryStock.totalFresh;
  const producibleScopeEpisodes = Math.floor(totalScopeUsable / 5);
  const isSearching = step1SearchQuery.trim().length > 0;

  const handleTagClick = (tagId: string) => {
    if (tagClickMode === 'TOGGLE_FACET') {
      if (tagId === mainCategoryTagId) return;
      onToggleFacetTag(tagId);
    } else {
      onSelectCategory(tagId, false);
    }
  };

  return (
    <motion.section
      layout="position"
      transition={{ duration: 0.28, ease: SLIDE_EASE }}
      className={`ios-glass-panel rounded-2xl border p-3.5 sm:p-4 ${
        isOpen
          ? 'border-indigo-200/90'
          : 'border-white/90 hover:border-indigo-200/80'
      }`}
    >
      {/* Persistent Accordion Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          onClick={!isOpen ? onToggle : undefined}
          className={`flex flex-wrap items-center gap-2 text-xs ${
            !isOpen ? 'cursor-pointer' : ''
          }`}
        >
          <span
            className={`px-2.5 py-1 rounded-lg font-bold ${
              isOpen
                ? 'ios-primary-btn text-white'
                : 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/70'
            }`}
          >
            ขั้นที่ 1
          </span>

          {isOpen ? (
            <h2 className="text-sm font-bold text-slate-900">
              ซีรีส์ &amp; แท็กเป้าหมาย
            </h2>
          ) : (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-wrap items-center gap-1.5"
            >
              {seriesMode === 'EXISTING' && activeExistingSeries && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 mr-1">
                  <span className="truncate max-w-[200px]">
                    {activeExistingSeries.fullSeriesTitle}
                  </span>
                  <span className="font-mono tabular-nums text-indigo-600">
                    EP.{effectiveEpisodeNo}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                </span>
              )}
              {primaryTag && (
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold ${primaryTierTheme.badgeBg} ${primaryTierTheme.badgeTextCls}`}
                >
                  {primaryTierTheme.badgeText}
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-indigo-50/90 text-indigo-800 border border-indigo-200/80 font-bold text-xs">
                <Star className="w-3 h-3 fill-current text-indigo-500" />
                <span>#{primaryTag?.name || 'เลือกแท็กหลัก'}</span>
              </span>

              {selectedFacetTagIds.map((fid) => {
                const fTag = tagMap[fid];
                if (!fTag) return null;
                return (
                  <React.Fragment key={fid}>
                    <span className="text-fuchsia-600 font-mono font-bold text-[11px]">
                      {scopeMatchMode === 'AND' ? '+' : 'หรือ'}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-fuchsia-50/85 text-fuchsia-800 border border-fuchsia-200/80 font-bold text-xs">
                      <span>#{fTag.name}</span>
                    </span>
                  </React.Fragment>
                );
              })}
            </motion.div>
          )}
        </div>

        {/* Header Right: Live Stock Count + Toggle */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
          <div
            className={`rounded-xl px-2.5 py-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono tabular-nums ${
              isOpen
                ? 'bg-white/85 border border-indigo-100/90 shadow-2xs'
                : 'text-[11px] text-slate-500'
            }`}
          >
            <span
              className={`inline-flex items-center gap-1 ${
                isOpen ? 'text-sky-700 font-bold' : ''
              }`}
            >
              <Sparkles className="w-3 h-3 text-sky-500" />
              <span>ใหม่ {liveCategoryStock.remainingNew}</span>
            </span>
            <span className="text-slate-300">·</span>
            <span
              className={`inline-flex items-center gap-1 ${
                isOpen ? 'text-emerald-700 font-bold' : ''
              }`}
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-500" />
              <span>สด {liveCategoryStock.remainingFresh}</span>
            </span>
            {isOpen && (
              <>
                <span className="text-slate-300">·</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-extrabold ${
                    producibleScopeEpisodes > 0
                      ? 'bg-emerald-50/90 text-emerald-700 border border-emerald-200/80'
                      : 'bg-slate-100/80 text-slate-500'
                  }`}
                >
                  {producibleScopeEpisodes} EP
                </span>
              </>
            )}
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onToggle}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-indigo-50/80 text-slate-700 border border-indigo-100/90 font-bold cursor-pointer"
            title={isOpen ? 'ย่อเก็บ' : 'เปลี่ยนหมวด'}
          >
            <span>{isOpen ? 'ย่อเก็บ' : 'เปลี่ยนหมวด'}</span>
            {isOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </motion.button>
        </div>
      </div>

      {/* Animated Slide Up / Down Accordion Body */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="step1-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: SLIDE_EASE }}
            className="overflow-hidden"
          >
            <motion.div
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="pt-3.5 space-y-3"
            >
              {/* Unified Series Smart Combobox */}
              <BuilderSeriesSelectorBar
                variant="step1"
                seriesCatalog={seriesCatalog}
                seriesMode={seriesMode}
                activeExistingSeries={activeExistingSeries}
                customSeriesName={customSeriesName}
                effectiveSeriesName={effectiveSeriesName}
                autoEpisodeNo={autoEpisodeNo}
                effectiveEpisodeNo={effectiveEpisodeNo}
                isManualEpisodeNo={isManualEpisodeNo}
                isDuplicateEpisodeNo={isDuplicateEpisodeNo}
                existingSeriesEpisodesCount={existingSeriesEpisodesCount}
                latestSeriesEpisodeNo={latestSeriesEpisodeNo}
                matchingExistingSeriesForNewName={matchingExistingSeriesForNewName}
                similarExistingSeriesForNewName={similarExistingSeriesForNewName}
                suggestedSeriesForActiveTag={suggestedSeriesForActiveTag}
                onSelectExistingSeries={onSelectExistingSeries}
                onSwitchToNewSeries={onSwitchToNewSeries}
                onChangeCustomSeriesName={onChangeCustomSeriesName}
              />

              {/* Active Scope Summary & Controls */}
              <div className="bg-white/70 border border-indigo-100/85 rounded-2xl p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Left: Active Primary Tag + Combined Facet Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1 mr-0.5">
                      <Target className="w-3.5 h-3.5 text-indigo-500" />
                      <span>เป้าหมาย:</span>
                    </span>

                    {primaryTag && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50/90 border border-indigo-200/90 text-indigo-900 text-xs font-extrabold shadow-2xs">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-extrabold ${primaryTierTheme.badgeBg} ${primaryTierTheme.badgeTextCls}`}
                        >
                          {primaryTierTheme.badgeText}
                        </span>
                        <Star className="w-3 h-3 fill-current text-indigo-500" />
                        <span>#{primaryTag.name}</span>
                      </div>
                    )}

                    {selectedFacetTagIds.map((fid) => {
                      const fTag = tagMap[fid];
                      if (!fTag) return null;
                      const fTier: CategoryTier =
                        fTag.tier === 2 || fTag.tier === 3 ? fTag.tier : 1;
                      const fTheme = BUILDER_TIER_THEME_CONFIGS[fTier];
                      return (
                        <React.Fragment key={fid}>
                          <span className="text-xs font-mono font-extrabold text-fuchsia-600 px-0.5">
                            {scopeMatchMode === 'AND' ? '+' : 'หรือ'}
                          </span>
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-fuchsia-50/85 border border-fuchsia-200/85 text-fuchsia-900 text-xs font-bold">
                            <span
                              className={`px-1 py-0.2 rounded text-[9px] font-mono font-extrabold ${fTheme.badgeBg} ${fTheme.badgeTextCls}`}
                            >
                              T{fTier}
                            </span>
                            <span>#{fTag.name}</span>
                            <button
                              type="button"
                              onClick={() =>
                                onSelectCategory(fid, false, {
                                  preserveFacets: true,
                                })
                              }
                              className="ml-0.5 p-0.5 rounded hover:bg-fuchsia-100 text-fuchsia-600 cursor-pointer"
                              title="ตั้งเป็นแกนหลัก"
                            >
                              <Star className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleFacetTag(fid)}
                              className="p-0.5 rounded hover:bg-rose-100 text-rose-600 cursor-pointer"
                              title="นำแท็กออก"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </React.Fragment>
                      );
                    })}

                    {selectedFacetTagIds.length > 0 && (
                      <button
                        type="button"
                        onClick={onClearFacetTags}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 bg-rose-50/85 hover:bg-rose-100/85 border border-rose-200/80 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>ล้าง ({selectedFacetTagIds.length})</span>
                      </button>
                    )}
                  </div>

                  {/* Right: Single OR/AND Switcher (when >=1 facet) + Click Behavior Drawer Toggle */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {selectedFacetTagIds.length > 0 && (
                      <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-white/85 border border-indigo-100/90">
                        <button
                          type="button"
                          onClick={() => onChangeScopeMatchMode('OR')}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                            scopeMatchMode === 'OR'
                              ? 'bg-fuchsia-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:bg-indigo-50/60'
                          }`}
                          title="มีอย่างน้อย 1 แท็กที่เลือก"
                        >
                          <Layers className="w-3 h-3" />
                          <span>บางแท็ก (OR)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeScopeMatchMode('AND')}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                            scopeMatchMode === 'AND'
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:bg-indigo-50/60'
                          }`}
                          title="มีครบทุกแท็กที่เลือก"
                        >
                          <Filter className="w-3 h-3" />
                          <span>ครบทุกแท็ก (AND)</span>
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsAdvancedModeOpen((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        isAdvancedModeOpen || tagClickMode !== 'SET_PRIMARY'
                          ? 'bg-indigo-50/90 text-indigo-800 border-indigo-200/90'
                          : 'bg-white/85 text-slate-600 border-indigo-100/90 hover:bg-indigo-50/60'
                      }`}
                    >
                      <SlidersHorizontal className="w-3 h-3 text-indigo-500" />
                      <span>โหมดคลิกแท็ก</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${
                          isAdvancedModeOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Collapsible Click Behavior Mode Only (OR/AND removed to prevent duplication) */}
                <AnimatePresence initial={false}>
                  {isAdvancedModeOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-indigo-100/75">
                        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-indigo-50/60 border border-indigo-100/90">
                          <button
                            type="button"
                            onClick={() => onChangeTagClickMode('SET_PRIMARY')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                              tagClickMode === 'SET_PRIMARY'
                                ? 'bg-white text-indigo-800 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            <Star className="w-3 h-3 text-indigo-500" />
                            <span>คลิก = แกนหลัก</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onChangeTagClickMode('TOGGLE_FACET')}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                              tagClickMode === 'TOGGLE_FACET'
                                ? 'bg-fuchsia-50 text-fuchsia-800 border border-fuchsia-200/80 shadow-2xs'
                                : 'text-slate-500 hover:text-slate-800'
                            }`}
                          >
                            <Plus className="w-3 h-3 text-fuchsia-600" />
                            <span>คลิก = ผสมแท็ก</span>
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Search Input Row */}
                <div className="pt-2 border-t border-indigo-100/75">
                  <div className="relative w-full max-w-md">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={step1SearchQuery}
                      onChange={(e) => {
                        setCascadeTier(null);
                        onChangeStep1SearchQuery(e.target.value);
                      }}
                      placeholder="ค้นหาแท็ก..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-white/90 border border-indigo-100/90 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                    />
                    {step1SearchQuery && (
                      <button
                        type="button"
                        onClick={() => {
                          setCascadeTier(null);
                          onChangeStep1SearchQuery('');
                        }}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="ล้างคำค้นหา"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 3 Independent Tier Columns */}
              <div className="flex flex-col lg:flex-row gap-3 items-stretch">
                {(
                  [
                    { tier: 1 as CategoryTier, groups: tier1Groups },
                    { tier: 2 as CategoryTier, groups: tier2Groups },
                    { tier: 3 as CategoryTier, groups: tier3Groups },
                  ] as const
                ).map(({ tier, groups }) => (
                  <BuilderTierColumn
                    key={`builder-step1-tier-${tier}`}
                    tier={tier}
                    groups={groups}
                    expandedSubKeys={expandedSubKeys}
                    isCascadeActive={cascadeTier === tier && !isSearching}
                    isSearching={isSearching}
                    isExpandedColumn={expandedTierColumn === tier}
                    isCompactRail={
                      expandedTierColumn !== null && expandedTierColumn !== tier
                    }
                    mainCategoryTagId={mainCategoryTagId}
                    selectedFacetTagIds={selectedFacetTagIds}
                    tagStockMap={tagStockMap}
                    tagClickMode={tagClickMode}
                    onToggleTierSubs={handleToggleTierSubs}
                    onToggleSubCategory={handleToggleSubCategory}
                    onExpandAndOpenSubCategory={handleExpandAndOpenSubCategory}
                    onToggleExpandColumn={handleToggleExpandColumn}
                    onTagClick={handleTagClick}
                    onToggleFacetTag={onToggleFacetTag}
                    onSelectCategory={onSelectCategory}
                  />
                ))}
              </div>

              {/* Step 1 Action Footer */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {onAutoFillAndNextStep && (
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={onAutoFillAndNextStep}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 hover:bg-indigo-50/90 text-indigo-700 border border-indigo-200/90 text-xs font-bold cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-indigo-500" />
                    <span>สุ่มจัด 5 อันดับ</span>
                  </motion.button>
                )}

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={onNextStep}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl ios-primary-btn text-white text-xs font-bold cursor-pointer"
                >
                  <span>ไปขั้นที่ 2</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
};
