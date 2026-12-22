import React from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Compass,
  Layers,
  Package,
  PlusCircle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { CountUpNumber } from '../../ui/CountUpNumber';
import {
  DashboardMetrics,
  DashboardProductionRadarData,
  DashboardViewMode,
  WorkflowStep,
} from './dashboard.types';

interface DashboardStepNavProps {
  activeWorkflowStep: WorkflowStep;
  viewMode: DashboardViewMode;
  setViewMode: (mode: DashboardViewMode) => void;
  handleSelectStep: (step: WorkflowStep) => void;
  metrics: DashboardMetrics;
  productionRadar: DashboardProductionRadarData;
  sourcesCount: number;
  episodesCount: number;
}

export const DashboardStepNav: React.FC<DashboardStepNavProps> = ({
  activeWorkflowStep,
  viewMode,
  setViewMode,
  handleSelectStep,
  metrics,
  productionRadar,
  sourcesCount,
  episodesCount,
}) => {
  return (
    <section className="ios-glass-panel border border-white/90 wood:border-[#DFD2C0] rounded-2xl p-3.5 sm:p-4 space-y-3">
      {/* Compact Header & View Mode Switcher */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Compass className="w-4 h-4 text-indigo-600 wood:text-[#8C5A32]" />
          <span className="text-sm font-bold text-slate-900 wood:text-[#2C221A]">
            ขั้นตอนการผลิต
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-indigo-50/75 border border-indigo-100/70 wood:bg-[#EFE5D6] wood:border-[#DFD2C0] rounded-xl text-xs shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('FOCUS')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'FOCUS'
                ? 'bg-white text-indigo-900 shadow-2xs border border-slate-200/60 wood:bg-[#FFFDF9] wood:text-[#2C221A] wood:border-[#D7C3A8]'
                : 'text-slate-600 hover:text-slate-900 wood:text-[#6B5B4D] wood:hover:text-[#2C221A]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 wood:text-[#8C5A32]" />
            <span>ทีละขั้น</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ALL')}
            className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'ALL'
                ? 'bg-white text-indigo-900 shadow-2xs border border-slate-200/60 wood:bg-[#FFFDF9] wood:text-[#2C221A] wood:border-[#D7C3A8]'
                : 'text-slate-600 hover:text-slate-900 wood:text-[#6B5B4D] wood:hover:text-[#2C221A]'
            }`}
          >
            <Layers className="w-3.5 h-3.5 text-slate-600 wood:text-[#786555]" />
            <span>ทั้งหมด</span>
          </button>
        </div>
      </div>

      {/* 4 Step Cards with Shared Layout Highlight Transition */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Step 1 Card */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={() => handleSelectStep(1)}
          className={`text-left p-3.5 rounded-2xl border cursor-pointer flex flex-col justify-between gap-2 relative overflow-hidden ${
            activeWorkflowStep === 1
              ? 'bg-white/95 border-indigo-300/90 text-slate-900 wood:bg-[#FFFDF9] wood:border-[#C5A882] wood:text-[#2C221A]'
              : 'bg-white/65 hover:bg-white/95 border-white/90 hover:border-indigo-200/80 text-slate-700 wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5] wood:hover:border-[#CBB393] wood:text-[#4A3B2E] shadow-2xs'
          }`}
        >
          {activeWorkflowStep === 1 && (
            <motion.div
              layoutId="active-workflow-step-highlight"
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="absolute inset-0 rounded-2xl border-2 border-indigo-400/90 shadow-[0_6px_22px_rgba(99,102,241,0.18)] wood:border-[#8C5A32]/75 wood:shadow-[0_6px_20px_rgba(138,88,55,0.14)] pointer-events-none"
            />
          )}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                  activeWorkflowStep === 1
                    ? 'ios-primary-btn text-white'
                    : 'bg-indigo-100/80 text-indigo-800 wood:bg-[#F1E4D1] wood:text-[#7A4E29]'
                }`}
              >
                1
              </span>
              <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] inline-flex items-center gap-1.5 truncate">
                <PlusCircle className="w-3.5 h-3.5 text-indigo-600 wood:text-[#8C5A32] shrink-0" />
                <span className="truncate">นำเข้าฟุตเทจ</span>
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 wood:text-[#7A4E29] wood:bg-[#F5EBD9] wood:border-[#DFCBB1] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
              <CountUpNumber value={metrics.total} suffix=" คลิป" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 wood:text-[#786555] relative z-10">
            <span>
              1:1 (<CountUpNumber value={metrics.directCount} />) · 1:N (
              <CountUpNumber value={metrics.splitCount} />)
            </span>
            <span className="text-slate-600 wood:text-[#5C4B3D] font-semibold">
              <CountUpNumber value={sourcesCount} suffix=" ต้นฉบับ" />
            </span>
          </div>
        </motion.button>

        {/* Step 2 Card */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={() => handleSelectStep(2)}
          className={`text-left p-3.5 rounded-2xl border cursor-pointer flex flex-col justify-between gap-2 relative overflow-hidden ${
            activeWorkflowStep === 2
              ? 'bg-white/95 border-emerald-300/90 text-slate-900 wood:bg-[#FFFDF9] wood:border-[#9EC2A8] wood:text-[#2C221A]'
              : 'bg-white/65 hover:bg-white/95 border-white/90 hover:border-emerald-200/80 text-slate-700 wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5] wood:hover:border-[#B6D0BD] wood:text-[#4A3B2E] shadow-2xs'
          }`}
        >
          {activeWorkflowStep === 2 && (
            <motion.div
              layoutId="active-workflow-step-highlight"
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="absolute inset-0 rounded-2xl border-2 border-emerald-400/90 shadow-[0_6px_22px_rgba(16,185,129,0.18)] wood:border-[#4A7C59]/80 wood:shadow-[0_6px_20px_rgba(59,104,69,0.15)] pointer-events-none"
            />
          )}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                  activeWorkflowStep === 2
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-100/80 text-emerald-800'
                }`}
              >
                2
              </span>
              <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] inline-flex items-center gap-1.5 truncate">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="truncate">เช็กสถานะฟุต</span>
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap tabular-nums">
              <CountUpNumber value={metrics.usableTotal} prefix="พร้อมใช้ + ใหม่ " />
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-[11px] font-mono tabular-nums text-slate-600 wood:text-[#6B5B4D] relative z-10">
            <span className="inline-flex items-center gap-1" title="คลิปใหม่">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              <CountUpNumber value={metrics.newCount} />
            </span>
            <span className="inline-flex items-center gap-1" title="พร้อมใช้">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <CountUpNumber value={metrics.readyCount} />
            </span>
            <span className="inline-flex items-center gap-1" title="ใช้ถี่">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <CountUpNumber value={metrics.warningCount} />
            </span>
            <span className="inline-flex items-center gap-1" title="ติดคูลดาวน์">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              <CountUpNumber value={metrics.cooldownCount} />
            </span>
          </div>
        </motion.button>

        {/* Step 3 Card */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={() => handleSelectStep(3)}
          className={`text-left p-3.5 rounded-2xl border cursor-pointer flex flex-col justify-between gap-2 relative overflow-hidden ${
            activeWorkflowStep === 3
              ? 'bg-white/95 border-indigo-300/90 text-slate-900 wood:bg-[#FFFDF9] wood:border-[#C5A882] wood:text-[#2C221A]'
              : 'bg-white/65 hover:bg-white/95 border-white/90 hover:border-indigo-200/80 text-slate-700 wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5] wood:hover:border-[#CBB393] wood:text-[#4A3B2E] shadow-2xs'
          }`}
        >
          {activeWorkflowStep === 3 && (
            <motion.div
              layoutId="active-workflow-step-highlight"
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="absolute inset-0 rounded-2xl border-2 border-indigo-400/90 shadow-[0_6px_22px_rgba(99,102,241,0.18)] wood:border-[#8C5A32]/75 wood:shadow-[0_6px_20px_rgba(138,88,55,0.14)] pointer-events-none"
            />
          )}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                  activeWorkflowStep === 3
                    ? 'ios-primary-btn text-white'
                    : 'bg-indigo-100/80 text-indigo-800 wood:bg-[#F1E4D1] wood:text-[#7A4E29]'
                }`}
              >
                3
              </span>
              <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] inline-flex items-center gap-1.5 truncate">
                <Trophy className="w-3.5 h-3.5 text-amber-500 wood:text-[#B4742A] shrink-0" />
                <span className="truncate">จัด 5 อันดับ</span>
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 border border-indigo-200/80 wood:text-[#7A4E29] wood:bg-[#F5EBD9] wood:border-[#DFCBB1] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
              <CountUpNumber value={metrics.totalProducibleEps} suffix=" EP" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 wood:text-[#786555] relative z-10">
            <span className="text-emerald-700 font-semibold">
              <CountUpNumber
                value={productionRadar.readyCategories.length}
                prefix="พร้อมทำ "
                suffix=" หมวด"
              />
            </span>
            <span>
              <CountUpNumber
                value={productionRadar.almostReadyCategories.length}
                prefix="ใกล้ครบ "
              />
            </span>
          </div>
        </motion.button>

        {/* Step 4 Card */}
        <motion.button
          type="button"
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          onClick={() => handleSelectStep(4)}
          className={`text-left p-3.5 rounded-2xl border cursor-pointer flex flex-col justify-between gap-2 relative overflow-hidden ${
            activeWorkflowStep === 4
              ? 'bg-white/95 border-indigo-300/90 text-slate-900 wood:bg-[#FFFDF9] wood:border-[#C5A882] wood:text-[#2C221A]'
              : 'bg-white/65 hover:bg-white/95 border-white/90 hover:border-indigo-200/80 text-slate-700 wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5] wood:hover:border-[#CBB393] wood:text-[#4A3B2E] shadow-2xs'
          }`}
        >
          {activeWorkflowStep === 4 && (
            <motion.div
              layoutId="active-workflow-step-highlight"
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              className="absolute inset-0 rounded-2xl border-2 border-indigo-400/90 shadow-[0_6px_22px_rgba(99,102,241,0.18)] wood:border-[#8C5A32]/75 wood:shadow-[0_6px_20px_rgba(138,88,55,0.14)] pointer-events-none"
            />
          )}
          <div className="flex items-center justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                  activeWorkflowStep === 4
                    ? 'ios-primary-btn text-white'
                    : 'bg-purple-100/80 text-purple-800 wood:bg-[#E7EFE9] wood:text-[#355E3E]'
                }`}
              >
                4
              </span>
              <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] inline-flex items-center gap-1.5 truncate">
                <Package className="w-3.5 h-3.5 text-purple-600 wood:text-[#8C5A32] shrink-0" />
                <span className="truncate">คลัง EP &amp; สถิติ</span>
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold text-purple-700 bg-purple-50 border border-purple-200/80 wood:text-[#7A4E29] wood:bg-[#F5EBD9] wood:border-[#DFCBB1] px-1.5 py-0.5 rounded-md shrink-0 tabular-nums">
              <CountUpNumber value={episodesCount} suffix=" EP" />
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-500 wood:text-[#786555] relative z-10">
            <span>
              <CountUpNumber value={metrics.utilizationRate} prefix="ใช้ซ้ำ " suffix="%" />
            </span>
            <span>
              <CountUpNumber
                value={Number(metrics.avgUsagePerClip) || 0}
                decimals={1}
                prefix="เฉลี่ย "
                suffix="x"
              />
            </span>
          </div>
        </motion.button>
      </div>
    </section>
  );
};
