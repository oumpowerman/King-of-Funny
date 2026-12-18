import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronUp,
  CloudUpload,
  FileVideo,
  Link2,
  Loader2,
  Plus,
  Square,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { Footage } from '../../../types/footage.types';
import {
  BatchLocalVideoDraft,
  BatchLocalVideoMatchSource,
  findDuplicateTargetFootageIds,
  formatLocalVideoBytes,
} from '../../../utils/batchLocalMp4Matcher';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import type { LocalBatchUploadStatus } from './useQuickDriveBatchUpload';

interface MultiLocalMp4BatchPanelProps {
  isOpen: boolean;
  drafts: BatchLocalVideoDraft[];
  queueFootages: Footage[];
  getLiveTitle: (ft: Footage) => string;
  getLiveDriveUrl: (ft: Footage) => string;
  hasRootFolder: boolean;
  isDriveConnected: boolean;
  skipAlreadyLinked: boolean;
  uploadStatus: LocalBatchUploadStatus;
  onToggleSkipAlreadyLinked: (next: boolean) => void;
  onAddFiles: (files: File[]) => void;
  onChangeTarget: (draftId: string, footageId: string | null) => void;
  onRemoveDraft: (draftId: string) => void;
  onClearDrafts: () => void;
  onStartUpload: () => void;
  onStopUpload: () => void;
  onReconnectDrive: () => void;
  onCollapse?: () => void;
  standalone?: boolean;
}

const MATCH_SOURCE_META: Record<
  BatchLocalVideoMatchSource,
  { label: string; textClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  ID: {
    label: 'ตรงรหัส FT',
    textClass: 'text-emerald-700',
    Icon: CheckCircle2,
  },
  TITLE: {
    label: 'ตรงชื่อคลิป',
    textClass: 'text-sky-700',
    Icon: FileVideo,
  },
  MANUAL: {
    label: 'เลือกคู่เอง',
    textClass: 'text-indigo-700',
    Icon: Link2,
  },
  UNMATCHED: {
    label: 'ยังไม่พบคู่',
    textClass: 'text-amber-700',
    Icon: AlertTriangle,
  },
};

