import React, { useMemo } from 'react';
import { Calendar, FolderTree, RotateCcw, Scissors, Film } from 'lucide-react';
import {
  DateHierarchyFilterState,
  DEFAULT_DATE_HIERARCHY_FILTER,
  FootageHierarchyItem,
  THAI_MONTHS,
  WORKFLOW_SUBFOLDER_NAMES,
  computeHierarchyFacetCounts,
  formatActiveHierarchyFilterSummary,
  isDateHierarchyFilterActive,
} from '../../utils/thaiDateHierarchy';

interface DateHierarchyFilterBarProps {
  items: readonly FootageHierarchyItem[];
  filter: DateHierarchyFilterState;
  onChange: (next: DateHierarchyFilterState) => void;
  compact?: boolean;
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
    () => formatActiveHierarchyFilterSummary(filter),
    [filter]
  );

  const dayOptions = useMemo(() => {
    return Array.from({ length: facets.daysInSelectedMonth }, (_, idx) => {
      const dayNum = idx + 1;
      const dayCode = String(dayNum);
      const count = facets.dayCounts[dayCode] || 0;
      return {
        dayCode,
        label: `วันที่ ${dayNum}`,
        count,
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

  const handleSubfolderChange = (nextSubfolder: DateHierarchyFilterState['subfolder']) => {
    onChange({
      ...filter,
      subfolder: nextSubfolder,
    });
  };

  const handleReset = () => {
    onChange(DEFAULT_DATE_HIERARCHY_FILTER);
  };

  const totalDirectCount = facets.subfolderCounts.DIRECT_1_TO_1;
  const totalSplitCount = facets.subfolderCounts.SPLIT_1_TO_N;
  const totalCombinedCount = totalDirectCount + totalSplitCount;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white/85 backdrop-blur-md ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      } shadow-xs`}
    >
      {/* Left: 4-tier selectors (Year -> Month -> Day -> 2 Workflow Subfolders) */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 shrink-0">
          <FolderTree className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span className="whitespace-nowrap">โฟลเดอร์วัน/งาน:</span>
        </div>

        {/* 1. Year Selector (2026, 2027, ...) */}
        <div className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/70 shrink-0">
          <button
            type="button"
            onClick={() => handleYearChange('ALL')}
            className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
              filter.year === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทุกปี
          </button>
          {facets.availableYears.map((yr) => {
            const count = facets.yearCounts[yr] || 0;
            const selected = filter.year === yr;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => handleYearChange(selected ? 'ALL' : yr)}
                className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
                  selected
                    ? 'bg-sky-600 text-white shadow-2xs font-semibold'
                    : 'text-slate-700 hover:bg-white/70'
                }`}
              >
                ปี {yr}{' '}
                <span
                  className={`text-[11px] tabular-nums ${
                    selected ? 'text-sky-100' : 'text-slate-400'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-slate-300 font-light select-none" aria-hidden="true">
          /
        </span>

        {/* 2. Month Selector (01 มกราคม .. 12 ธันวาคม) */}
        <div className="relative shrink-0">
          <select
            aria-label="กรองตามเดือน"
            value={filter.month}
            onChange={(e) => handleMonthChange(e.target.value)}
            className={`h-8 pl-2.5 pr-7 rounded-lg border text-xs font-medium tabular-nums outline-none cursor-pointer ${
              filter.month !== 'ALL'
                ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                : 'border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-white'
            }`}
          >
            <option value="ALL">ทุกเดือน (01–12)</option>
            {THAI_MONTHS.map((m) => {
              const count = facets.monthCounts[m.code] || 0;
              return (
                <option key={m.code} value={m.code}>
                  {m.folderName} ({count})
                </option>
              );
            })}
          </select>
        </div>

        <span className="text-slate-300 font-light select-none" aria-hidden="true">
          /
        </span>

        {/* 3. Day Selector (วันที่ 1 .. วันที่ 31) */}
        <div className="relative shrink-0">
          <select
            aria-label="กรองตามวันที่"
            value={filter.day}
            onChange={(e) => handleDayChange(e.target.value)}
            className={`h-8 pl-2.5 pr-7 rounded-lg border text-xs font-medium tabular-nums outline-none cursor-pointer ${
              filter.day !== 'ALL'
                ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                : 'border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-white'
            }`}
          >
            <option value="ALL">ทุกวัน (1–{facets.daysInSelectedMonth})</option>
            {dayOptions.map((d) => (
              <option key={d.dayCode} value={d.dayCode}>
                {d.label} ({d.count})
              </option>
            ))}
          </select>
        </div>

        <span className="text-slate-300 font-light select-none" aria-hidden="true">
          /
        </span>

        {/* 4. Two Workflow Subfolders (ฟุตเทจสั้น 1:1 vs ต้นฉบับ 1:N) */}
        <div
          className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/70 shrink-0"
          role="group"
          aria-label="เลือกโฟลเดอร์ย่อยตามประเภทงาน"
        >
          <button
            type="button"
            onClick={() => handleSubfolderChange('ALL')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
              filter.subfolder === 'ALL'
                ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทั้ง 2 โฟลเดอร์ ({totalCombinedCount})
          </button>
          <button
            type="button"
            onClick={() =>
              handleSubfolderChange(
                filter.subfolder === 'DIRECT_1_TO_1' ? 'ALL' : 'DIRECT_1_TO_1'
              )
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
              filter.subfolder === 'DIRECT_1_TO_1'
                ? 'bg-emerald-600 text-white shadow-2xs font-semibold'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            <Film className="w-3 h-3 shrink-0" />
            <span>{WORKFLOW_SUBFOLDER_NAMES.DIRECT_1_TO_1}</span>
            <span
              className={`text-[11px] tabular-nums ${
                filter.subfolder === 'DIRECT_1_TO_1' ? 'text-emerald-100' : 'text-slate-400'
              }`}
            >
              ({totalDirectCount})
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleSubfolderChange(
                filter.subfolder === 'SPLIT_1_TO_N' ? 'ALL' : 'SPLIT_1_TO_N'
              )
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 tabular-nums ${
              filter.subfolder === 'SPLIT_1_TO_N'
                ? 'bg-indigo-600 text-white shadow-2xs font-semibold'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            <Scissors className="w-3 h-3 shrink-0" />
            <span>{WORKFLOW_SUBFOLDER_NAMES.SPLIT_1_TO_N}</span>
            <span
              className={`text-[11px] tabular-nums ${
                filter.subfolder === 'SPLIT_1_TO_N' ? 'text-indigo-100' : 'text-slate-400'
              }`}
            >
              ({totalSplitCount})
            </span>
          </button>
        </div>
      </div>

      {/* Right: Active Path Breadcrumb + Reset Button */}
      <div className="flex items-center gap-2 shrink-0 ml-auto">
        {isActive ? (
          <>
            <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 tabular-nums truncate max-w-xs">
              <Calendar className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="truncate font-medium text-slate-800">{activeSummary}</span>
            </div>
            <button
              type="button"
              onClick={handleReset}
              aria-label="ล้างตัวกรองปี เดือน วัน และโฟลเดอร์ย่อย"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-slate-500 shrink-0" />
              <span>ล้างตัวกรองวัน</span>
            </button>
          </>
        ) : (
          <span className="hidden xl:inline text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
            โครงสร้าง Drive: ปี / เดือน / วันที่ / 2 โฟลเดอร์ย่อย (1:1 | 1:N)
          </span>
        )}
      </div>
    </div>
  );
};
