import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Search,
  RotateCcw,
  LayoutGrid,
  List,
  X,
  ArrowUpDown,
  Filter,
  ChevronDown,
  Tag,
  Check,
} from 'lucide-react';
import { useCMS } from '../../../../context/CMSContext';
import type { EpisodeProductionTarget } from '../../../../types/episode.types';
import type { EpisodeCompletenessFilter } from '../../../../utils/episodeValidator';
import type {
  CategoryTag,
  ArchiveSeriesCategory,
} from '../../../../types/tag.types';
import type {
  CategoryRankingItem,
  ArchiveCategorySummary,
} from '../hooks/useMasterArchiveMetrics';
import type { ViewMode, SortOption } from '../hooks/useMasterArchiveFilter';
import type {
  EpisodeMissingAssetKey,
  EpisodeMissingAssetMatchMode,
  EpisodePublishStatusFilter,
} from '../../../../utils/episodeProductionReadiness';
import {
  COMPLETENESS_FILTER_LABELS,
  COMPLETENESS_TABS,
  renderEpisodeCompletenessIcon,
} from './episodeCompletenessTabs';
import {
  EpisodeAssetPublishFilterBar,
  MISSING_ASSET_LABELS,
  PUBLISH_STATUS_LABELS,
} from './EpisodeAssetPublishFilterBar';

interface EpisodeFilterControlsProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedGroupId: string;
  onGroupChange: (groupId: string) => void;
  categoryFilter: string;
  onCategoryChange: (catId: string) => void;
  subcategoryFilter: string;
  onSubcategoryChange: (subId: string) => void;
  availableSubcategories: CategoryTag[];
  productionTargetFilter: 'ALL' | EpisodeProductionTarget;
  onProductionTargetChange: (target: 'ALL' | EpisodeProductionTarget) => void;
  completenessFilter: EpisodeCompletenessFilter;
  onCompletenessFilterChange: (filter: EpisodeCompletenessFilter) => void;
  completenessCounts: Record<EpisodeCompletenessFilter, number>;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  filteredCount: number;
  totalCount: number;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  archiveCategoryMap: Record<string, ArchiveSeriesCategory>;
  archiveCategoryStats: ArchiveCategorySummary[];
  categoriesInGroup: CategoryRankingItem[];
  categoryRanking: CategoryRankingItem[];
  selectedFootageTagIds: string[];
  onToggleFootageTag: (tagId: string) => void;
  publishStatusFilter: EpisodePublishStatusFilter;
  onPublishStatusChange: (status: EpisodePublishStatusFilter) => void;
  publishStatusCounts: Record<EpisodePublishStatusFilter, number>;
  missingAssetFilters: EpisodeMissingAssetKey[];
  onToggleMissingAssetFilter: (key: EpisodeMissingAssetKey) => void;
  onClearMissingAssetFilters: () => void;
  missingAssetMatchMode: EpisodeMissingAssetMatchMode;
  onChangeMissingAssetMatchMode: (mode: EpisodeMissingAssetMatchMode) => void;
  missingAssetCounts: Record<EpisodeMissingAssetKey, number>;
  isThreeTierDrawerOpen?: boolean;
  onToggleThreeTierDrawer?: () => void;
}

