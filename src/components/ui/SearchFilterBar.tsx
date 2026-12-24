import React from 'react';
import {
  ClipboardCheck,
  Filter,
  RotateCcw,
  Search,
  Tags,
  User,
  X,
} from 'lucide-react';
import { CooldownStatus, IngestionFlow } from '../../types/footage.types';
import type { FootagePunchlineFilter } from '../footage/vault/vaultPunchlineFilter';
import type {
  FootageDataQualityFilter,
  VaultDataQualitySummary,
} from '../footage/vault/vaultDataQualityFilter';
import type {
  FootageTagCountFilter,
  VaultTagCountSummary,
} from '../footage/vault/vaultTagCountFilter';

export type FootageActionFilter =
  | 'ALL'
  | 'CATEGORY_READY_5'
  | 'RECIPE_ALL_NEW'
  | 'RECIPE_SMART_MIX'
  | 'HIGH_VELOCITY_WARNING'
  | 'UNTAGGED_ONLY'
  | 'MISSING_DRIVE_ONLY'
  | 'BROKEN_DRIVE_ONLY'
  | 'DUPLICATES_ONLY';

export type FootageLibrarySortBy =
  | 'REST_DAYS_DESC'
  | 'REST_DAYS_ASC'
  | 'NEWEST_CREATED'
  | 'OLDEST_CREATED'
  | 'TITLE_ASC'
  | 'TITLE_DESC'
  | 'ID_ASC'
  | 'ID_DESC'
  | 'USAGE_90D_ASC'
  | 'USAGE_90D_DESC'
  | 'TAG_COUNT_ASC'
  | 'TAG_COUNT_DESC';

interface SearchFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedTags: string[];
  statusFilter: CooldownStatus | 'ALL';
  flowFilter: IngestionFlow | 'ALL';
  actionFilter: FootageActionFilter;
  onActionFilterChange: (filter: FootageActionFilter) => void;
  creatorFilter?: string;
  onCreatorFilterChange?: (creator: string) => void;
  creatorOptions?: Array<{ name: string; count: number }>;
  punchlineFilter?: FootagePunchlineFilter;
  dataQualityFilter?: FootageDataQualityFilter;
  onDataQualityFilterChange?: (filter: FootageDataQualityFilter) => void;
  dataQualitySummary?: VaultDataQualitySummary;
  tagCountFilter?: FootageTagCountFilter;
  onTagCountFilterChange?: (filter: FootageTagCountFilter) => void;
  tagCountSummary?: VaultTagCountSummary;
  hasCustomFilter?: boolean;
  onResetFilters: () => void;
}

const EXTERNAL_ACTION_FILTERS: ReadonlySet<FootageActionFilter> = new Set([
  'UNTAGGED_ONLY',
  'MISSING_DRIVE_ONLY',
  'BROKEN_DRIVE_ONLY',
  'DUPLICATES_ONLY',
]);

interface TagCountOptionConfig {
  value: FootageTagCountFilter;
  label: string;
  title: string;
  activeClass: string;
  inactiveClass: string;
  getCount: (summary: VaultTagCountSummary) => number;
}

const TAG_COUNT_OPTIONS: readonly TagCountOptionConfig[] = [
  {
    value: 'ALL',
    label: 'ทั้งหมด',
    title: 'แสดงฟุตทุกจำนวนแท็ก',
    activeClass: 'bg-white text-indigo-700 shadow-2xs',
    inactiveClass: 'text-slate-600 hover:text-indigo-700',
    getCount: (s) => s.all,
  },
  {
    value: 'ZERO',
    label: '0 แท็ก',
    title: 'กรองเฉพาะฟุตที่ยังไม่ติดแท็กจริง',
    activeClass: 'bg-amber-50 text-amber-800 shadow-2xs ring-1 ring-amber-200/90',
    inactiveClass: 'text-slate-600 hover:text-amber-700 hover:bg-amber-50/70',
    getCount: (s) => s.zero,
  },
  {
    value: 'ONE',
    label: '1 แท็ก',
    title: 'กรองเฉพาะฟุตที่มีแท็กจริงเพียง 1 แท็ก',
    activeClass: 'bg-sky-50 text-sky-800 shadow-2xs ring-1 ring-sky-200/90',
    inactiveClass: 'text-slate-600 hover:text-sky-700 hover:bg-sky-50/70',
    getCount: (s) => s.one,
  },
  {
    value: 'TWO',
    label: '2 แท็ก',
    title: 'กรองเฉพาะฟุตที่มีแท็กจริงครบ 2 แท็ก',
    activeClass: 'bg-indigo-50 text-indigo-800 shadow-2xs ring-1 ring-indigo-200/90',
    inactiveClass: 'text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/70',
    getCount: (s) => s.two,
  },
  {
    value: 'THREE_PLUS',
    label: '3+ แท็ก',
    title: 'กรองเฉพาะฟุตที่มีแท็กจริง 3 แท็กขึ้นไป',
    activeClass: 'bg-emerald-50 text-emerald-800 shadow-2xs ring-1 ring-emerald-200/90',
    inactiveClass: 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70',
    getCount: (s) => s.threePlus,
  },
];

