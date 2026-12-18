import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Info,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { formatThaiDate } from '../../../../utils/fileNameGenerator';
import { extractEpisodeSeriesInfo } from '../../../../utils/seriesExtractor';
import {
  formatSequenceIssueShortLabel,
  formatSequenceIssueTooltip,
} from '../../../../utils/seriesSequenceAudit';
import type { MixRecipeId } from '../../../../utils/collisionDetector';
import type {
  Episode,
  EpisodeProductionTarget,
} from '../../../../types/episode.types';
import type { ArchiveSeriesCategory } from '../../../../types/tag.types';
import type { BuilderSeriesLaunchOptions } from '../../../../context/cms/cms.types';
import type { CategoryRankingItem } from '../hooks/useMasterArchiveMetrics';
import type { ShelfSequenceFilter } from '../hooks/useMasterArchiveFilter';
import { SeriesStockBreakdownTooltip } from './SeriesStockBreakdownTooltip';

interface ShelfSequenceCounts {
  all: number;
  issues: number;
  clean: number;
  totalMissingEps: number;
}

interface SeriesShelfViewProps {
  shelfSeriesItems: CategoryRankingItem[];
  activeSeriesCount: number;
  unproducedSeriesCount: number;
  showUnproducedSeries: boolean;
  onToggleShowUnproducedSeries: () => void;
  shelfSequenceFilter: ShelfSequenceFilter;
  onShelfSequenceFilterChange: (filter: ShelfSequenceFilter) => void;
  shelfSequenceCounts: ShelfSequenceCounts;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  archiveCategories: ArchiveSeriesCategory[];
  onAssignSeriesToCategory: (seriesKey: string, categoryId: string) => void;
  latestEpisodeByCategoryMap: Record<string, Episode>;
  onViewCategoryEpisodes: (seriesKey: string) => void;
  launchEpisodeBuilderForCategory: (
    catId: string,
    recipeId?: MixRecipeId,
    productionTarget?: EpisodeProductionTarget,
    targetSubcategoryId?: string | null,
    seriesOptions?: BuilderSeriesLaunchOptions
  ) => void;
  onOpenTagBinding?: (row: CategoryRankingItem) => void;
}

