import React from 'react';
import {
  AlertTriangle,
  CloudOff,
  ExternalLink,
  Film,
  Loader2,
  Trash2,
} from 'lucide-react';
import { getSocialPlatformLabel, detectSocialPlatform } from '../../../services/socialDriveAutoUploadService';
import type { ComputedFootage } from '../../../types/footage.types';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { BaseModal } from '../../ui/BaseModal';

interface QuickDriveDeleteConfirmModalProps {
  isOpen: boolean;
  footage: ComputedFootage | null;
  liveTitle: string;
  isDeleting: boolean;
  cloudError: string | null;
  onClose: () => void;
  onConfirmDelete: (footageId: string) => void;
  onOpenOriginalLink?: (url: string, footageId: string) => void;
}

export const QuickDriveDeleteConfirmModal: React.FC<
  QuickDriveDeleteConfirmModalProps
> = ({
  isOpen,
  footage,
  liveTitle,
  isDeleting,
  cloudError,
  onClose,
  onConfirmDelete,
  onOpenOriginalLink,
}) => {
  if (!isOpen || !footage) return null;

  const isLinkedInEpisodes = footage.totalUsageCount > 0;
  const hasSocial = Boolean(footage.originalUrl?.trim());
  const socialLabel = hasSocial
    ? getSocialPlatformLabel(detectSocialPlatform(footage.originalUrl))
    : null;
  const displayTitle = liveTitle.trim() || footage.title;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={isDeleting ? () => {} : onClose}
      closeOnBackdropClick={!isDeleting}
      closeOnEsc={!isDeleting}
      maxWidthClass="max-w-md"
      zIndexClass="z-[60]"
      icon={
        cloudError ? (
          <CloudOff className="w-4 h-4 text-amber-600" />
        ) : (
          <Trash2 className="w-4 h-4 text-rose-600" />
        )
      }
      title={
        cloudError
          ? 'ลบในเครื่องแล้ว (Cloud ติดปัญหา)'
          : 'ยืนยันลบฟุตเทจออกจากคลัง'
      }
      subtitle={
        cloudError
          ? 'กรุณาตรวจสอบสถานะการซิงก์ด้านล่าง'
          : 'ลบรายการที่นำเข้าผิดออกจากคิวและคลังข้อมูลถาวร'
      }
      bodyClassName="p-4 sm:p-5 bg-gradient-to-b from-white/90 via-rose-50/20 to-amber-50/20 space-y-3"
      footer={
        cloudError ? (
          <div className="flex items-center justify-end w-full">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-2 w-full">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-600 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={() => onConfirmDelete(footage.id)}
              disabled={isDeleting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>กำลังลบขึ้น Cloud...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ยืนยันลบฟุตเทจ</span>
                </>
              )}
            </button>
          </div>
        )
      }
    >
      {cloudError ? (
        <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 space-y-2">
          <div className="flex items-start gap-2.5">
            <CloudOff className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold text-amber-950">
                นำ {footage.id} ออกจากหน้านี้แล้ว แต่ยังซิงก์ลบบน Cloud ไม่สำเร็จ
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                {cloudError}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Target Footage Summary */}
          <div className="p-3.5 rounded-xl bg-white border border-rose-200/80 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-mono font-bold shrink-0">
                  {footage.id}
                </span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {formatThaiDate(footage.createdAt)}
                </span>
                {socialLabel && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-semibold text-slate-700 truncate">
                      {socialLabel}
                    </span>
                  </>
                )}
              </div>

              {hasSocial && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenOriginalLink?.(footage.originalUrl, footage.id)
                  }
                  title="ตรวจสอบลิงก์ต้นฉบับในหน้าต่างแยก"
                  aria-label="ตรวจสอบลิงก์ต้นฉบับในหน้าต่างแยก"
                  className="text-sky-600 hover:text-sky-800 p-1 rounded-lg hover:bg-sky-50 shrink-0 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="text-sm font-bold text-slate-900 break-words">
              {displayTitle}
            </div>
          </div>

          {/* EP Linkage Safety Warning */}
          {isLinkedInEpisodes ? (
            <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-bold text-amber-950">
                    ฟุตเทจนี้ถูกผูกอยู่ใน{' '}
                    <span className="font-mono tabular-nums">
                      {footage.totalUsageCount}
                    </span>{' '}
                    EP แล้ว
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    หากลบรายการนี้ ช่องอันดับใน EP ดังกล่าวจะอ้างอิงฟุตเทจไม่พบ
                  </p>
                </div>
              </div>

              <div className="max-h-28 overflow-y-auto scrollbar-thin space-y-1">
                {footage.usageHistory.slice(0, 5).map((rec, idx) => (
                  <div
                    key={`${rec.episodeId}-${idx}`}
                    className="px-2.5 py-1 rounded-lg bg-white/95 border border-amber-200/80 flex items-center justify-between gap-2 text-[11px]"
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <Film className="w-3 h-3 text-amber-600 shrink-0" />
                      <span className="text-slate-800 font-medium truncate">
                        {rec.episodeTitle}
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[10.5px] font-semibold text-amber-800 shrink-0">
                      อันดับ {rec.rank}
                    </span>
                  </div>
                ))}
                {footage.usageHistory.length > 5 && (
                  <div className="text-[11px] text-amber-700 text-center pt-0.5 font-mono tabular-nums">
                    และอีก {footage.usageHistory.length - 5} EP
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="px-3.5 py-2.5 rounded-xl bg-white/95 border border-slate-200/80 text-xs text-slate-600 leading-relaxed">
              ฟุตเทจนี้ยังไม่เคยถูกผูกใน EP ใด สามารถลบได้ทันที (ไฟล์บน Google Drive ต้นฉบับจะไม่ถูกลบ)
            </div>
          )}
        </>
      )}
    </BaseModal>
  );
};
