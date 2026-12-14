import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  BookmarkPlus,
  CopyCheck,
  Globe,
  History,
  Lock,
  Play,
  Unlock,
} from 'lucide-react';
import {
  SeriesRankTargetFilter,
  SlotMixRule,
  SlotMixSourceType,
} from '../../../types/mixPreset.types';
import { RankNumber } from './builder.types';

interface BuilderCustomSlotMixPanelProps {
  compact?: boolean;
  slotRules: SlotMixRule[];
  seriesEpisodesCount: number;
  onToggleSlotLock: (rank: RankNumber) => void;
  onUpdateSlotRule: (rank: RankNumber, patch: Partial<SlotMixRule>) => void;
  onApplyRuleToAllSlots: (sourceRule: SlotMixRule) => void;
  onApplyCustomMix: () => void;
  onSavePreset: (name: string) => void;
}

const SOURCE_TYPE_OPTIONS: { value: SlotMixSourceType; label: string }[] = [
  { value: 'NEW', label: 'ฟุตใหม่ (NEW)' },
  { value: 'FRESH', label: 'ฟุตสด (FRESH)' },
  { value: 'RETRO_CUSTOM', label: 'เก่าย้อนยุค' },
  { value: 'SERIES_HISTORY', label: 'ดึงข้ามตอน (ประวัติซีรีส์)' },
  { value: 'ANY_USABLE', label: 'พร้อมใช้ใดก็ได้' },
];

const REST_DAY_OPTIONS = [
  { value: 0, label: 'พักถึงเกณฑ์' },
  { value: 30, label: 'พัก ≥ 30 วัน' },
  { value: 60, label: 'พัก ≥ 60 วัน' },
  { value: 90, label: 'พัก ≥ 90 วัน' },
];

const SERIES_WINDOW_OPTIONS = [
  { value: 1, label: 'EP ที่แล้ว' },
  { value: 3, label: '3 EP ล่าสุด' },
  { value: 5, label: '5 EP ล่าสุด' },
  { value: 10, label: '10 EP ล่าสุด' },
  { value: 0, label: 'ทุก EP ในซีรีส์' },
];

const SERIES_RANK_FILTER_OPTIONS: {
  value: SeriesRankTargetFilter;
  label: string;
}[] = [
  { value: 'ANY', label: 'อันดับใดก็ได้' },
  { value: 'RANK_1', label: 'เฉพาะอันดับ 1' },
  { value: 'RANK_2', label: 'เฉพาะอันดับ 2' },
  { value: 'RANK_3', label: 'เฉพาะอันดับ 3' },
  { value: 'RANK_4', label: 'เฉพาะอันดับ 4' },
  { value: 'RANK_5', label: 'เฉพาะอันดับ 5' },
  { value: 'TOP_3', label: 'ท็อป 3 (1-3)' },
];

export const BuilderCustomSlotMixPanel: React.FC<
  BuilderCustomSlotMixPanelProps
