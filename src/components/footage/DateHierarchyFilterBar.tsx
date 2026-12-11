import React, { useMemo } from 'react';
import { Calendar, Film, RotateCcw, Scissors } from 'lucide-react';
import {
  DateHierarchyFilterState,
  DEFAULT_DATE_HIERARCHY_FILTER,
  FootageHierarchyItem,
  THAI_MONTHS,
  computeHierarchyFacetCounts,
  getDayFolderName,
  getMonthFolderName,
  isDateHierarchyFilterActive,
} from '../../utils/thaiDateHierarchy';

interface DateHierarchyFilterBarProps {
  items: readonly FootageHierarchyItem[];
  filter: DateHierarchyFilterState;
  onChange: (next: DateHierarchyFilterState) => void;
  compact?: boolean;
}

const SUBFOLDER_UI_LABELS: Record<'DIRECT_1_TO_1' | 'SPLIT_1_TO_N', string> = {
  DIRECT_1_TO_1: 'ฟุตเทจสั้น',
  SPLIT_1_TO_N: 'คลิปต้นฉบับ',
};

function formatCleanActiveSummary(filter: DateHierarchyFilterState): string {
  const parts: string[] = [];
  if (filter.year !== 'ALL') {
    parts.push(`ปี ${filter.year}`);
  }
  if (filter.month !== 'ALL') {
    parts.push(getMonthFolderName(filter.month));
  }
  if (filter.day !== 'ALL') {
    parts.push(getDayFolderName(filter.day));
  }
  if (filter.subfolder !== 'ALL') {
    parts.push(SUBFOLDER_UI_LABELS[filter.subfolder]);
  }
  return parts.join(' · ');
}

export const DateHierarchyFilterBar: React.FC<DateHierarchyFilterBarProps> = ({
  items,
  filter,
  onChange,
  compact = false,
}) => {
  const facets = useMemo(
    () => computeHierarchyFacetCounts(items, filter),
    [items, filter]
  );

  const isActive = isDateHierarchyFilterActive(filter);
  const activeSummary = useMemo(
    () => formatCleanActiveSummary(filter),
    [filter]
  );

  const dayOptions = useMemo(() => {
    return Array.from({ length: facets.daysInSelectedMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const dayCode = String(dayNum);
      return {
        dayCode,
        label: `วันที่ ${dayNum}`,
        count: facets.dayCounts[dayCode] || 0,
      };
    });
  }, [facets.daysInSelectedMonth, facets.dayCounts]);

  const handleYearChange = (nextYear: string) => {
    onChange({
      ...filter,
      year: nextYear,
    });
  };

  const handleMonthChange = (nextMonth: string) => {
    onChange({
      ...filter,
      month: nextMonth,
      day: 'ALL',
    });
  };

  const handleDayChange = (nextDay: string) => {
    onChange({
      ...filter,
      day: nextDay,
    });
  };

  const handleSubfolderChange = (
    nextSubfolder: DateHierarchyFilterState['subfolder']
  ) => {
    onChange({
      ...filter,
      subfolder: nextSubfolder,
    });
  };

  const handleReset = () => {
    onChange(DEFAULT_DATE_HIERARCHY_FILTER);
  };

  const selectBaseClass =
    'h-9 pl-2.5 pr-7 rounded-xl border text-xs font-medium tabular-nums outline-none cursor-pointer transition-colors';

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200/80 bg-white/85 backdrop-blur-md shadow-xs ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
    >
      {/* Left: Single-Row Date Dropdowns + Clean Workflow Switcher */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0"
          title="กรองตามโฟลเดอร์วันและประเภทคลิป"
        >
          <Calendar className="w-4 h-4 text-sky-600 shrink-0" />
          <span className="hidden sm:inline whitespace-nowrap">วัน/งาน</span>
        </div>

        {/* Date Dropdowns: Year / Month / Day (Counts inside dropdown options only) */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="กรองตามปี"
            value={filter.year}
            onChange={(e) => handleYearChange(e.target.value)}
            className={`${selectBaseClass} ${
              filter.year !== 'ALL'
                ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                : 'border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-white'
            }`}
          >
            <option value="ALL">ทุกปี</option>
            {facets.availableYears.map((yr) => (
              <option key={yr} value={yr}>
                ปี {yr} ({(facets.yearCounts[yr] || 0).toLocaleString('th-TH')})
              </option>
            ))}
          </select>

          <select
            aria-label="กรองตามเดือน"
            value={filter.month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className={`${selectBaseClass} ${
              filter.month !== 'ALL'
                ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                : 'border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-white'
            }`}
          >
            <option value="ALL">ทุกเดือน</option>
            {THAI_MONTHS.map((m) => (
              <option key={m.code} value={m.code}>
                {m.folderName} (
                {(facets.monthCounts[m.code] || 0).toLocaleString('th-TH')})
              </option>
            ))}
          </select>

          <select
            aria-label="กรองตามวันที่"
            value={filter.day}
            onChange={(e) => handleDayChange(e.target.value)}
            className={`${selectBaseClass} ${
              filter.day !== 'ALL'
                ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                : 'border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-white'
            }`}
          >
            <option value="ALL">ทุกวัน</option>
            {dayOptions.map((d) => (
              <option key={d.dayCode} value={d.dayCode}>
                {d.label} ({d.count.toLocaleString('th-TH')})
              </option>
            ))}
          </select>
        </div>

        {/* Clean Workflow Segmented Control (No technical ratios, no count clutter) */}
        <div
          role="group"
          aria-label="กรองตามประเภทคลิป"
          className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/70 shrink-0"
        >
          <button
            type="button"
            onClick={() => handleSubfolderChange('ALL')}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              filter.subfolder === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทั้งหมด
          </button>

          <button
            type="button"
            onClick={() =>
              handleSubfolderChange(
                filter.subfolder === 'DIRECT_1_TO_1' ? 'ALL' : 'DIRECT_1_TO_1'
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              filter.subfolder === 'DIRECT_1_TO_1'
                ? 'bg-emerald-600 text-white shadow-2xs font-semibold'
                : 'text-slate-700 hover:bg-white/75'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>{SUBFOLDER_UI_LABELS.DIRECT_1_TO_1}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              handleSubfolderChange(
                filter.subfolder === 'SPLIT_1_TO_N' ? 'ALL' : 'SPLIT_1_TO_N'
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
              filter.subfolder === 'SPLIT_1_TO_N'
                ? 'bg-indigo-600 text-white shadow-2xs font-semibold'
                : 'text-slate-700 hover:bg-white/75'
            }`}
          >
            <Scissors className="w-3.5 h-3.5 shrink-0" />
            <span>{SUBFOLDER_UI_LABELS.SPLIT_1_TO_N}</span>
          </button>
        </div>
      </div>

      {/* Right: Active Filter Summary & Reset (Shown only when filtering) */}
      {isActive && (
        <div className="flex items-center gap-2 ml-auto min-w-0 shrink-0">
          <span className="hidden md:inline text-xs font-medium text-slate-600 tabular-nums truncate max-w-xs">
            {activeSummary}
          </span>
          <button
            type="button"
            onClick={handleReset}
            title="ล้างตัวกรองวันและประเภทคลิป"
            aria-label="ล้างตัวกรองวันและประเภทคลิป"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>ล้าง</span>
          </button>
        </div>
      )}
    </div>
  );
};
