import React, { useMemo } from 'react';
import { Calendar, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  DEFAULT_CUSTOM_SEASONAL_THEME,
  DEFAULT_SEASONAL_SLOT_CONFIG,
  SEASONAL_THEME_OPTIONS,
} from '../../constants/seasonalThemes';
import {
  SeasonalScheduleRule,
  SeasonalThemeId,
} from '../../types/seasonalTheme.types';
import {
  buildAnnualStarterSchedules,
  getLocalCalendarDateKey,
  resolveScheduledSeasonalTheme,
} from '../../utils/seasonalThemeUtils';

interface SeasonalScheduleManagerProps {
  autoScheduleEnabled: boolean;
  schedules: SeasonalScheduleRule[];
  manualTheme: SeasonalThemeId;
  onChangeAutoSchedule: (enabled: boolean) => void;
  onChangeSchedules: (next: SeasonalScheduleRule[]) => void;
}

const SCHEDULABLE_THEMES = SEASONAL_THEME_OPTIONS.filter(
  (opt) => opt.id !== 'NONE'
);

export const SeasonalScheduleManager: React.FC<SeasonalScheduleManagerProps> = ({
  autoScheduleEnabled,
  schedules,
  manualTheme,
  onChangeAutoSchedule,
  onChangeSchedules,
}) => {
  const todayKey = useMemo(() => getLocalCalendarDateKey(), []);
  const previewMatch = useMemo(
    () =>
      resolveScheduledSeasonalTheme(
        {
          ...DEFAULT_SEASONAL_SLOT_CONFIG,
          manualTheme,
          autoScheduleEnabled,
          schedules,
          customTheme: DEFAULT_CUSTOM_SEASONAL_THEME,
        },
        todayKey
      ),
    [manualTheme, autoScheduleEnabled, schedules, todayKey]
  );

  const previewDef = useMemo(
    () =>
      SEASONAL_THEME_OPTIONS.find((item) => item.id === previewMatch.activeTheme),
    [previewMatch.activeTheme]
  );

  const handleAddRule = () => {
    const nextRule: SeasonalScheduleRule = {
      id: `sched-${Date.now().toString(36)}`,
      label: 'ช่วงเทศกาลใหม่',
      themeId: 'CHRISTMAS',
      startDate: todayKey,
      endDate: todayKey,
      enabled: true,
    };
    onChangeSchedules([...schedules, nextRule]);
  };

  const handleFillStarterSchedules = () => {
    const starter = buildAnnualStarterSchedules();
    const existingKeys = new Set(
      schedules.map((r) => `${r.themeId}:${r.startDate}:${r.endDate}`)
    );
    const additions = starter.filter(
      (r) => !existingKeys.has(`${r.themeId}:${r.startDate}:${r.endDate}`)
    );
    if (additions.length === 0) return;
    onChangeSchedules([...schedules, ...additions].slice(0, 24));
    if (!autoScheduleEnabled) {
      onChangeAutoSchedule(true);
    }
  };

  const handleUpdateRule = (
    id: string,
    patch: Partial<SeasonalScheduleRule>
  ) => {
    onChangeSchedules(
      schedules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule))
    );
  };

  const handleDeleteRule = (id: string) => {
    onChangeSchedules(schedules.filter((rule) => rule.id !== id));
  };

  return (
    <div className="pt-3 border-t border-stone-200/80 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span className="text-xs font-bold text-stone-800 truncate">
            ตั้งเวลาสลับเทศกาลตามปฏิทินล่วงหน้า
          </span>
          <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-stone-500">
            · วันนี้ ({todayKey}): {previewDef?.shortLabel || previewMatch.activeTheme}
            {previewMatch.source === 'SCHEDULE' ? ' (ตามปฏิทิน)' : ' (ตามที่เลือก)'}
          </span>
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoScheduleEnabled}
            onChange={(e) => onChangeAutoSchedule(e.target.checked)}
            className="w-4 h-4 rounded accent-emerald-700 cursor-pointer"
          />
          <span className="text-xs font-semibold text-stone-700">
            เปิดใช้ปฏิทินอัตโนมัติ
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] text-stone-500">
          เมื่อตรงช่วงวันที่จะสลับอัตโนมัติ และกลับไปใช้ธีมที่เลือกด้านบนเมื่อพ้นกำหนด
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleFillStarterSchedules}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F5] hover:bg-amber-50/70 border border-stone-200 hover:border-amber-300 text-[11px] font-semibold text-stone-700 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3 text-amber-600" />
            <span>เติม 7 เทศกาลของปีนี้</span>
          </button>

          <button
            type="button"
            onClick={handleAddRule}
            disabled={schedules.length >= 24}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50/70 border border-stone-200 hover:border-emerald-300 text-[11px] font-bold text-emerald-800 transition-colors cursor-pointer disabled:opacity-45"
          >
            <Plus className="w-3 h-3" />
            <span>เพิ่มช่วงเวลา</span>
          </button>
        </div>
      </div>

      {schedules.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-200 bg-[#FAF8F5] px-3 py-3 text-center text-[11px] text-stone-500">
          ยังไม่มีช่วงเวลาที่ตั้งล่วงหน้า · กด &ldquo;เติม 7 เทศกาลของปีนี้&rdquo; หรือ &ldquo;เพิ่มช่วงเวลา&rdquo; ได้เลย
        </div>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
          {schedules.map((rule) => (
            <div
              key={rule.id}
              className={`grid grid-cols-1 sm:grid-cols-[auto_150px_1fr_132px_132px_auto] items-center gap-1.5 p-2 rounded-xl border ${
                rule.enabled
                  ? 'bg-[#FAF8F5] border-stone-200/90'
                  : 'bg-stone-100/70 border-stone-200/60 opacity-65'
              }`}
            >
              <input
                type="checkbox"
                checked={rule.enabled}
                onChange={(e) =>
                  handleUpdateRule(rule.id, { enabled: e.target.checked })
                }
                aria-label={`เปิดใช้งาน ${rule.label}`}
                title="เปิด/ปิดช่วงเวลานี้"
                className="w-4 h-4 rounded accent-emerald-700 cursor-pointer"
              />

              <select
                value={rule.themeId}
                onChange={(e) =>
                  handleUpdateRule(rule.id, {
                    themeId: e.target.value as Exclude<SeasonalThemeId, 'NONE'>,
                  })
                }
                aria-label="เลือกธีมเทศกาล"
                className="h-8 px-2 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-800 focus:border-emerald-600 focus:outline-none"
              >
                {SCHEDULABLE_THEMES.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.shortLabel}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={rule.label}
                maxLength={60}
                placeholder="ชื่อช่วงเวลา"
                onChange={(e) =>
                  handleUpdateRule(rule.id, { label: e.target.value })
                }
                className="h-8 px-2.5 rounded-lg bg-white border border-stone-200 text-xs text-stone-800 focus:border-emerald-600 focus:outline-none min-w-0"
              />

              <input
                type="date"
                value={rule.startDate}
                onChange={(e) =>
                  handleUpdateRule(rule.id, { startDate: e.target.value })
                }
                aria-label="วันที่เริ่มต้น"
                className="h-8 px-2 rounded-lg bg-white border border-stone-200 text-xs font-mono tabular-nums text-stone-800 focus:border-emerald-600 focus:outline-none"
              />

              <input
                type="date"
                value={rule.endDate}
                onChange={(e) =>
                  handleUpdateRule(rule.id, { endDate: e.target.value })
                }
                aria-label="วันที่สิ้นสุด"
                className="h-8 px-2 rounded-lg bg-white border border-stone-200 text-xs font-mono tabular-nums text-stone-800 focus:border-emerald-600 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => handleDeleteRule(rule.id)}
                aria-label="ลบช่วงเวลานี้"
                title="ลบช่วงเวลานี้"
                className="w-8 h-8 rounded-lg bg-white hover:bg-rose-50 border border-stone-200 hover:border-rose-200 text-stone-500 hover:text-rose-700 flex items-center justify-center transition-colors cursor-pointer justify-self-end"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