> = ({
  compact = false,
  slotRules,
  seriesEpisodesCount,
  onToggleSlotLock,
  onUpdateSlotRule,
  onApplyRuleToAllSlots,
  onApplyCustomMix,
  onSavePreset,
}) => {
  const [presetName, setPresetName] = useState('');

  const usesSeriesHistory = slotRules.some(
    (r) => r.sourceType === 'SERIES_HISTORY'
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setPresetName('');
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-xl bg-white/75 backdrop-blur-md border border-indigo-100/90 p-2.5 sm:p-3 space-y-2.5"
    >
      {/* 5 Slot Rules */}
      <div className="space-y-1.5">
        {slotRules.map((rule) => {
          const isHistory = rule.sourceType === 'SERIES_HISTORY';
          const isFreshOrRetro =
            rule.sourceType === 'FRESH' || rule.sourceType === 'RETRO_CUSTOM';

          return (
            <div
              key={rule.rank}
              className={`flex flex-wrap items-center gap-1.5 rounded-xl border px-2 py-1.5 ${
                rule.locked
                  ? 'bg-amber-50/75 border-amber-200/90'
                  : isHistory
                  ? 'bg-violet-50/65 border-violet-200/85'
                  : 'bg-white/90 border-indigo-100/85'
              }`}
            >
              {/* Rank Badge */}
              <span
                className={`w-6 h-6 rounded-lg font-mono text-xs font-extrabold tabular-nums flex items-center justify-center shrink-0 ${
                  rule.rank === 1
                    ? 'bg-amber-100 text-amber-900 border border-amber-300/80'
                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200/80'
                }`}
              >
                {rule.rank}
              </span>

              {/* Lock Slot Button */}
              <button
                type="button"
                onClick={() => onToggleSlotLock(rule.rank)}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer shrink-0 transition-colors ${
                  rule.locked
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-white text-slate-400 border-indigo-100/90 hover:text-indigo-700 hover:border-indigo-200'
                }`}
                title={
                  rule.locked
                    ? 'ปลดล็อกช่องนี้'
                    : 'ล็อกคลิปในช่องนี้ไว้ไม่ให้เปลี่ยนตอนสุ่มใหม่'
                }
                aria-label={
                  rule.locked ? `ปลดล็อกอันดับ ${rule.rank}` : `ล็อกอันดับ ${rule.rank}`
                }
              >
                {rule.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Source Type Select */}
              <select
                value={rule.sourceType}
                disabled={rule.locked}
                onChange={(e) => {
                  const nextType = e.target.value as SlotMixSourceType;
                  onUpdateSlotRule(rule.rank, {
                    sourceType: nextType,
                    minRestDays:
                      nextType === 'RETRO_CUSTOM'
                        ? rule.minRestDays && rule.minRestDays >= 30
                          ? rule.minRestDays
                          : 60
                        : nextType === 'FRESH'
                        ? rule.minRestDays ?? 0
                        : 0,
                    seriesLookbackCount: rule.seriesLookbackCount ?? 5,
                    targetRankFilter: rule.targetRankFilter ?? 'ANY',
                  });
                }}
                aria-label={`แหล่งฟุตอันดับ ${rule.rank}`}
                className={`px-2 py-1 text-xs font-bold rounded-lg border bg-white text-slate-800 focus:outline-none focus:border-indigo-400 disabled:opacity-50 cursor-pointer ${
                  compact ? 'min-w-[130px] flex-1' : 'min-w-[155px]'
                }`}
              >
                {SOURCE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Conditional Params: FRESH / RETRO_CUSTOM */}
              {isFreshOrRetro && (
                <select
                  value={rule.minRestDays ?? (rule.sourceType === 'RETRO_CUSTOM' ? 60 : 0)}
                  disabled={rule.locked}
                  onChange={(e) =>
                    onUpdateSlotRule(rule.rank, {
                      minRestDays: Number(e.target.value),
                    })
                  }
                  aria-label={`ระยะพักอันดับ ${rule.rank}`}
                  className="px-2 py-1 text-xs font-semibold rounded-lg border border-indigo-100/90 bg-white text-slate-700 focus:outline-none focus:border-indigo-400 disabled:opacity-50 cursor-pointer font-mono tabular-nums"
                >
                  {REST_DAY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}

              {/* Conditional Params: SERIES_HISTORY */}
              {isHistory && (
                <>
                  <select
                    value={rule.seriesLookbackCount ?? 5}
                    disabled={rule.locked}
                    onChange={(e) =>
                      onUpdateSlotRule(rule.rank, {
                        seriesLookbackCount: Number(e.target.value),
                      })
                    }
                    aria-label={`ขอบเขต EP ย้อนหลังอันดับ ${rule.rank}`}
                    className="px-2 py-1 text-xs font-semibold rounded-lg border border-violet-200/90 bg-white text-violet-900 focus:outline-none focus:border-violet-400 disabled:opacity-50 cursor-pointer font-mono tabular-nums"
                  >
                    {SERIES_WINDOW_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={rule.targetRankFilter ?? 'ANY'}
                    disabled={rule.locked}
                    onChange={(e) =>
                      onUpdateSlotRule(rule.rank, {
                        targetRankFilter: e.target
                          .value as SeriesRankTargetFilter,
                      })
                    }
                    aria-label={`อันดับเดิมที่ดึงอันดับ ${rule.rank}`}
                    className="px-2 py-1 text-xs font-semibold rounded-lg border border-violet-200/90 bg-white text-violet-900 focus:outline-none focus:border-violet-400 disabled:opacity-50 cursor-pointer"
                  >
                    {SERIES_RANK_FILTER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </>
              )}

              {/* Right Utilities: Cross-Category + Apply All */}
              <div className="flex items-center gap-1 ml-auto shrink-0">
                {!isHistory && (
                  <button
                    type="button"
                    disabled={rule.locked}
                    onClick={() =>
                      onUpdateSlotRule(rule.rank, {
                        crossCategory: !rule.crossCategory,
                      })
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-40 transition-colors ${
                      rule.crossCategory
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-white text-slate-500 border-indigo-100/90 hover:text-indigo-700'
                    }`}
                    title="อนุญาตให้ช่องนี้ดึงฟุตข้ามหมวดอื่นได้"
                    aria-label={`ข้ามหมวดอันดับ ${rule.rank}`}
                  >
                    <Globe className="w-3 h-3" />
                    <span className="hidden sm:inline">ข้ามหมวด</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onApplyRuleToAllSlots(rule)}
                  className="p-1.5 rounded-lg border border-indigo-100/90 bg-white text-slate-400 hover:text-indigo-700 hover:border-indigo-200 cursor-pointer transition-colors"
                  title="คัดลอกเงื่อนไขช่องนี้ไปใช้กับทุกช่องที่ไม่ได้ล็อก"
                  aria-label={`ใช้สูตรอันดับ ${rule.rank} กับทุกช่อง`}
                >
                  <CopyCheck className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline note when SERIES_HISTORY is selected on a brand-new series */}
      {usesSeriesHistory && seriesEpisodesCount === 0 && (
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200/85 text-[11px] font-semibold text-amber-800">
          <History className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>ซีรีส์นี้ยังไม่มี EP ย้อนหลังให้ดึงข้ามตอน</span>
        </div>
      )}

      {/* Save Preset + Execute Custom Mix */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-100/80">
        <form
          onSubmit={handleSave}
          className="flex items-center gap-1.5 flex-1 min-w-[200px]"
        >
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="ตั้งชื่อสูตรโปรด (เช่น แชมป์เก่าชน 4 สด)..."
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-indigo-100/90 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
          />
          <button
            type="submit"
            disabled={!presetName.trim()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200/90 text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors shrink-0"
            title="บันทึกเป็นสูตรโปรดของทีม"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>บันทึกสูตร</span>
          </button>
        </form>

        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={onApplyCustomMix}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl ios-primary-btn text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          <span>จัดอันดับตามสูตร</span>
        </motion.button>
      </div>
    </motion.div>
  );
};
