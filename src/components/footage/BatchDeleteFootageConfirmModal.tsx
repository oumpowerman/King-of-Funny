import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Film,
  Link2,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { BatchDeleteFootageResult } from '../../context/cms/cms.types';
import { ComputedFootage } from '../../types/footage.types';
import { BaseModal } from '../ui/BaseModal';

interface BatchDeleteFootageConfirmModalProps {
  isOpen: boolean;
  selectedFootageIds: string[];
  computedFootageMap: Record<string, ComputedFootage>;
  isDeleting: boolean;
  deleteProgressLabel: string;
  deleteResult: BatchDeleteFootageResult | null;
  onClose: () => void;
  onConfirmDelete: (idsToDelete: string[]) => void;
}

export const BatchDeleteFootageConfirmModal: React.FC<
  BatchDeleteFootageConfirmModalProps
> = ({
  isOpen,
  selectedFootageIds,
  computedFootageMap,
  isDeleting,
  deleteProgressLabel,
  deleteResult,
  onClose,
  onConfirmDelete,
}) => {
  const breakdown = useMemo(() => {
    const resolved: ComputedFootage[] = [];
    const untouchedIds: string[] = [];
    const linkedClips: ComputedFootage[] = [];
    const affectedEpisodeIdSet = new Set<string>();

    for (const id of selectedFootageIds) {
      const ft = computedFootageMap[id];
      if (!ft) {
        untouchedIds.push(id);
        continue;
      }
      resolved.push(ft);
      if (ft.totalUsageCount > 0) {
        linkedClips.push(ft);
        ft.usageHistory.forEach((rec) => affectedEpisodeIdSet.add(rec.episodeId));
      } else {
        untouchedIds.push(id);
      }
    }

    return {
      totalCount: selectedFootageIds.length,
      untouchedIds,
      untouchedCount: untouchedIds.length,
      linkedClips,
      linkedCount: linkedClips.length,
      affectedEpisodeCount: affectedEpisodeIdSet.size,
      resolved,
    };
  }, [selectedFootageIds, computedFootageMap]);

  const hasLinkedClips = breakdown.linkedCount > 0;
  const hasMixedClips = breakdown.linkedCount > 0 && breakdown.untouchedCount > 0;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={isDeleting ? () => {} : onClose}
      closeOnBackdropClick={!isDeleting}
      closeOnEsc={!isDeleting}
      maxWidthClass="max-w-lg"
      icon={
        deleteResult ? (
          deleteResult.cloudSynced ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          ) : (
            <CloudOff className="w-4 h-4 text-amber-600" />
          )
        ) : (
          <Trash2 className="w-4 h-4 text-rose-600" />
        )
      }
      title={
        deleteResult
          ? deleteResult.cloudSynced
            ? 'ลบคลิปเรียบร้อยแล้ว'
            : 'ลบในเครื่องแล้ว (Cloud ติดปัญหา)'
          : `ยืนยันการลบคลิป ${breakdown.totalCount.toLocaleString()} รายการ`
      }
      subtitle={
        deleteResult
          ? deleteResult.cloudSynced
            ? 'อัปเดตคลังฟุตเทจทั้งในเครื่องและบน Cloud สำเร็จ'
            : 'กรุณาตรวจสอบสถานะการซิงก์ Cloud ด้านล่าง'
          : 'ตรวจสอบสรุปคลิปที่เลือกก่อนลบออกจากระบบและ Cloud'
      }
      bodyClassName="p-4 sm:p-5 bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25"
      footer={
        deleteResult ? (
          <div className="flex items-center justify-end w-full">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-600 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {hasMixedClips && (
                <button
                  type="button"
                  onClick={() => onConfirmDelete(breakdown.untouchedIds)}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 disabled:opacity-50 text-sky-800 border border-sky-200 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    ลบเฉพาะคลิปใหม่ ({breakdown.untouchedCount.toLocaleString()})
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onConfirmDelete(selectedFootageIds)}
                disabled={isDeleting || breakdown.totalCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>กำลังลบ...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="tabular-nums">
                      ยืนยันลบทั้งหมด ({breakdown.totalCount.toLocaleString()} คลิป)
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        )
      }
    >
      {deleteResult ? (
        deleteResult.cloudSynced ? (
          <div className="p-5 rounded-2xl bg-emerald-50/85 border border-emerald-200 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-2xs">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-emerald-950">
              ลบฟุตเทจทั้ง {deleteResult.deletedCount.toLocaleString()} รายการเรียบร้อยแล้ว
            </h3>
            <p className="text-xs text-emerald-800 leading-relaxed">
              นำออกจากคลังในเครื่องและลบบน Cloud เรียบร้อยสมบูรณ์
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <CloudOff className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-sm font-bold text-amber-950">
                  ลบ {deleteResult.deletedCount.toLocaleString()} คลิปในเครื่องแล้ว แต่ยังซิงก์ขึ้น Cloud ไม่สำเร็จ
                </h3>
                <p className="text-xs text-amber-800 leading-relaxed">
                  {deleteResult.cloudError}
                </p>
              </div>
            </div>
            <p className="text-[11px] text-amber-700 pt-2 border-t border-amber-200/80 leading-relaxed">
              หมายเหตุ: หากเปิดจากเครื่องอื่นหลัง Cloud กลับมาพร้อม ข้อมูลเดิมบน Cloud อาจยังค้างอยู่จนกว่าจะลบซ้ำ
            </p>
          </div>
        )
      ) : (
        <div className="space-y-3.5">
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-sky-50/80 border border-sky-200/80 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-800">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>คลิปใหม่ (ยังไม่เคยผูก EP)</span>
              </div>
              <div className="text-xl font-mono font-bold text-sky-950 tabular-nums">
                {breakdown.untouchedCount.toLocaleString()}{' '}
                <span className="text-xs font-sans font-semibold text-sky-700">
                  คลิป
                </span>
              </div>
              <p className="text-[11px] text-sky-700">
                ลบได้อย่างปลอดภัย ไม่มีผลกับ EP เดิม
              </p>
            </div>

            <div
              className={`p-3 rounded-xl border space-y-1 ${
                hasLinkedClips
                  ? 'bg-rose-50/80 border-rose-200/80'
                  : 'bg-white/95 border-indigo-100/90'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 text-[11px] font-bold ${
                  hasLinkedClips ? 'text-rose-700' : 'text-slate-600'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 shrink-0" />
                <span>ผูกอยู่ในชุดคลิป EP แล้ว</span>
              </div>
              <div
                className={`text-xl font-mono font-bold tabular-nums ${
                  hasLinkedClips ? 'text-rose-900' : 'text-slate-700'
                }`}
              >
                {breakdown.linkedCount.toLocaleString()}{' '}
                <span className="text-xs font-sans font-semibold opacity-80">
                  คลิป
                </span>
              </div>
              <p
                className={`text-[11px] ${
                  hasLinkedClips ? 'text-rose-700' : 'text-slate-400'
                }`}
              >
                {hasLinkedClips
                  ? `เชื่อมโยงอยู่กับ ${breakdown.affectedEpisodeCount.toLocaleString()} EP`
                  : 'ไม่มีคลิปที่ถูกผูกอยู่ใน EP'}
              </p>
            </div>
          </div>

          {hasLinkedClips && (
            <div className="p-3.5 rounded-xl bg-amber-50/85 border border-amber-200 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-amber-950">
                    มี {breakdown.linkedCount.toLocaleString()} คลิปที่ถูกผูกจัดอันดับอยู่ใน EP แล้ว
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    หากลบคลิปเหล่านี้ ช่องอันดับใน EP ที่เกี่ยวข้องจะอ้างอิงคลิปไม่พบ
                    {hasMixedClips
                      ? ' (สามารถเลือก "ลบเฉพาะคลิปใหม่" ด้านล่างได้)'
                      : ''}
                  </p>
                </div>
              </div>

              <div className="max-h-36 overflow-y-auto scrollbar-thin space-y-1.5 pr-0.5">
                {breakdown.linkedClips.slice(0, 20).map((clip) => (
                  <div
                    key={clip.id}
                    className="px-2.5 py-1.5 rounded-lg bg-white/95 border border-amber-200/80 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0 flex items-center gap-1.5">
                      <Film className="w-3 h-3 text-amber-600 shrink-0" />
                      <span className="font-mono font-bold text-slate-700 shrink-0">
                        {clip.id}
                      </span>
                      <span className="text-slate-800 font-medium truncate">
                        {clip.title}
                      </span>
                    </div>
                    <span className="text-[10.5px] font-mono font-bold text-rose-700 whitespace-nowrap shrink-0 tabular-nums">
                      ใช้ใน {clip.totalUsageCount} EP
                    </span>
                  </div>
                ))}
                {breakdown.linkedClips.length > 20 && (
                  <p className="text-[11px] text-amber-700 text-center pt-0.5">
                    และอีก {(breakdown.linkedClips.length - 20).toLocaleString()} คลิปที่ผูกอยู่ใน EP...
                  </p>
                )}
              </div>
            </div>
          )}

          {!hasLinkedClips && (
            <div className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-indigo-100/90 text-xs text-slate-600 leading-relaxed">
              การลบจะนำฟุตเทจที่เลือกออกจากระบบและ Cloud ถาวร (ไฟล์ต้นฉบับบน Google Drive จะไม่ถูกลบ)
            </div>
          )}

          {isDeleting && (
            <div className="p-3 rounded-xl bg-rose-50/90 border border-rose-200 flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 text-rose-600 animate-spin shrink-0" />
              <span className="text-xs font-bold text-rose-800 tabular-nums">
                {deleteProgressLabel || 'กำลังลบข้อมูลออกจากระบบและ Cloud...'}
              </span>
            </div>
          )}
        </div>
      )}
    </BaseModal>
  );
};
