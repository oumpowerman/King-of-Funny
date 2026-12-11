import React from 'react';
import { Filter, Inbox, Maximize2, RotateCcw } from 'lucide-react';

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
    <div className="ios-glass-card border border-amber-200/85 bg-gradient-to-r from-amber-50/85 via-white/90 to-sky-50/75 rounded-2xl px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-amber-100/90 text-amber-700 border border-amber-200/85 flex items-center justify-center shrink-0">
          <Inbox className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-sm">
          <span className="font-extrabold text-slate-900 whitespace-nowrap">
            คลิปยังไม่มีหมวดหมู่{' '}
            <span className="font-mono tabular-nums text-amber-700">
              {stagingCount.toLocaleString()}
            </span>{' '}
            คลิป
          </span>

          <span className="text-xs text-slate-600 font-medium">
            · รอจัดเข้าแท็ก 3 ชั้น
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
        {stagingCount > 0 && (
          <button
            type="button"
            onClick={onOpenFullscreenStudio}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-extrabold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap"
            title="เปิดสตูดิโอคัดแยกหมวดหมู่เต็มจอ"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span className="font-mono tabular-nums">
              คัดแยกเต็มจอ ({stagingCount.toLocaleString()})
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleStagingFilter}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${
            isStagingFilterActive
              ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-600'
              : 'bg-white/90 hover:bg-amber-50/80 text-slate-700 hover:text-amber-900 border-amber-200/85'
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
              <span>แสดงทั้งหมด</span>
            </>
          ) : (
            <>
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span>กรองดูในคลัง</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
