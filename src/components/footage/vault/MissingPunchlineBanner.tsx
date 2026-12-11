import React from 'react';
import { AlertTriangle, Filter, Maximize2, RotateCcw } from 'lucide-react';
import type { FootagePunchlineFilter } from './vaultPunchlineFilter';

interface MissingPunchlineBannerProps {
  missingPunchlineCount: number;
  punchlineFilter: FootagePunchlineFilter;
  stagingCount: number;
  onPunchlineFilterChange: (filter: FootagePunchlineFilter) => void;
  onOpenFullscreenStudio: () => void;
}

export const MissingPunchlineBanner: React.FC<MissingPunchlineBannerProps> = ({
  missingPunchlineCount,
  punchlineFilter,
  stagingCount,
  onPunchlineFilterChange,
  onOpenFullscreenStudio,
}) => {
  const isFilteredByMissing = punchlineFilter === 'MISSING';

  if (missingPunchlineCount === 0 && !isFilteredByMissing) return null;

  return (
    <div
      role="alert"
      className="border border-orange-300/95 ring-1 ring-orange-500/15 bg-gradient-to-r from-orange-100/95 via-amber-50/95 to-rose-50/90 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-2.5 shadow-[0_6px_20px_-8px_rgba(234,88,12,0.28)]"
    >
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-orange-600 to-rose-600 text-white border border-orange-700/80 shadow-xs flex items-center justify-center shrink-0">
          <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </div>

        <div className="min-w-0 flex items-baseline gap-x-2 text-xs sm:text-sm">
          <span className="font-extrabold text-orange-950 truncate">
            เสี่ยงพากย์สะดุด! ขาดคำสร้อย{' '}
            <span className="font-mono tabular-nums text-orange-700 underline decoration-orange-400/80 decoration-2 underline-offset-2">
              {missingPunchlineCount.toLocaleString()}
            </span>{' '}
            คลิป
          </span>

          <span className="hidden sm:inline text-xs text-orange-900/85 font-semibold shrink-0">
            · ยังไม่มีบทสร้อยพากย์ — ต้องเติมก่อนผลิต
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
        <button
          type="button"
          onClick={() =>
            onPunchlineFilterChange(isFilteredByMissing ? 'ALL' : 'MISSING')
          }
          className={`min-w-0 w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer shadow-xs whitespace-nowrap ${
            isFilteredByMissing
              ? 'bg-orange-900 hover:bg-orange-950 text-white border border-orange-900'
              : 'bg-gradient-to-r from-orange-600 to-rose-600 hover:from-orange-700 hover:to-rose-700 text-white'
          }`}
          title={
            isFilteredByMissing
              ? 'คลิกเพื่อกลับไปดูฟุตเทจทั้งหมดในคลัง'
              : 'คลิกเพื่อกรองดูเฉพาะฟุตที่ยังไม่มีคำสร้อย'
          }
        >
          {isFilteredByMissing ? (
            <>
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">แสดงทั้งหมด</span>
            </>
          ) : (
            <>
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden font-mono tabular-nums truncate">
                กรองขาดสร้อย ({missingPunchlineCount.toLocaleString()})
              </span>
              <span className="hidden sm:inline font-mono tabular-nums">
                กรองดูคลิปขาดคำสร้อย ({missingPunchlineCount.toLocaleString()})
              </span>
            </>
          )}
        </button>

        {stagingCount > 0 && (
          <button
            type="button"
            onClick={onOpenFullscreenStudio}
            className="min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-orange-300 bg-white/95 hover:bg-orange-100/80 text-orange-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
            title="เปิดสตูดิโอคัดแยกหมวดหมู่และเติมคำสร้อยเต็มจอ"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">คัดแยกเต็มจอ</span>
          </button>
        )}
      </div>
    </div>
  );
};