export const SeriesShelfView: React.FC<SeriesShelfViewProps> = ({
  shelfSeriesItems,
  activeSeriesCount,
  unproducedSeriesCount,
  showUnproducedSeries,
  onToggleShowUnproducedSeries,
  shelfSequenceFilter,
  onShelfSequenceFilterChange,
  shelfSequenceCounts,
  searchQuery,
  onSearchChange,
  archiveCategories,
  onAssignSeriesToCategory,
  latestEpisodeByCategoryMap,
  onViewCategoryEpisodes,
  launchEpisodeBuilderForCategory,
  onOpenTagBinding,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const totalEpisodesShown = shelfSeriesItems.reduce(
    (sum, c) => sum + c.episodeCount,
    0
  );

  return (
    <div className="space-y-3.5">
      {/* Unified Shelf Toolbar: Search + Summary Count + 0 EP Toggle */}
      <div className="ios-glass-panel border border-white/90 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหารายการหรือแท็ก..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white/85 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100/80 text-slate-800 placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-600 cursor-pointer"
                aria-label="ล้างคำค้นหารายการ"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="กรองสถานะความต่อเนื่องของเลข EP"
            className="inline-flex items-center p-0.5 rounded-xl bg-indigo-50/75 border border-indigo-100/90 font-mono tabular-nums text-xs shrink-0"
          >
            <button
              type="button"
              onClick={() => onShelfSequenceFilterChange('ALL')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                shelfSequenceFilter === 'ALL'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              ทั้งหมด ({shelfSequenceCounts.all})
            </button>
            <button
              type="button"
              onClick={() => onShelfSequenceFilterChange('ISSUES_ONLY')}
              title={
                shelfSequenceCounts.totalMissingEps > 0
                  ? `พบทั้งหมด ${shelfSequenceCounts.issues} รายการ (ขาดรวม ${shelfSequenceCounts.totalMissingEps} ตอน)`
                  : 'กรองเฉพาะรายการที่เลข EP ข้ามหรือซ้ำ'
              }
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                shelfSequenceFilter === 'ISSUES_ONLY'
                  ? 'bg-amber-50 text-amber-800 shadow-2xs ring-1 ring-amber-200/80'
                  : shelfSequenceCounts.issues > 0
                  ? 'text-amber-700 hover:bg-amber-50/80'
                  : 'text-slate-400 hover:text-slate-700'
              }`}
            >
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>EP ข้าม/ซ้ำ ({shelfSequenceCounts.issues})</span>
            </button>
            <button
              type="button"
              onClick={() => onShelfSequenceFilterChange('CLEAN_ONLY')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                shelfSequenceFilter === 'CLEAN_ONLY'
                  ? 'bg-emerald-50 text-emerald-800 shadow-2xs ring-1 ring-emerald-200/80'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span>ครบปกติ ({shelfSequenceCounts.clean})</span>
            </button>
          </div>

          <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            {shelfSeriesItems.length} รายการ ·{' '}
            <strong className="text-emerald-700">
              {totalEpisodesShown.toLocaleString()} คลิป
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleShowUnproducedSeries}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
            showUnproducedSeries
              ? 'bg-indigo-50/90 text-indigo-700 border-indigo-200 shadow-2xs'
              : 'bg-white/85 text-slate-600 border-indigo-100/90 hover:bg-indigo-50/60 hover:text-indigo-700 hover:border-indigo-200'
          }`}
          title={
            showUnproducedSeries
              ? `แสดงเฉพาะ ${activeSeriesCount} รายการที่ผลิตแล้ว`
              : `รวมหมวดที่ยังไม่เคยผลิต (+${unproducedSeriesCount})`
          }
        >
          {showUnproducedSeries ? (
            <>
              <EyeOff className="w-3.5 h-3.5 text-indigo-500" />
              <span>ซ่อน 0 ตอน ({unproducedSeriesCount})</span>
            </>
          ) : (
            <>
              <Eye className="w-3.5 h-3.5 text-indigo-400" />
              <span>ดูหมวด 0 ตอน (+{unproducedSeriesCount})</span>
            </>
          )}
        </button>
      </div>

      {/* Series Cards Grid (Single Authoritative Series Overview + Tag Binding + Stock Utilization) */}
      {shelfSeriesItems.length === 0 ? (
        <div className="ios-glass-panel border border-white/90 rounded-2xl p-10 text-center space-y-2.5 shadow-2xs">
          <p className="text-sm font-bold text-slate-800">
            {shelfSequenceFilter === 'ISSUES_ONLY'
              ? 'ไม่พบรายการที่เลข EP ข้ามหรือซ้ำ'
              : 'ไม่พบรายการที่ตรงกับเงื่อนไข'}
          </p>
          {shelfSequenceFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => onShelfSequenceFilterChange('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50/90 hover:bg-indigo-100/90 text-indigo-700 border border-indigo-200/90 transition-colors cursor-pointer"
            >
              <span>ดูรายการทั้งหมด ({shelfSequenceCounts.all})</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {shelfSeriesItems.map((item, idx) => {
            const latestEp = latestEpisodeByCategoryMap[item.seriesKey] || null;
            const latestParsedEpNo = latestEp
              ? extractEpisodeSeriesInfo(latestEp).parsedEpisodeNo
              : 0;
            const sequentialNextEp =
              latestParsedEpNo > 0
                ? latestParsedEpNo + 1
                : item.episodeCount + 1;
            const seqAudit = item.sequenceAudit;
            const isFillingMissing = seqAudit?.isFillingMissing ?? false;
            const targetNextEpNumber = isFillingMissing
              ? seqAudit.recommendedNextEpisodeNo
              : sequentialNextEp;
            const estProducible = Math.floor(item.usableFootageInCat / 5);
            const isUnproduced = item.episodeCount === 0;
            const clampedUtilization = Math.max(
              0,
              Math.min(100, item.utilizationPercent)
            );

            const cardSurfaceClass = isUnproduced
              ? 'backdrop-blur-md bg-white/60 border border-dashed border-indigo-200/85 hover:border-indigo-300 hover:bg-white/80'
              : seqAudit?.hasIssue
              ? seqAudit.hasMissing
                ? 'ios-glass-card border border-amber-300/90 hover:border-amber-400 ring-1 ring-amber-200/75 shadow-[0_2px_16px_-4px_rgba(245,158,11,0.22)]'
                : 'ios-glass-card border border-rose-300/90 hover:border-rose-400 ring-1 ring-rose-200/75 shadow-[0_2px_16px_-4px_rgba(244,63,94,0.24)]'
              : 'ios-glass-card border border-white/90 hover:border-indigo-200/90 hover:shadow-[0_6px_18px_-6px_rgba(99,102,241,0.16)]';

            return (
              <motion.div
                key={item.seriesKey}
                initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={
                  prefersReducedMotion
                    ? { duration: 0 }
                    : {
                        duration: 0.2,
                        delay: Math.min(idx * 0.015, 0.14),
                        ease: [0.16, 1, 0.3, 1],
                      }
                }
                className="min-w-0"
              >
                <div
                  className={`rounded-2xl p-3.5 transition-colors flex flex-col justify-between gap-3 h-full ${cardSurfaceClass}`}
                >
                  <div className="space-y-2.5 min-w-0">
                    {/* Top Row: Category Dropdown + Concise Episode Count */}
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <select
                        value={item.archiveCategoryId}
                        onChange={(e) =>
                          onAssignSeriesToCategory(item.seriesKey, e.target.value)
                        }
                        title="เปลี่ยนหมวดคลังคลิป"
                        className="px-2 py-0.5 rounded-lg bg-indigo-50/85 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200/80 text-[11px] font-bold focus:outline-hidden focus:ring-2 focus:ring-indigo-200/70 transition-colors cursor-pointer max-w-[180px] truncate"
                      >
                        {archiveCategories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </select>

                      <span
                        className={`font-mono text-xs font-extrabold tabular-nums shrink-0 ${
                          isUnproduced ? 'text-slate-400' : 'text-emerald-700'
                        }`}
                      >
                        {isUnproduced ? '0 ตอน' : `${item.episodeCount} คลิป`}
                      </span>
                    </div>

                    {/* Clean Title + Matched Tags Binding Row */}
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate leading-snug">
                        <span className="text-indigo-600 font-bold text-xs mr-1.5">
                          5 อันดับ
                        </span>
                        <span>{item.seriesName}</span>
                      </h2>

                      <div className="flex items-center justify-between gap-2 text-[11px] min-w-0">
                        <span
                          className={`truncate ${
                            item.matchedTagNames.length > 0
                              ? item.isCustomTagBound
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-600'
                              : 'text-amber-700 font-medium'
                          }`}
                          title={
                            item.matchedTagNames.length > 0
                              ? item.matchedTagNames.join(', ')
                              : 'ยังไม่พบแท็กตรงกัน'
                          }
                        >
                          {item.matchedTagNames.length > 0
                            ? `#${item.matchedTagNames.join(', #')}`
                            : 'ยังไม่ผูกแท็ก'}
                        </span>

                        {onOpenTagBinding && (
                          <button
                            type="button"
                            onClick={() => onOpenTagBinding(item)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50/85 hover:bg-indigo-100/85 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                            title="ผูกแท็ก 3 ชั้นประจำรายการนี้"
                          >
                            <Tag className="w-2.5 h-2.5" />
                            <span>
                              {item.matchedTagNames.length > 0
                                ? 'แก้แท็ก'
                                : 'ผูกแท็ก'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* EP Sequence Gap / Duplicate Alert Strip (Clickable -> view series episodes) */}
                    {seqAudit?.hasIssue && (
                      <button
                        type="button"
                        onClick={() => onViewCategoryEpisodes(item.seriesKey)}
                        title={formatSequenceIssueTooltip(seqAudit)}
                        aria-label={`แจ้งเตือนลำดับตอน ${item.seriesName}: ${formatSequenceIssueShortLabel(seqAudit)}`}
                        className={`w-full px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer text-left min-w-0 ${
                          seqAudit.hasMissing
                            ? 'bg-amber-50/85 hover:bg-amber-100/80 border-amber-200/90 text-amber-900'
                            : 'bg-rose-50/85 hover:bg-rose-100/80 border-rose-200/90 text-rose-900'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          {seqAudit.hasMissing ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          )}
                          <span className="font-mono tabular-nums truncate">
                            {formatSequenceIssueShortLabel(seqAudit)}
                          </span>
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                      </button>
                    )}

                    {/* Airy Flattened Stats & Pastel Gradient Utilization Strip with Breakdown Tooltip */}
                    <div className="pt-2.5 border-t border-indigo-100/70 text-xs">
                      <SeriesStockBreakdownTooltip
                        totalFootageInCat={item.totalFootageInCat}
                        usedFootageInCat={item.usedFootageInCat}
                        untouchedFootageInCat={item.untouchedFootageInCat}
                        readyFreshFootageInCat={item.readyFreshFootageInCat}
                        cooldownBlockedFootageInCat={
                          item.cooldownBlockedFootageInCat
                        }
                        usableFootageInCat={item.usableFootageInCat}
                        estProducibleEps={estProducible}
                        hasMatchedTags={item.matchedTagNames.length > 0}
                        episodeCount={item.episodeCount}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[11px]">
                            <span className="text-slate-500">
                              สัดส่วนคลัง{' '}
                              <strong className="text-indigo-700 font-bold">
                                {item.episodeSharePercent}%
                              </strong>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 font-bold ${
                                item.usableFootageInCat > 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                              }`}
                            >
                              <span>
                                พร้อมใช้ {item.usableFootageInCat} ฟุต (~
                                {estProducible} EP)
                              </span>
                              <Info className="w-3 h-3 opacity-65 shrink-0" />
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="h-2 w-full bg-slate-200/65 rounded-full overflow-hidden">
                              <motion.div
                                initial={
                                  prefersReducedMotion
                                    ? false
                                    : { scaleX: 0 }
                                }
                                whileInView={{
                                  scaleX: clampedUtilization / 100,
                                }}
                                viewport={{ once: true, amount: 0.2 }}
                                transition={
                                  prefersReducedMotion
                                    ? { duration: 0 }
                                    : {
                                        duration: 0.55,
                                        ease: [0.16, 1, 0.3, 1],
                                      }
                                }
                                style={{ originX: 0 }}
                                className="h-full w-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-400 rounded-full"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-slate-500">
                              <span className="truncate">
                                เคยลงแล้ว {item.utilizationPercent}% (
                                {item.usedFootageInCat}/
                                {item.totalFootageInCat})
                              </span>
                              {latestEp && (
                                <span className="shrink-0 text-slate-400">
                                  ล่าสุด EP.
                                  {latestParsedEpNo ||
                                    latestEp.categoryEpisodeNo ||
                                    item.episodeCount}{' '}
                                  · {formatThaiDate(latestEp.publishDate)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </SeriesStockBreakdownTooltip>
                    </div>
                  </div>

                  {/* Concise Card Actions */}
                  <div className="pt-2.5 border-t border-indigo-100/70 flex items-center gap-2">
                    {item.episodeCount > 0 ? (
                      <button
                        type="button"
                        onClick={() => onViewCategoryEpisodes(item.seriesKey)}
                        className="flex-1 py-1.5 px-2.5 text-xs font-bold text-slate-700 bg-white/85 hover:bg-indigo-50/85 hover:text-indigo-700 border border-indigo-100/90 hover:border-indigo-200/90 rounded-xl transition-colors text-center cursor-pointer flex items-center justify-center gap-1 tabular-nums"
                      >
                        <span>ดู ({item.episodeCount})</span>
                        <ArrowRight className="w-3 h-3 text-indigo-400" />
                      </button>
                    ) : (
                      <div className="flex-1 py-1.5 px-2 text-[11px] text-slate-400 text-center">
                        ยังไม่เคยผลิต
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        launchEpisodeBuilderForCategory(
                          item.builderTargetTagId,
                          item.untouchedFootageInCat >= 5
                            ? 'FORMULA_ALL_NEW'
                            : 'FORMULA_2_NEW_3_FRESH',
                          undefined,
                          null,
                          {
                            seriesKey:
                              item.episodeCount > 0
                                ? item.seriesKey
                                : undefined,
                            seriesName: item.seriesName,
                            matchedTagIds: item.matchedTagIds,
                            targetEpisodeNo: isFillingMissing
                              ? targetNextEpNumber
                              : undefined,
                          }
                        );
                      }}
                      title={
                        isFillingMissing
                          ? `สร้าง EP.${targetNextEpNumber} เพื่อเติมตอนที่ขาดของรายการนี้`
                          : `สร้างตอนถัดไป EP.${targetNextEpNumber}`
                      }
                      className={`py-1.5 px-3 text-xs font-bold border rounded-xl transition-colors shadow-2xs cursor-pointer flex items-center gap-1 shrink-0 tabular-nums ${
                        isFillingMissing
                          ? 'text-amber-900 bg-amber-50/90 hover:bg-amber-100/90 border-amber-300/90'
                          : 'text-emerald-800 bg-emerald-50/90 hover:bg-emerald-100/90 border-emerald-200/90'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        EP.{targetNextEpNumber}
                        {isFillingMissing ? ' (ขาด)' : ''}
                      </span>
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
