import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Plus, Star, X } from 'lucide-react';
import {
  CategoryTag,
  CategoryTier,
  DEFAULT_UNCLASSIFIED_SUBCATEGORY,
} from '../../../types/tag.types';
import { TierThemeConfig } from '../../tags/three-tier/IndependentTierColumn';
import { getEntityIcon } from '../../ui/TagPill';
import {
  BuilderTagClickActionMode,
  TagLiveStockSummary,
} from './builder.types';

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface BuilderTierSubCategoryAccordionProps {
  tier: CategoryTier;
  theme: TierThemeConfig;
  subCategory: string;
  subTags: CategoryTag[];
  isCollapsed: boolean;
  cascadeIndex: number;
  isCascadeActive: boolean;
  isExpandedColumn: boolean;
  mainCategoryTagId: string;
  selectedFacetTagIds: string[];
  tagStockMap: Record<string, TagLiveStockSummary>;
  tagClickMode: BuilderTagClickActionMode;
  onToggleSubCategory: (subKey: string) => void;
  onTagClick: (tagId: string) => void;
  onToggleFacetTag: (tagId: string) => void;
  onSelectCategory: (
    tagId: string,
    autoFillWithRecipe?: boolean,
    options?: { preserveFacets?: boolean }
  ) => void;
}

export const BuilderTierSubCategoryAccordion: React.FC<
  BuilderTierSubCategoryAccordionProps
