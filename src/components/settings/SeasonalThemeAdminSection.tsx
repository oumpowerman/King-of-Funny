import React, { useState } from 'react';
import {
  Check,
  Droplets,
  EyeOff,
  Flame,
  Ghost,
  Heart,
  Palette,
  PartyPopper,
  SlidersHorizontal,
  Sparkles,
  TreePine,
} from 'lucide-react';
import {
  getSeasonalThemeDefinition,
  SEASONAL_INTENSITY_OPTIONS,
  SEASONAL_THEME_OPTIONS,
} from '../../constants/seasonalThemes';
import {
  SeasonalSlotConfig,
  SeasonalThemeId,
} from '../../types/seasonalTheme.types';
import { SeasonalBrandCharm } from '../seasonal/SeasonalBrandCharm';
import { SeasonalCustomThemeEditor } from './SeasonalCustomThemeEditor';
import { SeasonalScheduleManager } from './SeasonalScheduleManager';

interface SeasonalThemeAdminSectionProps {
  value: SeasonalSlotConfig;
  onChange: (next: SeasonalSlotConfig) => void;
  logoSrc: string;
  channelName: string;
}

const OPTION_ICON: Record<
  SeasonalThemeId,
  React.FC<{ className?: string; style?: React.CSSProperties }>
> = {
  NONE: EyeOff,
  NEW_YEAR: PartyPopper,
  CHINESE_NEW_YEAR: Flame,
  VALENTINES: Heart,
  SONGKRAN: Droplets,
  HALLOWEEN: Ghost,
  LOY_KRATHONG: Sparkles,
  CHRISTMAS: TreePine,
  CUSTOM: Palette,
};

export const SeasonalThemeAdminSection: React.FC<
  SeasonalThemeAdminSectionProps
> = ({ value, onChange, logoSrc, channelName }) => {
  const [forceShowCustomEditor, setForceShowCustomEditor] = useState(false);

  const hasCustomInSchedule = value.schedules.some(
    (rule) => rule.themeId === 'CUSTOM'
  );
  const showCustomEditor =
    value.manualTheme === 'CUSTOM' ||
    hasCustomInSchedule ||
    forceShowCustomEditor;

  return (
    <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 p-3.5 sm:p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>ธีมเทศกาลประจำช่อง (Seasonal Slot · ปฏิทิน & Custom)</span>
        </span>
        <span className="text-[11px] font-medium text-stone-500">
          มีผลทั้งทีม · สมาชิกซ่อนเฉพาะเครื่องได้
        </span>
      </div>

      {/* Theme Card Selector */}
      <div
        role="radiogroup"
        aria-label="เลือกธีมเทศกาลประจำช่อง"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
      >
        {SEASONAL_THEME_OPTIONS.map((baseOption) => {
          const option =
            baseOption.id === 'CUSTOM'
              ? getSeasonalThemeDefinition('CUSTOM', value.customTheme)
              : baseOption;
          const isSelected = value.manualTheme === option.id;
          const Icon = OPTION_ICON[option.id];

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() =>
                onChange({ ...value, manualTheme: option.id })
              }
              className={`relative p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 min-w-0 ${
                isSelected
                  ? 'bg-emerald-50/75 border-emerald-500/80 text-stone-900'
                  : 'bg-[#FAF8F5] hover:bg-white border-stone-200/90 text-stone-700'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="relative w-8 h-8 rounded-lg bg-white border border-stone-200/90 flex items-center justify-center p-1 shrink-0 overflow-visible">
                    <img
                      src={logoSrc}
                      alt={channelName}
                      className="w-full h-full object-contain rounded-md"
                    />
                    {option.id !== 'NONE' && (
                      <SeasonalBrandCharm
                        festival={option.id}
                        size="sm"
                        customStickerUrl={
                          option.id === 'CUSTOM'
                            ? value.customTheme.stickerUrl
                            : undefined
                        }
                      />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <Icon
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: option.iosGlassPalette.primaryHex }}
                      />
                      <span className="text-xs font-bold truncate">
                        {option.label}
                      </span>
                    </div>
                    <p className="text-[10px] text-stone-500 line-clamp-2 mt-0.5 leading-snug">
                      {option.description}
                    </p>
                  </div>
                </div>

                {isSelected && (
                  <span className="w-4 h-4 rounded-full bg-emerald-700 text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-stone-200/70 text-[10px] font-medium text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full border border-black/10"
                    style={{ backgroundColor: option.iosGlassPalette.primaryHex }}
                  />
                  <span
                    className="w-2 h-2 rounded-full border border-black/10"
                    style={{
                      backgroundColor: option.iosGlassPalette.secondaryHex,
                    }}
                  />
                  <span>Glass</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full border border-black/10"
                    style={{
                      backgroundColor: option.studioWoodPalette.primaryHex,
                    }}
                  />
                  <span
                    className="w-2 h-2 rounded-full border border-black/10"
                    style={{
                      backgroundColor: option.studioWoodPalette.secondaryHex,
                    }}
                  />
                  <span>Wood</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Effect Intensity & Custom Slot Drawer Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/80">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800">
            <SlidersHorizontal className="w-3.5 h-3.5 text-stone-600" />
            <span>ความหนาแน่นเอฟเฟกต์โปรยปราย</span>
          </span>

          <div
            role="radiogroup"
            aria-label="ความหนาแน่นเอฟเฟกต์โปรยปราย"
            className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-stone-100/90 border border-stone-200/80"
          >
            {SEASONAL_INTENSITY_OPTIONS.map((item) => {
              const active = value.particleIntensity === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() =>
                    onChange({ ...value, particleIntensity: item.id })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-emerald-800 border border-stone-200/80'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {value.manualTheme !== 'CUSTOM' && (
          <button
            type="button"
            onClick={() => setForceShowCustomEditor((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF8F5] hover:bg-indigo-50/70 border border-stone-200 text-[11px] font-semibold text-stone-700 cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              {showCustomEditor ? 'ซ่อนตัวแต่ง Custom' : 'ตั้งค่าธีม Custom'}
            </span>
          </button>
        )}
      </div>

      {/* Custom Sticker / Banner / Colors Editor */}
      {showCustomEditor && (
        <SeasonalCustomThemeEditor
          value={value.customTheme}
          onChange={(customTheme) => onChange({ ...value, customTheme })}
          logoSrc={logoSrc}
          channelName={channelName}
        />
      )}

      {/* Calendar Auto-Scheduler */}
      <SeasonalScheduleManager
        autoScheduleEnabled={value.autoScheduleEnabled}
        schedules={value.schedules}
        manualTheme={value.manualTheme}
        onChangeAutoSchedule={(autoScheduleEnabled) =>
          onChange({ ...value, autoScheduleEnabled })
        }
        onChangeSchedules={(schedules) => onChange({ ...value, schedules })}
      />
    </section>
  );
};
