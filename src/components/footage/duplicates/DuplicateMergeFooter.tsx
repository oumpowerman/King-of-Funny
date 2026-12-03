import React from 'react';
import { GitMerge, Loader2, SkipForward, Sparkles } from 'lucide-react';
import { DuplicateCluster, DuplicateMergePlan } from '../../../utils/duplicateClusterScanner';

export type DuplicateModalViewMode = 'SINGLE_QUEUE' | 'ALL_LIST';

interface DuplicateMergeFooterProps {
  viewMode: DuplicateModalViewMode;
  totalClustersCount: number;
  queueClustersCount: number;
  skippedCount: number;
  allPendingPlansCount: number;
  totalPendingDuplicatesCount: number;
  activeCluster: DuplicateCluster | null;
  activeClusterPlan: DuplicateMergePlan | null;
  isMerging: boolean;
  isConfirmingAutoMergeAll: boolean;
  onSetConfirmingAutoMergeAll: (confirm: boolean) => void;
  onExecuteAutoMergeAll: () => void;
  onMergeActiveCluster: (cluster: DuplicateCluster) => void;
  onSkipActiveCluster: (clusterId: string) => void;
  onClose: () => void;
}

export const DuplicateMergeFooter: React.FC<DuplicateMergeFooterProps> = ({
  viewMode,
  totalClustersCount,
  queueClustersCount,
  skippedCount,
  allPendingPlansCount,
  totalPendingDuplicatesCount,
  activeCluster,
  activeClusterPlan,
  isMerging,
  isConfirmingAutoMergeAll,
  onSetConfirmingAutoMergeAll,
  onExecuteAutoMergeAll,
  onMergeActiveCluster,
  onSkipActiveCluster,
  onClose,
}) => {
  if (viewMode === 'SINGLE_QUEUE') {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-[11px] sm:text-xs text-slate-600 font-medium">
          {totalClustersCount > 0 ? (
            <span>
              รอตรวจ{' '}
              <strong className="font-mono tabular-nums text-slate-900">
                {queueClustersCount}
              </strong>{' '}
              กลุ่ม
              {skippedCount > 0 && (
                <>
                  {' '}
                  · ข้ามชั่วคราว{' '}
                  <strong className="font-mono tabular-nums text-amber-700">
                    {skippedCount}
                  </strong>{' '}
                  กลุ่ม
                </>
              )}
            </span>
          ) : (
            <span>ไม่พบคลิปที่ชื่อซ้ำหรือลิงก์ซ้ำในคลังแล้ว</span>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 flex-wrap">
          {activeCluster && (
            <>
              <button
                type="button"
                disabled={isMerging}
                onClick={() => onSkipActiveCluster(activeCluster.clusterId)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/85 hover:bg-indigo-50/80 disabled:opacity-50 border border-indigo-100/90 text-slate-700 hover:text-indigo-900 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              >
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
                <span>ข้ามชั่วคราว</span>
              </button>

              <button
                type="button"
                disabled={isMerging || !activeClusterPlan}
                onClick={() => onMergeActiveCluster(activeCluster)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50/95 hover:bg-emerald-100/95 disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-300/90 text-emerald-900 font-extrabold text-xs transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
              >
                {isMerging ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-emerald-600" />
                ) : (
                  <GitMerge className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                )}
                <span>
                  {activeClusterPlan
                    ? `รวมกลุ่มนี้ (${activeClusterPlan.duplicateIds.length} ตัวซ้ำ ➔ ${activeClusterPlan.survivorId})`
                    : 'เลือกตัวซ้ำอย่างน้อย 1 คลิป'}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            disabled={isMerging}
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-slate-700 hover:text-indigo-900 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
          >
            ปิด
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
      <div className="text-[11px] sm:text-xs text-slate-600 font-medium">
        {totalClustersCount > 0 ? (
          <span>
            เลือกแสดง{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {allPendingPlansCount}
            </strong>{' '}
            กลุ่ม · พร้อมยุบรวมและลบตัวซ้ำ{' '}
            <strong className="font-mono tabular-nums text-rose-700">
              {totalPendingDuplicatesCount}
            </strong>{' '}
            คลิป
          </span>
        ) : (
          <span>ไม่พบคลิปที่ชื่อซ้ำหรือลิงก์ซ้ำในคลังแล้ว</span>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 flex-wrap">
        {allPendingPlansCount > 0 && !isConfirmingAutoMergeAll && (
          <button
            type="button"
            disabled={isMerging}
            onClick={() => onSetConfirmingAutoMergeAll(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-700 disabled:opacity-50 text-white font-extrabold text-xs transition-all cursor-pointer shadow-2xs whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              รวมทั้งหมดอัตโนมัติ ({allPendingPlansCount} กลุ่ม · ลบ{' '}
              {totalPendingDuplicatesCount} ตัวซ้ำ)
            </span>
          </button>
        )}

        {isConfirmingAutoMergeAll && (
          <div className="flex items-center gap-1.5 bg-rose-50/90 border border-rose-200/90 px-2.5 py-1 rounded-xl shadow-2xs">
            <span className="text-xs font-bold text-rose-800">
              ยืนยันรวม {allPendingPlansCount} กลุ่ม (ลบ{' '}
              {totalPendingDuplicatesCount} คลิป)?
            </span>
            <button
              type="button"
              disabled={isMerging}
              onClick={onExecuteAutoMergeAll}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs cursor-pointer whitespace-nowrap transition-colors"
            >
              {isMerging ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <GitMerge className="w-3.5 h-3.5" />
              )}
              <span>ยืนยันรวมทั้งหมด</span>
            </button>
            <button
              type="button"
              disabled={isMerging}
              onClick={() => onSetConfirmingAutoMergeAll(false)}
              className="px-2 py-1 rounded-lg bg-white/90 hover:bg-slate-50 border border-rose-200/80 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
            >
              ยกเลิก
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={isMerging}
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-slate-700 hover:text-indigo-900 font-bold text-xs transition-colors cursor-pointer shadow-2xs"
        >
          ปิด
        </button>
      </div>
    </div>
  );
};
