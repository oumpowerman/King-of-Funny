import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Clock,
  LocateFixed,
  LocateOff,
  Loader2,
} from 'lucide-react';
import type { BatchQueueStatus } from './DriveAutoUploadControlPanel';
import {
  UPLOAD_PIPELINE_STAGES,
  computeRollingEtaLabel,
  formatElapsedClock,
  getActiveStageIndex,
  getIntraClipStageFraction,
} from './uploadStageMeta';

interface BatchQueueProgressBarProps {
  batchStatus: BatchQueueStatus;
  autoFollowActive: boolean;
  onToggleAutoFollow: () => void;
}

export const BatchQueueProgressBar: React.FC<BatchQueueProgressBarProps> = ({
  batchStatus,
  autoFollowActive,
  onToggleAutoFollow,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Isolated 1-second timer: ticks only inside this bar while running so row cards never re-render
  useEffect(() => {
    if (!batchStatus.isRunning) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [batchStatus.isRunning]);

  const elapsedMs = batchStatus.startedAtMs
    ? Math.max(
        0,
        (batchStatus.isRunning
          ? nowMs
          : batchStatus.finishedAtMs || nowMs) - batchStatus.startedAtMs
      )
    : 0;

  const remainingItems = Math.max(
    0,
    batchStatus.total - batchStatus.processed
  );
  const etaLabel = batchStatus.isRunning
    ? computeRollingEtaLabel({
        completedDurationsMs: batchStatus.completedDurationsMs,
        remainingItems,
      })
    : null;

  const activeStageIndex = batchStatus.isRunning
    ? getActiveStageIndex(batchStatus.currentPhase)
    : 3;

  const rawFraction =
    batchStatus.total > 0
      ? batchStatus.isRunning
        ? (batchStatus.processed +
            getIntraClipStageFraction(batchStatus.currentPhase)) /
          batchStatus.total
        : batchStatus.processed / batchStatus.total
      : 0;

  const clampedFraction = Math.max(0, Math.min(1, rawFraction));
  const displayPct = Math.round(clampedFraction * 100);

  return (
    <div className="px-3 py-2 bg-indigo-50/75 border-t border-indigo-100/90 space-y-1.5">
      {/* Row 1: Current Item + Rolling ETA / Elapsed + Counts + Auto-Follow Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="font-bold text-indigo-950 flex items-center gap-1.5 min-w-0 flex-1">
          {batchStatus.isRunning ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
          ) : (
            <motion.span
              initial={prefersReducedMotion ? false : { scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="inline-flex shrink-0"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </motion.span>
          )}

          <span className="truncate">
            {batchStatus.isRunning
              ? `กำลังดูด: ${batchStatus.currentFootageId || ''} ${
                  batchStatus.currentFootageTitle || ''
                }`
              : 'รันคิวเสร็จสิ้น'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Elapsed + Rolling ETA */}
          {batchStatus.startedAtMs && (
            <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[10px] font-semibold text-slate-600 whitespace-nowrap">
              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{formatElapsedClock(elapsedMs)}</span>
              {batchStatus.isRunning && (
                <>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-indigo-700 font-sans font-bold">
                    {etaLabel || 'คำนวณเวลา...'}
                  </span>
                </>
              )}
            </span>
          )}

          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>

          {/* Tabular Counters */}
          <div className="font-mono tabular-nums font-bold text-slate-700 whitespace-nowrap">
            <span className="text-emerald-700">
              สำเร็จ {batchStatus.succeeded}
            </span>
            {batchStatus.skipped > 0 && (
              <>
                <span className="text-slate-300 mx-1" aria-hidden="true">
                  ·
                </span>
                <span className="text-amber-700">
                  ข้าม {batchStatus.skipped}
                </span>
              </>
            )}
            {batchStatus.failed > 0 && (
              <>
                <span className="text-slate-300 mx-1" aria-hidden="true">
                  ·
                </span>
                <span className="text-rose-600">
                  พัง {batchStatus.failed}
                </span>
              </>
            )}
            <span className="text-slate-300 mx-1" aria-hidden="true">
              ·
            </span>
            <span>
              {batchStatus.processed}/{batchStatus.total} ({displayPct}%)
            </span>
          </div>

          {/* Toggleable Auto-Follow Button while batch is active */}
          {batchStatus.isRunning && (
            <button
              type="button"
              onClick={onToggleAutoFollow}
              aria-pressed={autoFollowActive}
              aria-label={
                autoFollowActive
                  ? 'ปิดการเลื่อนตามคลิปที่กำลังทำงานอัตโนมัติ'
                  : 'เปิดการเลื่อนตามคลิปที่กำลังทำงานอัตโนมัติ'
              }
              title={
                autoFollowActive
                  ? 'กำลังเลื่อนหน้าจอตามคลิปที่ทำงานอยู่ (คลิกเพื่อปิด)'
                  : 'ปิดการเลื่อนตามอัตโนมัติอยู่ (คลิกเพื่อเปิด)'
              }
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                autoFollowActive
                  ? 'bg-white border-indigo-200 text-indigo-700 hover:bg-indigo-50'
                  : 'bg-slate-100/90 border-slate-200 text-slate-500 hover:text-slate-700'
              }`}
            >
              {autoFollowActive ? (
                <LocateFixed className="w-3 h-3 shrink-0" />
              ) : (
                <LocateOff className="w-3 h-3 shrink-0" />
              )}
              <span>{autoFollowActive ? 'ติดตามอัตโนมัติ' : 'หยุดติดตาม'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: GPU-Animated Progress Track (scaleX + sweeping shimmer wave) */}
      <div className="relative w-full h-1.5 rounded-full bg-white/95 overflow-hidden border border-indigo-100/80">
        <motion.div
          className={`h-full w-full origin-left ${
            batchStatus.isRunning
              ? 'bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500'
              : batchStatus.failed > 0 && batchStatus.succeeded === 0
              ? 'bg-rose-500'
              : 'bg-emerald-500'
          }`}
          initial={false}
          animate={{ scaleX: clampedFraction }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 120, damping: 22, mass: 0.6 }
          }
        />

        {batchStatus.isRunning && !prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/70 to-transparent"
            initial={{ x: '-120%' }}
            animate={{ x: '340%' }}
            transition={{
              repeat: Infinity,
              duration: 1.5,
              ease: 'linear',
            }}
          />
        )}
      </div>

      {/* Row 3: Live 3-Step Active Stage Indicator while running */}
      {batchStatus.isRunning && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] pt-0.5">
          {UPLOAD_PIPELINE_STAGES.map((stage, idx) => {
            const isCompleted = activeStageIndex > stage.index;
            const isCurrent = activeStageIndex === stage.index;

            return (
              <React.Fragment key={stage.index}>
                {idx > 0 && (
                  <span className="text-slate-300" aria-hidden="true">
                    →
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 whitespace-nowrap ${
                    isCompleted
                      ? 'font-bold text-emerald-700'
                      : isCurrent
                      ? 'font-bold text-indigo-700'
                      : 'font-medium text-slate-400'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                  ) : isCurrent ? (
                    <Loader2 className="w-3 h-3 animate-spin text-indigo-600 shrink-0" />
                  ) : (
                    <span className="font-mono tabular-nums text-[9px] text-slate-400">
                      {stage.index + 1}.
                    </span>
                  )}
                  <span>{stage.label}</span>
                </span>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </div>
  );
};
