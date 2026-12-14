import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpDown,
  Globe,
  GripVertical,
  Search,
  Film,
  Video,
  Scissors,
  Zap,
  Sparkles,
  CheckCircle2,
  ListFilter,
  AlertTriangle,
  Plus,
  ChevronRight,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { SeriesLookbackBlockedInfo } from './seriesLookbackEngine';
import { CategoryMatrixStat, useCMS } from '../../../context/CMSContext';
import {
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import {
  CategoryGroup,
  CategoryTag,
  SystemSettings,
} from '../../../types/tag.types';
import { VideoThumbnailPreview } from '../../footage/VideoThumbnailPreview';
import { CategoryGroupIcon } from '../../ui/CategoryGroupIcon';
import { PaginationBar } from '../../ui/PaginationBar';
import { StatusBadge } from '../../ui/StatusBadge';
import { TagPill } from '../../ui/TagPill';
import {
  BuilderScopeMatchMode,
  LiveCategoryStock,
  PickerSortBy,
  PoolCoTagChip,
  PoolQuickFilter,
  PoolTabCounts,
  RANK_ORDER_1_TO_5,
  RankNumber,
} from './builder.types';
import { PoolCoTagFilterDrawer } from './PoolCoTagFilterDrawer';

interface CandidateFootagePoolProps {
  className?: string;
  isExpanded?: boolean;
  onCollapseToStrip?: () => void;
  categoryGroups: CategoryGroup[];
  activeGroup: CategoryGroup | null;
  activeCategoryStat: CategoryMatrixStat | null;
  scopeSummaryLabel?: string;
  productionTarget: EpisodeProductionTarget;
  activeSubcategory: CategoryTag | null;
  currentSubcategories?: CategoryTag[];
  poolCoTagChips?: PoolCoTagChip[];
  coTagAllCount?: number;
  poolCoTagFilterIds?: string[];
  poolCoTagMatchMode?: BuilderScopeMatchMode;
  onChangePoolCoTagMatchMode?: (mode: BuilderScopeMatchMode) => void;
  onTogglePoolCoTag?: (tagId: string) => void;
  onClearPoolCoTags?: () => void;
  computedFootage?: ComputedFootage[];
  liveCategoryStock: LiveCategoryStock;
  poolTabCounts?: PoolTabCounts;
  allowCrossCategory: boolean;
  onToggleCrossCategory: () => void;
  onEnableCrossCategory: () => void;
  poolFilterGroupId: string;
  onChangePoolFilterGroupId: (groupId: string) => void;
  poolQuickFilter: PoolQuickFilter;
  onChangePoolQuickFilter: (filter: PoolQuickFilter) => void;
  pickerSearch: string;
  onChangePickerSearch: (q: string) => void;
  pickerSortBy: PickerSortBy;
  onChangePickerSortBy: (sort: PickerSortBy) => void;
  pickerCandidatesCount: number;
  paginatedPickerCandidates: ComputedFootage[];
  pickerPage: number;
  pickerPageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  rankings: EpisodeRankingSlot[];
  selectedFootageIds: string[];
  footageToAssignedRankMap: Record<string, RankNumber>;
  onAssignFootageToRank: (rank: RankNumber, footageId: string) => void;
  tagMap: Record<string, CategoryTag>;
  settings: SystemSettings;
  seriesLookbackCount?: number;
  hiddenLookbackCount?: number;
  showLookbackBlockedInPool?: boolean;
  onToggleShowLookbackBlockedInPool?: () => void;
  seriesBlockedEpisodeMap?: Record<string, SeriesLookbackBlockedInfo>;
}

export const CandidateFootagePool: React.FC<CandidateFootagePoolProps> = ({
  className,
  isExpanded = false,
  onCollapseToStrip,
  categoryGroups,
  activeGroup,
  activeCategoryStat,
  scopeSummaryLabel,
  productionTarget,
  activeSubcategory,
  currentSubcategories = [],
  poolCoTagChips,
  coTagAllCount,
  poolCoTagFilterIds = [],
  poolCoTagMatchMode = 'AND',
  onChangePoolCoTagMatchMode,
  onTogglePoolCoTag,
  onClearPoolCoTags,
  computedFootage = [],
  liveCategoryStock,
  poolTabCounts,
  allowCrossCategory,
  onToggleCrossCategory,
  onEnableCrossCategory,
  poolFilterGroupId,
  onChangePoolFilterGroupId,
  poolQuickFilter,
  onChangePoolQuickFilter,
  pickerSearch,
  onChangePickerSearch,
  pickerSortBy,
  onChangePickerSortBy,
  pickerCandidatesCount,
  paginatedPickerCandidates,
  pickerPage,
  pickerPageSize,
  onPageChange,
  onPageSizeChange,
  rankings,
  selectedFootageIds,
  footageToAssignedRankMap,
  onAssignFootageToRank,
  tagMap,
  settings,
  seriesLookbackCount = 5,
  hiddenLookbackCount = 0,
  showLookbackBlockedInPool = false,
  onToggleShowLookbackBlockedInPool,
  seriesBlockedEpisodeMap = {},
}) => {
  const { setPreviewFootageId } = useCMS();

  // Find first empty rank for the 1-click "+ ลงอันดับว่าง" helper
  const nextEmptyRank = useMemo(() => {
    const emptySlot = rankings.find((r) => r.footageId === null);
    return emptySlot ? emptySlot.rank : null;
  }, [rankings]);

  const effectiveScopeLabel =
    scopeSummaryLabel ||
    (activeCategoryStat?.tag.name ? `#${activeCategoryStat.tag.name}` : 'ทุกหมวด');

  const resolvedTabCounts: PoolTabCounts = poolTabCounts || {
    usable: liveCategoryStock.remainingNew + liveCategoryStock.remainingFresh,
    onlyNew: liveCategoryStock.remainingNew,
    onlyFresh: liveCategoryStock.remainingFresh,
    all: pickerCandidatesCount,
  };

  const effectiveCoTagChips: PoolCoTagChip[] = useMemo(() => {
    if (poolCoTagChips) return poolCoTagChips;
    return currentSubcategories.map((sub) => {
      const count = computedFootage.filter((ft) =>
        ft.tags.includes(sub.id)
      ).length;
      return {
        tag: sub,
        count,
        usableInPool: count,
        totalInPool: count,
      };
    });
  }, [poolCoTagChips, currentSubcategories, computedFootage]);

  const allInCurrentTabCount = useMemo(() => {
    if (typeof coTagAllCount === 'number') return coTagAllCount;
    if (poolQuickFilter === 'AVAILABLE_USABLE') return resolvedTabCounts.usable;
    if (poolQuickFilter === 'ONLY_NEW') return resolvedTabCounts.onlyNew;
    if (poolQuickFilter === 'ONLY_FRESH') return resolvedTabCounts.onlyFresh;
    return resolvedTabCounts.all;
  }, [coTagAllCount, poolQuickFilter, resolvedTabCounts]);

  return (
    <div
      className={`ios-glass-card border border-white/90 rounded-2xl p-4 space-y-3.5 transition-colors ${
        className || ''
      }`}
    >
      {/* Header: Title + Cross-Category Toggle + Optional Collapse Button */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100/80">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5 min-w-0">
            <Film className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="whitespace-nowrap font-mono tabular-nums">
              คลังฟุตเทจ ({pickerCandidatesCount} คลิป)
            </span>{' '}
            {allowCrossCategory ? (
              <span className="text-indigo-600 text-xs font-semibold whitespace-nowrap">
                (ข้ามหมวด)
              </span>
            ) : (
              <span
                className="text-slate-500 text-xs font-semibold truncate max-w-[300px]"
                title={effectiveScopeLabel}
              >
                ({effectiveScopeLabel})
              </span>
            )}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleCrossCategory}
            className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
              allowCrossCategory
                ? 'ios-primary-btn text-white border-transparent'
                : 'bg-white/85 text-slate-600 border-indigo-100/90 hover:border-indigo-300/90 hover:text-indigo-700'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{allowCrossCategory ? 'กลับหมวดเดิม' : 'ดึงข้ามหมวด'}</span>
          </button>

          {onCollapseToStrip && (
            <button
              type="button"
              onClick={onCollapseToStrip}
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-slate-600 bg-white/85 hover:bg-indigo-50/80 border border-indigo-100/90 rounded-xl transition-colors cursor-pointer"
              title="ย่อคลังคลิปกลับไปแสดงสูตรด่วนเต็มจอ"
            >
              <span>พับเก็บ</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tier 0 CategoryGroup Filter Bar when Cross-Category Mode is Active */}
      {allowCrossCategory && (
        <div className="bg-indigo-50/50 border border-indigo-100/90 rounded-xl p-2.5 space-y-1.5">
          <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
            <ListFilter className="w-3 h-3 text-indigo-500" />
            <span>กรองตามกลุ่มหมวดหมู่:</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onChangePoolFilterGroupId('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                poolFilterGroupId === 'ALL'
                  ? 'ios-primary-btn text-white'
                  : 'bg-white/90 text-slate-700 border border-indigo-100/90 hover:bg-indigo-50/70'
              }`}
            >
              <Globe className="w-3 h-3" />
              <span>ทุกกลุ่ม</span>
            </button>
            {categoryGroups.map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => onChangePoolFilterGroupId(grp.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                  poolFilterGroupId === grp.id
                    ? 'ios-primary-btn text-white'
                    : 'bg-white/90 text-slate-700 border border-indigo-100/90 hover:bg-indigo-50/70'
                }`}
              >
                <CategoryGroupIcon icon={grp.icon} className="w-3.5 h-3.5 shrink-0" />
                <span>{grp.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Stock Filter Tabs (Exact live counts from active filtered pool) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1">
          {(
            [
              {
                id: 'AVAILABLE_USABLE',
                icon: Zap,
                label: `พร้อมใช้ (${resolvedTabCounts.usable})`,
              },
              {
                id: 'ONLY_NEW',
                icon: Sparkles,
                label: `ใหม่ (${resolvedTabCounts.onlyNew})`,
              },
              {
                id: 'ONLY_FRESH',
                icon: CheckCircle2,
                label: `สด (${resolvedTabCounts.onlyFresh})`,
              },
              {
                id: 'ALL',
                icon: ListFilter,
                label: `ทั้งหมด (${resolvedTabCounts.all})`,
              },
            ] as const
          ).map((tab) => {
            const TabIcon = tab.icon;
            const isTabActive = poolQuickFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangePoolQuickFilter(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer border whitespace-nowrap tabular-nums ${
                  isTabActive
                    ? 'bg-indigo-50/95 text-indigo-800 border-indigo-200/90 shadow-2xs'
                    : 'bg-white/75 text-slate-600 border-indigo-100/90 hover:bg-white'
                }`}
              >
                <TabIcon className="w-3 h-3 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Collapsible 2-Section Co-occurring Tier 2 / Tier 3 Multi-Select Filter Drawer */}
        {onTogglePoolCoTag && onClearPoolCoTags && onChangePoolCoTagMatchMode && (
          <PoolCoTagFilterDrawer
            poolCoTagChips={effectiveCoTagChips}
            selectedCoTagIds={poolCoTagFilterIds}
            coTagMatchMode={poolCoTagMatchMode}
            coTagAllCount={allInCurrentTabCount}
            tagMap={tagMap}
            onToggleCoTag={onTogglePoolCoTag}
            onClearCoTags={onClearPoolCoTags}
            onChangeCoTagMatchMode={onChangePoolCoTagMatchMode}
          />
        )}

        {/* Search & Sort Row */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => onChangePickerSearch(e.target.value)}
              placeholder="ค้นหารหัส FT-XXXX หรือชื่อคลิป..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white/85 border border-indigo-100/90 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={pickerSortBy}
              onChange={(e) => onChangePickerSortBy(e.target.value as PickerSortBy)}
              className="px-2.5 py-1.5 text-xs font-semibold bg-white/85 border border-indigo-100/90 rounded-xl text-slate-800 focus:outline-none focus:border-indigo-400 cursor-pointer"
            >
              <option value="REST_DAYS_DESC">พักนานสุดขึ้นก่อน</option>
              <option value="USAGE_90D_ASC">ใช้ใน 90 วันน้อยสุด</option>
            </select>
          </div>
        </div>

        {/* Series Lookback Guard Inline Bar */}
        {seriesLookbackCount > 0 &&
          (hiddenLookbackCount > 0 || showLookbackBlockedInPool) &&
          onToggleShowLookbackBlockedInPool && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50/75 border border-amber-200/80 text-[11px] text-amber-900">
              <span className="inline-flex items-center gap-1.5 min-w-0 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span className="truncate font-mono tabular-nums">
                  {showLookbackBlockedInPool
                    ? `กำลังแสดงคลิปใน ${seriesLookbackCount} EP ล่าสุด (${hiddenLookbackCount} คลิป)`
                    : `ซ่อนคลิปใน ${seriesLookbackCount} EP ล่าสุด ${hiddenLookbackCount} คลิป`}
                </span>
              </span>
              <button
                type="button"
                onClick={onToggleShowLookbackBlockedInPool}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 hover:bg-amber-100/80 text-amber-900 border border-amber-200/90 font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {showLookbackBlockedInPool ? (
                  <>
                    <EyeOff className="w-3 h-3" />
                    <span>ซ่อนกลับ</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3 h-3" />
                    <span>แสดงดู</span>
                  </>
                )}
              </button>
            </div>
          )}
      </div>

      {/* Candidate Footage Cards */}
      <div
        className={
          isExpanded
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-2.5'
            : 'space-y-2.5'
        }
      >
        {paginatedPickerCandidates.length === 0 ? (
          <div className="p-6 text-center bg-white/70 border border-indigo-100/90 rounded-xl space-y-2">
            <p className="text-xs font-bold text-slate-600">
              {allowCrossCategory
                ? 'ไม่มีฟุตเทจที่ว่างตามตัวกรองนี้ในโหมดข้ามหมวด'
                : `ไม่มีฟุตเทจที่ว่างตามตัวกรองนี้ในกรอบ ${effectiveScopeLabel}`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {poolCoTagFilterIds.length > 0 && onClearPoolCoTags && (
                <button
                  type="button"
                  onClick={onClearPoolCoTags}
                  className="px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50/85 border border-rose-200/85 rounded-lg hover:bg-rose-100/85 cursor-pointer"
                >
                  ล้างตัวกรองแท็กร่วม ({poolCoTagFilterIds.length})
                </button>
              )}
              {poolQuickFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => onChangePoolQuickFilter('ALL')}
                  className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white/90 border border-indigo-100/90 rounded-lg hover:bg-indigo-50/70 cursor-pointer"
                >
                  ดูฟุตทั้งหมดในกรอบนี้ ({resolvedTabCounts.all})
                </button>
              )}
              {!allowCrossCategory && (
                <button
                  type="button"
                  onClick={onEnableCrossCategory}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white ios-primary-btn rounded-lg cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>ดึงฟุตข้ามหมวดอื่นมาช่วยผสม</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          paginatedPickerCandidates.map((ft, idx) => {
            const assignedRank = footageToAssignedRankMap[ft.id];
            const lookbackBlockedInfo = seriesBlockedEpisodeMap[ft.id];
            const collidingPartnerIds = selectedFootageIds.filter(
              (selId) => selId !== ft.id && (ft.coUsedWithMap[selId] || 0) > 0
            );

            return (
              <motion.div
                key={ft.id}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.24,
                  delay: Math.min(idx * 0.025, 0.18),
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <div
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({ type: 'FOOTAGE', footageId: ft.id })
                    );
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  className={`p-3 border rounded-xl transition-colors space-y-2 cursor-grab active:cursor-grabbing ${
                    assignedRank
                      ? 'bg-indigo-50/75 border-indigo-200/90'
                      : 'bg-white/85 border-indigo-100/85 hover:border-indigo-300/90 shadow-2xs'
                  }`}
                >
                <div className="flex items-start gap-2.5">
                  <VideoThumbnailPreview
                    footage={ft}
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewFootageId(ft.id);
                    }}
                  />

                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-mono">
                        <GripVertical className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-extrabold text-slate-900">
                          {ft.id}
                        </span>
                        <span className="text-slate-500 text-[11px] inline-flex items-center gap-1">
                          {ft.ingestionFlow === 'DIRECT_1_TO_1' ? (
                            <>
                              <Video className="w-3 h-3 text-sky-500" />
                              <span>1:1</span>
                            </>
                          ) : (
                            <>
                              <Scissors className="w-3 h-3 text-violet-500" />
                              <span>{ft.sourceId}</span>
                            </>
                          )}
                        </span>
                      </div>

                      <StatusBadge
                        status={ft.cooldownStatus}
                        daysSinceLastUse={ft.daysSinceLastUsed}
                        cooldownDays={settings.cooldownDays}
                        greenReadyDays={settings.greenReadyDays}
                        usageLast90Days={ft.usageLast90Days}
                        totalUsageCount={ft.totalUsageCount}
                        maxTotalUsageCount={settings.maxTotalUsageCount}
                        compact
                      />
                    </div>

                    <div className="text-xs font-bold text-slate-900 line-clamp-1">
                      {ft.title}
                    </div>
                  </div>
                </div>

                {lookbackBlockedInfo && (
                  <div className="text-[11px] text-amber-800 bg-amber-50/85 border border-amber-200/85 rounded-lg px-2 py-1 flex items-center gap-1.5 font-mono tabular-nums">
                    <ShieldCheck className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>
                      เคยใช้ใน EP.{lookbackBlockedInfo.episodeNo} (อันดับ {lookbackBlockedInfo.rank})
                    </span>
                  </div>
                )}

                {collidingPartnerIds.length > 0 && !assignedRank && (
                  <div className="text-[11px] text-rose-700 bg-rose-50/85 border border-rose-200/85 rounded-lg px-2 py-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3 h-3 text-rose-500 shrink-0" />
                    <span>เคยผสมคู่กับ {collidingPartnerIds.join(', ')} ใน EP ก่อนหน้า</span>
                  </div>
                )}

                {/* Bottom Row: Tags + 1-Click [+ ว่าง] or Direct [1][2][3][4][5] Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-indigo-100/75">
                  <div className="flex flex-wrap items-center gap-1">
                    {Array.from(new Set(ft.tags || [])).map((tid) => (
                      <TagPill key={tid} tag={tagMap[tid]} />
                    ))}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!assignedRank && nextEmptyRank && (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => onAssignFootageToRank(nextEmptyRank, ft.id)}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold bg-indigo-50/90 text-indigo-700 border border-indigo-200/90 hover:bg-indigo-600 hover:text-white cursor-pointer flex items-center gap-0.5 mr-1"
                        title={`ใส่ในอันดับที่ ${nextEmptyRank}`}
                      >
                        <Plus className="w-3 h-3" />
                        <span>ลงอันดับ {nextEmptyRank}</span>
                      </motion.button>
                    )}

                    <div className="flex items-center gap-0.5">
                      {RANK_ORDER_1_TO_5.map((rankNum) => {
                        const isAssignedHere = assignedRank === rankNum;
                        const slotHasOtherClip =
                          !isAssignedHere &&
                          Boolean(
                            rankings.find((r) => r.rank === rankNum)?.footageId
                          );

                        return (
                          <motion.button
                            key={rankNum}
                            type="button"
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.92 }}
                            onClick={() => onAssignFootageToRank(rankNum, ft.id)}
                            className={`w-6 h-6 rounded-lg text-xs font-mono font-extrabold cursor-pointer ${
                              isAssignedHere
                                ? rankNum === 1
                                  ? 'bg-amber-400 text-amber-950 shadow-xs'
                                  : 'ios-primary-btn text-white'
                                : slotHasOtherClip
                                ? 'bg-slate-100/85 text-slate-500 border border-slate-200/90 hover:bg-indigo-600 hover:text-white'
                                : rankNum === 1
                                ? 'bg-amber-50/90 text-amber-800 border border-amber-200/90 hover:bg-amber-400 hover:text-amber-950'
                                : 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/90 hover:bg-indigo-600 hover:text-white'
                            }`}
                            title={
                              isAssignedHere
                                ? `อยู่ในอันดับที่ ${rankNum} แล้ว`
                                : slotHasOtherClip
                                ? `แทนที่ฟุตในอันดับที่ ${rankNum}`
                                : `ใส่ในอันดับที่ ${rankNum}`
                            }
                          >
                            {rankNum}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                </div>
              </motion.div>
            );
          })
        )}

        <PaginationBar
          currentPage={pickerPage}
          totalItems={pickerCandidatesCount}
          pageSize={pickerPageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          pageSizeOptions={[6, 8, 12, 20]}
          itemLabel="ฟุตเทจ"
          compact
        />
      </div>
    </div>
  );
};
