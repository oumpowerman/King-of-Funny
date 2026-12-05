import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import type { ItemAutoUploadProgress } from '../../../services/socialDriveAutoUploadService';
import {
  UPLOAD_PIPELINE_STAGES,
  getActiveStageIndex,
  getIntraClipStageFraction,
  isPhaseInFlight,
} from './uploadStageMeta';

interface RowUploadStageTrackerProps {
  uploadProgress?: ItemAutoUploadProgress;
}

export const RowUploadStageTracker: React.FC<RowUploadStageTrackerProps> = ({
  uploadProgress,
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (!uploadProgress || uploadProgress.phase === 'IDLE') {
    return null;
  }

  const inFlight = isPhaseInFlight(uploadProgress.phase);
  const activeStageIndex = getActiveStageIndex(uploadProgress.phase);
  const stageFraction = getIntraClipStageFraction(uploadProgress.phase);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {inFlight ? (
        <motion.div
          key="in-flight"
          initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="px-2.5 py-2 rounded-xl border border-indigo-200/90 bg-indigo-50/75 text-indigo-950 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0 font-semibold">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
              <span className="truncate">{uploadProgress.statusText}</span>
            </div>

            {/* Compact 3-step inline progress markers */}
            <div className="flex items-center gap-1.5 text-[10px] shrink-0">
              {UPLOAD_PIPELINE_STAGES.map((stage, idx) => {
                const isDone = activeStageIndex > stage.index;
                const isCurrent = activeStageIndex === stage.index;

                return (
                  <React.Fragment key={stage.index}>
                    {idx > 0 && (
                      <span className="text-indigo-300" aria-hidden="true">
                        →
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-0.5 whitespace-nowrap ${
                        isDone
                          ? 'font-bold text-emerald-700'
                          : isCurrent
                          ? 'font-bold text-indigo-700'
                          : 'font-medium text-slate-400'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                      ) : (
                        <span className="font-mono tabular-nums text-[9px]">
                          {stage.index + 1}.
                        </span>
                      )}
                      <span>{stage.shortLabel}</span>
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Active Card GPU Shimmer Bar */}
          <div className="relative w-full h-1 rounded-full bg-white/95 overflow-hidden">
            <motion.div
              className="h-full w-full origin-left bg-gradient-to-r from-sky-500 via-indigo-500 to-indigo-600"
              initial={false}
              animate={{ scaleX: stageFraction }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 140, damping: 22 }
              }
            />
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/75 to-transparent"
                initial={{ x: '-120%' }}
                animate={{ x: '340%' }}
                transition={{
                  repeat: Infinity,
                  duration: 1.35,
                  ease: 'linear',
                }}
              />
            )}
          </div>
        </motion.div>
      ) : uploadProgress.phase === 'SUCCESS' ? (
        <motion.div
          key="success"
          initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.985 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50/90 text-emerald-900 text-[11px] font-semibold"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <motion.span
              initial={prefersReducedMotion ? false : { scale: 0.35, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 460, damping: 20 }}
              className="inline-flex shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </motion.span>
            <span className="truncate">
              {uploadProgress.statusText}
              {uploadProgress.providerUsed
                ? ` (${uploadProgress.providerUsed})`
                : ''}
            </span>
          </div>

          {uploadProgress.driveFileUrl && (
            <a
              href={uploadProgress.driveFileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline shrink-0 whitespace-nowrap"
            >
              <span>เปิดไฟล์</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </motion.div>
      ) : (
        <motion.div
          key={uploadProgress.phase}
          initial={prefersReducedMotion ? false : { opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.15 }}
          className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold ${
            uploadProgress.phase === 'SKIPPED'
              ? 'bg-amber-50/90 border-amber-200 text-amber-900'
              : 'bg-rose-50/90 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {uploadProgress.phase === 'SKIPPED' ? (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            )}
            <span className="truncate">
              {uploadProgress.statusText}
              {uploadProgress.errorMessage
                ? ` — ${uploadProgress.errorMessage}`
                : ''}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