> = ({
  tier,
  theme,
  subCategory,
  subTags,
  isCollapsed,
  cascadeIndex,
  isCascadeActive,
  isExpandedColumn,
  mainCategoryTagId,
  selectedFacetTagIds,
  tagStockMap,
  tagClickMode,
  onToggleSubCategory,
  onTagClick,
  onToggleFacetTag,
  onSelectCategory,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const subKey = `${tier}__${subCategory}`;
  const isUnclassified = subCategory === DEFAULT_UNCLASSIFIED_SUBCATEGORY;

  const hasPrimaryInSub = subTags.some((t) => t.id === mainCategoryTagId);
  const facetCountInSub = subTags.filter((t) =>
    selectedFacetTagIds.includes(t.id)
  ).length;

  // Cascade delay applies strictly on open when triggered via Tier header "กางทั้งหมด"
  const enterDelay =
    !prefersReducedMotion && isCascadeActive
      ? Math.min(cascadeIndex * 0.04, 0.24)
      : 0;

  return (
    <div
      className={`rounded-xl border overflow-hidden ${
        isUnclassified
          ? 'bg-amber-50/55 border-amber-200/80'
          : 'bg-white/80 border-indigo-100/80'
      }`}
    >
      <button
        type="button"
        onClick={() => onToggleSubCategory(subKey)}
        aria-expanded={!isCollapsed}
        className={`w-full px-2.5 py-1.5 border-b flex items-center justify-between gap-1.5 text-left cursor-pointer transition-colors ${
          isCollapsed ? 'border-b-transparent' : ''
        } ${
          isUnclassified
            ? 'bg-amber-50/90 border-amber-200/80 hover:bg-amber-100/70'
            : `${theme.subHeaderBg} ${theme.subHeaderBorder} hover:brightness-98`
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <motion.span
            initial={false}
            animate={{ rotate: isCollapsed ? -90 : 0 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.24,
              ease: SMOOTH_EASE,
              delay: isCollapsed ? 0 : enterDelay,
            }}
            className="inline-flex items-center justify-center text-slate-500 shrink-0"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </motion.span>

          <span className="text-[11px] font-extrabold text-slate-800 truncate">
            {subCategory}
          </span>

          {hasPrimaryInSub && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-indigo-600 text-white text-[9px] font-extrabold shrink-0">
              <Star className="w-2.5 h-2.5 fill-current" />
              <span>แกนหลัก</span>
            </span>
          )}
          {facetCountInSub > 0 && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-fuchsia-600 text-white text-[9px] font-extrabold shrink-0">
              <Check className="w-2.5 h-2.5" />
              <span>ผสม {facetCountInSub}</span>
            </span>
          )}
        </div>

        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full bg-white/90 text-slate-600 border border-indigo-100/80 tabular-nums shrink-0">
          {subTags.length}
        </span>
      </button>

      <AnimatePresence initial={false}>
        {!isCollapsed && (
          <motion.div
            key={`${subKey}-accordion-body`}
            variants={{
              collapsed: prefersReducedMotion
                ? {
                    opacity: 0,
                    transition: { duration: 0.08 },
                  }
                : {
                    height: 0,
                    opacity: 0,
                    transition: {
                      height: { duration: 0.22, ease: SMOOTH_EASE, delay: 0 },
                      opacity: { duration: 0.14, ease: 'easeOut', delay: 0 },
                    },
                  },
              expanded: prefersReducedMotion
                ? {
                    opacity: 1,
                    transition: { duration: 0.12, delay: enterDelay },
                  }
                : {
                    height: 'auto',
                    opacity: 1,
                    transition: {
                      height: {
                        duration: 0.28,
                        ease: SMOOTH_EASE,
                        delay: enterDelay,
                      },
                      opacity: {
                        duration: 0.22,
                        ease: 'easeOut',
                        delay: enterDelay + 0.02,
                      },
                    },
                  },
            }}
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            className="overflow-hidden"
          >
            <motion.div
              variants={{
                collapsed: prefersReducedMotion
                  ? { opacity: 0 }
                  : {
                      y: -5,
                      opacity: 0,
                      transition: { duration: 0.14, ease: 'easeOut' },
                    },
                expanded: prefersReducedMotion
                  ? { opacity: 1 }
                  : {
                      y: 0,
                      opacity: 1,
                      transition: {
                        duration: 0.24,
                        ease: SMOOTH_EASE,
                        delay: enterDelay + 0.02,
                      },
                    },
              }}
              className="p-2"
            >
              {subTags.length === 0 ? (
                <p className="text-[11px] text-slate-400 italic text-center py-1.5">
                  ยังไม่มีแท็กในหมวดย่อยนี้
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {subTags.map((tag) => {
                    const isPrimary = tag.id === mainCategoryTagId;
                    const isFacet = selectedFacetTagIds.includes(tag.id);
                    const stock = tagStockMap[tag.id] || {
                      total: 0,
                      usable: 0,
                      newCount: 0,
                      freshCount: 0,
                      producibleEpisodes: 0,
                    };

                    return (
                      <div
                        key={tag.id}
                        className={`group inline-flex items-stretch rounded-xl border transition-colors overflow-hidden ${
                          isPrimary
                            ? 'bg-indigo-50/95 border-indigo-500 ring-2 ring-indigo-200/70 shadow-2xs'
                            : isFacet
                            ? 'bg-fuchsia-50/90 border-fuchsia-400 ring-1 ring-fuchsia-200/70 shadow-2xs'
                            : 'bg-white/85 border-indigo-100/90 hover:bg-white hover:border-indigo-300/90'
                        }`}
                      >
                        {/* Main Tag Click Button */}
                        <button
                          type="button"
                          onClick={() => onTagClick(tag.id)}
                          className="px-2.5 py-1.5 text-left flex items-center gap-1.5 cursor-pointer min-w-0"
                          title={`#${tag.name} — พร้อมใช้ ${stock.usable} (ใหม่ ${stock.newCount} · สด ${stock.freshCount}) / ทั้งหมด ${stock.total} ฟุต (${stock.producibleEpisodes} EP)`}
                        >
                          {isPrimary ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[9px] font-extrabold shrink-0">
                              <Star className="w-2.5 h-2.5 fill-current" />
                              <span>หลัก</span>
                            </span>
                          ) : isFacet ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-fuchsia-600 text-white text-[9px] font-extrabold shrink-0">
                              <Check className="w-2.5 h-2.5" />
                              <span>ผสม</span>
                            </span>
                          ) : (
                            <span className="text-xs shrink-0">
                              {getEntityIcon(tag)}
                            </span>
                          )}

                          <span
                            className={`text-xs truncate ${
                              isExpandedColumn
                                ? 'max-w-[220px]'
                                : 'max-w-[130px]'
                            } ${
                              isPrimary
                                ? 'font-extrabold text-indigo-950'
                                : isFacet
                                ? 'font-extrabold text-fuchsia-950'
                                : 'font-semibold text-slate-700'
                            }`}
                          >
                            #{tag.name}
                          </span>

                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                              isPrimary
                                ? 'bg-indigo-600/15 text-indigo-800 font-bold'
                                : isFacet
                                ? 'bg-fuchsia-600/15 text-fuchsia-800 font-bold'
                                : stock.usable >= 5
                                ? 'bg-emerald-50 text-emerald-700 font-bold'
                                : stock.usable > 0
                                ? 'bg-sky-50 text-sky-700 font-semibold'
                                : 'bg-slate-100/80 text-slate-400'
                            }`}
                          >
                            {stock.usable}
                          </span>
                        </button>

                        {/* Quick Secondary Action Button (+Facet or ★Primary) */}
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (tagClickMode === 'SET_PRIMARY') {
                                onToggleFacetTag(tag.id);
                              } else {
                                onSelectCategory(tag.id, false, {
                                  preserveFacets: true,
                                });
                              }
                            }}
                            className={`px-1.5 border-l flex items-center justify-center transition-colors cursor-pointer ${
                              isFacet
                                ? 'border-fuchsia-200/90 bg-fuchsia-100/70 text-fuchsia-700 hover:bg-fuchsia-200/70'
                                : 'border-indigo-100/90 bg-indigo-50/50 text-slate-500 hover:bg-indigo-100/80 hover:text-indigo-700'
                            }`}
                            title={
                              tagClickMode === 'SET_PRIMARY'
                                ? isFacet
                                  ? 'เอาออกจากป้ายที่ผสม'
                                  : 'กด + เพื่อผสมแท็กนี้เพิ่ม (Cross-Tier Filter)'
                                : 'ตั้งป้ายนี้เป็นแกนหลักของตอน (Primary Series)'
                            }
                          >
                            {tagClickMode === 'SET_PRIMARY' ? (
                              isFacet ? (
                                <X className="w-3 h-3" />
                              ) : (
                                <Plus className="w-3 h-3" />
                              )
                            ) : (
                              <Star className="w-3 h-3" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
