import React from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';

interface DuplicateQueueNavigatorProps {
  currentIndex: number;
  totalInQueue: number;
  skippedCount: number;
  isMerging: boolean;
  onPrev: () => void;
  onNext: () => void;
  onRestoreSkipped: () => void;
}

export const DuplicateQueueNavigator: React.FC<DuplicateQueueNavigatorProps> = ({
  currentIndex,
  totalInQueue,
  skippedCount,
  isMerging,
  onPrev,
  onNext,
  onRestoreSkipped,
}) => {
  const safeTotal = Math.max(1, totalInQueue);
  const progressPct = Math.round(((currentIndex + 1) / safeTotal) * 100);

  return (
    <div className="ios-glass-card border border-white/90 rounded-2xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-2xs">
      <div className="flex items-center gap-3 min-w-0 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
          <span className="px-2.5 py-1 rounded-lg bg-indigo-50/90 border border-indigo-200/85 text-indigo-900 font-mono tabular-nums font-extrabold shadow-2xs">
            กลุ่มที่ {currentIndex + 1} / {totalInQueue}
          </span>
          <span className="text-slate-500 font-medium">
            โหมดตรวจทีละกลุ่ม
          </span>
        </div>

        {/* Subtle Queue Progress Bar */}
        <div className="w-24 sm:w-32 h-1.5 bg-indigo-100/90 rounded-full overflow-hidden shrink-0">
          <div
            className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 rounded-full transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {skippedCount > 0 && (
          <button
            type="button"
            disabled={isMerging}
            onClick={onRestoreSkipped}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50/90 hover:bg-amber-100/90 border border-amber-200/85 text-amber-800 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-2xs"
            title="นำกลุ่มที่กดข้ามชั่วคราวกลับมาแสดงในคิวตรวจ"
          >
            <RotateCcw className="w-3 h-3 shrink-0" />
            <span>คืนค่าที่ข้าม ({skippedCount})</span>
          </button>
        )}
      </div>

      <div className="flex items-center justify-end gap-1.5 shrink-0">
        <button
          type="button"
          disabled={isMerging || currentIndex <= 0}
          onClick={onPrev}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-indigo-50/80 disabled:opacity-40 disabled:cursor-not-allowed border border-indigo-100/90 text-slate-700 hover:text-indigo-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>ก่อนหน้า</span>
        </button>

        <button
          type="button"
          disabled={isMerging || currentIndex >= totalInQueue - 1}
          onClick={onNext}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-indigo-50/80 disabled:opacity-40 disabled:cursor-not-allowed border border-indigo-100/90 text-slate-700 hover:text-indigo-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
        >
          <span>ถัดไป</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
