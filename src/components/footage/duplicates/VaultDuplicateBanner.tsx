import React from 'react';
import { CopyCheck, Filter, GitMerge, RotateCcw } from 'lucide-react';
import {
  DuplicateMatchReason,
  DuplicateScanSummary,
  getDuplicateReasonLabel,
} from '../../../utils/duplicateClusterScanner';
import { FootageActionFilter } from '../../ui/SearchFilterBar';

interface VaultDuplicateBannerProps {
  duplicateScan: DuplicateScanSummary;
  actionFilter: FootageActionFilter;
  onActionFilterChange: (filter: FootageActionFilter) => void;
  onOpenMergeModal: () => void;
}

export const VaultDuplicateBanner: React.FC<VaultDuplicateBannerProps> = ({
  duplicateScan,
  actionFilter,
  onActionFilterChange,
  onOpenMergeModal,
}) => {
  if (duplicateScan.duplicateClusterCount === 0) return null;

  const isFilteredByDuplicates = actionFilter === 'DUPLICATES_ONLY';

  const reasonCounts: Record<DuplicateMatchReason, number> = {
    TITLE: 0,
    DRIVE_LINK: 0,
    ORIGINAL_LINK: 0,
  };
  duplicateScan.clusters.forEach((c) => {
    c.reasons.forEach((r) => {
      reasonCounts[r] += 1;
    });
  });

  const activeReasons = (
    Object.entries(reasonCounts) as Array<[DuplicateMatchReason, number]>
  ).filter(([, count]) => count > 0);

  return (
    <div className="ios-glass-card bg-gradient-to-r from-amber-50/80 via-white/90 to-rose-50/75 border border-amber-200/85 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-100/95 to-orange-100/90 border border-amber-200/90 text-amber-700 flex items-center justify-center shrink-0 shadow-2xs">
          <CopyCheck className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex items-baseline gap-x-2 text-xs sm:text-sm">
          <span className="font-extrabold text-slate-900 truncate">
            พบฟุตเทจเข้าข่ายซ้ำ{' '}
            <span className="font-mono tabular-nums text-amber-700">
              {duplicateScan.duplicateClusterCount}
            </span>{' '}
            กลุ่ม
          </span>

          <span className="hidden sm:inline text-xs text-slate-600 font-medium font-mono tabular-nums shrink-0">
            · รวม {duplicateScan.totalItemsInClusters} คลิป (ซ้ำเกิน{' '}
            {duplicateScan.redundantCount})
            {activeReasons.map(([reason, count]) => (
              <span key={reason}>
                {' '}
                · {getDuplicateReasonLabel(reason)} {count}
              </span>
            ))}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenMergeModal}
          className="min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap"
        >
          <GitMerge className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono tabular-nums truncate">
            จัดการตัวซ้ำ ({duplicateScan.duplicateClusterCount})
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onActionFilterChange(
              isFilteredByDuplicates ? 'ALL' : 'DUPLICATES_ONLY'
            )
          }
          className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
            isFilteredByDuplicates
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white/90 hover:bg-amber-50/80 text-slate-700 hover:text-amber-900 border-amber-200/85'
          }`}
        >
          {isFilteredByDuplicates ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">แสดงทั้งหมด</span>
            </>
          ) : (
            <>
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ดูเฉพาะคลิปซ้ำ</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
