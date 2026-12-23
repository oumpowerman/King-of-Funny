import React from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderCheck,
  Loader2,
  Quote,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { CloudSyncItemStatus } from '../../../hooks/useDebouncedCloudSync';
import {
  DriveAutoUploadConfig,
  ItemAutoUploadProgress,
  detectSocialPlatform,
  getSocialPlatformLabel,
  resolveTargetDateFolderName,
} from '../../../services/socialDriveAutoUploadService';
import type { Footage } from '../../../types/footage.types';
import {
  formatThaiDate,
  generateStandardFileName,
  hasRealDriveLink,
} from '../../../utils/fileNameGenerator';
import { CloudSyncStatusBadge } from '../../ui/CloudSyncStatusBadge';
import { PlatformIcon } from '../directModal/PlatformIcons';
import { RowUploadStageTracker } from './RowUploadStageTracker';

interface QuickDriveLinkerRowCardProps {
  footage: Footage;
  liveTitle: string;
  livePunchline: string;
  liveDriveUrl: string;
  autoUploadConfig: DriveAutoUploadConfig;
  isCopied: boolean;
  rowSyncStatus: CloudSyncItemStatus;
  uploadProgress?: ItemAutoUploadProgress;
  isBatchActive?: boolean;
  isPreviewActive?: boolean;
  cardRef?: (el: HTMLDivElement | null) => void;
  isDragOver: boolean;
  onDragOverCard: (footageId: string, e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeaveCard: (footageId: string, e: React.DragEvent<HTMLDivElement>) => void;
  onDropFileOnCard: (footage: Footage, e: React.DragEvent<HTMLDivElement>) => void;
  onAutoUploadItem: (footage: Footage, localFile?: File) => void;
  onCopyFileName: (footageId: string, fileName: string) => void;
  onOpenOriginalLink?: (footage: Footage) => void;
  onTitleChange: (footageId: string, nextTitle: string) => void;
  onPunchlineChange: (footageId: string, nextPunchline: string) => void;
  onDriveUrlChange: (footageId: string, nextUrl: string) => void;
  onDrivePaste: (footageId: string, e: React.ClipboardEvent<HTMLInputElement>) => void;
  onFlushItem: (footageId: string) => void;
  onRetrySyncItem: (footageId: string) => void;
  onOpenFullEdit?: (footageId: string) => void;
  onRequestDelete?: (footage: Footage) => void;
}

export const QuickDriveLinkerRowCard: React.FC<QuickDriveLinkerRowCardProps> = ({
  footage,
  liveTitle,
  livePunchline,
  liveDriveUrl,
  autoUploadConfig,
  isCopied,
  rowSyncStatus,
  uploadProgress,
  isBatchActive = false,
  isPreviewActive = false,
  cardRef,
  isDragOver,
  onDragOverCard,
  onDragLeaveCard,
  onDropFileOnCard,
  onAutoUploadItem,
  onCopyFileName,
  onOpenOriginalLink,
  onTitleChange,
  onPunchlineChange,
  onDriveUrlChange,
  onDrivePaste,
  onFlushItem,
  onRetrySyncItem,
  onOpenFullEdit,
  onRequestDelete,
}) => {
  const liveStandardFileName = generateStandardFileName(footage.id, liveTitle);
  const isDriveReady = hasRealDriveLink(liveDriveUrl);
  const hasSocial = Boolean(footage.originalUrl?.trim());
  const socialPlatform = detectSocialPlatform(footage.originalUrl);
  const socialPlatformLabel = getSocialPlatformLabel(socialPlatform);

  const target4TierFolderPath = resolveTargetDateFolderName(
    footage.createdAt,
    autoUploadConfig,
    {
      ingestionFlow: footage.ingestionFlow,
      includeWorkflowSubfolder: true,
    }
  );

  const isRowUploading =
    uploadProgress?.phase === 'EXTRACTING_SOCIAL' ||
    uploadProgress?.phase === 'ENSURING_FOLDER' ||
    uploadProgress?.phase === 'UPLOADING_DRIVE';

  const isHighlightedActive = isRowUploading || isBatchActive;

  return (
    <div
      ref={cardRef}
      onDragOver={(e) => onDragOverCard(footage.id, e)}
      onDragLeave={(e) => onDragLeaveCard(footage.id, e)}
      onDrop={(e) => onDropFileOnCard(footage, e)}
      className={`rounded-2xl border px-3 py-2.5 transition-colors space-y-2 scroll-mt-3 ${
        isDragOver
          ? 'bg-sky-50/90 border-sky-400 ring-2 ring-sky-200/80'
          : isHighlightedActive
          ? 'bg-white border-indigo-400 ring-2 ring-indigo-200/70 shadow-xs'
          : rowSyncStatus.state === 'ERROR'
          ? 'bg-rose-50/85 border-rose-200'
          : isDriveReady
          ? 'bg-emerald-50/55 border-emerald-200/90'
          : 'ios-glass-card border-white/90 hover:border-indigo-200'
      }`}
    >
      {/* Row 1: Compact Metadata (Left) + Single Text CTA & Icon Toolbar (Right) */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        {/* Clean Unboxed Metadata */}
        <div className="flex items-center gap-1.5 flex-wrap min-w-0 text-[11px]">
          <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-mono text-[11px] font-bold shrink-0">
            {footage.id}
          </span>

          <span className="font-mono tabular-nums text-slate-500">
            {formatThaiDate(footage.createdAt)}
          </span>

          {hasSocial && (
            <>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                <PlatformIcon
                  platform={socialPlatform}
                  colored
                  className="w-3.5 h-3.5 shrink-0"
                />
                <span>{socialPlatformLabel}</span>
              </span>
            </>
          )}

          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          {isDriveReady ? (
            <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>ผูกแล้ว</span>
            </span>
          ) : (
            <span className="font-semibold text-amber-700">รอลิงก์</span>
          )}

          {rowSyncStatus.state !== 'IDLE' && (
            <CloudSyncStatusBadge
              status={rowSyncStatus}
              onRetry={() => onRetrySyncItem(footage.id)}
            />
          )}
        </div>

        {/* Right Controls: 1 Primary Text CTA + Secondary Icon-Only Buttons */}
        <div className="flex items-center gap-1 shrink-0">
          {hasSocial && (
            <button
              type="button"
              disabled={isRowUploading}
              onClick={() => onAutoUploadItem(footage)}
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 h-7 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 disabled:opacity-55 text-white text-[11px] font-bold transition-opacity cursor-pointer whitespace-nowrap shadow-2xs"
              title={`ดูดคลิปจาก ${socialPlatformLabel} ขึ้นโฟลเดอร์ ${target4TierFolderPath} บน Google Drive อัตโนมัติ`}
            >
              {isRowUploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <span className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-[5px] bg-white/95 shadow-2xs shrink-0">
                  <PlatformIcon
                    platform={socialPlatform}
                    colored
                    className="w-3 h-3"
                  />
                </span>
              )}
              <span>ดูด {socialPlatformLabel}</span>
            </button>
          )}

          {/* Icon 1: Copy Standard File Name */}
          <button
            type="button"
            onClick={() => onCopyFileName(footage.id, liveStandardFileName)}
            aria-label={`คัดลอกชื่อไฟล์ ${liveStandardFileName}`}
            title={
              isCopied
                ? 'คัดลอกชื่อไฟล์แล้ว!'
                : `คัดลอกชื่อไฟล์: ${liveStandardFileName}`
            }
            className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              isCopied
                ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                : 'bg-white/90 hover:bg-indigo-50 border-slate-200/90 hover:border-indigo-300 text-slate-600 hover:text-indigo-700'
            }`}
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Icon 3: Open Original Social Link in Reusable Right-Aligned Window */}
          {hasSocial && (
            <button
              type="button"
              onClick={() => onOpenOriginalLink?.(footage)}
              aria-label="เปิดลิงก์ต้นฉบับในหน้าต่างแยก"
              title={
                isPreviewActive
                  ? `กำลังเปิดดูในหน้าต่างแยก: ${footage.originalUrl}`
                  : `เปิดลิงก์ต้นฉบับในหน้าต่างแยก (ชิดขวา): ${footage.originalUrl}`
              }
              className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                isPreviewActive
                  ? 'bg-sky-100 border-sky-400 text-sky-800 ring-2 ring-sky-200/70'
                  : 'bg-white/90 hover:bg-sky-50 border-slate-200/90 hover:border-sky-300 text-sky-700'
              }`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Icon 4: Full Tagging & Edit */}
          {onOpenFullEdit && (
            <button
              type="button"
              onClick={() => onOpenFullEdit(footage.id)}
              aria-label="ติดแท็กและแก้ไขละเอียด"
              title="ติดแท็กและแก้ไขละเอียด"
              className="w-7 h-7 rounded-lg border bg-white/90 hover:bg-violet-50 border-slate-200/90 hover:border-violet-300 text-violet-700 flex items-center justify-center transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Icon 5: Delete Footage (opens confirm modal) */}
          {onRequestDelete && (
            <button
              type="button"
              disabled={isRowUploading || isBatchActive}
              onClick={() => onRequestDelete(footage)}
              aria-label={`ลบฟุตเทจ ${footage.id}`}
              title={
                isRowUploading || isBatchActive
                  ? 'ไม่สามารถลบขณะกำลังอัปโหลดคลิปนี้'
                  : `ลบฟุตเทจ ${footage.id} ออกจากคลัง`
              }
              className="w-7 h-7 rounded-lg border bg-white/90 hover:bg-rose-50 disabled:opacity-45 disabled:cursor-not-allowed border-slate-200/90 hover:border-rose-300 text-slate-500 hover:text-rose-600 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Row 2: 4-Slot Single Row — Title (3) | Punchline (3) | Drive Link (3) | Visible MP4 Dropzone (3) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-stretch">
        <div className="lg:col-span-3 min-w-0">
          <input
            type="text"
            value={liveTitle}
            onChange={(e) => onTitleChange(footage.id, e.target.value)}
            onBlur={() => onFlushItem(footage.id)}
            placeholder="ชื่อคลิป..."
            aria-label="ชื่อคลิป"
            className="w-full h-full min-h-[34px] px-2.5 py-1.5 text-xs font-semibold bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>

        <div className="lg:col-span-3 relative min-w-0">
          <Quote
            className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
              livePunchline.trim() ? 'text-indigo-500' : 'text-slate-400'
            }`}
          />
          <input
            type="text"
            value={livePunchline}
            onChange={(e) => onPunchlineChange(footage.id, e.target.value)}
            onBlur={() => onFlushItem(footage.id)}
            placeholder="คำสร้อย..."
            aria-label="คำสร้อยประจำคลิป"
            className="w-full h-full min-h-[34px] pl-8 pr-2.5 py-1.5 text-xs font-medium bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>

        <div className="lg:col-span-3 relative min-w-0">
          <FolderCheck
            className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
              isDriveReady ? 'text-emerald-600' : 'text-indigo-400'
            }`}
          />
          <input
            type="url"
            value={liveDriveUrl}
            onChange={(e) => onDriveUrlChange(footage.id, e.target.value)}
            onPaste={(e) => onDrivePaste(footage.id, e)}
            onBlur={() => onFlushItem(footage.id)}
            placeholder="แปะลิงก์ Google Drive..."
            aria-label="ลิงก์ Google Drive"
            title={`โฟลเดอร์ปลายทาง: ${target4TierFolderPath}`}
            className={`w-full h-full min-h-[34px] pl-8 pr-2.5 py-1.5 text-xs font-mono rounded-xl border focus:outline-hidden transition-colors ${
              isDriveReady
                ? 'bg-white border-emerald-300/90 text-emerald-950 focus:ring-2 focus:ring-emerald-200/50'
                : 'bg-indigo-50/40 border-indigo-200/80 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400'
            }`}
          />
        </div>

        {/* Dedicated Visible Drag-and-Drop / Click Zone for Local .MP4 -> Google Drive */}
        <label
          aria-label={`ลากหรือเลือกไฟล์ MP4 สำหรับ ${footage.id} อัปโหลดขึ้น Google Drive`}
          title={`ลากไฟล์ .MP4 มาวาง หรือคลิกเลือกไฟล์เพื่ออัปโหลดเข้าโฟลเดอร์ ${target4TierFolderPath}`}
          className={`lg:col-span-3 min-w-0 min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-xl border border-dashed flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors select-none ${
            isRowUploading
              ? 'border-indigo-300 bg-indigo-50/75 text-indigo-700 pointer-events-none'
              : isDragOver
              ? 'border-emerald-500 bg-emerald-100/90 text-emerald-950 ring-2 ring-emerald-200/80 cursor-copy'
              : isDriveReady
              ? 'border-emerald-200/90 bg-white/75 hover:bg-emerald-50/70 hover:border-emerald-400 text-emerald-700 cursor-pointer'
              : 'border-emerald-300/95 bg-emerald-50/45 hover:bg-emerald-50/90 hover:border-emerald-500 text-emerald-800 cursor-pointer'
          }`}
        >
          {isRowUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-indigo-600" />
          ) : (
            <UploadCloud
              className={`w-3.5 h-3.5 shrink-0 ${
                isDragOver ? 'text-emerald-700' : 'text-emerald-600'
              }`}
            />
          )}
          <span className="truncate">
            {isRowUploading
              ? 'กำลังอัปโหลดขึ้น Drive...'
              : isDragOver
              ? 'ปล่อยไฟล์ .MP4 เลย'
              : isDriveReady
              ? 'ลาก / เปลี่ยนไฟล์ .MP4'
              : 'ลากหรือเลือกไฟล์ .MP4'}
          </span>
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.mkv,.webm,.m4v,.avi"
            disabled={isRowUploading}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onAutoUploadItem(footage, file);
              }
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Animated 3-Step Upload Progress / Completion Checkmark / Skipped / Error */}
      <RowUploadStageTracker uploadProgress={uploadProgress} />
    </div>
  );
};
