import React from 'react';
import {
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  FileVideo,
  FolderCheck,
  Loader2,
  Quote,
  SlidersHorizontal,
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
  cardRef?: (el: HTMLDivElement | null) => void;
  isDragOver: boolean;
  onDragOverCard: (footageId: string, e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeaveCard: (footageId: string, e: React.DragEvent<HTMLDivElement>) => void;
  onDropFileOnCard: (footage: Footage, e: React.DragEvent<HTMLDivElement>) => void;
  onAutoUploadItem: (footage: Footage, localFile?: File) => void;
  onCopyFileName: (footageId: string, fileName: string) => void;
  onTitleChange: (footageId: string, nextTitle: string) => void;
  onPunchlineChange: (footageId: string, nextPunchline: string) => void;
  onDriveUrlChange: (footageId: string, nextUrl: string) => void;
  onDrivePaste: (footageId: string, e: React.ClipboardEvent<HTMLInputElement>) => void;
  onFlushItem: (footageId: string) => void;
  onRetrySyncItem: (footageId: string) => void;
  onOpenFullEdit?: (footageId: string) => void;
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
  cardRef,
  isDragOver,
  onDragOverCard,
  onDragLeaveCard,
  onDropFileOnCard,
  onAutoUploadItem,
  onCopyFileName,
  onTitleChange,
  onPunchlineChange,
  onDriveUrlChange,
  onDrivePaste,
  onFlushItem,
  onRetrySyncItem,
  onOpenFullEdit,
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
              <span className="font-semibold text-slate-700">
                {socialPlatformLabel}
              </span>
            </>
          )}

          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span
            className="font-mono tabular-nums text-indigo-700 font-semibold truncate max-w-[260px] sm:max-w-[380px]"
            title={`โครงสร้างโฟลเดอร์ปลายทางบน Google Drive: ${target4TierFolderPath}`}
          >
            {target4TierFolderPath}
          </span>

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
              className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 disabled:opacity-55 text-white text-[11px] font-bold transition-opacity cursor-pointer whitespace-nowrap shadow-2xs"
              title={`ดูดคลิปจาก ${socialPlatformLabel} ขึ้นโฟลเดอร์ ${target4TierFolderPath} บน Google Drive อัตโนมัติ`}
            >
              {isRowUploading ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <CloudUpload className="w-3 h-3" />
              )}
              <span>ดูด {socialPlatformLabel}</span>
            </button>
          )}

          {/* Icon 1: Upload local .MP4 */}
          <label
            aria-label="อัปโหลดไฟล์ MP4 ขึ้น Google Drive"
            title={`เลือกไฟล์ .MP4 อัปโหลดเข้าโฟลเดอร์ ${target4TierFolderPath}`}
            className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
              isRowUploading
                ? 'opacity-45 pointer-events-none bg-slate-100 border-slate-200 text-slate-400'
                : 'bg-white/90 hover:bg-emerald-50 border-slate-200/90 hover:border-emerald-300 text-emerald-700 cursor-pointer'
            }`}
          >
            <FileVideo className="w-3.5 h-3.5" />
            <input
              type="file"
              accept="video/mp4,video/*"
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

          {/* Icon 2: Copy Standard File Name */}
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

          {/* Icon 3: Open Original Social Link */}
          {hasSocial && (
            <a
              href={footage.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="เปิดลิงก์ต้นฉบับ"
              title={`เปิดลิงก์ต้นฉบับ: ${footage.originalUrl}`}
              className="w-7 h-7 rounded-lg border bg-white/90 hover:bg-sky-50 border-slate-200/90 hover:border-sky-300 text-sky-700 flex items-center justify-center transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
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
        </div>
      </div>

      {/* Row 2: 3-Column Single Row — Title (3) | Punchline (4) | Google Drive URL (5) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <div className="md:col-span-3 min-w-0">
          <input
            type="text"
            value={liveTitle}
            onChange={(e) => onTitleChange(footage.id, e.target.value)}
            onBlur={() => onFlushItem(footage.id)}
            placeholder="ชื่อคลิป..."
            aria-label="ชื่อคลิป"
            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>

        <div className="md:col-span-4 relative min-w-0">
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
            className="w-full pl-8 pr-2.5 py-1.5 text-xs font-medium bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>

        <div className="md:col-span-5 relative min-w-0">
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
            placeholder="วางลิงก์ Drive หรือลากไฟล์ .MP4 วางที่นี่..."
            aria-label="ลิงก์ Google Drive"
            className={`w-full pl-8 pr-2.5 py-1.5 text-xs font-mono rounded-xl border focus:outline-hidden transition-colors ${
              isDriveReady
                ? 'bg-white border-emerald-300/90 text-emerald-950 focus:ring-2 focus:ring-emerald-200/50'
                : 'bg-indigo-50/40 border-indigo-200/80 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400'
            }`}
          />
        </div>
      </div>

      {/* Contextual Drag-Over Prompt */}
      {isDragOver && (
        <div className="px-2.5 py-1 rounded-lg bg-sky-100/90 border border-sky-300 text-sky-900 text-[11px] font-bold text-center">
          ปล่อยไฟล์ .MP4 เพื่ออัปโหลดเข้าโฟลเดอร์ {target4TierFolderPath}
        </div>
      )}

      {/* Animated 3-Step Upload Progress / Completion Checkmark / Skipped / Error */}
      <RowUploadStageTracker uploadProgress={uploadProgress} />
    </div>
  );
};
