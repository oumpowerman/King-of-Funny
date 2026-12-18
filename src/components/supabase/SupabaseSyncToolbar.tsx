import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Search,
  SlidersHorizontal,
  X,
  RefreshCw,
  CheckSquare,
  RotateCw,
  ChevronDown,
} from 'lucide-react';
import {
  SupabaseArchiveCategoryOption,
  SupabaseConnectionConfig,
  SupabaseReadinessFilter,
  SupabaseSeriesFilterOption,
} from '../../types/supabaseSync.types';
import { SupabaseBulkEditPopover } from './SupabaseBulkEditPopover';
import { SupabaseSyncTabType } from './useSupabaseSyncRows';
import { formatThaiSyncTimestamp } from './supabaseRowMatcher';

interface SupabaseSyncToolbarProps {
  activeTab: SupabaseSyncTabType;
  onTabChange: (tab: SupabaseSyncTabType) => void;
  seriesFilter: string;
  onSeriesFilterChange: (seriesKey: string) => void;
  archiveCategoryFilter: string;
  onArchiveCategoryFilterChange: (catId: string) => void;
  readinessFilter: SupabaseReadinessFilter;
  onReadinessFilterChange: (readiness: SupabaseReadinessFilter) => void;
  seriesFilterOptions: SupabaseSeriesFilterOption[];
  archiveCategoryOptions: SupabaseArchiveCategoryOption[];
  readinessCounts: {
    readyCount: number;
    missingDriveCount: number;
    incompleteSlotsCount: number;
  };
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  autoCheckOnModalOpen: boolean;
  onToggleAutoCheckOnOpen: () => void;
  onRunSmartDeltaCheck: () => void;
  onRunFullVerifyCheck: () => void;
  isLoadingExisting: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onlySelectedFilter: boolean;
  onToggleOnlySelectedFilter: () => void;
  stats: {
    total: number;
    filteredCount: number;
    newCount: number;
    sentCount: number;
    duplicateCount: number;
    unstampedCount: number;
    selectedCount: number;
    selectedNewCount: number;
    selectedDupUpdateCount: number;
    selectedSendableCount: number;
    selectedSkippedCount: number;
    selectedInFilteredCount: number;
    selectedOutsideFilterCount: number;
  };
  config: SupabaseConnectionConfig;
  savedDraftOverridesCount: number;
  onSelectOnlyFiltered: () => void;
  onSelectAllNew: () => void;
  onDeselectAll: () => void;
  onResetAllRowDrafts: () => void;
  onBatchSetStatus: (status: string) => void;
  onBatchSetChannel: (channelId: string) => void;
  onBatchTogglePlatform: (platformId: string) => void;
  onBatchToggleAssets: (include: boolean) => void;
  onBatchSetPillar: (include: boolean) => void;
  onBatchSetCategory: (include: boolean) => void;
  onBatchMarkAsSent?: () => void;
}

