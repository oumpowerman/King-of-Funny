import React from 'react';
import { AlertTriangle, RefreshCw, Users } from 'lucide-react';
import type { EntityPresenceMember } from '../../types/concurrency.types';

interface SoftPresenceBannerProps {
  peers: EntityPresenceMember[];
  hasCloudDrift?: boolean;
  cloudVersion?: number;
  cloudUpdatedAt?: string;
  cloudUpdatedByName?: string | null;
  onReloadLatest?: () => void;
  className?: string;
}

function formatShortTime(iso?: string | null): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const SoftPresenceBanner: React.FC<SoftPresenceBannerProps> = ({
  peers,
  hasCloudDrift = false,
  cloudVersion,
  cloudUpdatedAt,
  cloudUpdatedByName,
  onReloadLatest,
  className = '',
}) => {
  const otherTeammates = peers.filter((p) => !p.isSameUserOtherTab);
  const selfOtherTabs = peers.filter((p) => p.isSameUserOtherTab);

  if (otherTeammates.length === 0 && selfOtherTabs.length === 0 && !hasCloudDrift) {
    return null;
  }

  const editingTeammates = otherTeammates.filter((p) => p.mode === 'EDITING');
  const activeNames = otherTeammates
    .slice(0, 3)
    .map((p) => p.displayName)
    .join(', ');
  const overflowCount = Math.max(0, otherTeammates.length - 3);
  const firstJoinTime = formatShortTime(otherTeammates[0]?.joinedAt);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(otherTeammates.length > 0 || selfOtherTabs.length > 0) && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-sky-50/85 border border-sky-200/80 text-xs text-sky-900 min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Users className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden="true" />
            <p className="truncate min-w-0 font-medium">
              {otherTeammates.length > 0 ? (
                <>
                  <span className="font-bold">{activeNames}</span>
                  {overflowCount > 0 && (
                    <span className="font-mono tabular-nums font-semibold">
                      {' '}
                      +{overflowCount}
                    </span>
                  )}
                  <span>
                    {editingTeammates.length > 0
                      ? ' กำลังเปิดแก้ไขรายการนี้อยู่'
                      : ' กำลังเปิดดูรายการนี้อยู่'}
                  </span>
                  {firstJoinTime && (
                    <span className="text-sky-700/85 font-mono tabular-nums">
                      {' '}
                      · ตั้งแต่ {firstJoinTime} น.
                    </span>
                  )}
                </>
              ) : (
                <span>
                  คุณเปิดรายการนี้ค้างไว้อีก{' '}
                  <span className="font-mono tabular-nums font-bold">
                    {selfOtherTabs.length}
                  </span>{' '}
                  แท็บ
                </span>
              )}
            </p>
          </div>
          <span className="text-[11px] text-sky-700/90 font-medium whitespace-nowrap shrink-0">
            แก้ไขต่อได้ · กันทับอัตโนมัติ
          </span>
        </div>
      )}

      {hasCloudDrift && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-amber-50/90 border border-amber-200/90 text-xs text-amber-950 min-w-0"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertTriangle
              className="w-3.5 h-3.5 text-amber-600 shrink-0"
              aria-hidden="true"
            />
            <p className="truncate min-w-0 font-medium">
              <span className="font-bold">
                {cloudUpdatedByName || 'เพื่อนร่วมทีม'}
              </span>{' '}
              เพิ่งบันทึกข้อมูลใหม่ขึ้น Cloud
              {typeof cloudVersion === 'number' && (
                <span className="font-mono tabular-nums font-bold">
                  {' '}
                  (v.{cloudVersion})
                </span>
              )}
              {cloudUpdatedAt && (
                <span className="text-amber-800/85 font-mono tabular-nums">
                  {' '}
                  · {formatShortTime(cloudUpdatedAt)} น.
                </span>
              )}
            </p>
          </div>

          {onReloadLatest && (
            <button
              type="button"
              onClick={onReloadLatest}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100/70 border border-amber-300/80 text-amber-900 font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3 h-3 shrink-0" />
              <span>โหลดข้อมูลล่าสุด</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