interface DataQualityOptionConfig {
  value: FootageDataQualityFilter;
  label: string;
  title: string;
  activeClass: string;
  inactiveClass: string;
  getCount: (summary: VaultDataQualitySummary) => number;
}

const DATA_QUALITY_OPTIONS: readonly DataQualityOptionConfig[] = [
  {
    value: 'ALL',
    label: 'ทั้งหมด',
    title: 'แสดงฟุตเทจทุกระดับความสมบูรณ์',
    activeClass: 'bg-white text-indigo-700 shadow-2xs',
    inactiveClass: 'text-slate-600 hover:text-indigo-700',
    getCount: (s) => s.all,
  },
  {
    value: 'NEEDS_CLEANUP',
    label: 'ต้องเคลียร์',
    title: 'กรองเฉพาะคลิปที่ยังไม่มีคำสร้อยจริง หรือชื่อคลิปยังไม่สมบูรณ์',
    activeClass: 'bg-amber-50 text-amber-900 shadow-2xs ring-1 ring-amber-300/90',
    inactiveClass: 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/70',
    getCount: (s) => s.needsCleanup,
  },
  {
    value: 'MISSING_PUNCHLINE',
    label: 'ขาดคำสร้อย',
    title: 'กรองเฉพาะคลิปที่ว่าง, เป็น "-", หรือเป็นข้อความระบบ (เช่น ซิงค์จากชีท...)',
    activeClass: 'bg-orange-50 text-orange-900 shadow-2xs ring-1 ring-orange-300/90',
    inactiveClass: 'text-slate-600 hover:text-orange-800 hover:bg-orange-50/70',
    getCount: (s) => s.missingPunchline,
  },
  {
    value: 'INCOMPLETE_TITLE',
    label: 'ชื่อไม่สมบูรณ์',
    title: 'กรองเฉพาะชื่ออัตโนมัติ (คลิปจาก...), ชื่อไฟล์ดิบ (IMG_/VID_/.mp4) หรือยังมีเลข 1. 2. หน้าชื่อ',
    activeClass: 'bg-rose-50 text-rose-800 shadow-2xs ring-1 ring-rose-300/90',
    inactiveClass: 'text-slate-600 hover:text-rose-700 hover:bg-rose-50/70',
    getCount: (s) => s.incompleteTitle,
  },
  {
    value: 'COMPLETE',
    label: 'สมบูรณ์แล้ว',
    title: 'กรองเฉพาะคลิปที่มีทั้งชื่อคลิปจริงและคำสร้อยจริงครบแล้ว',
    activeClass: 'bg-emerald-50 text-emerald-800 shadow-2xs ring-1 ring-emerald-200/90',
    inactiveClass: 'text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70',
    getCount: (s) => s.complete,
  },
];

