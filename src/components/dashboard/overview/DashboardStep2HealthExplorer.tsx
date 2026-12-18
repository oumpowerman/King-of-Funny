import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Film,
  Filter,
  Repeat,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag, SystemSettings } from '../../../types/tag.types';
import { CountUpNumber } from '../../ui/CountUpNumber';
import {
  DashboardMetrics,
  DashboardViewMode,
  FlowFilter,
  FootageSortMode,
  getStatusBadgeConfig,
  StatusFilter,
  stepSectionVariants,
  StepTransitionDirection,
  WorkflowStep,
} from './dashboard.types';
import { DashboardFootageExplorerTable } from './DashboardFootageExplorerTable';

interface DashboardStep2HealthExplorerProps {
  activeWorkflowStep: WorkflowStep;
  stepDirection?: StepTransitionDirection;
  viewMode: DashboardViewMode;
  handleSelectStep: (step: WorkflowStep) => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (val: string) => void;
  activeStatusFilter: StatusFilter;
  setActiveStatusFilter: React.Dispatch<React.SetStateAction<StatusFilter>>;
  activeFlowFilter: FlowFilter;
  setActiveFlowFilter: (flow: FlowFilter) => void;
  setActiveCategoryIdFilter: React.Dispatch<React.SetStateAction<string | null>>;
  footageSortMode: FootageSortMode;
  setFootageSortMode: (sort: FootageSortMode) => void;
  footageLimit: number;
  setFootageLimit: React.Dispatch<React.SetStateAction<number>>;
  metrics: DashboardMetrics;
  settings: SystemSettings;
  isStatusRulesExpanded?: boolean;
  setIsStatusRulesExpanded?: React.Dispatch<React.SetStateAction<boolean>>;
  setIsStatusRuleModalOpen?: (open: boolean) => void;
  hasAnyActiveFilter: boolean;
  resetAllFilters: () => void;
  filteredFootages: ComputedFootage[];
  tagMap: Record<string, CategoryTag>;
  copiedId: string | null;
  handleCopyText: (id: string, text: string, e?: React.MouseEvent) => void;
  setTraceabilityFootageId: (id: string | null) => void;
}

export const DashboardStep2HealthExplorer: React.FC<
  DashboardStep2HealthExplorerProps
