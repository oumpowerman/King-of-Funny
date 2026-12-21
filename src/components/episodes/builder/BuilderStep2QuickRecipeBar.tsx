import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  Flame,
  Gem,
  Globe,
  LayoutGrid,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import {
  BuiltInMixPreset,
  SavedMixPreset,
  SlotMixRule,
} from '../../../types/mixPreset.types';
import { MixRecipeId } from '../../../utils/collisionDetector';
import { RankNumber, RecipeShortfallNotice } from './builder.types';
import { BuilderCustomSlotMixPanel } from './BuilderCustomSlotMixPanel';
import { RecipeShortfallNoticeBanner } from './RecipeShortfallNoticeBanner';
import { MixPresetLibraryModal } from './MixPresetLibraryModal';

export const QUICK_MIX_RECIPES: {
  id: MixRecipeId;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  hint: string;
}[] = [
  {
    id: 'FORMULA_2_NEW_3_FRESH',
    title: 'สูตร 2 ใหม่ + 3 สด',
    icon: Star,
    hint: 'ใหม่ 2 + พักสด 3 (แนะนำ)',
  },
  {
    id: 'FORMULA_3_NEW_2_FRESH',
    title: 'สูตร 3 ใหม่ + 2 สด',
    icon: Flame,
    hint: 'ใหม่ 3 + พักสด 2',
  },
  {
    id: 'FORMULA_ALL_NEW',
    title: 'ใหม่แกะกล่อง 5',
    icon: Sparkles,
    hint: 'ฟุตใหม่ล้วน 5 คลิป',
  },
  {
    id: 'FORMULA_CLASSIC_RETRO_60D',
    title: 'ย้อนยุคพักนาน (>60 วัน)',
    icon: Gem,
    hint: 'ฟุตเก่าที่พักจนสด',
  },
];

const LOOKBACK_GUARD_OPTIONS = [
  { value: 0, label: 'ปิดกันซ้ำ' },
  { value: 3, label: 'กัน 3 EP' },
  { value: 5, label: 'กัน 5 EP' },
  { value: 10, label: 'กัน 10 EP' },
];

interface BuilderStep2QuickRecipeBarProps {
  compact?: boolean;
  selectedTotalCount?: number;
  selectedNewCount: number;
  selectedFreshCount: number;
  activeRecipe: MixRecipeId;
  appliedRecipeHighlight?: MixRecipeId | null;
  onApplyRecipe?: (recipe: MixRecipeId) => void;
  onOpenManualPool: () => void;
  allowCrossCategory: boolean;
  onDisableCrossCategory?: () => void;
  recipeShortfallNotice: RecipeShortfallNotice | null;
  onDismissRecipeShortfall?: () => void;
  onSwitchToOrAndRefill?: () => void;
  onEnableCrossCategoryAndRefill?: () => void;
  seriesLookbackCount?: number;
  onChangeSeriesLookbackCount?: (count: number) => void;
  seriesEpisodesCount?: number;
  checkedLookbackEpisodesCount?: number;
  isCustomMixOpen?: boolean;
  onToggleCustomMixOpen?: () => void;
  customSlotRules?: SlotMixRule[];
  activeCustomPresetId?: string | null;
  savedMixPresets?: SavedMixPreset[];
  onToggleSlotLock?: (rank: RankNumber) => void;
  onUpdateSlotRule?: (rank: RankNumber, patch: Partial<SlotMixRule>) => void;
  onApplyRuleToAllSlots?: (sourceRule: SlotMixRule) => void;
  onApplyCustomSlotMix?: () => void;
  onSaveCustomMixPreset?: (name: string) => void;
  onApplyBuiltInMixPreset?: (preset: BuiltInMixPreset) => void;
  onApplySavedMixPreset?: (preset: SavedMixPreset, enforceMin5?: boolean) => void;
  onDeleteSavedMixPreset?: (presetId: string) => void;
}

export const BuilderStep2QuickRecipeBar: React.FC<
  BuilderStep2QuickRecipeBarProps
