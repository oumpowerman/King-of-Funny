import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Maximize2,
  Minimize2,
  Star,
} from 'lucide-react';
import { CategoryTier } from '../../../types/tag.types';
import { BUILDER_TIER_THEME_CONFIGS } from './builderTierThemes';
import {
  BuilderTagClickActionMode,
  TagLiveStockSummary,
  TierSubCategoryGroup,
} from './builder.types';
import { BuilderTierSubCategoryAccordion } from './BuilderTierSubCategoryAccordion';

interface BuilderTierColumnProps {
  tier: CategoryTier;
  groups: TierSubCategoryGroup[];
  expandedSubKeys: Record<string, boolean>;
  isCascadeActive: boolean;
  isSearching: boolean;
  isExpandedColumn: boolean;
  isCompactRail: boolean;
  mainCategoryTagId: string;
  selectedFacetTagIds: string[];
  tagStockMap: Record<string, TagLiveStockSummary>;
  tagClickMode: BuilderTagClickActionMode;
  onToggleTierSubs: (tier: CategoryTier, groups: TierSubCategoryGroup[]) => void;
  onToggleSubCategory: (subKey: string) => void;
  onExpandAndOpenSubCategory: (tier: CategoryTier, subKey: string) => void;
  onToggleExpandColumn: (tier: CategoryTier) => void;
  onTagClick: (tagId: string) => void;
  onToggleFacetTag: (tagId: string) => void;
  onSelectCategory: (
    tagId: string,
    autoFillWithRecipe?: boolean,
    options?: { preserveFacets?: boolean }
  ) => void;
}