export const EpisodeFilterControls: React.FC<EpisodeFilterControlsProps> = ({
  searchQuery,
  onSearchChange,
  selectedGroupId,
  onGroupChange,
  categoryFilter,
  onCategoryChange,
  subcategoryFilter,
  onSubcategoryChange,
  availableSubcategories,
  productionTargetFilter,
  onProductionTargetChange,
  completenessFilter,
  onCompletenessFilterChange,
  completenessCounts,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  filteredCount,
  totalCount,
  hasActiveFilters,
  onResetFilters,
  archiveCategoryMap,
  archiveCategoryStats,
  categoriesInGroup,
  categoryRanking,
  selectedFootageTagIds,
  onToggleFootageTag,
  publishStatusFilter,
  onPublishStatusChange,
  publishStatusCounts,
  missingAssetFilters,
  onToggleMissingAssetFilter,
  onClearMissingAssetFilters,
  missingAssetMatchMode,
  onChangeMissingAssetMatchMode,
  missingAssetCounts,
  isThreeTierDrawerOpen = false,
  onToggleThreeTierDrawer,
}) => {
  const { tagMap, episodes } = useCMS();
  const prefersReducedMotion = useReducedMotion();
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isStatusMenuOpen) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(event.target as Node)
      ) {
        setIsStatusMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsStatusMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isStatusMenuOpen]);

  const activeStatusTab =
    COMPLETENESS_TABS.find((tab) => tab.id === completenessFilter) ||
    COMPLETENESS_TABS[0];
  const activeStatusCount = completenessCounts[activeStatusTab.id] ?? 0;

  const renderStatusIcon = renderEpisodeCompletenessIcon;

  const seriesNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    categoryRanking.forEach((item) => {
      map[item.seriesKey] = item.seriesName;
    });
    return map;
  }, [categoryRanking]);

  const activeSeriesDisplayName =
    seriesNameMap[categoryFilter] ||
    tagMap[categoryFilter]?.name ||
    categoryFilter.replace(/^SERIES::/, '');

  const activeSecondaryCount =
    (selectedGroupId !== 'ALL' ? 1 : 0) +
    (categoryFilter !== 'ALL' ? 1 : 0) +
    (subcategoryFilter !== 'ALL' ? 1 : 0) +
    (productionTargetFilter !== 'ALL' ? 1 : 0);

  const showContextualRow = isAdvancedOpen;

  return (
    <div
      className={`relative ios-glass-panel border border-white/90 rounded-2xl p-3.5 space-y-2.5 ${
        isStatusMenuOpen ? 'z-40' : 'z-10'
      }`}
    >
      {/* Row 1: Search Input + 3-Tier Tag Drawer + Sub-filter Trigger */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ค้นหา EP, ชื่อรายการ, แท็ก หรือรหัสฟุต..."
            className="w-full pl-9 pr-8 py-2 text-xs sm:text-[13px] bg-white/80 border border-indigo-100/90 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-indigo-300/35 focus:border-indigo-400 focus:bg-white text-slate-900 placeholder:text-slate-400 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-indigo-50 transition-colors cursor-pointer"
              aria-label="ล้างคำค้นหา"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 max-w-full overflow-x-auto no-scrollbar sm:overflow-visible shrink-0">
          {onToggleThreeTierDrawer && (
            <button
              type="button"
              onClick={onToggleThreeTierDrawer}
              className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                isThreeTierDrawerOpen || selectedFootageTagIds.length > 0
                  ? 'bg-indigo-50/90 text-indigo-900 border-indigo-300/90 shadow-2xs'
                  : 'bg-white/75 text-slate-700 border-indigo-100/90 hover:bg-white hover:text-slate-900'
              }`}
              title="กรองด้วยแท็กฟุตเทจ 3 ชั้น"
            >
              <Tag className="hidden sm:block w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>แท็ก 3 ชั้น</span>
              {selectedFootageTagIds.length > 0 && (
                <span className="mobile-compact-count px-1 sm:px-1.5 py-0.2 rounded-md bg-indigo-200/80 text-indigo-900 font-mono tabular-nums text-[11px] font-bold">
                  {selectedFootageTagIds.length}
                </span>
              )}
              <motion.span
                animate={{ rotate: isThreeTierDrawerOpen ? 180 : 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="inline-flex opacity-70"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsAdvancedOpen((prev) => !prev)}
            className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
              showContextualRow
                ? 'bg-purple-50/90 text-purple-900 border-purple-300/90'
                : 'bg-white/75 text-slate-700 border-indigo-100/90 hover:bg-white hover:text-slate-900'
            }`}
          >
            <Filter className="hidden sm:block w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span>ตัวกรองย่อย</span>
            {activeSecondaryCount > 0 && (
              <span className="mobile-compact-count px-1 sm:px-1.5 py-0.2 rounded-md bg-purple-200/80 text-purple-900 font-mono tabular-nums text-[11px] font-bold">
                {activeSecondaryCount}
              </span>
            )}
            <motion.span
              animate={{ rotate: showContextualRow ? 180 : 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="inline-flex opacity-70"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </motion.span>
          </button>
        </div>
      </div>

      {/* Collapsible Secondary Filters (Production Target + Subcategory) */}
      <AnimatePresence initial={false}>
        {showContextualRow && (
          <motion.div
            key="secondary-filters"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0, y: -6 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { height: 'auto', opacity: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0, y: -6 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.08 : 0.22,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="overflow-hidden"
          >
            <div className="pt-2.5 border-t border-indigo-100/70 flex flex-wrap items-center gap-x-4 gap-y-2.5 bg-indigo-50/35 -mx-3.5 px-3.5 py-2.5">
              {/* Archive Category Dropdown */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-indigo-800 whitespace-nowrap">
                  หมวด:
                </span>
                <select
                  value={selectedGroupId}
                  onChange={(e) => {
                    onGroupChange(e.target.value);
                    onCategoryChange('ALL');
                  }}
                  aria-label="กรองตามหมวดคลังคลิป"
                  className="bg-white/90 border border-indigo-100/90 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-indigo-400 cursor-pointer max-w-[210px] truncate tabular-nums"
                >
                  <option value="ALL">
                    ทุกหมวด ({episodes.length.toLocaleString()})
                  </option>
                  {archiveCategoryStats.map((stat) => (
                    <option key={stat.category.id} value={stat.category.id}>
                      {stat.category.name} ({stat.episodeCount})
                    </option>
                  ))}
                </select>
              </div>

              {/* 5-Rank Series Dropdown */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-semibold text-emerald-800 whitespace-nowrap">
                  รายการ:
                </span>
                <select
                  value={categoryFilter}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  aria-label="กรองตามรายการ 5 อันดับ"
                  className="bg-white/90 border border-indigo-100/90 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-indigo-400 cursor-pointer max-w-[230px] truncate tabular-nums"
                >
                  <option value="ALL">
                    ทั้งหมด ({categoriesInGroup.length} รายการ)
                  </option>
                  {categoriesInGroup.map((item) => (
                    <option key={item.seriesKey} value={item.seriesKey}>
                      {item.seriesName} ({item.episodeCount})
                    </option>
                  ))}
                </select>
              </div>

              {/* Production Target */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                  รูปแบบ:
                </span>
                <div className="inline-flex items-center gap-0.5 bg-indigo-50/80 p-0.5 rounded-lg border border-indigo-100/90">
                  {(
                    [
                      { id: 'ALL', label: 'ทั้งหมด' },
                      { id: 'MAIN_CATEGORY_VARIETY', label: 'รวมหลากประเด็น' },
                      { id: 'SINGLE_SUBCATEGORY_SPECIAL', label: 'เจาะจงหมวดย่อย' },
                    ] as const
                  ).map((item) => {
                    const isActive = productionTargetFilter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onProductionTargetChange(item.id)}
                        className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
                            : 'text-slate-600 hover:text-slate-900 border border-transparent'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {availableSubcategories.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                    หมวดย่อย:
                  </span>
                  <select
                    value={subcategoryFilter}
                    onChange={(e) => onSubcategoryChange(e.target.value)}
                    aria-label="กรองตามหมวดย่อย"
                    className="bg-white/90 border border-indigo-100/90 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-hidden focus:border-indigo-400 cursor-pointer max-w-[200px] truncate"
                  >
                    <option value="ALL">
                      ทั้งหมด ({availableSubcategories.length})
                    </option>
                    {availableSubcategories.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        #{sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Row 2: Unified Status Dropdown + Count (Left) & Sort + View Switcher (Right) */}
      <div className="pt-2.5 border-t border-indigo-100/70 flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
          <div ref={statusMenuRef} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isStatusMenuOpen}
              onClick={() => setIsStatusMenuOpen((prev) => !prev)}
              className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                completenessFilter !== 'ALL'
                  ? `${activeStatusTab.activeBg} ${activeStatusTab.activeText} ${activeStatusTab.activeBorder} shadow-2xs`
                  : isStatusMenuOpen
                  ? 'bg-white text-slate-900 border-indigo-300 shadow-2xs'
                  : 'bg-white/75 text-slate-800 border-indigo-100/90 hover:bg-white'
              }`}
              title={activeStatusTab.titleHint}
            >
              <span className="hidden sm:inline-flex shrink-0">
                {renderStatusIcon(activeStatusTab.id, true)}
              </span>
              <span className="hidden sm:inline text-slate-500 font-medium">
                สถานะ:
              </span>
              <span className="sm:hidden">{activeStatusTab.mobileLabel}</span>
              <span className="hidden sm:inline">{activeStatusTab.label}</span>
              <span
                className={`mobile-compact-count px-1 sm:px-1.5 py-0.2 rounded-md text-[10px] sm:text-[11px] font-mono tabular-nums font-bold ${
                  completenessFilter !== 'ALL'
                    ? `${activeStatusTab.countBg} ${activeStatusTab.countText}`
                    : 'bg-indigo-100/80 text-indigo-800'
                }`}
              >
                {activeStatusCount.toLocaleString()}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 opacity-70 transition-transform duration-150 ${
                  isStatusMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isStatusMenuOpen && (
                <motion.div
                  role="listbox"
                  aria-label="ตัวกรองสถานะความสมบูรณ์คลิป"
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 top-full mt-1.5 z-40 w-[300px] sm:w-[340px] max-w-[calc(100vw-2rem)] ios-glass-popover border border-white/90 rounded-2xl p-1.5 space-y-1"
                >
                  {COMPLETENESS_TABS.map((tab) => {
                    const isSelected = completenessFilter === tab.id;
                    const count = completenessCounts[tab.id] ?? 0;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          onCompletenessFilterChange(tab.id);
                          setIsStatusMenuOpen(false);
                        }}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer border ${
                          isSelected
                            ? `${tab.activeBg} ${tab.activeBorder}`
                            : 'border-transparent hover:bg-indigo-50/60'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? `${tab.countBg} border-transparent`
                              : 'bg-white/80 border-indigo-100/90'
                          }`}
                        >
                          {renderStatusIcon(tab.id, true)}
                        </span>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-bold truncate ${
                                isSelected ? tab.activeText : 'text-slate-900'
                              }`}
                            >
                              {tab.label}
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-1.5 py-0.2 rounded-md text-[10px] sm:text-[11px] font-mono tabular-nums font-bold ${
                                  isSelected
                                    ? `${tab.countBg} ${tab.countText}`
                                    : 'bg-indigo-50/90 text-indigo-800'
                                }`}
                              >
                                {count.toLocaleString()}
                              </span>
                              {isSelected && (
                                <Check
                                  className={`w-3.5 h-3.5 shrink-0 ${tab.activeText}`}
                                />
                              )}
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                            {tab.titleHint}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mobile-compact-btn text-[11px] sm:text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            <span className="hidden min-[380px]:inline">พบ </span>
            <strong className="text-indigo-800 font-bold">
              {filteredCount.toLocaleString()}
            </strong>
            <span className="hidden sm:inline text-slate-400">
              {' '}
              / {totalCount.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 shrink-0 ml-auto">
          <div className="inline-flex items-center gap-1 bg-white/75 border border-indigo-100/90 rounded-xl px-1.5 sm:px-2.5 py-1 sm:py-1.5 min-w-0">
            <ArrowUpDown className="hidden sm:block w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
              เรียง:
            </span>
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              className="mobile-compact-btn bg-transparent text-[11px] sm:text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer max-w-[76px] sm:max-w-none truncate"
            >
              <option value="DATE_DESC">ล่าสุด</option>
              <option value="DATE_ASC">เก่าสุด</option>
              <option value="TITLE_ASC">ชื่อ ก-ฮ</option>
              <option value="TITLE_DESC">ชื่อ ฮ-ก</option>
              <option value="ID_DESC">รหัส ใหม่→เก่า</option>
              <option value="ID_ASC">รหัส เก่า→ใหม่</option>
              <option value="SERIES_EP_DESC">EP ซีรีส์สูงสุด</option>
              <option value="NEW_MIX_DESC">ฟุตใหม่มากสุด</option>
            </select>
          </div>

          <div className="flex items-center gap-0.5 bg-indigo-50/75 p-0.5 sm:p-1 rounded-xl border border-indigo-100/80 shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange('CARDS')}
              title="การ์ด"
              className={`relative inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'CARDS'
                  ? 'text-indigo-950'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {viewMode === 'CARDS' && (
                <motion.span
                  layoutId="archiveViewModePill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white border border-indigo-200/80 shadow-2xs"
                />
              )}
              <LayoutGrid className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden sm:inline">การ์ด</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('TABLE')}
              title="ตาราง"
              className={`relative inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                viewMode === 'TABLE'
                  ? 'text-indigo-950'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {viewMode === 'TABLE' && (
                <motion.span
                  layoutId="archiveViewModePill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white border border-indigo-200/80 shadow-2xs"
                />
              )}
              <List className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10 hidden sm:inline">ตาราง</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2.5: Publish Status Scope & Multi-Select Missing Asset Filters */}
      <EpisodeAssetPublishFilterBar
        publishStatusFilter={publishStatusFilter}
        onPublishStatusChange={onPublishStatusChange}
        publishStatusCounts={publishStatusCounts}
        missingAssetFilters={missingAssetFilters}
        onToggleMissingAssetFilter={onToggleMissingAssetFilter}
        onClearMissingAssetFilters={onClearMissingAssetFilters}
        missingAssetMatchMode={missingAssetMatchMode}
        onChangeMissingAssetMatchMode={onChangeMissingAssetMatchMode}
        missingAssetCounts={missingAssetCounts}
      />

      {/* Row 3: Concise Active Filter Strip */}
      <AnimatePresence initial={false}>
        {hasActiveFilters && (
          <motion.div
            key="active-filters-strip"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0, y: -4 }
            }
            animate={
              prefersReducedMotion
                ? { opacity: 1 }
                : { height: 'auto', opacity: 1, y: 0 }
            }
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.08 : 0.2,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="overflow-hidden"
          >
            <div className="pt-2 border-t border-indigo-100/70 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedGroupId !== 'ALL' && (
              <button
                type="button"
                onClick={() => onGroupChange('ALL')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50/90 hover:bg-indigo-100/90 text-indigo-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>
                  หมวด: {archiveCategoryMap[selectedGroupId]?.name || selectedGroupId}
                </span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {categoryFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onCategoryChange('ALL')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50/90 hover:bg-emerald-100/90 text-emerald-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>รายการ: {activeSeriesDisplayName}</span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {selectedFootageTagIds.map((tagId) => {
              const t = tagMap[tagId];
              return (
                <button
                  key={tagId}
                  type="button"
                  onClick={() => onToggleFootageTag(tagId)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/90 hover:bg-sky-100/90 text-sky-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>#{t?.name || tagId}</span>
                  <X className="w-3 h-3 opacity-75" />
                </button>
              );
            })}

            {subcategoryFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onSubcategoryChange('ALL')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-purple-50/90 hover:bg-purple-100/90 text-purple-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>
                  ย่อย: #{tagMap[subcategoryFilter]?.name || subcategoryFilter}
                </span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {productionTargetFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onProductionTargetChange('ALL')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/90 hover:bg-sky-100/90 text-sky-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>
                  {productionTargetFilter === 'SINGLE_SUBCATEGORY_SPECIAL'
                    ? 'เจาะจงหมวดย่อย'
                    : 'รวมหลากประเด็น'}
                </span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {completenessFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onCompletenessFilterChange('ALL')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100/90 hover:bg-slate-200/90 text-slate-700 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{COMPLETENESS_FILTER_LABELS[completenessFilter]}</span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {publishStatusFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onPublishStatusChange('ALL')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  publishStatusFilter === 'PUBLISHED'
                    ? 'bg-emerald-50/95 hover:bg-emerald-100 text-emerald-800'
                    : 'bg-amber-50/95 hover:bg-amber-100 text-amber-900'
                }`}
              >
                <span>เผยแพร่: {PUBLISH_STATUS_LABELS[publishStatusFilter]}</span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}

            {missingAssetFilters.map((assetKey) => (
              <button
                key={assetKey}
                type="button"
                onClick={() => onToggleMissingAssetFilter(assetKey)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50/90 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{MISSING_ASSET_LABELS[assetKey]}</span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            ))}

            {searchQuery.trim() !== '' && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-pink-50/90 hover:bg-pink-100/90 text-pink-800 font-semibold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>&ldquo;{searchQuery}&rdquo;</span>
                <X className="w-3 h-3 opacity-75" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-700 bg-rose-50/90 hover:bg-rose-100/90 border border-rose-200/70 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>ล้างทั้งหมด</span>
          </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