> = ({
  compact = false,
  selectedTotalCount = 0,
  selectedNewCount,
  selectedFreshCount,
  activeRecipe,
  appliedRecipeHighlight = null,
  onApplyRecipe,
  onOpenManualPool,
  allowCrossCategory,
  onDisableCrossCategory,
  recipeShortfallNotice,
  onDismissRecipeShortfall,
  onSwitchToOrAndRefill,
  onEnableCrossCategoryAndRefill,
  seriesLookbackCount = 5,
  onChangeSeriesLookbackCount,
  seriesEpisodesCount = 0,
  checkedLookbackEpisodesCount = 0,
  isCustomMixOpen = false,
  onToggleCustomMixOpen,
  customSlotRules,
  activeCustomPresetId = null,
  savedMixPresets = [],
  onToggleSlotLock,
  onUpdateSlotRule,
  onApplyRuleToAllSlots,
  onApplyCustomSlotMix,
  onSaveCustomMixPreset,
  onApplyBuiltInMixPreset,
  onApplySavedMixPreset,
  onDeleteSavedMixPreset,
}) => {
  const [isPresetLibraryOpen, setIsPresetLibraryOpen] = useState(false);
  return (
    <div
      className={`ios-glass-card border border-white/90 rounded-2xl ${
        compact ? 'p-3 space-y-2.5' : 'p-4 space-y-3'
      }`}
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <div className="w-6 h-6 rounded-lg bg-indigo-50/90 text-indigo-600 border border-indigo-100/80 flex items-center justify-center shrink-0">
            <Shuffle className="w-3.5 h-3.5" />
          </div>
          <span className={compact ? 'text-xs' : 'text-sm'}>
            สูตรผสมด่วน
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Series Lookback Guard Selector */}
          {onChangeSeriesLookbackCount && (
            <div
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border text-[11px] font-bold ${
                seriesLookbackCount > 0
                  ? 'bg-emerald-50/85 border-emerald-200/90 text-emerald-800'
                  : 'bg-slate-50/85 border-slate-200/90 text-slate-500'
              }`}
              title={
                seriesLookbackCount > 0
                  ? `กันไม่ให้นำฟุตจาก EP ก่อนหน้าในซีรีส์นี้กลับมาใช้ซ้ำ${
                      seriesEpisodesCount > 0
                        ? ` (ตรวจย้อนหลัง ${checkedLookbackEpisodesCount} จาก ${seriesEpisodesCount} EP)`
                        : ''
                    }`
                  : 'ปิดการกันซ้ำย้อนหลังในซีรีส์'
              }
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <select
                value={seriesLookbackCount}
                onChange={(e) =>
                  onChangeSeriesLookbackCount(Number(e.target.value))
                }
                aria-label="ตัวกันซ้ำย้อนหลังในซีรีส์"
                className="bg-transparent font-bold focus:outline-none cursor-pointer font-mono tabular-nums"
              >
                {LOOKBACK_GUARD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Live Selected & Mix Ratio Counter */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/80 border border-indigo-100/90 text-[11px] font-mono tabular-nums whitespace-nowrap">
            <span className="text-slate-700 font-bold">
              เลือก {selectedTotalCount}/5
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-sky-700 font-bold">
              ใหม่ {selectedNewCount}
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-emerald-700 font-bold">
              สด {selectedFreshCount}
            </span>
          </div>

          {/* Open 20-Preset Library Modal */}
          {onApplyBuiltInMixPreset && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsPresetLibraryOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap bg-white/90 hover:bg-indigo-50 text-indigo-700 border-indigo-200/90"
            >
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span>คลังสูตร 20 แบบ</span>
            </motion.button>
          )}

          {/* Toggle Custom Slot Mix Builder */}
          {onToggleCustomMixOpen && customSlotRules && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={onToggleCustomMixOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer whitespace-nowrap ${
                isCustomMixOpen
                  ? 'bg-violet-600 text-white border-violet-600'
                  : 'bg-white/85 hover:bg-violet-50 text-violet-700 border-violet-200/90'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>ปรุงสูตรเอง</span>
            </motion.button>
          )}
        </div>
      </div>

      {/* Standard 4 Recipes */}
      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4 gap-2.5'
        }`}
      >
        {QUICK_MIX_RECIPES.map((rec) => {
          const Icon = rec.icon;
          const highlightedRecipe = appliedRecipeHighlight ?? activeRecipe;
          const isRecActive =
            selectedTotalCount > 0 &&
            !activeCustomPresetId &&
            highlightedRecipe === rec.id &&
            appliedRecipeHighlight !== null;
          return (
            <motion.button
              key={rec.id}
              type="button"
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onApplyRecipe && onApplyRecipe(rec.id)}
              className={`px-3 py-2 rounded-xl text-left border cursor-pointer flex items-center gap-2 ${
                isRecActive
                  ? 'ios-primary-btn text-white border-transparent'
                  : 'bg-white/80 hover:bg-white text-slate-700 border-indigo-100/90 hover:border-indigo-200/90'
              }`}
              title={rec.hint}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isRecActive ? 'text-white' : 'text-indigo-500'
                }`}
              />
              <span className="text-xs font-bold truncate">{rec.title}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Saved Team Presets */}
      {savedMixPresets.length > 0 && onApplySavedMixPreset && (
        <div className="flex flex-wrap items-center gap-1.5">
          {savedMixPresets.map((preset) => {
            const isActivePreset = activeCustomPresetId === preset.id;
            return (
              <div
                key={preset.id}
                className={`inline-flex items-center rounded-xl border text-xs font-bold overflow-hidden ${
                  isActivePreset
                    ? 'ios-primary-btn text-white border-transparent'
                    : 'bg-white/85 text-slate-700 border-indigo-100/90 hover:border-indigo-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onApplySavedMixPreset(preset)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 cursor-pointer min-w-0"
                  title={`ใช้สูตรโปรด: ${preset.name}`}
                >
                  <Bookmark
                    className={`w-3 h-3 shrink-0 ${
                      isActivePreset ? 'text-white' : 'text-violet-500'
                    }`}
                  />
                  <span className="truncate max-w-[160px]">{preset.name}</span>
                </button>
                {onDeleteSavedMixPreset && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSavedMixPreset(preset.id);
                    }}
                    className={`p-1.5 cursor-pointer ${
                      isActivePreset
                        ? 'text-white/80 hover:text-white hover:bg-white/15'
                        : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                    }`}
                    title={`ลบสูตร ${preset.name}`}
                    aria-label={`ลบสูตร ${preset.name}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Expandable Slot-by-Slot Custom Recipe Builder */}
      <AnimatePresence initial={false}>
        {isCustomMixOpen &&
          customSlotRules &&
          onToggleSlotLock &&
          onUpdateSlotRule &&
          onApplyRuleToAllSlots &&
          onApplyCustomSlotMix &&
          onSaveCustomMixPreset && (
            <BuilderCustomSlotMixPanel
              compact={compact}
              slotRules={customSlotRules}
              seriesEpisodesCount={seriesEpisodesCount}
              onToggleSlotLock={onToggleSlotLock}
              onUpdateSlotRule={onUpdateSlotRule}
              onApplyRuleToAllSlots={onApplyRuleToAllSlots}
              onApplyCustomMix={onApplyCustomSlotMix}
              onSavePreset={onSaveCustomMixPreset}
            />
          )}
      </AnimatePresence>

      {allowCrossCategory && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-indigo-50/85 border border-indigo-200/85 text-xs font-bold text-indigo-900">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Globe className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="truncate">กำลังสุ่มข้ามหมวด (ทั้งคลัง)</span>
          </span>
          {onDisableCrossCategory && (
            <button
              type="button"
              onClick={onDisableCrossCategory}
              className="px-2.5 py-0.5 rounded-lg bg-white/90 hover:bg-indigo-100/70 text-indigo-700 border border-indigo-200/90 text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              กลับกรอบเดิม
            </button>
          )}
        </div>
      )}

      <RecipeShortfallNoticeBanner
        notice={recipeShortfallNotice}
        onDismiss={() => onDismissRecipeShortfall?.()}
        onOpenManualPool={onOpenManualPool}
        onSwitchToOrAndRefill={() => onSwitchToOrAndRefill?.()}
        onEnableCrossCategoryAndRefill={() =>
          onEnableCrossCategoryAndRefill?.()
        }
      />

      {onApplyBuiltInMixPreset && (
        <MixPresetLibraryModal
          isOpen={isPresetLibraryOpen}
          onClose={() => setIsPresetLibraryOpen(false)}
          currentSeriesLookbackCount={seriesLookbackCount}
          seriesEpisodesCount={seriesEpisodesCount}
          activeCustomPresetId={activeCustomPresetId}
          savedMixPresets={savedMixPresets}
          onApplyBuiltInPreset={onApplyBuiltInMixPreset}
          onApplySavedPreset={(preset, enforceMin5) =>
            onApplySavedMixPreset?.(preset, enforceMin5)
          }
          onDeleteSavedPreset={onDeleteSavedMixPreset}
        />
      )}
    </div>
  );
};

