import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Package,
  Film,
  Layers,
  Repeat,
  TrendingUp,
  TrendingDown,
  FolderKanban,
  FolderPlus,
  Wand2,
  ChevronDown,
  Share2,
} from 'lucide-react';
import type {
  OverviewMetrics,
  CategoryRankingItem,
} from '../hooks/useMasterArchiveMetrics';
import type { ArchiveTab } from '../hooks/useMasterArchiveFilter';
import { ArchiveProductionToolsBar } from './ArchiveProductionToolsBar';

interface ArchiveOverviewHeaderProps {
  overviewMetrics: OverviewMetrics;
  categoryRanking: CategoryRankingItem[];
  archiveTab: ArchiveTab;
  onTabChange: (tab: ArchiveTab) => void;
  categoryFilter: string;
  onCategoryFilterChange: (catId: string) => void;
  sortedEpisodesCount: number;
  onOpenSupabaseSync?: () => void;
  onOpenManageCategories?: () => void;
  onOpenTemplateStandardizer?: () => void;
  onOpenDriveEpisodeImporter?: () => void;
  templateNeedsUpdateCount?: number;
}

export const ArchiveOverviewHeader: React.FC<ArchiveOverviewHeaderProps> = ({
  overviewMetrics,
  categoryRanking,
  archiveTab,
  onTabChange,
  categoryFilter,
  onCategoryFilterChange,
  sortedEpisodesCount,
  onOpenSupabaseSync,
  onOpenManageCategories,
  onOpenTemplateStandardizer,
  onOpenDriveEpisodeImporter,
  templateNeedsUpdateCount = 0,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handlePointerDownOutside = (e: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setIsMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    document.addEventListener('touchstart', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
      document.removeEventListener('touchstart', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  return (
    <div
      className={`relative ios-glass-panel border border-white/90 rounded-2xl p-3 sm:p-3.5 space-y-2.5 ${
        isMenuOpen ? 'z-30' : 'z-10'
      }`}
    >
      {/* Slim Top Control Row: View Mode Switcher + Live Count + Manage Dropdown */}
      <div className="flex items-center justify-between gap-1 sm:gap-2 relative">
        <div className="min-w-0 overflow-x-auto no-scrollbar sm:overflow-visible">
          <div className="inline-flex items-center gap-0.5 p-0.5 sm:p-1 bg-indigo-50/75 border border-indigo-100/80 rounded-xl shadow-2xs shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('EPISODES')}
              className={`mobile-compact-btn relative inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                archiveTab === 'EPISODES'
                  ? 'text-indigo-950'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {archiveTab === 'EPISODES' && (
                <motion.span
                  layoutId="archiveHeaderTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white border border-indigo-200/80 shadow-2xs"
                />
              )}
              <Film className="relative z-10 hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10 sm:hidden tabular-nums whitespace-nowrap inline-flex items-baseline gap-1">
                <span>ตอน</span>
                <span className="mobile-compact-count text-indigo-700 font-mono">
                  {sortedEpisodesCount.toLocaleString()}
                </span>
              </span>
              <span className="relative z-10 hidden sm:inline tabular-nums whitespace-nowrap">
                รายตอน ({sortedEpisodesCount.toLocaleString()})
              </span>
            </button>

            <button
              type="button"
              onClick={() => onTabChange('SERIES_SHELF')}
              className={`mobile-compact-btn relative inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                archiveTab === 'SERIES_SHELF'
                  ? 'text-indigo-950'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {archiveTab === 'SERIES_SHELF' && (
                <motion.span
                  layoutId="archiveHeaderTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white border border-indigo-200/80 shadow-2xs"
                />
              )}
              <Layers className="relative z-10 hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10 sm:hidden tabular-nums whitespace-nowrap inline-flex items-baseline gap-1">
                <span>ชั้นวาง</span>
                <span className="mobile-compact-count text-indigo-700 font-mono">
                  {categoryRanking.length}
                </span>
              </span>
              <span className="relative z-10 hidden sm:inline tabular-nums whitespace-nowrap">
                ชั้นวาง ({categoryRanking.length})
              </span>
            </button>
          </div>
        </div>

        {/* Right: Create from Drive CTA + Manage Dropdown Trigger */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          {onOpenDriveEpisodeImporter && (
            <button
              type="button"
              onClick={onOpenDriveEpisodeImporter}
              className="mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="ดึง 5 ฟุตจากโฟลเดอร์ Google Drive เพื่อสร้างตอนใหม่"
            >
              <FolderPlus className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Drive</span>
              <span className="hidden sm:inline">สร้างจาก Drive</span>
            </button>
          )}

          <div ref={menuContainerRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className={`mobile-compact-btn inline-flex items-center gap-0.5 sm:gap-1.5 px-1.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${
              isMenuOpen
                ? 'bg-indigo-100/90 text-indigo-950 border-indigo-300/90'
                : 'bg-white/80 hover:bg-indigo-50/80 text-indigo-900 border-indigo-100/90'
            }`}
            title="เมนูจัดการคลังคลิป"
          >
            <span className="sm:hidden">จัดการ</span>
            <span className="hidden sm:inline">จัดการคลัง</span>
            {templateNeedsUpdateCount > 0 && (
              <span className="mobile-compact-count font-mono text-[11px] font-extrabold text-amber-700 tabular-nums">
                ({templateNeedsUpdateCount})
              </span>
            )}
            <motion.span
              animate={{ rotate: isMenuOpen ? 180 : 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
              className="inline-flex"
            >
              <ChevronDown className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
            </motion.span>
          </button>

          {/* Shared Dropdown Menu */}
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                key="manage-menu"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, scale: 0.97 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, y: -4, scale: 0.97 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.08 : 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute right-0 top-full mt-1.5 w-60 z-40 ios-glass-popover border border-white/90 rounded-2xl p-1.5 space-y-1 origin-top-right"
              >
                {onOpenManageCategories && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenManageCategories();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-indigo-900 hover:bg-indigo-50/80 text-left cursor-pointer transition-colors"
                  >
                    <FolderKanban className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>จัดหมวดคลังคลิป</span>
                  </button>
                )}

                {onOpenTemplateStandardizer && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenTemplateStandardizer();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold text-amber-900 hover:bg-amber-50/80 text-left cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Wand2 className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>ปรับ Template สุดฮา!</span>
                    </span>
                    {templateNeedsUpdateCount > 0 && (
                      <span className="font-mono text-[11px] font-extrabold text-amber-800 tabular-nums">
                        {templateNeedsUpdateCount}
                      </span>
                    )}
                  </button>
                )}

                {onOpenSupabaseSync && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenSupabaseSync();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-900 hover:bg-emerald-50/80 text-left cursor-pointer transition-colors"
                  >
                    <Share2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>ซิงก์สู่ Kontent OS</span>
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Slim 4 KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => onCategoryFilterChange('ALL')}
          title="แสดงทุกรายการ"
          className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
            categoryFilter === 'ALL'
              ? 'bg-indigo-50/90 text-indigo-950 border-indigo-300/90 ring-1 ring-indigo-300/40 shadow-2xs'
              : 'bg-white/75 hover:bg-indigo-50/60 border-white/90 text-slate-900'
          }`}
        >
          <div className="text-[11px] font-bold text-indigo-700 flex items-center gap-1 truncate">
            <Package className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">ทั้งหมด</span>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-mono font-extrabold tabular-nums text-slate-900">
              {overviewMetrics.totalEpisodes.toLocaleString()}
              <span className="text-[11px] font-sans font-bold text-slate-500 ml-1">
                คลิป
              </span>
            </span>
            <span className="text-[11px] font-mono font-bold text-indigo-700 tabular-nums">
              {overviewMetrics.totalDistinctSeries} รายการ
            </span>
          </div>
        </button>

        <div
          title="สัดส่วนฟุตเทจในคลังที่ถูกใช้ผลิตแล้ว"
          className="px-3 py-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 text-slate-900 cursor-default"
        >
          <div className="text-[11px] font-bold text-emerald-800 flex items-center gap-1 truncate">
            <Repeat className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">ใช้ฟุตเทจแล้ว</span>
          </div>
          <div className="mt-0.5 flex items-baseline justify-between gap-1 flex-wrap">
            <span className="text-base sm:text-lg font-mono font-extrabold tabular-nums text-emerald-900">
              {overviewMetrics.utilizationRate}%
            </span>
            <span className="text-[11px] font-mono tabular-nums text-emerald-700">
              {overviewMetrics.usedFootage}/{overviewMetrics.totalFootage} ฟุต
            </span>
          </div>
        </div>

        {overviewMetrics.topCategory && (
          <button
            type="button"
            onClick={() =>
              onCategoryFilterChange(
                categoryFilter === overviewMetrics.topCategory!.seriesKey
                  ? 'ALL'
                  : overviewMetrics.topCategory!.seriesKey
              )
            }
            title={`กรอง: ${overviewMetrics.topCategory.fullSeriesTitle}`}
            className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
              categoryFilter === overviewMetrics.topCategory.seriesKey
                ? 'bg-sky-100/85 text-sky-950 border-sky-300/90 ring-1 ring-sky-300/40 shadow-2xs'
                : 'bg-sky-50/70 hover:bg-sky-100/70 border-sky-200/80 text-slate-900'
            }`}
          >
            <div className="text-[11px] font-bold text-sky-800 flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 truncate">
                <TrendingUp className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span className="truncate">ผลิตสูงสุด</span>
              </span>
              <span className="text-[11px] font-mono font-extrabold tabular-nums text-sky-800 shrink-0">
                {overviewMetrics.topCategory.episodeCount}
              </span>
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {overviewMetrics.topCategory.seriesName}
            </div>
          </button>
        )}

        {overviewMetrics.leastCategory && (
          <button
            type="button"
            onClick={() =>
              onCategoryFilterChange(
                categoryFilter === overviewMetrics.leastCategory!.seriesKey
                  ? 'ALL'
                  : overviewMetrics.leastCategory!.seriesKey
              )
            }
            title={`กรอง: ${overviewMetrics.leastCategory.fullSeriesTitle}`}
            className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer ${
              categoryFilter === overviewMetrics.leastCategory.seriesKey
                ? 'bg-pink-100/80 text-pink-950 border-pink-300/90 ring-1 ring-pink-300/40 shadow-2xs'
                : 'bg-pink-50/65 hover:bg-pink-100/65 border-pink-200/80 text-slate-900'
            }`}
          >
            <div className="text-[11px] font-bold text-pink-800 flex items-center justify-between gap-1">
              <span className="flex items-center gap-1 truncate">
                <TrendingDown className="w-3.5 h-3.5 text-pink-600 shrink-0" />
                <span className="truncate">ผลิตน้อยสุด</span>
              </span>
              <span className="text-[11px] font-mono font-extrabold tabular-nums text-pink-800 shrink-0">
                {overviewMetrics.leastCategory.episodeCount}
              </span>
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-extrabold text-slate-900 truncate">
              {overviewMetrics.leastCategory.seriesName}
            </div>
          </button>
        )}
      </div>

      {/* Quick-Launch Production Helper Links (Voiceover / Cover / Intro — right-click to edit) */}
      <ArchiveProductionToolsBar />
    </div>
  );
};
