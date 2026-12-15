import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderArchive,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEpisodeZipExport } from '../../../../context/EpisodeZipExportContext';

function formatBytesMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 0.1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

export const EpisodeZipFloatingProgress: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const {
    activeJob,
    cancelActiveZipExport,
    dismissZipExportNotice,
    connectDriveAndRetryExport,
  } = useEpisodeZipExport();

  return (
    <AnimatePresence>
      {activeJob && (
        <motion.div
          key="episode-zip-progress-toast"
          initial={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 16, scale: 0.98 }
          }
          animate={
            prefersReducedMotion
              ? { opacity: 1 }
              : { opacity: 1, y: 0, scale: 1 }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 12, scale: 0.98 }
          }
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-20 md:bottom-5 right-4 z-60 w-[calc(100vw-2rem)] max-w-sm bg-white border border-slate-200 rounded-2xl shadow-lg p-3.5 space-y-2.5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {activeJob.status === 'RUNNING' ? (
                <Loader2 className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              ) : activeJob.status === 'DONE' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 min-w-0">
                  <span className="font-mono text-indigo-700 shrink-0">
                    {activeJob.episodeId}
                  </span>
                  <span className="text-slate-300 shrink-0">·</span>
                  <span className="truncate">{activeJob.episodeTitle}</span>
                </div>
                <p className="text-[11px] text-slate-600 truncate">
                  {activeJob.status === 'ERROR'
                    ? activeJob.errorMessage || 'สร้างไฟล์ ZIP ไม่สำเร็จ'
                    : activeJob.progress.statusLabel}
                </p>
              </div>
            </div>

            {activeJob.status === 'RUNNING' ? (
              <button
                type="button"
                onClick={cancelActiveZipExport}
                aria-label="ยกเลิกการดาวน์โหลด ZIP"
                title="ยกเลิกการดาวน์โหลด"
                className="px-2 py-1 rounded-lg text-[11px] font-bold text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
              >
                ยกเลิก
              </button>
            ) : (
              <button
                type="button"
                onClick={dismissZipExportNotice}
                aria-label="ปิดการแจ้งเตือน"
                title="ปิด"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Progress Bar + Numeric Telemetry */}
          {activeJob.status === 'RUNNING' && (
            <div className="space-y-1.5">
              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  initial={false}
                  animate={{
                    scaleX: Math.min(1, Math.max(0.04, activeJob.progress.percent / 100)),
                  }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.16,
                    ease: 'easeOut',
                  }}
                  className="h-full w-full origin-left bg-indigo-600 rounded-full"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                <span>
                  {activeJob.progress.percent}% ·{' '}
                  {formatBytesMb(activeJob.progress.bytesLoaded)}
                  {activeJob.progress.totalEstimatedBytes > 0
                    ? ` / ${formatBytesMb(activeJob.progress.totalEstimatedBytes)}`
                    : ''}
                </span>
                {activeJob.progress.currentFileName && (
                  <span className="truncate max-w-[160px] text-right">
                    {activeJob.progress.currentFileName}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Done Warnings Summary */}
          {activeJob.status === 'DONE' &&
            activeJob.result &&
            activeJob.result.warnings.length > 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <FolderArchive className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>
                    แนบหมายเหตุไฟล์ที่ขาด {activeJob.result.warnings.length} รายการไว้ใน ZIP แล้ว
                  </span>
                </div>
                <ul className="space-y-0.5 pl-4 list-disc text-amber-800 max-h-24 overflow-y-auto scrollbar-thin">
                  {activeJob.result.warnings.map((w, idx) => (
                    <li key={idx} className="truncate" title={`${w.label}: ${w.reason}`}>
                      {w.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          {/* Error Recovery Action */}
          {activeJob.status === 'ERROR' && (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void connectDriveAndRetryExport()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {activeJob.needsDriveAuth
                    ? 'เชื่อม Google Drive และลองใหม่'
                    : 'ลองดาวน์โหลดใหม่'}
                </span>
              </button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