export const MultiLocalMp4BatchPanel: React.FC<MultiLocalMp4BatchPanelProps> = ({
  isOpen,
  drafts,
  queueFootages,
  getLiveTitle,
  getLiveDriveUrl,
  hasRootFolder,
  isDriveConnected,
  skipAlreadyLinked,
  uploadStatus,
  onToggleSkipAlreadyLinked,
  onAddFiles,
  onChangeTarget,
  onRemoveDraft,
  onClearDrafts,
  onStartUpload,
  onStopUpload,
  onReconnectDrive,
  onCollapse,
  standalone = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOverZone, setIsDragOverZone] = useState(false);

  const footageLookup = useMemo(() => {
    const map = new Map<
      string,
      { footage: Footage; liveTitle: string; hasDriveLink: boolean }
    >();
    for (const ft of queueFootages) {
      map.set(ft.id, {
        footage: ft,
        liveTitle: getLiveTitle(ft),
        hasDriveLink: hasRealDriveLink(getLiveDriveUrl(ft)),
      });
    }
    return map;
  }, [queueFootages, getLiveTitle, getLiveDriveUrl]);

  const duplicateTargetIds = useMemo(
    () => findDuplicateTargetFootageIds(drafts),
    [drafts]
  );

  const stats = useMemo(() => {
    let unmatchedCount = 0;
    let readyCount = 0;
    let doneCount = 0;
    let alreadyLinkedSelectedCount = 0;

    for (const d of drafts) {
      if (d.status === 'DONE') {
        doneCount += 1;
        continue;
      }
      if (!d.matchedFootageId) {
        unmatchedCount += 1;
        continue;
      }
      const targetInfo = footageLookup.get(d.matchedFootageId);
      const isAlreadyLinked = Boolean(targetInfo?.hasDriveLink);
      if (isAlreadyLinked) {
        alreadyLinkedSelectedCount += 1;
      }
      if (
        (d.status === 'PENDING' || d.status === 'ERROR') &&
        targetInfo &&
        !(skipAlreadyLinked && isAlreadyLinked)
      ) {
        readyCount += 1;
      }
    }

    return {
      total: drafts.length,
      unmatchedCount,
      readyCount,
      doneCount,
      alreadyLinkedSelectedCount,
    };
  }, [drafts, footageLookup, skipAlreadyLinked]);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onAddFiles(Array.from(fileList));
  };

  const progressPct =
    uploadStatus.total > 0
      ? Math.min(100, Math.round((uploadStatus.processed / uploadStatus.total) * 100))
      : 0;

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="multi-local-mp4-batch-panel"
          initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div
            className={`rounded-2xl overflow-hidden transition-colors ${
              drafts.length > 0
                ? 'ios-glass-card border border-emerald-200/90 bg-white/90'
                : isDragOverZone
                ? 'border-2 border-dashed border-emerald-500 bg-emerald-100/85'
                : 'border border-dashed border-emerald-300/95 bg-emerald-50/45 hover:bg-emerald-50/75 hover:border-emerald-400'
            }`}
          >
            {/* Slim Always-Visible Dashed Dropzone Strip */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!uploadStatus.isRunning && !isDragOverZone) {
                  setIsDragOverZone(true);
                }
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragOverZone(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragOverZone(false);
                if (uploadStatus.isRunning) return;
                handleFilesSelected(e.dataTransfer?.files || null);
              }}
              className={`px-3 py-2 flex flex-wrap items-center justify-between gap-2 ${
                drafts.length > 0
                  ? isDragOverZone
                    ? 'bg-emerald-100/85 border-b border-emerald-200'
                    : 'bg-gradient-to-r from-emerald-50/75 via-white to-sky-50/60 border-b border-emerald-100'
                  : ''
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.mkv,.webm,.m4v,.avi"
                className="hidden"
                onChange={(e) => {
                  handleFilesSelected(e.target.files);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                disabled={uploadStatus.isRunning}
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed min-h-[32px]"
              >
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isDragOverZone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-600/12 text-emerald-700'
                  }`}
                >
                  <UploadCloud className="w-4 h-4" />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0 text-xs">
                  <span className="font-bold text-slate-900 truncate">
                    {isDragOverZone
                      ? 'ปล่อยไฟล์ .mp4 เพื่อจับคู่รหัส FT-xxxx อัตโนมัติ'
                      : 'ลากหลายไฟล์ .mp4 มาวางที่นี่เพื่ออัปโหลดเข้า Drive รวดเดียว'}
                  </span>
                  <span
                    className="hidden sm:inline text-slate-300 shrink-0"
                    aria-hidden="true"
                  >
                    ·
                  </span>
                  <span className="hidden sm:inline text-[11px] text-slate-500 truncate">
                    จับคู่รหัส FT-xxxx & ชื่อคลิปอัตโนมัติ (ตรวจแก้คู่ได้ก่อนอัปโหลด)
                  </span>
                </div>
              </button>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={uploadStatus.isRunning}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-emerald-200 bg-white hover:bg-emerald-50 disabled:opacity-50 text-emerald-800 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>เลือกไฟล์</span>
                </button>

                {!standalone && onCollapse && (
                  <button
                    type="button"
                    disabled={uploadStatus.isRunning}
                    onClick={onCollapse}
                    aria-label="ซ่อนแถบลากไฟล์ด้านบน"
                    title="ซ่อนแถบลากไฟล์ด้านบน"
                    className="w-7 h-7 rounded-lg border border-slate-200/80 bg-white/85 hover:bg-slate-100 disabled:opacity-40 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Summary & Overwrite Option Bar */}
            {drafts.length > 0 && (
              <div className="px-3 py-1.5 bg-slate-50/80 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums text-slate-600 min-w-0">
                  <span className="font-bold text-slate-800">
                    ทั้งหมด {stats.total} ไฟล์
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-emerald-700">
                    พร้อมอัปโหลด {stats.readyCount}
                  </span>
                  {stats.unmatchedCount > 0 && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-bold text-amber-700">
                        ยังไม่พบคู่ {stats.unmatchedCount}
                      </span>
                    </>
                  )}
                  {stats.doneCount > 0 && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-bold text-indigo-700">
                        สำเร็จแล้ว {stats.doneCount}
                      </span>
                    </>
                  )}
                  {duplicateTargetIds.size > 0 && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-rose-700">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>
                          เลือกรหัสซ้ำกัน {duplicateTargetIds.size} รายการ
                        </span>
                      </span>
                    </>
                  )}
                </div>

                {stats.alreadyLinkedSelectedCount > 0 && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 cursor-pointer select-none shrink-0">
                    <input
                      type="checkbox"
                      checked={skipAlreadyLinked}
                      disabled={uploadStatus.isRunning}
                      onChange={(e) =>
                        onToggleSkipAlreadyLinked(e.target.checked)
                      }
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>
                      ข้ามรายการที่มีลิงก์แล้ว ({stats.alreadyLinkedSelectedCount})
                    </span>
                  </label>
                )}
              </div>
            )}

            {/* Active Upload Progress / Auth Banner */}
            {(uploadStatus.isRunning || uploadStatus.processed > 0) && (
              <div className="px-3 py-2 bg-indigo-50/60 border-b border-indigo-100 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0 font-semibold text-slate-800">
                    {uploadStatus.isRunning ? (
                      <Loader2 className="w-3.5 h-3.5 text-indigo-600 animate-spin shrink-0" />
                    ) : uploadStatus.authError ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    )}
                    <span className="truncate">
                      {uploadStatus.isRunning
                        ? `กำลังอัปโหลด ${uploadStatus.currentFootageId || ''} · ${uploadStatus.currentFileName || ''}`
                        : uploadStatus.authError
                        ? 'สิทธิ์ Google Drive หมดอายุระหว่างอัปโหลด'
                        : 'อัปโหลดชุดไฟล์จากเครื่องเสร็จสิ้น'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                    <span className="font-bold text-indigo-900">
                      {uploadStatus.processed}/{uploadStatus.total}
                    </span>
                    {uploadStatus.succeeded > 0 && (
                      <span className="text-emerald-700 font-bold">
                        ผ่าน {uploadStatus.succeeded}
                      </span>
                    )}
                    {uploadStatus.failed > 0 && (
                      <span className="text-rose-600 font-bold">
                        พลาด {uploadStatus.failed}
                      </span>
                    )}
                    {uploadStatus.skipped > 0 && (
                      <span className="text-slate-500 font-bold">
                        ข้าม {uploadStatus.skipped}
                      </span>
                    )}
                    {uploadStatus.authError && (
                      <button
                        type="button"
                        onClick={onReconnectDrive}
                        className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        เชื่อม Drive ใหม่
                      </button>
                    )}
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-indigo-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      uploadStatus.authError || uploadStatus.failed > 0
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Editable Preview List */}
            {drafts.length > 0 && (
              <div className="max-h-72 overflow-y-auto scrollbar-thin">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs border-b border-slate-200/80 text-[11px] text-slate-500">
                    <tr>
                      <th className="py-1.5 px-3 font-bold">ไฟล์วิดีโอ</th>
                      <th className="py-1.5 px-2 font-bold whitespace-nowrap">
                        การจับคู่
                      </th>
                      <th className="py-1.5 px-2 font-bold">
                        รายการปลายทาง (FT-xxxx)
                      </th>
                      <th className="py-1.5 px-2 font-bold whitespace-nowrap">
                        สถานะ
                      </th>
                      <th className="py-1.5 px-2 w-8" aria-label="ลบแถว" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {drafts.map((draft) => {
                      const sourceMeta = MATCH_SOURCE_META[draft.matchSource];
                      const SourceIcon = sourceMeta.Icon;
                      const targetInfo = draft.matchedFootageId
                        ? footageLookup.get(draft.matchedFootageId)
                        : undefined;
                      const isDuplicateTarget = Boolean(
                        draft.matchedFootageId &&
                          duplicateTargetIds.has(draft.matchedFootageId) &&
                          draft.status !== 'DONE' &&
                          draft.status !== 'SKIPPED'
                      );
                      const isRowLocked =
                        uploadStatus.isRunning ||
                        draft.status === 'UPLOADING' ||
                        draft.status === 'DONE';

                      return (
                        <tr
                          key={draft.draftId}
                          className={
                            draft.status === 'UPLOADING'
                              ? 'bg-indigo-50/60'
                              : draft.status === 'DONE'
                              ? 'bg-emerald-50/40'
                              : isDuplicateTarget || draft.status === 'ERROR'
                              ? 'bg-rose-50/50'
                              : 'hover:bg-slate-50/80'
                          }
                        >
                          {/* File Name & Size */}
                          <td className="py-2 px-3 max-w-[180px] sm:max-w-[230px]">
                            <div className="min-w-0">
                              <div
                                className="font-semibold text-slate-900 truncate"
                                title={draft.file.name}
                              >
                                {draft.file.name}
                              </div>
                              <div className="text-[10px] font-mono tabular-nums text-slate-400">
                                {formatLocalVideoBytes(draft.file.size)}
                              </div>
                            </div>
                          </td>

                          {/* Match Indicator */}
                          <td className="py-2 px-2 whitespace-nowrap">
                            <div className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-bold ${sourceMeta.textClass}`}
                              >
                                <SourceIcon className="w-3 h-3 shrink-0" />
                                <span>{sourceMeta.label}</span>
                              </span>
                              {isDuplicateTarget && (
                                <span className="text-[10px] font-bold text-rose-600">
                                  ซ้ำเป้าหมาย
                                </span>
                              )}
                              {!isDuplicateTarget && targetInfo?.hasDriveLink && (
                                <span className="text-[10px] font-semibold text-amber-700">
                                  มีลิงก์เดิม
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Editable Target Selector */}
                          <td className="py-2 px-2 min-w-[210px]">
                            <select
                              value={draft.matchedFootageId || ''}
                              disabled={isRowLocked}
                              onChange={(e) =>
                                onChangeTarget(
                                  draft.draftId,
                                  e.target.value || null
                                )
                              }
                              aria-label={`เลือกรายการ FT สำหรับ ${draft.file.name}`}
                              className={`w-full min-w-0 px-2 py-1 text-xs rounded-lg border bg-white text-slate-800 focus:outline-hidden focus:ring-2 ${
                                isDuplicateTarget
                                  ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/60'
                                  : !draft.matchedFootageId
                                  ? 'border-amber-300 focus:border-amber-400 focus:ring-amber-200/60'
                                  : 'border-slate-200 focus:border-indigo-400 focus:ring-indigo-200/50'
                              } disabled:opacity-65 disabled:bg-slate-50`}
                            >
                              <option value="">
                                -- เลือกรายการ FT-xxxx --
                              </option>
                              {queueFootages.map((ft) => {
                                const title = getLiveTitle(ft);
                                const linked = hasRealDriveLink(
                                  getLiveDriveUrl(ft)
                                );
                                return (
                                  <option key={ft.id} value={ft.id}>
                                    {ft.id} · {title}
                                    {linked ? ' (มีลิงก์แล้ว)' : ''}
                                  </option>
                                );
                              })}
                            </select>
                          </td>

                          {/* Upload Status */}
                          <td className="py-2 px-2 whitespace-nowrap">
                            {draft.status === 'UPLOADING' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700">
                                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                                <span>กำลังอัปโหลด</span>
                              </span>
                            ) : draft.status === 'DONE' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>สำเร็จ</span>
                              </span>
                            ) : draft.status === 'SKIPPED' ? (
                              <span
                                className="text-[11px] font-semibold text-slate-500"
                                title={draft.errorMessage}
                              >
                                ข้ามแล้ว
                              </span>
                            ) : draft.status === 'ERROR' ? (
                              <div className="min-w-0 max-w-[140px]">
                                <span
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600"
                                  title={draft.errorMessage}
                                >
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  <span>ไม่สำเร็จ</span>
                                </span>
                                {draft.errorMessage && (
                                  <div
                                    className="text-[10px] text-rose-600 truncate"
                                    title={draft.errorMessage}
                                  >
                                    {draft.errorMessage}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-500">
                                รออัปโหลด
                              </span>
                            )}
                          </td>

                          {/* Remove Row */}
                          <td className="py-2 px-2 text-right">
                            <button
                              type="button"
                              disabled={
                                uploadStatus.isRunning ||
                                draft.status === 'UPLOADING'
                              }
                              onClick={() => onRemoveDraft(draft.draftId)}
                              aria-label={`ลบไฟล์ ${draft.file.name}`}
                              title="นำไฟล์นี้ออก"
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer Controls */}
            {drafts.length > 0 && (
              <div className="px-3 py-2 bg-slate-50/90 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    disabled={uploadStatus.isRunning}
                    onClick={onClearDrafts}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 disabled:opacity-45 text-slate-600 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>ล้างรายการ</span>
                  </button>

                  {!hasRootFolder && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 truncate">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>ตั้งค่าโฟลเดอร์ Google Drive หลักด้านบนก่อนอัปโหลด</span>
                    </span>
                  )}
                </div>

                {uploadStatus.isRunning ? (
                  <button
                    type="button"
                    onClick={onStopUpload}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span className="font-mono tabular-nums">
                      หยุดอัปโหลด ({uploadStatus.processed}/{uploadStatus.total})
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      stats.readyCount === 0 ||
                      duplicateTargetIds.size > 0 ||
                      !hasRootFolder
                    }
                    onClick={onStartUpload}
                    title={
                      !isDriveConnected
                        ? 'ระบบจะขอเชื่อมต่อ Google Drive ก่อนเริ่มอัปโหลด'
                        : 'อัปโหลดไฟล์ที่จับคู่แล้วทั้งหมดขึ้น Google Drive ตามลำดับ'
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-extrabold cursor-pointer whitespace-nowrap shadow-2xs"
                  >
                    <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono tabular-nums">
                      {isDriveConnected
                        ? `อัปโหลดที่จับคู่แล้ว (${stats.readyCount} ไฟล์)`
                        : `เชื่อม Drive และอัปโหลด (${stats.readyCount} ไฟล์)`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
