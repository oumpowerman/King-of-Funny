import React from 'react';
import {
  AlertCircle,
  Filter,
  FolderCheck,
  RotateCcw,
} from 'lucide-react';
import { ComputedFootage } from '../../../types/footage.types';
import { FootageActionFilter } from '../../ui/SearchFilterBar';

interface MissingDriveQueueBannerProps {
  missingDriveFootages: ComputedFootage[];
  actionFilter: FootageActionFilter;
  onActionFilterChange: (filter: FootageActionFilter) => void;
  onOpenQuickDriveLinker: () => void;
}

export const MissingDriveQueueBanner: React.FC<
  MissingDriveQueueBannerProps
> = ({
  missingDriveFootages,
  actionFilter,
  onActionFilterChange,
  onOpenQuickDriveLinker,
}) => {
  if (missingDriveFootages.length === 0) return null;

  const socialOnlyMissingCount = missingDriveFootages.filter((ft) =>
    Boolean(ft.originalUrl?.trim())
  ).length;

  const isFilteredByMissingDrive = actionFilter === 'MISSING_DRIVE_ONLY';

  return (
    <div className="ios-glass-card border border-rose-200/80 bg-gradient-to-r from-rose-50/75 via-white/85 to-indigo-50/70 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-rose-100/90 text-rose-600 border border-rose-200/80 flex items-center justify-center shrink-0">
          <AlertCircle className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex items-baseline gap-x-2 text-xs sm:text-sm">
          <span className="font-extrabold text-slate-900 truncate">
            มีฟุตเทจรอลิงก์ Drive{' '}
            <span className="font-mono tabular-nums text-rose-600">
              {missingDriveFootages.length}
            </span>{' '}
            รายการ
          </span>

          {socialOnlyMissingCount > 0 && (
            <span className="hidden sm:inline text-xs text-slate-600 font-medium font-mono tabular-nums shrink-0">
              · ส่งจาก LINE / Social {socialOnlyMissingCount} คลิป
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenQuickDriveLinker}
          className="min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl ios-primary-btn text-white font-extrabold text-xs transition-opacity hover:opacity-95 cursor-pointer shadow-2xs whitespace-nowrap"
        >
          <FolderCheck className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden font-mono tabular-nums truncate">
            วาง Drive ({missingDriveFootages.length})
          </span>
          <span className="hidden sm:inline font-mono tabular-nums">
            วางลิงก์ Drive ด่วน ({missingDriveFootages.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onActionFilterChange(
              isFilteredByMissingDrive ? 'ALL' : 'MISSING_DRIVE_ONLY'
            )
          }
          className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            isFilteredByMissingDrive
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
              : 'bg-white/85 hover:bg-indigo-50/80 text-indigo-900 border-indigo-200/85'
          }`}
        >
          {isFilteredByMissingDrive ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">แสดงทั้งหมด</span>
            </>
          ) : (
            <>
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden truncate">กรองในคลัง</span>
              <span className="hidden sm:inline">กรองดูในคลัง</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
