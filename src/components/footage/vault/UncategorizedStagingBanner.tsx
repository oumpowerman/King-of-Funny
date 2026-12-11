import React from 'react';
import { Filter, Maximize2, RotateCcw, ShieldAlert } from 'lucide-react';

interface UncategorizedStagingBannerProps {
  stagingCount: number;
  isStagingFilterActive: boolean;
  onToggleStagingFilter: () => void;
  onOpenFullscreenStudio: () => void;
}

export const UncategorizedStagingBanner: React.FC<
  UncategorizedStagingBannerProps
> = ({
  stagingCount,
  isStagingFilterActive,
  onToggleStagingFilter,
  onOpenFullscreenStudio,
}) => {
  if (stagingCount === 0 && !isStagingFilterActive) return null;

  return (
    <div
      role="alert"
      className="border border-rose-300/95 ring-1 ring-rose-500/15 bg-gradient-to-r from-rose-100/95 via-red-50/95 to-orange-50/90 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-2.5 shadow-[0_6px_20px_-8px_rgba(225,29,72,0.32)]"
    >
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-rose-600 to-red-700 text-white border border-rose-700/80 shadow-xs flex items-center justify-center shrink-0">
          <ShieldAlert className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>

        <div className="min-w-0 flex items-baseline gap-x-2 text-xs sm:text-sm">
          <span className="font-extrabold text-rose-950 truncate">
            อันตราย! คลิปไร้หมวดหมู่{' '}
            <span className="font-mono tabular-nums text-red-700 underline decoration-rose-400/80 decoration-2 underline-offset-2">
              {stagingCount.toLocaleString()}
            </span>{' '}
            คลิป
          </span>

          <span className="hidden sm:inline text-xs text-rose-900/85 font-semibold shrink-0">
            · ค้างจัดแท็ก 3 ชั้น — เสี่ยงหาไม่เจอและจัดลง EP ไม่ได้
          </span>
        </div>
      </div>

      <div
        className={`shrink-0 ${
          stagingCount > 0
            ? 'grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:gap-2'
            : 'flex items-center'
        }`}
      >
        {stagingCount > 0 && (
          <button
            type="button"
            onClick={onOpenFullscreenStudio}
            className="min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white font-extrabold text-xs transition-all cursor-pointer shadow-xs whitespace-nowrap"
            title="เปิดสตูดิโอคัดแยกหมวดหมู่เต็มจอ"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono tabular-nums truncate">
              คัดแยกด่วน ({stagingCount.toLocaleString()})
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleStagingFilter}
          className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${
            isStagingFilterActive
              ? 'bg-rose-900 hover:bg-rose-950 text-white border-rose-900'
              : 'bg-white/95 hover:bg-rose-100/80 text-rose-900 border-rose-300'
          }`}
          title={
            isStagingFilterActive
              ? 'คลิกเพื่อกลับไปดูฟุตเทจทั้งหมดในคลัง'
              : 'คลิกเพื่อกรองดูเฉพาะคลิปที่ยังไม่มีหมวดหมู่'
          }
        >
          {isStagingFilterActive ? (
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
