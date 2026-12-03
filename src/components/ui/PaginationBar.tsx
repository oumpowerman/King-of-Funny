import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface PaginationBarProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
  compact?: boolean;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [6, 12, 24, 48, 96],
  itemLabel = 'รายการ',
  compact = false,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const [jumpInput, setJumpInput] = useState<string>(String(safePage));

  useEffect(() => {
    setJumpInput(String(safePage));
  }, [safePage]);

  if (totalItems === 0) return null;

  const startIndex = (safePage - 1) * pageSize + 1;
  const endIndex = Math.min(totalItems, safePage * pageSize);

  // Build visible page numbers with ellipsis
  const getPageNumbers = (): (number | 'ELLIPSIS_LEFT' | 'ELLIPSIS_RIGHT')[] => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    if (safePage <= 3) {
      return [1, 2, 3, 4, 'ELLIPSIS_RIGHT', totalPages];
    }
    if (safePage >= totalPages - 2) {
      return [1, 'ELLIPSIS_LEFT', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    }
    return [1, 'ELLIPSIS_LEFT', safePage - 1, safePage, safePage + 1, 'ELLIPSIS_RIGHT', totalPages];
  };

  const pageNumbers = getPageNumbers();

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(jumpInput, 10);
    if (!Number.isNaN(parsed)) {
      const target = Math.min(Math.max(1, parsed), totalPages);
      onPageChange(target);
      setJumpInput(String(target));
    } else {
      setJumpInput(String(safePage));
    }
  };

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 ${
        compact
          ? 'pt-2.5 border-t border-indigo-100/70 text-[11px]'
          : 'ios-glass-panel border border-white/90 rounded-2xl px-4 py-3 text-xs'
      }`}
    >
      {/* Left: Item Range + Optional Page Size Picker */}
      <div className="flex flex-wrap items-center gap-2.5 text-slate-600">
        <span className="font-mono tabular-nums">
          แสดง{' '}
          <span className="font-bold text-slate-900">
            {startIndex.toLocaleString()}
          </span>
          –
          <span className="font-bold text-slate-900">
            {endIndex.toLocaleString()}
          </span>{' '}
          จากทั้งหมด{' '}
          <span className="font-bold text-indigo-700">
            {totalItems.toLocaleString()}
          </span>{' '}
          {itemLabel}
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-indigo-200">·</span>
            <label className="text-slate-500 whitespace-nowrap">แสดงหน้าละ:</label>
            <select
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="px-2 py-1 text-xs font-mono font-bold bg-white/80 hover:bg-white border border-indigo-100/90 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-400 cursor-pointer transition-colors"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} {itemLabel}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Page Controls + Direct Jump Input for Large Archives */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {/* First Page Button */}
          {!compact && totalPages > 4 && (
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => onPageChange(1)}
              className="inline-flex items-center justify-center w-7 h-7 font-semibold text-slate-600 bg-white/80 border border-indigo-100/90 hover:bg-indigo-50/80 hover:border-indigo-200 disabled:opacity-40 disabled:pointer-events-none rounded-xl transition-colors cursor-pointer"
              title="หน้าแรกสุด (หน้า 1)"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
          )}

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-slate-700 bg-white/80 border border-indigo-100/90 hover:bg-indigo-50/80 hover:border-indigo-200 disabled:opacity-40 disabled:pointer-events-none rounded-xl cursor-pointer"
            title="หน้าก่อนหน้า"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            {!compact && <span>ก่อนหน้า</span>}
          </motion.button>

          <div className="flex items-center gap-1">
            {pageNumbers.map((pageItem) => {
              if (pageItem === 'ELLIPSIS_LEFT' || pageItem === 'ELLIPSIS_RIGHT') {
                return (
                  <span
                    key={pageItem}
                    className="px-1.5 text-slate-400 font-mono select-none"
                  >
                    …
                  </span>
                );
              }

              const isCurrent = pageItem === safePage;
              return (
                <motion.button
                  key={pageItem}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => onPageChange(pageItem)}
                  className={`min-w-[30px] h-7 px-2 font-mono font-bold rounded-xl cursor-pointer border ${
                    isCurrent
                      ? 'ios-primary-btn text-white border-transparent'
                      : 'bg-white/80 text-slate-600 border-indigo-100/90 hover:bg-indigo-50/80 hover:border-indigo-200'
                  }`}
                >
                  {pageItem}
                </motion.button>
              );
            })}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-slate-700 bg-white/80 border border-indigo-100/90 hover:bg-indigo-50/80 hover:border-indigo-200 disabled:opacity-40 disabled:pointer-events-none rounded-xl cursor-pointer"
            title="หน้าถัดไป"
          >
            {!compact && <span>ถัดไป</span>}
            <ChevronRight className="w-3.5 h-3.5" />
          </motion.button>

          {/* Last Page Button */}
          {!compact && totalPages > 4 && (
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => onPageChange(totalPages)}
              className="inline-flex items-center justify-center w-7 h-7 font-semibold text-slate-600 bg-white/80 border border-indigo-100/90 hover:bg-indigo-50/80 hover:border-indigo-200 disabled:opacity-40 disabled:pointer-events-none rounded-xl transition-colors cursor-pointer"
              title={`หน้าสุดท้าย (หน้า ${totalPages})`}
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Direct Jump-to-Page Form for multi-page archives */}
          {!compact && totalPages > 3 && (
            <form
              onSubmit={handleJumpSubmit}
              className="flex items-center gap-1 pl-1.5 ml-0.5 border-l border-indigo-100/80"
            >
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                ไปหน้า:
              </span>
              <input
                type="number"
                min={1}
                max={totalPages}
                value={jumpInput}
                onChange={(e) => setJumpInput(e.target.value)}
                onBlur={handleJumpSubmit}
                className="w-14 h-7 px-1.5 text-center font-mono font-bold text-xs bg-white/80 border border-indigo-100/90 rounded-lg text-slate-900 focus:outline-none focus:border-indigo-400 focus:bg-white transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                title={`พิมพ์เลขหน้าระหว่าง 1 ถึง ${totalPages} แล้วกด Enter`}
              />
              <span className="text-[11px] font-mono text-slate-400">
                /{totalPages}
              </span>
            </form>
          )}
        </div>
      )}
    </div>
  );
};