export const BuilderTierColumn: React.FC<BuilderTierColumnProps> = ({
  tier,
  groups,
  expandedSubKeys,
  isCascadeActive,
  isSearching,
  isExpandedColumn,
  isCompactRail,
  mainCategoryTagId,
  selectedFacetTagIds,
  tagStockMap,
  tagClickMode,
  onToggleTierSubs,
  onToggleSubCategory,
  onExpandAndOpenSubCategory,
  onToggleExpandColumn,
  onTagClick,
  onToggleFacetTag,
  onSelectCategory,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const theme = BUILDER_TIER_THEME_CONFIGS[tier];
  const totalInTier = groups.reduce((acc, g) => acc + g.tags.length, 0);
  const tierKeys = groups.map((g) => `${tier}__${g.subCategory}`);
  const isTierAllExpanded =
    tierKeys.length > 0 && tierKeys.every((k) => Boolean(expandedSubKeys[k]));

  // CSS handles horizontal flex-grow smoothly on lg+ without FLIP text distortion
  const columnFlexCls = isExpandedColumn
    ? 'w-full lg:flex-[3.2_1_0%] lg:min-w-0'
    : isCompactRail
    ? 'w-full lg:flex-[0.75_1_0%] lg:min-w-[172px]'
    : 'w-full lg:flex-[1_1_0%] lg:min-w-0';

  const flexTransitionCls = prefersReducedMotion
    ? ''
    : 'lg:transition-[flex-grow,min-width] lg:duration-300 lg:ease-[cubic-bezier(0.22,1,0.36,1)]';

  return (
    <div
      className={`flex flex-col rounded-2xl border ios-glass-card overflow-hidden ${
        isExpandedColumn ? 'border-indigo-300/90 ring-1 ring-indigo-200/70' : 'border-white/90'
      } ${columnFlexCls} ${flexTransitionCls}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isCompactRail ? (
          <motion.div
            key={`tier-rail-${tier}`}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.16, ease: 'easeOut' }}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Compact Rail Header */}
            <div
              className={`px-2.5 py-2 border-b ${theme.headerBorder} ${theme.headerBg} flex items-center justify-between gap-1.5`}
            >
              <div className="min-w-0 flex items-center gap-1.5 flex-1">
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold whitespace-nowrap shrink-0 ${theme.badgeBg} ${theme.badgeTextCls}`}
                >
                  T{tier}
                </span>
                <span
                  className={`text-[11px] font-extrabold ${theme.accentText} truncate min-w-0`}
                >
                  {theme.title}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onToggleExpandColumn(tier)}
                className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-white/90 hover:bg-white text-slate-700 border border-indigo-100/90 transition-colors cursor-pointer shrink-0 text-[10px] font-bold"
                title={`ขยายคอลัมน์ ${theme.badgeText}`}
              >
                <Maximize2 className="w-3 h-3 shrink-0" />
                <span className="lg:hidden">ขยาย</span>
              </button>
            </div>

            {/* Compact Rail Body: Quick Sub-category Shortcuts */}
            <div className="p-2 space-y-1.5 max-h-44 lg:max-h-80 overflow-y-auto scrollbar-thin bg-slate-50/45 flex-1">
              {groups.length === 0 ? (
                <div className="py-4 text-center text-[11px] text-slate-400">
                  ไม่พบแท็ก
                </div>
              ) : (
                groups.map(({ subCategory, tags: subTags }) => {
                  const subKey = `${tier}__${subCategory}`;
                  const hasPrimaryInSub = subTags.some(
                    (t) => t.id === mainCategoryTagId
                  );
                  const facetCountInSub = subTags.filter((t) =>
                    selectedFacetTagIds.includes(t.id)
                  ).length;

                  return (
                    <button
                      key={subKey}
                      type="button"
                      onClick={() => onExpandAndOpenSubCategory(tier, subKey)}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-1.5 ${
                        hasPrimaryInSub
                          ? 'bg-indigo-50/90 border-indigo-300/80 hover:bg-indigo-100/70'
                          : facetCountInSub > 0
                          ? 'bg-fuchsia-50/85 border-fuchsia-200/90 hover:bg-fuchsia-100/70'
                          : 'bg-white/85 border-indigo-100/80 hover:border-indigo-300/80'
                      }`}
                      title={`ขยาย ${theme.badgeText} และเปิดหมวด "${subCategory}"`}
                    >
                      <div className="min-w-0 flex items-center gap-1 flex-1">
                        {hasPrimaryInSub && (
                          <Star className="w-2.5 h-2.5 fill-current text-indigo-600 shrink-0" />
                        )}
                        {!hasPrimaryInSub && facetCountInSub > 0 && (
                          <Check className="w-2.5 h-2.5 text-fuchsia-600 shrink-0" />
                        )}
                        <span className="text-[11px] font-bold text-slate-800 truncate">
                          {subCategory}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-indigo-50/60 text-slate-600 border border-indigo-100/80 tabular-nums shrink-0">
                        {subTags.length}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`tier-full-${tier}`}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' }}
            className="flex flex-col flex-1 min-h-0"
          >
            {/* Full / Expanded Tier Column Header */}
            <div
              className={`px-3 sm:px-3.5 py-2 sm:py-2.5 border-b ${theme.headerBorder} ${theme.headerBg} flex items-center justify-between gap-1.5 sm:gap-2`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold whitespace-nowrap shrink-0 ${theme.badgeBg} ${theme.badgeTextCls}`}
                  >
                    <span className="md:hidden">T{tier}</span>
                    <span className="hidden md:inline">{theme.badgeText}</span>
                  </span>
                  <span
                    className={`text-xs font-extrabold ${theme.accentText} truncate min-w-0`}
                  >
                    {theme.title}
                  </span>
                </div>
                <p className="hidden md:block text-[10px] text-slate-500 truncate mt-0.5">
                  {theme.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                {groups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onToggleTierSubs(tier, groups)}
                    className="text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded-lg bg-white/90 hover:bg-white text-slate-700 border border-indigo-100/90 transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0 whitespace-nowrap"
                    title={
                      isTierAllExpanded
                        ? `พับหมวดย่อยทั้งหมดใน ${theme.badgeText}`
                        : `กางหมวดย่อยทั้งหมดใน ${theme.badgeText}`
                    }
                  >
                    {isTierAllExpanded ? (
                      <>
                        <ChevronsDownUp className="w-3 h-3 shrink-0" />
                        <span className="hidden md:inline">พับ</span>
                      </>
                    ) : (
                      <>
                        <ChevronsUpDown className="w-3 h-3 shrink-0" />
                        <span className="hidden md:inline">กาง</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleExpandColumn(tier)}
                  className={`hidden lg:inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-lg border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    isExpandedColumn
                      ? 'bg-indigo-600 text-white border-indigo-600 hover:bg-indigo-700'
                      : 'bg-white/90 hover:bg-white text-slate-700 border-indigo-100/90'
                  }`}
                  title={
                    isExpandedColumn
                      ? `ย่อคอลัมน์ ${theme.badgeText} กลับเป็น 3 คอลัมน์`
                      : `ขยายความกว้างคอลัมน์ ${theme.badgeText}`
                  }
                >
                  {isExpandedColumn ? (
                    <>
                      <Minimize2 className="w-3 h-3 shrink-0" />
                      <span>ย่อ</span>
                    </>
                  ) : (
                    <Maximize2 className="w-3 h-3 shrink-0" />
                  )}
                </button>

                <span className="text-[10px] font-mono font-bold px-1.5 sm:px-2 py-0.5 rounded-lg bg-white/90 text-slate-600 border border-indigo-100/80 tabular-nums shrink-0">
                  {totalInTier}
                </span>
              </div>
            </div>

            {/* Collapsible Sub-Category Frames Body */}
            <div className="p-2.5 space-y-2 max-h-80 overflow-y-auto scrollbar-thin bg-slate-50/45 flex-1">
              {groups.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  ไม่พบแท็กในชั้นนี้ตามคำค้นหา
                </div>
              ) : (
                groups.map(({ subCategory, tags: subTags }, groupIdx) => {
                  const subKey = `${tier}__${subCategory}`;
                  const isCollapsed =
                    !isSearching && !Boolean(expandedSubKeys[subKey]);

                  return (
                    <BuilderTierSubCategoryAccordion
                      key={subKey}
                      tier={tier}
                      theme={theme}
                      subCategory={subCategory}
                      subTags={subTags}
                      isCollapsed={isCollapsed}
                      cascadeIndex={groupIdx}
                      isCascadeActive={isCascadeActive}
                      isExpandedColumn={isExpandedColumn}
                      mainCategoryTagId={mainCategoryTagId}
                      selectedFacetTagIds={selectedFacetTagIds}
                      tagStockMap={tagStockMap}
                      tagClickMode={tagClickMode}
                      onToggleSubCategory={onToggleSubCategory}
                      onTagClick={onTagClick}
                      onToggleFacetTag={onToggleFacetTag}
                      onSelectCategory={onSelectCategory}
                    />
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
