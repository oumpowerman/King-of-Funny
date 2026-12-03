import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { CloudSyncItemStatus } from '../../hooks/useDebouncedCloudSync';

interface CloudSyncStatusBadgeProps {
  status: CloudSyncItemStatus;
  onRetry?: () => void;
  showTimestamp?: boolean;
  hideWhenIdle?: boolean;
}

function formatSyncTime(ts?: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '';
  }
}

export const CloudSyncStatusBadge: React.FC<CloudSyncStatusBadgeProps> = ({
  status,
  onRetry,
  showTimestamp = false,
  hideWhenIdle = true,
}) => {
  if (status.state === 'IDLE') {
    if (hideWhenIdle) return null;
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 border border-indigo-100/85 text-slate-600 text-[11px] font-semibold whitespace-nowrap shrink-0">
        <span>พร้อมบันทึกอัตโนมัติ</span>
      </span>
    );
  }

  if (status.state === 'PENDING') {
    return (
      <span
        title="กำลังรอหยุดพิมพ์ชั่วครู่ก่อนส่งขึ้น Cloud"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50/90 border border-amber-200/85 text-amber-800 text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <Clock className="w-3 h-3 text-amber-600 shrink-0" />
        <span>รอหยุดพิมพ์...</span>
      </span>
    );
  }

  if (status.state === 'SAVING') {
    return (
      <span
        title="กำลังส่งข้อมูลไปบันทึกบน Firestore Cloud"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/90 border border-sky-200/85 text-sky-800 text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <Loader2 className="w-3 h-3 text-sky-600 animate-spin shrink-0" />
        <span>กำลังบันทึกขึ้น Cloud...</span>
      </span>
    );
  }

  if (status.state === 'SAVED') {
    const timeStr = showTimestamp ? formatSyncTime(status.lastSavedAt) : '';
    return (
      <span
        title={
          status.lastSavedAt
            ? `บันทึกลง Cloud เรียบร้อยเมื่อ ${formatSyncTime(status.lastSavedAt)}`
            : 'บันทึกลง Cloud เรียบร้อยแล้ว'
        }
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50/90 border border-emerald-200/85 text-emerald-900 text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
        <span>
          บันทึกแล้ว
          {timeStr && (
            <span className="font-mono tabular-nums font-semibold ml-1 text-emerald-700">
              {timeStr}
            </span>
          )}
        </span>
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-1 shrink-0">
      <span
        title={status.errorMessage || 'เกิดข้อผิดพลาดในการบันทึกขึ้น Cloud'}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-50/90 border border-rose-200/85 text-rose-800 text-[11px] font-bold whitespace-nowrap shrink-0"
      >
        <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
        <span>บันทึกไม่สำเร็จ</span>
      </span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="ลองส่งบันทึกขึ้น Cloud อีกครั้ง"
        >
          <RefreshCw className="w-3 h-3 shrink-0" />
          <span>ลองใหม่</span>
        </button>
      )}
    </div>
  );
};
