import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Sparkles,
  Target,
  Trophy,
  CheckCircle2,
  ListOrdered,
  FileText,
} from 'lucide-react';
import { ActiveNavTab, CategoryMatrixStat } from '../../../context/CMSContext';
import { BuilderScopeMatchMode, BuilderStepNumber } from './builder.types';

interface BuilderStudioHeaderProps {
  nextEpisodeId: string;
  selectedCount: number;
  activeCategoryStat: CategoryMatrixStat | null;
  selectedFacetCount?: number;
  scopeMatchMode?: BuilderScopeMatchMode;
  activeSeriesLabel?: string;
  effectiveEpisodeNo?: number;
  activeBuilderStep: BuilderStepNumber;
  onSelectStep: (step: BuilderStepNumber) => void;
  preselectNotice: string | null;
  onDismissPreselectNotice: () => void;
  savedBannerMessage: string | null;
  onNavigateTab: (tab: ActiveNavTab) => void;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const BuilderStudioHeader: React.FC<BuilderStudioHeaderProps> = ({
  nextEpisodeId,
  selectedCount,
  activeCategoryStat,
  selectedFacetCount = 0,
  scopeMatchMode = 'OR',
  activeSeriesLabel,
  effectiveEpisodeNo = 1,
  activeBuilderStep,
  onSelectStep,
  preselectNotice,
  onDismissPreselectNotice,
  savedBannerMessage,
  onNavigateTab,
}) => {
  const step1Sub = activeSeriesLabel
    ? `${activeSeriesLabel} · EP.${effectiveEpisodeNo}`
    : activeCategoryStat
    ? selectedFacetCount > 0
      ? `#${activeCategoryStat.tag.name} +${selectedFacetCount} (${scopeMatchMode})`
      : `#${activeCategoryStat.tag.name}`
    : 'ยังไม่เลือก';

  const steps = [
    {
      num: 1 as const,
      label: '1. ซีรีส์ & หมวดเป้าหมาย',
      mobileLabel: '1. ซีรีส์/หมวด',
      sub: step1Sub,
      icon: Target,
      isDone: Boolean(activeCategoryStat),
    },
    {
      num: 2 as const,
      label: '2. จัด 5 อันดับ & คัดคลิป',
      mobileLabel: '2. จัด 5 อันดับ',
      sub: `${selectedCount}/5 อันดับ`,
      icon: ListOrdered,
      isDone: selectedCount === 5,
    },
    {
      num: 3 as const,
      label: '3. ข้อมูลตอน & บันทึก',
      mobileLabel: '3. บันทึกตอน',
      sub:
        selectedCount === 5
          ? `EP.${effectiveEpisodeNo} · พร้อมบันทึก`
          : `EP.${effectiveEpisodeNo} · รอครบ 5`,
      icon: FileText,
      isDone: false,
    },
  ];

  return (
    <div className="space-y-3">
      {/* Main Studio Header */}
      <div className="ios-glass-panel border border-white/90 wood:border-[#DFD2C0] rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl ios-primary-btn text-white flex items-center justify-center shrink-0">
              <Trophy className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-xl font-bold text-slate-900 wood:text-[#2C221A] truncate">
                จัดชุดคลิป 5 อันดับ
              </h1>
              <span className="px-2 py-0.5 rounded-lg bg-indigo-50/90 text-indigo-700 border border-indigo-200/80 wood:bg-[#F5EBD9] wood:text-[#7A4E29] wood:border-[#DFCBB1] text-xs font-mono font-bold tabular-nums shrink-0">
                {nextEpisodeId}
              </span>
            </div>
          </div>
        </div>

        {/* Horizontal 3-Step Stepper Bar */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 pt-2.5 border-t border-indigo-100/70 wood:border-[#E5D9C8]">
          {steps.map((st) => {
            const isActive = activeBuilderStep === st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => onSelectStep(st.num)}
                className={`relative text-left p-2 sm:p-2.5 rounded-xl border transition-colors cursor-pointer flex flex-col justify-between gap-1 ${
                  isActive
                    ? 'bg-gradient-to-br from-sky-50/90 via-indigo-50/80 to-pink-50/75 border-indigo-300/90 ring-2 ring-indigo-300/35 shadow-xs wood:from-[#F6EDE0] wood:via-[#F2E6D4] wood:to-[#ECE0CC] wood:border-[#C5A882] wood:ring-[#8C5A32]/20'
                    : 'bg-white/70 hover:bg-white hover:border-indigo-200/80 border-white/90 text-slate-700 wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5] wood:hover:border-[#CBB393] wood:text-[#4A3B2E]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[11px] sm:text-xs font-bold flex items-center gap-1 sm:gap-1.5 min-w-0 ${
                      isActive
                        ? 'text-indigo-950 wood:text-[#2C221A] font-extrabold'
                        : 'text-slate-700 wood:text-[#5C4B3D]'
                    }`}
                  >
                    <st.icon
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 ${
                        isActive
                          ? 'text-indigo-600 wood:text-[#8C5A32]'
                          : 'text-slate-400 wood:text-[#8A7766]'
                      }`}
                    />
                    <span className="hidden sm:inline truncate">{st.label}</span>
                    <span className="sm:hidden truncate">{st.mobileLabel}</span>
                  </span>

                  {st.isDone && (
                    <span className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[9px] sm:text-[10px] shrink-0 font-bold">
                      ✓
                    </span>
                  )}
                </div>

                <div className="text-[10px] sm:text-[11px] font-mono tabular-nums truncate">
                  <span
                    className={`truncate ${
                      isActive
                        ? 'text-indigo-700 wood:text-[#7A4E29] font-semibold'
                        : 'text-slate-500 wood:text-[#786555]'
                    }`}
                  >
                    {st.sub}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Preselect Notice */}
      <AnimatePresence initial={false}>
        {preselectNotice && (
          <motion.div
            key="preselect-notice"
            initial={{ height: 0, opacity: 0, y: -6 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: SLIDE_EASE }}
            className="overflow-hidden"
          >
            <div className="bg-indigo-50/80 border border-indigo-200/80 wood:bg-[#F5EBD9] wood:border-[#DFCBB1] backdrop-blur-sm rounded-xl px-3.5 py-2 flex items-center justify-between gap-3 text-xs font-bold text-indigo-900 wood:text-[#5E3A1E]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 wood:text-[#8C5A32] shrink-0" />
                <span>{preselectNotice}</span>
              </div>
              <button
                type="button"
                onClick={onDismissPreselectNotice}
                className="text-indigo-700 wood:text-[#7A4E29] hover:underline cursor-pointer shrink-0"
              >
                ปิด
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Saved Episode Confirmation Banner */}
      <AnimatePresence initial={false}>
        {savedBannerMessage && (
          <motion.div
            key="saved-banner"
            initial={{ height: 0, opacity: 0, y: -6 }}
            animate={{ height: 'auto', opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: SLIDE_EASE }}
            className="overflow-hidden"
          >
            <div className="bg-emerald-50/85 border border-emerald-200/85 backdrop-blur-sm rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{savedBannerMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('MASTER_ARCHIVE')}
                className="px-3 py-1.5 text-xs font-bold text-white ios-primary-btn rounded-lg whitespace-nowrap cursor-pointer shadow-xs transition-opacity hover:opacity-95"
              >
                เปิดดูคลังคลิปหลัก →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