export const SupabaseSyncToolbar: React.FC<SupabaseSyncToolbarProps> = ({
  activeTab,
  onTabChange,
  seriesFilter,
  onSeriesFilterChange,
  archiveCategoryFilter,
  onArchiveCategoryFilterChange,
  readinessFilter,
  onReadinessFilterChange,
  seriesFilterOptions,
  archiveCategoryOptions,
  readinessCounts,
  hasActiveFilters,
  onResetFilters,
  autoCheckOnModalOpen,
  onToggleAutoCheckOnOpen,
  onRunSmartDeltaCheck,
  onRunFullVerifyCheck,
  isLoadingExisting,
  searchQuery,
  onSearchChange,
  onlySelectedFilter,
  onToggleOnlySelectedFilter,
  stats,
  config,
  savedDraftOverridesCount,
  onSelectOnlyFiltered,
  onSelectAllNew,
  onDeselectAll,
  onResetAllRowDrafts,
  onBatchSetStatus,
  onBatchSetChannel,
  onBatchTogglePlatform,
  onBatchToggleAssets,
  onBatchSetPillar,
  onBatchSetCategory,
  onBatchMarkAsSent,
}) => {
  const [isFilterTrayOpen, setIsFilterTrayOpen] = useState(false);
  const [isCheckMenuOpen, setIsCheckMenuOpen] = useState(false);
  const checkMenuRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!isCheckMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        checkMenuRef.current &&
        !checkMenuRef.current.contains(e.target as Node)
      ) {
        setIsCheckMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCheckMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isCheckMenuOpen]);

  const activeDropdownFilterCount =
    (seriesFilter !== 'ALL' ? 1 : 0) +
    (archiveCategoryFilter !== 'ALL' ? 1 : 0) +
    (readinessFilter !== 'ALL' ? 1 : 0);

  const selectedSeriesLabel =
    seriesFilter !== 'ALL'
      ? seriesFilterOptions.find((s) => s.seriesKey === seriesFilter)
          ?.seriesName || 'ซีรีส์'
      : null;

  const selectedCategoryLabel =
    archiveCategoryFilter !== 'ALL'
      ? archiveCategoryOptions.find((c) => c.id === archiveCategoryFilter)
          ?.name || 'หมวดหมู่'
      : null;

  const selectedReadinessLabel =
    readinessFilter === 'READY_ONLY'
      ? 'พร้อมส่ง (5/5 + Drive)'
      : readinessFilter === 'MISSING_DRIVE'
      ? 'ขาดลิงก์ Drive จริง'
      : readinessFilter === 'INCOMPLETE_SLOTS'
      ? 'ฟุตไม่ครบ 5'
      : null;

  const tabs: Array<{
    id: SupabaseSyncTabType;
    label: string;
    count: number;
    activeTextClass: string;
    underlineClass: string;
  }> = [
    {
      id: 'ALL',
      label: 'ทั้งหมด',
      count: stats.total,
      activeTextClass: 'text-indigo-700',
      underlineClass: 'bg-indigo-500',
    },
    {
      id: 'NEW',
      label: 'คลิปใหม่',
      count: stats.newCount,
      activeTextClass: 'text-emerald-700',
      underlineClass: 'bg-emerald-500',
    },
    {
      id: 'SENT',
      label: 'ส่งแล้ว',
      count: stats.sentCount,
      activeTextClass: 'text-sky-700',
      underlineClass: 'bg-sky-500',
    },
    {
      id: 'DUPLICATE',
      label: 'ซ้ำในระบบ',
      count: stats.duplicateCount,
      activeTextClass: 'text-amber-700',
      underlineClass: 'bg-amber-500',
    },
  ];

  return (
    <div className="bg-white border-b border-indigo-100/80 shrink-0">
      {/* Row 1: Pastel Tabs + Search + Filter Trigger + Split Check Button */}
      <div className="px-4 sm:px-5 pt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <nav
          className="flex items-center gap-4 sm:gap-5 overflow-x-auto scrollbar-thin"
          aria-label="กรองตามสถานะในระบบ"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative pb-2.5 pt-1 text-xs sm:text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                  isActive
                    ? tab.activeTextClass
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-75">
                  {tab.count.toLocaleString()}
                </span>
                {isActive && (
                  <motion.span
                    layoutId="supabaseSyncTabUnderline"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 35 }
                    }
                    className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${tab.underlineClass}`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 pb-2 flex-1 sm:flex-initial justify-end">
          {/* Search Input */}
          <div className="relative min-w-[170px] flex-1 sm:w-56 md:w-64 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="ค้นหาชื่อคลิป, #แท็ก, ฟุตเทจ..."
              className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-indigo-100 bg-slate-50/70 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-200/70 focus:border-indigo-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                title="ล้างคำค้นหา"
                aria-label="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Tray Toggle */}
          <button
            type="button"
            onClick={() => setIsFilterTrayOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isFilterTrayOpen || activeDropdownFilterCount > 0
                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                : 'bg-slate-50/70 hover:bg-indigo-50/50 border-indigo-100 text-slate-600'
            }`}
            title="ตัวกรองซีรีส์ หมวดหมู่ และความพร้อม"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" />
            <span>ตัวกรอง</span>
            {activeDropdownFilterCount > 0 && (
              <span className="px-1.5 rounded-full bg-indigo-500 text-white font-mono tabular-nums text-[10px] font-bold">
                {activeDropdownFilterCount}
              </span>
            )}
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                isFilterTrayOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* Split Check Button */}
          <div
            className="relative inline-flex items-stretch rounded-xl border border-sky-200 bg-sky-50/80 shrink-0"
            ref={checkMenuRef}
          >
            <button
              type="button"
              onClick={onRunSmartDeltaCheck}
              disabled={isLoadingExisting}
              className="inline-flex items-center gap-1.5 pl-3 pr-2.5 py-1.5 rounded-l-xl text-xs font-bold text-sky-700 hover:bg-sky-100/70 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              title="เช็คเฉพาะคลิปใหม่และรายการที่อัปเดตล่าสุด (Delta)"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-sky-600 ${
                  isLoadingExisting ? 'animate-spin' : ''
                }`}
              />
              <span>
                เช็คคลิปใหม่
                {stats.unstampedCount > 0 &&
                  stats.unstampedCount < stats.total && (
                    <span className="font-mono tabular-nums ml-1">
                      ({stats.unstampedCount.toLocaleString()})
                    </span>
                  )}
              </span>
            </button>

            <div className="w-px bg-sky-200/90" />

            <button
              type="button"
              onClick={() => setIsCheckMenuOpen((prev) => !prev)}
              className="px-2 py-1.5 rounded-r-xl text-sky-700 hover:bg-sky-100/70 transition-colors cursor-pointer flex items-center justify-center"
              title="ตัวเลือกการเช็คซ้ำ"
              aria-label="ตัวเลือกการเช็คซ้ำ"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isCheckMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isCheckMenuOpen && (
                <motion.div
                  initial={
                    shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }
                  }
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-full mt-1.5 z-40 w-72 rounded-2xl bg-white border border-indigo-100 shadow-xl p-3 space-y-2.5 text-left"
                >
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-100">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800">
                        เช็คอัตโนมัติเมื่อเปิด
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {autoCheckOnModalOpen ? 'เปิดใช้งาน' : 'กดเช็คเอง'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoCheckOnModalOpen}
                      onClick={onToggleAutoCheckOnOpen}
                      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                        autoCheckOnModalOpen ? 'bg-indigo-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded-full bg-white shadow-2xs transition-transform ${
                          autoCheckOnModalOpen
                            ? 'translate-x-4'
                            : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isLoadingExisting}
                    onClick={() => {
                      setIsCheckMenuOpen(false);
                      onRunFullVerifyCheck();
                    }}
                    className="w-full flex items-start gap-2.5 p-2 rounded-xl hover:bg-indigo-50/60 text-left transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCw className="w-4 h-4 text-indigo-500 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        เช็คซ้ำทั้งหมดอีกครั้ง
                      </div>
                      <div className="text-[11px] text-slate-500 leading-snug">
                        ทวนสอบทุกรายการกับ Kontent OS
                      </div>
                    </div>
                  </button>

                  <div className="pt-2 border-t border-slate-100 px-1 space-y-1 text-[11px] text-slate-500 tabular-nums">
                    <div className="flex items-center justify-between">
                      <span>เช็คซ้ำล่าสุด</span>
                      <span className="font-semibold text-slate-700">
                        {formatThaiSyncTimestamp(config.lastDedupCheckedAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span>ส่งออกล่าสุด</span>
                      <span className="font-semibold text-slate-700">
                        {formatThaiSyncTimestamp(config.lastExportSyncedAt)}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Compact Active Filter Summary when Tray Collapsed */}
      {!isFilterTrayOpen && activeDropdownFilterCount > 0 && (
        <div className="px-4 sm:px-5 py-1.5 bg-indigo-50/30 border-t border-indigo-100/70 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500 font-medium">กรองอยู่:</span>
          {selectedSeriesLabel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-indigo-700 font-semibold border border-indigo-200/80">
              <span>{selectedSeriesLabel}</span>
              <button
                type="button"
                onClick={() => onSeriesFilterChange('ALL')}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                aria-label="ลบตัวกรองซีรีส์"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {selectedCategoryLabel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-indigo-700 font-semibold border border-indigo-200/80">
              <span>{selectedCategoryLabel}</span>
              <button
                type="button"
                onClick={() => onArchiveCategoryFilterChange('ALL')}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                aria-label="ลบตัวกรองหมวดหมู่"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {selectedReadinessLabel && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white text-indigo-700 font-semibold border border-indigo-200/80">
              <span>{selectedReadinessLabel}</span>
              <button
                type="button"
                onClick={() => onReadinessFilterChange('ALL')}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                aria-label="ลบตัวกรองความพร้อม"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          <span className="text-slate-500 ml-1">
            พบ{' '}
            <strong className="font-mono tabular-nums text-slate-800">
              {stats.filteredCount.toLocaleString()}
            </strong>
          </span>
          <button
            type="button"
            onClick={onResetFilters}
            className="text-rose-600 hover:underline font-semibold ml-1 cursor-pointer"
          >
            ล้างตัวกรอง
          </button>
        </div>
      )}

      {/* Collapsible Filter Tray */}
      <AnimatePresence initial={false}>
        {isFilterTrayOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
            className="overflow-hidden border-t border-indigo-100/70 bg-slate-50/70"
          >
            <div className="px-4 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={seriesFilter}
                  onChange={(e) => onSeriesFilterChange(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold max-w-[220px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200/70 ${
                    seriesFilter !== 'ALL'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-indigo-100 text-slate-700'
                  }`}
                >
                  <option value="ALL">
                    ซีรีส์: ทั้งหมด ({seriesFilterOptions.length})
                  </option>
                  {seriesFilterOptions.map((s) => (
                    <option key={s.seriesKey} value={s.seriesKey}>
                      {s.fullSeriesTitle} ({s.count})
                    </option>
                  ))}
                </select>

                <select
                  value={archiveCategoryFilter}
                  onChange={(e) =>
                    onArchiveCategoryFilterChange(e.target.value)
                  }
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold max-w-[190px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200/70 ${
                    archiveCategoryFilter !== 'ALL'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-indigo-100 text-slate-700'
                  }`}
                >
                  <option value="ALL">หมวดหมู่: ทั้งหมด</option>
                  {archiveCategoryOptions.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>

                <select
                  value={readinessFilter}
                  onChange={(e) =>
                    onReadinessFilterChange(
                      e.target.value as SupabaseReadinessFilter
                    )
                  }
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold max-w-[220px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-200/70 ${
                    readinessFilter !== 'ALL'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-indigo-100 text-slate-700'
                  }`}
                >
                  <option value="ALL">ความพร้อม: ทั้งหมด</option>
                  <option value="READY_ONLY">
                    พร้อมส่ง (5/5 + Drive จริง) ({readinessCounts.readyCount})
                  </option>
                  <option value="MISSING_DRIVE">
                    ขาดลิงก์ Drive จริง ({readinessCounts.missingDriveCount})
                  </option>
                  <option value="INCOMPLETE_SLOTS">
                    ฟุตไม่ครบ 5 อันดับ ({readinessCounts.incompleteSlotsCount})
                  </option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={onResetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <X className="w-3 h-3" />
                    <span>ล้างตัวกรอง</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] text-slate-500 ml-auto">
                พบ{' '}
                <strong className="font-mono tabular-nums text-slate-800">
                  {stats.filteredCount.toLocaleString()}
                </strong>{' '}
                เรื่อง
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Single Canonical Selection & Quick-Action Bar */}
      <div
        className={`border-t px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs transition-colors ${
          stats.selectedCount > 0
            ? 'bg-gradient-to-r from-indigo-50/80 via-sky-50/50 to-pink-50/40 border-indigo-100'
            : 'bg-slate-50/50 border-slate-100'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {stats.selectedCount > 0 ? (
            <button
              type="button"
              onClick={onToggleOnlySelectedFilter}
              aria-pressed={onlySelectedFilter}
              title={
                onlySelectedFilter
                  ? 'กำลังกรองเฉพาะรายการที่ติ๊กไว้ · คลิกเพื่อกลับไปดูทั้งหมด'
                  : 'คลิกเพื่อดูเฉพาะรายการที่ติ๊กเลือกอยู่ทั้งหมดทุกหน้า'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                onlySelectedFilter
                  ? 'bg-indigo-700 text-white ring-2 ring-indigo-300'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 shrink-0" />
              <span>
                {onlySelectedFilter ? 'ดูเฉพาะที่ติ๊ก' : 'เลือกแล้ว'}{' '}
                <span className="font-mono tabular-nums">
                  {stats.selectedCount.toLocaleString()}
                </span>
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500 mr-1">
              เลือกด่วน:
            </span>
          )}

          <button
            type="button"
            onClick={onSelectOnlyFiltered}
            disabled={stats.filteredCount === 0}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-indigo-50/70 text-slate-700 hover:text-indigo-700 border border-indigo-100 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            เฉพาะที่กรอง (
            <span className="font-mono tabular-nums">
              {stats.filteredCount.toLocaleString()}
            </span>
            )
          </button>

          {stats.newCount > 0 && (
            <button
              type="button"
              onClick={onSelectAllNew}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-emerald-50/70 text-emerald-700 border border-emerald-200/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              คลิปใหม่ (
              <span className="font-mono tabular-nums">
                {stats.newCount.toLocaleString()}
              </span>
              )
            </button>
          )}

          {stats.selectedCount > 0 && (
            <button
              type="button"
              onClick={onDeselectAll}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50/60 transition-colors cursor-pointer whitespace-nowrap"
            >
              ล้างที่เลือก
            </button>
          )}
        </div>

        {(stats.selectedCount > 0 || savedDraftOverridesCount > 0) && (
          <div className="flex items-center gap-2 ml-auto relative z-30">
            <SupabaseBulkEditPopover
              selectedCount={stats.selectedCount}
              config={config}
              savedDraftOverridesCount={savedDraftOverridesCount}
              onBatchSetStatus={onBatchSetStatus}
              onBatchSetChannel={onBatchSetChannel}
              onBatchTogglePlatform={onBatchTogglePlatform}
              onBatchToggleAssets={onBatchToggleAssets}
              onBatchSetPillar={onBatchSetPillar}
              onBatchSetCategory={onBatchSetCategory}
              onResetAllRowDrafts={onResetAllRowDrafts}
              onBatchMarkAsSent={onBatchMarkAsSent}
            />
          </div>
        )}
      </div>
    </div>
  );
};
