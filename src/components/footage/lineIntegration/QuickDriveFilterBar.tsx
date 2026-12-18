import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  Film,
  RotateCcw,
  Scissors,
  Search,
  X,
} from 'lucide-react';
import {
  DateHierarchyFilterState,
  DEFAULT_DATE_HIERARCHY_FILTER,
  FootageHierarchyItem,
  THAI_MONTHS,
  computeHierarchyFacetCounts,
  getDayFolderName,
  getMonthFolderName,
} from '../../../utils/thaiDateHierarchy';

interface QuickDriveFilterBarProps {
  items: readonly FootageHierarchyItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  scopeFilter: 'SOCIAL_ONLY' | 'ALL_MISSING';
  onScopeChange: (scope: 'SOCIAL_ONLY' | 'ALL_MISSING') => void;
  allMissingCount: number;
  socialOnlyCount: number;
  dateFilter: DateHierarchyFilterState;
  onDateFilterChange: (next: DateHierarchyFilterState) => void;
}

export const QuickDriveFilterBar: React.FC<QuickDriveFilterBarProps> = ({
  items,
  searchQuery,
  onSearchChange,
  scopeFilter,
  onScopeChange,
  allMissingCount,
  socialOnlyCount,
  dateFilter,
  onDateFilterChange,
}) => {
  const [isDatePopoverOpen, setIsDatePopoverOpen] = useState(false);
  const popoverWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isDatePopoverOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        popoverWrapperRef.current &&
        !popoverWrapperRef.current.contains(e.target as Node)
      ) {
        setIsDatePopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsDatePopoverOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isDatePopoverOpen]);

  const facets = useMemo(
    () => computeHierarchyFacetCounts(items, dateFilter),
    [items, dateFilter]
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

  const hasDatePartActive =
    dateFilter.year !== 'ALL' ||
    dateFilter.month !== 'ALL' ||
    dateFilter.day !== 'ALL';

  const dateButtonLabel = useMemo(() => {
    const parts: string[] = [];
    if (dateFilter.day !== 'ALL') parts.push(getDayFolderName(dateFilter.day));
    if (dateFilter.month !== 'ALL') {
      parts.push(getMonthFolderName(dateFilter.month));
    }
    if (dateFilter.year !== 'ALL') parts.push(dateFilter.year);
    return parts.length > 0 ? parts.join(' ') : 'วันที่';
  }, [dateFilter.day, dateFilter.month, dateFilter.year]);

  const selectBaseClass =
    'w-full h-8 pl-2.5 pr-6 rounded-xl border text-xs font-medium tabular-nums outline-none cursor-pointer transition-colors';

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {/* 1. Compact Search Input */}
      <div className="relative flex-1 min-w-[180px]">
        <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="ค้นหารหัส ชื่อคลิป หรือคำสร้อย..."
          className="w-full h-8 pl-8 pr-7 text-xs bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            aria-label="ล้างคำค้นหา"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 2. Scope Switcher (All vs Social Only) */}
      <div
        role="group"
        aria-label="กรองตามแหล่งที่มา"
        className="inline-flex items-center gap-0.5 p-0.5 bg-indigo-50/80 border border-indigo-100 rounded-xl shrink-0"
      >
        <button
          type="button"
          onClick={() => onScopeChange('ALL_MISSING')}
          className={`h-7 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
            scopeFilter === 'ALL_MISSING'
              ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
              : 'text-slate-600 hover:text-indigo-900 border border-transparent'
          }`}
        >
          ทั้งหมด ({allMissingCount})
        </button>
        <button
          type="button"
          onClick={() => onScopeChange('SOCIAL_ONLY')}
          className={`h-7 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
            scopeFilter === 'SOCIAL_ONLY'
              ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
              : 'text-slate-600 hover:text-indigo-900 border border-transparent'
          }`}
        >
          Social ({socialOnlyCount})
        </button>
      </div>

      {/* 3. Workflow Type Filter (All / 1:1 Shorts / 1:N Sources) */}
      <div
        role="group"
        aria-label="กรองตามประเภทคลิป"
        className="inline-flex items-center gap-0.5 bg-slate-100/90 p-0.5 rounded-xl border border-slate-200/80 shrink-0"
      >
        <button
          type="button"
          onClick={() =>
            onDateFilterChange({ ...dateFilter, subfolder: 'ALL' })
          }
          className={`h-7 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            dateFilter.subfolder === 'ALL'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          ทุกประเภท
        </button>
        <button
          type="button"
          onClick={() =>
            onDateFilterChange({
              ...dateFilter,
              subfolder:
                dateFilter.subfolder === 'DIRECT_1_TO_1'
                  ? 'ALL'
                  : 'DIRECT_1_TO_1',
            })
          }
          title="ฟุตเทจสั้น (1:1)"
          className={`h-7 inline-flex items-center gap-1 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            dateFilter.subfolder === 'DIRECT_1_TO_1'
              ? 'bg-emerald-600 text-white shadow-2xs'
              : 'text-slate-700 hover:bg-white/75'
          }`}
        >
          <Film className="w-3 h-3 shrink-0" />
          <span>ฟุตสั้น</span>
        </button>
        <button
          type="button"
          onClick={() =>
            onDateFilterChange({
              ...dateFilter,
              subfolder:
                dateFilter.subfolder === 'SPLIT_1_TO_N' ? 'ALL' : 'SPLIT_1_TO_N',
            })
          }
          title="คลิปต้นฉบับ (1:N)"
          className={`h-7 inline-flex items-center gap-1 px-2 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            dateFilter.subfolder === 'SPLIT_1_TO_N'
              ? 'bg-indigo-600 text-white shadow-2xs'
              : 'text-slate-700 hover:bg-white/75'
          }`}
        >
          <Scissors className="w-3 h-3 shrink-0" />
          <span>ต้นฉบับ</span>
        </button>
      </div>

      {/* 4. On-Demand Date Filter Popover Button */}
      <div className="relative shrink-0" ref={popoverWrapperRef}>
        <button
          type="button"
          onClick={() => setIsDatePopoverOpen((prev) => !prev)}
          aria-expanded={isDatePopoverOpen}
          aria-label="กรองตามปี เดือน วันที่"
          title="กรองตามปี / เดือน / วันที่"
          className={`h-8 inline-flex items-center gap-1.5 px-2.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
            hasDatePartActive
              ? 'bg-sky-50 border-sky-300 text-sky-900'
              : isDatePopoverOpen
              ? 'bg-indigo-50 border-indigo-300 text-indigo-900'
              : 'bg-white/90 hover:bg-white border-slate-200/90 text-slate-700'
          }`}
        >
          <Calendar
            className={`w-3.5 h-3.5 shrink-0 ${
              hasDatePartActive ? 'text-sky-600' : 'text-slate-500'
            }`}
          />
          <span className="truncate max-w-[120px]">{dateButtonLabel}</span>
          <ChevronDown
            className={`w-3 h-3 text-slate-400 transition-transform ${
              isDatePopoverOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <AnimatePresence>
          {isDatePopoverOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.97 }}
              transition={{ duration: 0.14 }}
              className="absolute right-0 mt-1.5 w-64 ios-glass-popover rounded-2xl border border-white/95 p-3 z-40 shadow-lg space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-slate-900">
                  กรองตามวันที่สร้างฟุต
                </span>
                {hasDatePartActive && (
                  <button
                    type="button"
                    onClick={() =>
                      onDateFilterChange({
                        ...DEFAULT_DATE_HIERARCHY_FILTER,
                        subfolder: dateFilter.subfolder,
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ล้างวันที่</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <select
                  aria-label="กรองตามปี"
                  value={dateFilter.year}
                  onChange={(e) =>
                    onDateFilterChange({
                      ...dateFilter,
                      year: e.target.value,
                    })
                  }
                  className={`${selectBaseClass} ${
                    dateFilter.year !== 'ALL'
                      ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                      : 'border-slate-200/90 bg-white text-slate-700'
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
                  value={dateFilter.month}
                  onChange={(e) =>
                    onDateFilterChange({
                      ...dateFilter,
                      month: e.target.value,
                      day: 'ALL',
                    })
                  }
                  className={`${selectBaseClass} ${
                    dateFilter.month !== 'ALL'
                      ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                      : 'border-slate-200/90 bg-white text-slate-700'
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
                  value={dateFilter.day}
                  onChange={(e) =>
                    onDateFilterChange({
                      ...dateFilter,
                      day: e.target.value,
                    })
                  }
                  className={`${selectBaseClass} ${
                    dateFilter.day !== 'ALL'
                      ? 'border-sky-300 bg-sky-50/90 text-sky-900 font-semibold'
                      : 'border-slate-200/90 bg-white text-slate-700'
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
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
