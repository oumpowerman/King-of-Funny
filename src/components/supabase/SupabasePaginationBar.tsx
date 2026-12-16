import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CheckCircle2,
} from 'lucide-react';

interface SupabasePaginationBarProps {
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalFilteredCount: number;
  currentPageItemCount: number;
  isAllCurrentPageSelected: boolean;
  isAllFilteredSelected: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSelectAllFiltered: () => void;
}

export const PAGE_SIZE_OPTIONS = [50, 100, 250, 500] as const;

export const SupabasePaginationBar: React.FC<SupabasePaginationBarProps> = ({
  currentPage,
  totalPages,
  pageSize,
  totalFilteredCount,
  currentPageItemCount,
  isAllCurrentPageSelected,
  isAllFilteredSelected,
  onPageChange,
  onPageSizeChange,
  onSelectAllFiltered,
}) => {
  if (totalFilteredCount === 0) return null;

  const startIdx = (currentPage - 1) * pageSize + 1;
  const endIdx = Math.min(currentPage * pageSize, totalFilteredCount);

  return (
    <div className="bg-white border-t border-indigo-100/80 shrink-0">
      {/* Cross-page bulk selection banner */}
      {totalPages > 1 && isAllCurrentPageSelected && !isAllFilteredSelected && (
        <div className="px-4 py-1.5 bg-indigo-50/70 border-b border-indigo-100 flex flex-wrap items-center justify-center gap-2 text-xs text-indigo-800">
          <span>
            เลือกหน้านี้แล้ว{' '}
            <strong className="font-mono tabular-nums">
              {currentPageItemCount}
            </strong>{' '}
            รายการ
          </span>
          <button
            type="button"
            onClick={onSelectAllFiltered}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3 h-3" />
            <span>
              เลือกทั้งหมดทุกหน้า (
              <span className="font-mono tabular-nums">
                {totalFilteredCount.toLocaleString()}
              </span>
              )
            </span>
          </button>
        </div>
      )}

      {/* Main Pagination Row */}
      <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            แสดง{' '}
            <strong className="font-mono tabular-nums text-slate-800">
              {startIdx.toLocaleString()}–{endIdx.toLocaleString()}
            </strong>{' '}
            จาก{' '}
            <strong className="font-mono tabular-nums text-slate-800">
              {totalFilteredCount.toLocaleString()}
            </strong>
          </span>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400">แถวต่อหน้า</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="px-2 py-1 rounded-lg border border-indigo-100 bg-slate-50/70 text-xs font-mono tabular-nums font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg border border-indigo-100 bg-white hover:bg-indigo-50/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="หน้าแรก"
            aria-label="หน้าแรก"
          >
            <ChevronsLeft className="w-3.5 h-3.5 text-slate-600" />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="p-1.5 rounded-lg border border-indigo-100 bg-white hover:bg-indigo-50/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="หน้าก่อนหน้า"
            aria-label="หน้าก่อนหน้า"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-slate-600" />
          </button>

          <span className="px-3 py-1 font-mono tabular-nums text-xs font-semibold text-slate-700">
            {currentPage.toLocaleString()} / {totalPages.toLocaleString()}
          </span>

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-lg border border-indigo-100 bg-white hover:bg-indigo-50/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="หน้าถัดไป"
            aria-label="หน้าถัดไป"
          >
            <ChevronRight className="w-3.5 h-3.5 text-slate-600" />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage >= totalPages}
            className="p-1.5 rounded-lg border border-indigo-100 bg-white hover:bg-indigo-50/60 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="หน้าสุดท้าย"
            aria-label="หน้าสุดท้าย"
          >
            <ChevronsRight className="w-3.5 h-3.5 text-slate-600" />
          </button>
        </div>
      </div>
    </div>
  );
};