> = ({
  activeWorkflowStep,
  stepDirection = 1,
  viewMode,
  handleSelectStep,
  globalSearchQuery,
  setGlobalSearchQuery,
  activeStatusFilter,
  setActiveStatusFilter,
  activeFlowFilter,
  setActiveFlowFilter,
  setActiveCategoryIdFilter,
  footageSortMode,
  setFootageSortMode,
  footageLimit,
  setFootageLimit,
  metrics,
  settings,
  hasAnyActiveFilter,
  resetAllFilters,
  filteredFootages,
  tagMap,
  copiedId,
  handleCopyText,
  setTraceabilityFootageId,
}) => {
  return (
    <motion.section
      id="step-section-2"
      custom={stepDirection}
      variants={stepSectionVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className={`ios-glass-panel border rounded-2xl p-4 sm:p-5 space-y-4 ${
        activeWorkflowStep === 2 && viewMode === 'FOCUS'
          ? 'border-emerald-300/90 shadow-[0_10px_32px_rgba(16,185,129,0.12)] ring-1 ring-emerald-400/25'
          : 'border-white/90'
      }`}
    >
      {/* Step 2 Header & Compact ROI Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-indigo-100/70">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>เช็กสถานะฟุตเทจ</span>
          </h2>
          <span className="font-mono text-[11px] text-slate-600 bg-white/75 px-2.5 py-0.5 rounded-lg border border-indigo-100/80 tabular-nums inline-flex items-center gap-1.5">
            <Repeat className="w-3 h-3 text-indigo-600" />
            <span>
              ใช้ซ้ำ{' '}
              <strong className="text-indigo-700">
                <CountUpNumber value={metrics.utilizationRate} suffix="%" />
              </strong>{' '}
              ·{' '}
              <CountUpNumber
                value={Number(metrics.avgUsagePerClip) || 0}
                decimals={1}
                prefix="เฉลี่ย "
                suffix="x"
              />
            </span>
          </span>
        </div>

        {viewMode === 'FOCUS' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSelectStep(1)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>ก่อนหน้า</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectStep(3)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <span>ถัดไป: จัด 5 อันดับ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Omni Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-indigo-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={globalSearchQuery}
          onChange={(e) => setGlobalSearchQuery(e.target.value)}
          placeholder="ค้นหารหัส, ชื่อคลิป, มุก, #หมวดหมู่..."
          className="w-full pl-10 pr-10 py-2 text-xs sm:text-sm bg-white/80 hover:bg-white/95 focus:bg-white border border-indigo-100/90 focus:border-indigo-400 rounded-xl text-slate-900 placeholder:text-slate-400 outline-none transition-all"
        />
        {globalSearchQuery && (
          <button
            type="button"
            onClick={() => setGlobalSearchQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg bg-slate-200/80 hover:bg-slate-300 text-slate-700 cursor-pointer"
            title="ล้างคำค้น"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 5 Interactive Status Filter Cards (No duplicate icons, no redundant '· กรองดู' text) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card 1: ALL */}
        <button
          type="button"
          onClick={() => setActiveStatusFilter('ALL')}
          className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeStatusFilter === 'ALL'
              ? 'ios-primary-btn text-white border-transparent shadow-sm'
              : 'bg-white/75 hover:bg-white text-slate-900 border-white/90 shadow-2xs'
          }`}
        >
          <span className="text-xs font-bold opacity-85 inline-flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 opacity-80" />
            <span>ทั้งหมด</span>
          </span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
            <CountUpNumber value={metrics.total} />
          </div>
          <div
            className={`text-[11px] font-mono truncate ${
              activeStatusFilter === 'ALL' ? 'text-white/80' : 'text-slate-500'
            }`}
          >
            1:1 (<CountUpNumber value={metrics.directCount} />) · 1:N (
            <CountUpNumber value={metrics.splitCount} />)
          </div>
        </button>

        {/* Card 2: NEW_UNTOUCHED (Blue) */}
        <button
          type="button"
          onClick={() =>
            setActiveStatusFilter((prev) =>
              prev === 'NEW_UNTOUCHED' ? 'ALL' : 'NEW_UNTOUCHED'
            )
          }
          className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeStatusFilter === 'NEW_UNTOUCHED'
              ? 'bg-sky-600 text-white border-sky-700 shadow-sm'
              : 'bg-sky-50/70 hover:bg-sky-100/70 text-sky-950 border-sky-200/90 shadow-2xs'
          }`}
        >
          <span className="text-xs font-bold inline-flex items-center gap-1.5">
            <Sparkles
              className={`w-3.5 h-3.5 shrink-0 ${
                activeStatusFilter === 'NEW_UNTOUCHED' ? 'text-white' : 'text-sky-600'
              }`}
            />
            <span>คลิปใหม่</span>
          </span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
            <CountUpNumber value={metrics.newCount} />
          </div>
          <div
            className={`text-[11px] font-mono truncate ${
              activeStatusFilter === 'NEW_UNTOUCHED' ? 'text-sky-100' : 'text-sky-700'
            }`}
          >
            ยังไม่เคยใช้
          </div>
        </button>

        {/* Card 3: READY_FRESH (Green) */}
        <button
          type="button"
          onClick={() =>
            setActiveStatusFilter((prev) =>
              prev === 'READY_FRESH' ? 'ALL' : 'READY_FRESH'
            )
          }
          className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeStatusFilter === 'READY_FRESH'
              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
              : 'bg-emerald-50/70 hover:bg-emerald-100/70 text-emerald-950 border-emerald-200/90 shadow-2xs'
          }`}
        >
          <span className="text-xs font-bold inline-flex items-center gap-1.5">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                activeStatusFilter === 'READY_FRESH' ? 'text-white' : 'text-emerald-600'
              }`}
            />
            <span>พร้อมใช้</span>
          </span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
            <CountUpNumber value={metrics.readyCount} />
          </div>
          <div
            className={`text-[11px] font-mono truncate ${
              activeStatusFilter === 'READY_FRESH' ? 'text-emerald-100' : 'text-emerald-700'
            }`}
          >
            พัก ≥{settings.greenReadyDays ?? 21}ว.
          </div>
        </button>

        {/* Card 4: HIGH_VELOCITY_WARNING (Yellow) */}
        <button
          type="button"
          onClick={() =>
            setActiveStatusFilter((prev) =>
              prev === 'HIGH_VELOCITY_WARNING' ? 'ALL' : 'HIGH_VELOCITY_WARNING'
            )
          }
          className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeStatusFilter === 'HIGH_VELOCITY_WARNING'
              ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
              : 'bg-amber-50/70 hover:bg-amber-100/70 text-amber-950 border-amber-200/90 shadow-2xs'
          }`}
        >
          <span className="text-xs font-bold inline-flex items-center gap-1.5">
            <AlertTriangle
              className={`w-3.5 h-3.5 shrink-0 ${
                activeStatusFilter === 'HIGH_VELOCITY_WARNING'
                  ? 'text-white'
                  : 'text-amber-600'
              }`}
            />
            <span>ใช้ถี่</span>
          </span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
            <CountUpNumber value={metrics.warningCount} />
          </div>
          <div
            className={`text-[11px] font-mono truncate ${
              activeStatusFilter === 'HIGH_VELOCITY_WARNING'
                ? 'text-amber-50'
                : 'text-amber-800'
            }`}
          >
            ≥{settings.maxUsagePer90Days} ครั้ง/90ว.
          </div>
        </button>

        {/* Card 5: RECENT_COOLDOWN (Red) */}
        <button
          type="button"
          onClick={() =>
            setActiveStatusFilter((prev) =>
              prev === 'RECENT_COOLDOWN' ? 'ALL' : 'RECENT_COOLDOWN'
            )
          }
          className={`col-span-2 sm:col-span-1 text-left p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1 ${
            activeStatusFilter === 'RECENT_COOLDOWN'
              ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
              : 'bg-rose-50/70 hover:bg-rose-100/70 text-rose-950 border-rose-200/90 shadow-2xs'
          }`}
        >
          <span className="text-xs font-bold inline-flex items-center gap-1.5">
            <Clock
              className={`w-3.5 h-3.5 shrink-0 ${
                activeStatusFilter === 'RECENT_COOLDOWN' ? 'text-white' : 'text-rose-600'
              }`}
            />
            <span>ติดคูลดาวน์</span>
          </span>
          <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums">
            <CountUpNumber value={metrics.cooldownCount} />
          </div>
          <div
            className={`text-[11px] font-mono truncate ${
              activeStatusFilter === 'RECENT_COOLDOWN' ? 'text-rose-100' : 'text-rose-700'
            }`}
          >
            พัก &lt;{settings.cooldownDays}ว.
          </div>
        </button>
      </div>

      {/* Active Filter Indicator Strip */}
      <AnimatePresence>
        {hasAnyActiveFilter && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="flex flex-wrap items-center justify-between gap-2 text-xs bg-indigo-50/80 border border-indigo-200/90 rounded-xl px-3 py-2"
          >
            <div className="flex flex-wrap items-center gap-2 text-indigo-950 font-medium">
              <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>ตัวกรอง:</span>
              {globalSearchQuery && (
                <span className="font-mono font-bold text-indigo-700">
                  &quot;{globalSearchQuery}&quot;
                </span>
              )}
              {activeStatusFilter !== 'ALL' && (
                <span className="font-bold text-indigo-700 inline-flex items-center gap-1.5">
                  · {getStatusBadgeConfig(activeStatusFilter).label}
                </span>
              )}
              {activeFlowFilter !== 'ALL' && (
                <span className="font-bold text-indigo-700">
                  · {activeFlowFilter === 'DIRECT_1_TO_1' ? '1:1 เดี่ยว' : '1:N หั่นไลฟ์'}
                </span>
              )}
              <span className="font-mono text-slate-600">
                ({filteredFootages.length} คลิป)
              </span>
            </div>

            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>ล้าง</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Footage Table */}
      <DashboardFootageExplorerTable
        filteredFootages={filteredFootages}
        footageLimit={footageLimit}
        setFootageLimit={setFootageLimit}
        activeFlowFilter={activeFlowFilter}
        setActiveFlowFilter={setActiveFlowFilter}
        footageSortMode={footageSortMode}
        setFootageSortMode={setFootageSortMode}
        setActiveCategoryIdFilter={setActiveCategoryIdFilter}
        tagMap={tagMap}
        copiedId={copiedId}
        handleCopyText={handleCopyText}
        setTraceabilityFootageId={setTraceabilityFootageId}
        resetAllFilters={resetAllFilters}
      />
    </motion.section>
  );
};
