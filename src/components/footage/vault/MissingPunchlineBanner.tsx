import React from 'react';
import { Filter, Maximize2, MessageSquarePlus, RotateCcw } from 'lucide-react';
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
    <div className="ios-glass-card border border-indigo-200/85 bg-gradient-to-r from-indigo-50/85 via-white/90 to-pink-50/80 rounded-2xl px-3.5 py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-100/95 to-pink-100/90 text-indigo-700 border border-indigo-200/85 flex items-center justify-center shrink-0">
          <MessageSquarePlus className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-sm">
          <span className="font-extrabold text-slate-900 whitespace-nowrap">
            คลิปยังไม่มีคำสร้อย{' '}
            <span className="font-mono tabular-nums text-indigo-700">
              {missingPunchlineCount.toLocaleString()}
            </span>{' '}
            คลิป
          </span>

          <span className="text-xs text-slate-600 font-medium">
            · รอเติมคำสร้อยพากย์
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
        <button
          type="button"
          onClick={() =>
            onPunchlineFilterChange(isFilteredByMissing ? 'ALL' : 'MISSING')
          }
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
            isFilteredByMissing
              ? 'bg-indigo-600 hover:bg-indigo-700 text-white border border-indigo-600'
              : 'ios-primary-btn text-white hover:opacity-95'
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
              <span>แสดงทั้งหมด</span>
            </>
          ) : (
            <>
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">
                กรองดูยังไม่มีคำสร้อย ({missingPunchlineCount.toLocaleString()})
              </span>
            </>
          )}
        </button>

        {stagingCount > 0 && (
          <button
            type="button"
            onClick={onOpenFullscreenStudio}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200/85 bg-white/90 hover:bg-indigo-50/80 text-indigo-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
            title="เปิดสตูดิโอคัดแยกหมวดหมู่และเติมคำสร้อยเต็มจอ"
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span>คัดแยกเต็มจอ</span>
          </button>
        )}
      </div>
    </div>
  );
};
