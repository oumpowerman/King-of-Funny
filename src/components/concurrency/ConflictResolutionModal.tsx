import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudDownload,
  GitCompareArrows,
  Loader2,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { BaseModal } from '../ui/BaseModal';
import { computeEntityFieldDiffs } from '../../utils/entityFieldDiff';
import type { GuardedEntityKind } from '../../types/concurrency.types';

const ENTITY_KIND_LABELS: Record<GuardedEntityKind, string> = {
  footage: 'ฟุตเทจ',
  episode: 'ตอน 5 อันดับ',
  source: 'ต้นฉบับไลฟ์',
};

function formatDateTimeThai(iso?: string | null): string {
  if (!iso) return 'ไม่ระบุเวลา';
  try {
    const dt = new Date(iso);
    return dt.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ConflictResolutionModal: React.FC = () => {
  const {
    conflictQueue,
    tagMap,
    resolveConflictLoadCloud,
    resolveConflictOverwriteWithMine,
    dismissConflict,
  } = useCMS();

  const [isSubmitting, setIsSubmitting] = useState<'CLOUD' | 'OVERWRITE' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeConflict = conflictQueue[0] || null;
  const remainingCount = conflictQueue.length;

  const diffs = useMemo(() => {
    if (!activeConflict) return [];
    return computeEntityFieldDiffs(
      activeConflict.entityKind,
      activeConflict.serverRecord,
      activeConflict.localRecord,
      tagMap
    );
  }, [activeConflict, tagMap]);

  const handleLoadCloud = async () => {
    if (!activeConflict || isSubmitting) return;
    setIsSubmitting('CLOUD');
    setActionError(null);
    try {
      await resolveConflictLoadCloud(activeConflict);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลล่าสุดได้ กรุณาลองใหม่'
      );
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleOverwriteMine = async () => {
    if (!activeConflict || isSubmitting) return;
    setIsSubmitting('OVERWRITE');
    setActionError(null);
    try {
      const res = await resolveConflictOverwriteWithMine(activeConflict);
      if (!res.ok && !res.reconflicted) {
        setActionError(res.error || 'บันทึกทับไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      }
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'บันทึกทับไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsSubmitting(null);
    }
  };

  const handleClose = () => {
    if (!activeConflict || isSubmitting) return;
    setActionError(null);
    dismissConflict(activeConflict.entityKind, activeConflict.entityId);
  };

  const editorLabel =
    activeConflict?.serverUpdatedByName ||
    activeConflict?.serverUpdatedByEmail ||
    'เพื่อนร่วมทีม';

  const footer = activeConflict ? (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
      <span className="text-[11px] text-stone-500 font-mono tabular-nums truncate">
        {remainingCount > 1
          ? `รอตัดสินใจทั้งหมด ${remainingCount} รายการ`
          : `เวอร์ชันบน Cloud: v.${activeConflict.serverVersion}`}
      </span>

      <div className="flex items-center justify-end gap-2 shrink-0">
        <button
          type="button"
          disabled={isSubmitting !== null}
          onClick={handleLoadCloud}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isSubmitting === 'CLOUD' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : (
            <CloudDownload className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          )}
          <span>โหลดเวอร์ชันล่าสุดของเพื่อน</span>
        </button>

        <button
          type="button"
          disabled={isSubmitting !== null}
          onClick={handleOverwriteMine}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          {isSubmitting === 'OVERWRITE' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>ยืนยันบันทึกทับด้วยของฉัน</span>
        </button>
      </div>
    </div>
  ) : undefined;

  return (
    <BaseModal
      isOpen={Boolean(activeConflict)}
      onClose={handleClose}
      closeOnBackdropClick={false}
      closeOnEsc={isSubmitting === null}
      zIndexClass="z-[75]"
      maxWidthClass="max-w-3xl"
      heightClass="max-h-[90dvh] sm:max-h-[85dvh]"
      bodyClassName="p-4 sm:p-5 bg-[#FAF8F5]"
      icon={<GitCompareArrows className="w-4 h-4 text-amber-700" />}
      title={
        activeConflict
          ? `พบการบันทึกชนกัน · ${activeConflict.entityId}`
          : 'พบการบันทึกชนกัน'
      }
      subtitle={
        activeConflict ? (
          <span className="inline-flex items-center gap-1.5 flex-wrap">
            <span>{ENTITY_KIND_LABELS[activeConflict.entityKind]}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{activeConflict.entityTitle}</span>
            {activeConflict.sourceLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeConflict.sourceLabel}</span>
              </>
            )}
          </span>
        ) : undefined
      }
      footer={footer}
    >
      {activeConflict && (
        <div className="space-y-4">
          {/* Concise Conflict Summary Bar */}
          <div className="rounded-2xl bg-amber-50/90 border border-amber-200/90 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle
                className="w-4 h-4 text-amber-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="font-bold text-stone-900">
                  {editorLabel} เพิ่งบันทึกเวอร์ชัน{' '}
                  <span className="font-mono tabular-nums">
                    v.{activeConflict.serverVersion}
                  </span>{' '}
                  ขึ้น Cloud ก่อนหน้าคุณ
                </p>
                <p className="text-stone-600 mt-0.5">
                  ระบบหยุดการเขียนทับอัตโนมัติและเก็บข้อมูลที่คุณพิมพ์ไว้ให้ครบแล้ว
                  กรุณาเปรียบเทียบด้านล่างก่อนเลือก
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-stone-600 font-mono tabular-nums shrink-0 sm:pl-2">
              <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>{formatDateTimeThai(activeConflict.serverUpdatedAt)}</span>
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
            >
              {actionError}
            </div>
          )}

          {/* Field-by-Field Comparison Surface (Changed Fields Only) */}
          {diffs.length > 0 ? (
            <div className="rounded-2xl bg-white border border-stone-200/90 overflow-hidden">
              <div className="hidden sm:grid sm:grid-cols-12 bg-stone-50/90 border-b border-stone-200/80 px-4 py-2 text-[11px] font-bold text-stone-600">
                <div className="col-span-3">หัวข้อที่ต่างกัน</div>
                <div className="col-span-4.5 sm:col-span-4">
                  ของเพื่อนบน Cloud (
                  <span className="font-mono tabular-nums">
                    v.{activeConflict.serverVersion}
                  </span>
                  )
                </div>
                <div className="col-span-4.5 sm:col-span-5">
                  การแก้ไขของฉัน (
                  <span className="font-mono tabular-nums">
                    จาก v.{activeConflict.expectedVersion ?? '?'}
                  </span>
                  )
                </div>
              </div>

              <div className="divide-y divide-stone-200/75">
                {diffs.map((diff) => (
                  <div
                    key={diff.fieldKey}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-3 px-4 py-3 text-xs"
                  >
                    <div className="sm:col-span-3 font-bold text-stone-800 break-words">
                      {diff.label}
                    </div>

                    <div className="sm:col-span-4 min-w-0">
                      <div className="sm:hidden text-[10px] font-bold text-sky-700 mb-0.5">
                        ของเพื่อนบน Cloud (v.{activeConflict.serverVersion})
                      </div>
                      <div className="rounded-xl bg-sky-50/70 border border-sky-200/70 px-2.5 py-2 text-stone-800 whitespace-pre-wrap break-words leading-relaxed">
                        {diff.cloudValue}
                      </div>
                    </div>

                    <div className="sm:col-span-5 min-w-0">
                      <div className="sm:hidden text-[10px] font-bold text-amber-800 mb-0.5">
                        การแก้ไขของฉัน
                      </div>
                      <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 px-2.5 py-2 text-stone-900 whitespace-pre-wrap break-words leading-relaxed">
                        {diff.localValue}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-stone-200/90 px-4 py-4 text-xs text-stone-600">
              เนื้อหาหลักทั้งสองฝั่งมีค่าตรงกันแล้ว (อาจต่างกันเฉพาะเลขเวอร์ชันหรือเวลาอัปเดต)
              แนะนำให้กด{' '}
              <span className="font-bold text-stone-900">
                “โหลดเวอร์ชันล่าสุดของเพื่อน”
              </span>{' '}
              เพื่อซิงก์เวอร์ชันให้ตรงกัน
            </div>
          )}
        </div>
      )}
    </BaseModal>
  );
};
