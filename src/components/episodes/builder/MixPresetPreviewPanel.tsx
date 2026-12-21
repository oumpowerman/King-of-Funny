import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Bookmark, Zap } from 'lucide-react';
import {
  BuiltInMixPreset,
  SavedMixPreset,
} from '../../../types/mixPreset.types';
import {
  formatCompactSlotRule,
  MIX_PRESET_CATEGORIES,
  MIX_PRESET_MIN_LOOKBACK_GUARD,
  SlotRuleTone,
} from '../../../constants/mixPresetCatalog';

export type SelectedMixPresetItem =
  | { kind: 'BUILT_IN'; preset: BuiltInMixPreset }
  | { kind: 'SAVED'; preset: SavedMixPreset };

interface MixPresetPreviewPanelProps {
  item: SelectedMixPresetItem | null;
  effectiveLookbackGuard: number;
  seriesEpisodesCount: number;
  onApply: (item: SelectedMixPresetItem) => void;
}

const RANK_ORDER_5_TO_1: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

const RANK_TONE_CLASSES: Record<SlotRuleTone, string> = {
  sky: 'text-sky-700 bg-sky-50 border-sky-200/90',
  emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200/90',
  amber: 'text-amber-800 bg-amber-50 border-amber-200/90',
  violet: 'text-violet-700 bg-violet-50 border-violet-200/90',
  slate: 'text-slate-700 bg-slate-100 border-slate-200/90',
};

export const MixPresetPreviewPanel: React.FC<MixPresetPreviewPanelProps> = ({
  item,
  effectiveLookbackGuard,
  seriesEpisodesCount,
  onApply,
}) => {
  if (!item) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.16, ease: SMOOTH_EASE }}
        className="h-full flex items-center justify-center text-center text-xs text-slate-400 px-4"
      >
        ชี้หรือเลือกสูตรด้านซ้ายเพื่อดูโครงสร้าง 5→1
      </motion.div>
    );
  }

  const isSaved = item.kind === 'SAVED';
  const name = item.preset.name;
  const previewKey = `${item.kind}-${item.preset.id}`;
  const enforcedGuard = Math.max(
    MIX_PRESET_MIN_LOOKBACK_GUARD,
    effectiveLookbackGuard,
    isSaved ? item.preset.lookbackGuardCount : item.preset.minLookbackGuard
  );

  const categoryLabel = isSaved
    ? 'สูตรทีมบันทึก'
    : MIX_PRESET_CATEGORIES.find((c) => c.id === item.preset.category)?.label ||
      'สูตรมาตรฐาน';

  const hasHistorySlot = item.preset.slotRules.some(
    (r) => r.sourceType === 'SERIES_HISTORY'
  );
  const needsHistoryWarning =
    hasHistorySlot &&
    seriesEpisodesCount > 0 &&
    seriesEpisodesCount < enforcedGuard + 5;

  return (
    <div className="flex flex-col justify-between gap-3 h-full min-w-0">
      <div className="min-w-0 flex-1 overflow-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={previewKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            className="space-y-3 min-w-0"
          >
            {/* Title & 1-line summary (flat, zero nested box) */}
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-indigo-600">
                {isSaved && <Bookmark className="w-3 h-3 shrink-0" />}
                <span className="truncate">{categoryLabel}</span>
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">
                {name}
              </h3>
              {item.kind === 'BUILT_IN' && (
                <p className="text-[11px] text-slate-500 leading-snug line-clamp-2">
                  {item.preset.summary}
                </p>
              )}
            </div>

            {/* Real contextual warning only when history episodes are sparse */}
            {needsHistoryWarning && (
              <div className="flex items-start gap-1.5 text-[11px] text-amber-800 leading-snug">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <span className="font-mono tabular-nums">
                  มีเพียง {seriesEpisodesCount} EP ในซีรีส์ — ตอนเก่าที่พ้น{' '}
                  {enforcedGuard} EP อาจมีไม่ครบ 5 คลิป
                </span>
              </div>
            )}

            {/* Slim hairline-separated 5 → 1 breakdown with subtle cascade */}
            <div className="divide-y divide-indigo-100/70 border-y border-indigo-100/80">
              {RANK_ORDER_5_TO_1.map((rankNum, idx) => {
                const rule = item.preset.slotRules.find(
                  (r) => r.rank === rankNum
                );
                if (!rule) return null;
                const compact = formatCompactSlotRule(rule);
                return (
                  <motion.div
                    key={rankNum}
                    initial={{ opacity: 0, x: 6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.17,
                      delay: idx * 0.022,
                      ease: SMOOTH_EASE,
                    }}
                    className="py-2 flex items-center gap-2.5 min-w-0"
                  >
                    <span
                      className={`w-6 h-6 rounded-lg border text-[11px] font-mono tabular-nums font-extrabold flex items-center justify-center shrink-0 ${RANK_TONE_CLASSES[compact.tone]}`}
                    >
                      {rankNum}
                    </span>
                    <span className="text-xs font-semibold text-slate-800 truncate flex-1 min-w-0">
                      {compact.label}
                    </span>
                    {compact.tag && (
                      <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                        {compact.tag}
                      </span>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pinned tactile Apply action bar (zero CSS transition conflicts) */}
      <div className="shrink-0 pt-1">
        <motion.button
          type="button"
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.985 }}
          transition={{ duration: 0.12, ease: SMOOTH_EASE }}
          onClick={() => onApply(item)}
          className="w-full min-h-[40px] px-4 py-2 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span>ใช้สูตรนี้</span>
        </motion.button>
      </div>
    </div>
  );
};
