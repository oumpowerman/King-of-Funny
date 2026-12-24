import React from 'react';
import { Filter, Link2Off, RotateCcw, ShieldAlert } from 'lucide-react';
import type {
  DriveLinkAuditReport,
  DriveLinkIssueStatus,
} from '../../../types/driveLinkAudit.types';
import { getActiveScriptTemplate } from '../../../utils/channelBrandUtils';
import type { FootageActionFilter } from '../../ui/SearchFilterBar';

interface BrokenDriveLinksBannerProps {
  brokenCount: number;
  countsByStatus: Record<DriveLinkIssueStatus, number>;
  auditReport: DriveLinkAuditReport | null;
  actionFilter: FootageActionFilter;
  onActionFilterChange: (filter: FootageActionFilter) => void;
  onOpenAuditModal: () => void;
}

function formatShortScanTime(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const era = getActiveScriptTemplate().dateEra;
  try {
    return new Intl.DateTimeFormat(
      era === 'AD' ? 'th-TH-u-ca-gregory' : 'th-TH-u-ca-buddhist',
      {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }
    ).format(date);
  } catch {
    return '';
  }
}

export const BrokenDriveLinksBanner: React.FC<BrokenDriveLinksBannerProps> = ({
  brokenCount,
  countsByStatus,
  auditReport,
  actionFilter,
  onActionFilterChange,
  onOpenAuditModal,
}) => {
  const isFilteredByBroken = actionFilter === 'BROKEN_DRIVE_ONLY';

  if (brokenCount === 0 && !isFilteredByBroken) return null;

  const summaryParts: string[] = [];
  if (countsByStatus.TRASHED > 0) {
    summaryParts.push(`ถังขยะ ${countsByStatus.TRASHED.toLocaleString()}`);
  }
  if (countsByStatus.NOT_FOUND > 0) {
    summaryParts.push(`ไฟล์หาย ${countsByStatus.NOT_FOUND.toLocaleString()}`);
  }
  if (countsByStatus.FORBIDDEN > 0) {
    summaryParts.push(`ไม่มีสิทธิ์ ${countsByStatus.FORBIDDEN.toLocaleString()}`);
  }
  if (countsByStatus.INVALID_URL > 0) {
    summaryParts.push(`ลิงก์ผิด ${countsByStatus.INVALID_URL.toLocaleString()}`);
  }

  const scannedTime = formatShortScanTime(auditReport?.scannedAt);

  return (
    <div className="ios-glass-card border border-rose-300/85 bg-gradient-to-r from-rose-50/85 via-white/90 to-amber-50/70 rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-2xs">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="w-7 h-7 rounded-xl bg-rose-100 text-rose-700 border border-rose-200/90 flex items-center justify-center shrink-0">
          <Link2Off className="w-3.5 h-3.5" />
        </div>

        <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-sm">
          <span className="font-extrabold text-slate-900 truncate">
            พบลิงก์ Google Drive เข้าไม่ได้{' '}
            <span className="font-mono tabular-nums text-rose-700">
              {brokenCount.toLocaleString()}
            </span>{' '}
            รายการ
          </span>

          {summaryParts.length > 0 && (
            <span className="hidden sm:inline text-xs text-slate-600 font-medium font-mono tabular-nums">
              · {summaryParts.join(' · ')}
            </span>
          )}

          {scannedTime && (
            <span className="hidden lg:inline text-[11px] text-slate-500 font-mono tabular-nums">
              {auditReport?.lastRunTrigger === 'CRON'
                ? `· ตรวจอัตโนมัติ ${scannedTime}`
                : `· สแกนล่าสุด ${scannedTime}${
                    auditReport?.scannedByName
                      ? ` โดย ${auditReport.scannedByName}`
                      : ''
                  }`}
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:items-center sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAuditModal}
          className="min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span className="sm:hidden font-mono tabular-nums truncate">
            จัดการ ({brokenCount.toLocaleString()})
          </span>
          <span className="hidden sm:inline font-mono tabular-nums">
            จัดการลิงก์เสีย ({brokenCount.toLocaleString()})
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            onActionFilterChange(
              isFilteredByBroken ? 'ALL' : 'BROKEN_DRIVE_ONLY'
            )
          }
          className={`min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
            isFilteredByBroken
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
              : 'bg-white/85 hover:bg-rose-50/80 text-rose-900 border-rose-200/90'
          }`}
        >
          {isFilteredByBroken ? (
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
