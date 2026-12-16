import React from 'react';
import { AlertTriangle, Loader2, ShieldCheck, Trash2 } from 'lucide-react';
import { BaseModal } from '../../ui/BaseModal';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import type { Episode } from '../../../types/episode.types';

interface EpisodeDeleteConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  episode: Episode;
  linkedFootagesCount: number;
  onConfirmDelete: () => Promise<void>;
  isDeleting: boolean;
  deleteError: string | null;
}

export const EpisodeDeleteConfirmModal: React.FC<
  EpisodeDeleteConfirmModalProps
> = ({
  isOpen,
  onClose,
  episode,
  linkedFootagesCount,
  onConfirmDelete,
  isDeleting,
  deleteError,
}) => {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={() => {
        if (!isDeleting) onClose();
      }}
      zIndexClass="z-[54]"
      maxWidthClass="max-w-md"
      closeOnBackdropClick={!isDeleting}
      closeOnEsc={!isDeleting}
      icon={<Trash2 className="w-4 h-4 text-rose-600" />}
      title={`ลบคลิปหลัก ${episode.id}`}
      bodyClassName="p-4 sm:p-5 bg-white/75"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 w-full text-xs">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onConfirmDelete()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {isDeleting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังลบ...</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" />
                <span>ยืนยันลบถาวร</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="bg-rose-50/75 border border-rose-200/80 rounded-2xl p-3.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] text-rose-700 font-mono tabular-nums">
            <span className="font-bold">{episode.id}</span>
            <span aria-hidden="true">·</span>
            <span>{formatThaiDate(episode.publishDate)}</span>
          </div>
          <div className="text-sm font-bold text-slate-900 leading-snug">
            {episode.title}
          </div>
        </div>

        <div className="bg-emerald-50/75 border border-emerald-200/80 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            ฟุตเทจย่อยทั้ง{' '}
            <strong className="font-mono tabular-nums">
              {linkedFootagesCount}
            </strong>{' '}
            รายการจะยังคงอยู่ในคลัง และคืนสถานะ Cooldown ให้อัตโนมัติ
          </p>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-3 flex items-start gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            ข้อมูลตอน ลิงก์ และบทพากย์ของ{' '}
            <strong className="font-mono">{episode.id}</strong> จะถูกลบถาวร
          </p>
        </div>

        {deleteError && (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700">
            ลบไม่สำเร็จ: {deleteError}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