export const SearchFilterBar: React.FC<SearchFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedTags,
  statusFilter,
  flowFilter,
  actionFilter,
  onActionFilterChange,
  creatorFilter = 'ALL',
  onCreatorFilterChange,
  creatorOptions = [],
  punchlineFilter = 'ALL',
  dataQualityFilter = 'ALL',
  onDataQualityFilterChange,
  dataQualitySummary,
  tagCountFilter = 'ALL',
  onTagCountFilterChange,
  tagCountSummary,
  hasCustomFilter = false,
  onResetFilters,
}) => {
  const hasActiveFilters =
    hasCustomFilter ||
    searchQuery.trim() !== '' ||
    selectedTags.length > 0 ||
    statusFilter !== 'ALL' ||
    flowFilter !== 'ALL' ||
    actionFilter !== 'ALL' ||
    creatorFilter !== 'ALL' ||
    punchlineFilter !== 'ALL' ||
    dataQualityFilter !== 'ALL' ||
    tagCountFilter !== 'ALL';

  const selectActionValue: FootageActionFilter = EXTERNAL_ACTION_FILTERS.has(
    actionFilter
  )
    ? 'ALL'
    : actionFilter;

  return (
    <div className="ios-glass-panel border border-white/90 rounded-2xl p-3 space-y-2.5">
      {/* Row 1: Search Input + Action Filter + Single Global Reset */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="ค้นหารหัส หรือชื่อคลิป..."
            className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-white/75 border border-indigo-100/90 rounded-xl focus:outline-none focus:border-indigo-400 focus:bg-white transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              title="ล้างคำค้นหา"
              aria-label="ล้างคำค้นหา"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1.5 flex-1 sm:flex-initial">
            <Filter className="w-3.5 h-3.5 text-indigo-400 hidden sm:inline shrink-0" />
            <select
              value={selectActionValue}
              onChange={(e) =>
                onActionFilterChange(e.target.value as FootageActionFilter)
              }
              className={`w-full sm:w-auto px-2.5 py-1.5 text-xs font-semibold border rounded-xl focus:outline-none cursor-pointer truncate transition-colors ${
                selectActionValue !== 'ALL'
                  ? 'bg-indigo-50/90 border-indigo-300 text-indigo-900 focus:border-indigo-500'
                  : 'bg-white/75 border-indigo-100/90 text-slate-800 focus:border-indigo-400'
              }`}
              aria-label="ตัวกรองเงื่อนไข"
            >
              <option value="ALL">ตัวกรอง: ทั้งหมด</option>
              <option value="CATEGORY_READY_5">พร้อมผลิต (≥5 คลิป)</option>
              <option value="RECIPE_ALL_NEW">สูตร 5 คลิปใหม่</option>
              <option value="RECIPE_SMART_MIX">สูตรผสม (2 ใหม่ + 3 สด)</option>
              <option value="HIGH_VELOCITY_WARNING">คลิปใช้ถี่ / เฝ้าระวัง</option>
            </select>
          </div>

          {onCreatorFilterChange && creatorOptions.length > 0 && (
            <div className="inline-flex items-center gap-1.5 flex-1 sm:flex-initial">
              <User className="w-3.5 h-3.5 text-amber-600/80 hidden sm:inline shrink-0" />
              <select
                value={creatorFilter}
                onChange={(e) => onCreatorFilterChange(e.target.value)}
                className={`w-full sm:w-auto max-w-[200px] px-2.5 py-1.5 text-xs font-semibold border rounded-xl focus:outline-none cursor-pointer truncate transition-colors ${
                  creatorFilter !== 'ALL'
                    ? 'bg-amber-50/90 border-amber-300 text-amber-950 focus:border-amber-500'
                    : 'bg-white/75 border-indigo-100/90 text-slate-800 focus:border-indigo-400'
                }`}
                aria-label="กรองตามผู้หาฟุต"
                title="กรองฟุตเทจตามชื่อผู้หาฟุต"
              >
                <option value="ALL">ผู้หาฟุต: ทุกคน</option>
                {creatorOptions.map((opt) => (
                  <option key={opt.name} value={opt.name}>
                    {opt.name} ({opt.count.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:text-rose-800 bg-rose-50/85 hover:bg-rose-100/90 border border-rose-200/70 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              title="ล้างตัวกรองทั้งหมด"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>ล้างตัวกรอง</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Quick Segmented Tag-Count Filter (All / 0 / 1 / 2 / 3+ Real Tags) */}
      {onTagCountFilterChange && tagCountSummary && (
        <div className="pt-2 border-t border-indigo-100/70 flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0">
            <Tags className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span className="hidden sm:inline">จำนวน TAG</span>
          </span>

          <div
            role="group"
            aria-label="กรองฟุตเทจตามจำนวนแท็กจริง"
            className="flex-1 min-w-0 overflow-x-auto scrollbar-ultraslim"
          >
            <div className="inline-flex items-center p-0.5 rounded-xl bg-indigo-50/75 border border-indigo-100/90 font-mono tabular-nums text-xs">
              {TAG_COUNT_OPTIONS.map((opt) => {
                const isActive = tagCountFilter === opt.value;
                const count = opt.getCount(tagCountSummary);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isActive}
                    title={opt.title}
                    onClick={() =>
                      onTagCountFilterChange(
                        isActive && opt.value !== 'ALL' ? 'ALL' : opt.value
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive ? opt.activeClass : opt.inactiveClass
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] ${
                        isActive ? 'opacity-90' : 'opacity-65'
                      }`}
                    >
                      ({count.toLocaleString()})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Data Quality Cleanup Filter (All / Needs Cleanup / Missing Punchline / Incomplete Title / Complete) */}
      {onDataQualityFilterChange && dataQualitySummary && (
        <div className="pt-2 border-t border-indigo-100/70 flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0">
            <ClipboardCheck className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="hidden sm:inline">คุณภาพข้อมูล</span>
          </span>

          <div
            role="group"
            aria-label="กรองฟุตเทจตามความสมบูรณ์ของชื่อคลิปและคำสร้อย"
            className="flex-1 min-w-0 overflow-x-auto scrollbar-ultraslim"
          >
            <div className="inline-flex items-center p-0.5 rounded-xl bg-indigo-50/75 border border-indigo-100/90 font-mono tabular-nums text-xs">
              {DATA_QUALITY_OPTIONS.map((opt) => {
                const isActive = dataQualityFilter === opt.value;
                const count = opt.getCount(dataQualitySummary);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isActive}
                    title={opt.title}
                    onClick={() =>
                      onDataQualityFilterChange(
                        isActive && opt.value !== 'ALL' ? 'ALL' : opt.value
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive ? opt.activeClass : opt.inactiveClass
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[11px] ${
                        isActive ? 'opacity-90' : 'opacity-65'
                      }`}
                    >
                      ({count.toLocaleString()})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
