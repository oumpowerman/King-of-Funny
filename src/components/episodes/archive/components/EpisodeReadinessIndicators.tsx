import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { AlertCircle, CheckCircle2, Circle } from 'lucide-react';
import type { EpisodeProductionReadiness } from '../../../../utils/episodeProductionReadiness';

interface AnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
}

const POPOVER_WIDTH = 288;
const VIEWPORT_MARGIN = 12;
const BAR_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function getProgressBarFillClass(
  percent: number,
  isFullyComplete: boolean
): string {
  if (isFullyComplete || percent >= 100) {
    return 'bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500';
  }
  if (percent >= 70) {
    return 'bg-gradient-to-r from-sky-400 via-indigo-500 to-violet-500';
  }
  if (percent >= 40) {
    return 'bg-gradient-to-r from-indigo-400 to-violet-500';
  }
  return 'bg-gradient-to-r from-amber-400 to-orange-400';
}

function getPercentTextClass(
  percent: number,
  isFullyComplete: boolean
): string {
  if (isFullyComplete || percent >= 100) return 'text-emerald-700';
  if (percent >= 70) return 'text-indigo-700';
  if (percent >= 40) return 'text-violet-700';
  return 'text-amber-700';
}

/**
 * Zero-rerender animated percentage counter powered by Framer Motion MotionValue.
 * Waits until `active` (viewport in-view) is true before counting up from 0%, then interpolates
 * smoothly whenever the target value updates.
 */
const AnimatedPercentNumber: React.FC<{ value: number; active: boolean }> = ({
  value,
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const motionVal = useMotionValue(prefersReducedMotion ? value : 0);
  const formatted = useTransform(motionVal, (latest) => `${Math.round(latest)}%`);

  useEffect(() => {
    if (prefersReducedMotion) {
      motionVal.set(value);
      return;
    }
    if (!active) return;

    const controls = animate(motionVal, value, {
      duration: 0.72,
      ease: BAR_EASE,
    });
    return () => controls.stop();
  }, [value, active, prefersReducedMotion, motionVal]);

  return <motion.span>{formatted}</motion.span>;
};

const ReadinessHoverChecklistPortal: React.FC<{
  readiness: EpisodeProductionReadiness;
  anchorRect: AnchorRect | null;
  preferAlignRight?: boolean;
}> = ({ readiness, anchorRect, preferAlignRight = false }) => {
  const prefersReducedMotion = useReducedMotion();

  if (typeof document === 'undefined') return null;

  const barClass = getProgressBarFillClass(
    readiness.percent,
    readiness.isFullyComplete
  );
  const pctTextClass = getPercentTextClass(
    readiness.percent,
    readiness.isFullyComplete
  );
  const clippedRight = Math.max(0, Math.min(100, 100 - readiness.percent));

  let left = 0;
  let top = 0;
  let openAbove = false;

  if (anchorRect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const estimatedHeight = readiness.isFullyComplete ? 190 : 280;

    left = preferAlignRight
      ? anchorRect.right - POPOVER_WIDTH
      : anchorRect.left + anchorRect.width / 2 - POPOVER_WIDTH / 2;
    left = Math.max(
      VIEWPORT_MARGIN,
      Math.min(left, vw - POPOVER_WIDTH - VIEWPORT_MARGIN)
    );

    const spaceBelow = vh - anchorRect.bottom;
    openAbove = spaceBelow < estimatedHeight && anchorRect.top > estimatedHeight;
    top = openAbove
      ? Math.max(VIEWPORT_MARGIN, anchorRect.top - 8)
      : Math.min(vh - VIEWPORT_MARGIN, anchorRect.bottom + 8);
  }

  return createPortal(
    <AnimatePresence>
      {anchorRect && (
        <div
          key="readiness-hover-checklist-shell"
          style={{
            position: 'fixed',
            left,
            top,
            width: POPOVER_WIDTH,
            transform: openAbove ? 'translateY(-100%)' : undefined,
          }}
          className="z-70 pointer-events-none"
        >
          <motion.div
            role="tooltip"
            initial={
              prefersReducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: openAbove ? 6 : -6, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: openAbove ? 4 : -4, scale: 0.98 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.16, ease: BAR_EASE }
            }
            className="rounded-xl border border-slate-200/95 bg-white/98 backdrop-blur-md shadow-xl p-3 text-xs text-slate-800 space-y-2.5"
          >
            {/* Header Summary */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">
                  ความครบถ้วนของคลิป
                </span>
                <div className="flex items-center gap-1.5 font-mono tabular-nums">
                  <span className="text-[11px] text-slate-400">
                    {readiness.completedCount}/{readiness.totalCount} หมวด
                  </span>
                  <span className={`font-extrabold ${pctTextClass}`}>
                    {readiness.percent}%
                  </span>
                </div>
              </div>

              <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <motion.div
                  initial={
                    prefersReducedMotion
                      ? false
                      : { clipPath: 'inset(0 100% 0 0 round 9999px)' }
                  }
                  animate={{
                    clipPath: `inset(0 ${clippedRight}% 0 0 round 9999px)`,
                  }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.36, ease: BAR_EASE }
                  }
                  className={`w-full h-full rounded-full ${barClass}`}
                />
              </div>
            </div>

            {/* Missing Items Section (Highlighted First) */}
            {readiness.isFullyComplete ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/90 text-emerald-800 font-semibold text-[11px]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>ครบสมบูรณ์ 100% พร้อมเผยแพร่ทุกองค์ประกอบ</span>
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3 shrink-0" />
                  <span>ยังขาดอีก {readiness.missingItems.length} รายการ</span>
                </div>
                <ul className="space-y-1">
                  {readiness.missingItems.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-start justify-between gap-2 text-[11px] leading-snug"
                    >
                      <span className="inline-flex items-center gap-1.5 text-slate-800 font-semibold min-w-0">
                        <Circle className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[10px] text-rose-600 font-semibold shrink-0 text-right">
                        {item.statusText}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Completed Items Compact Checklist */}
            {readiness.completedItems.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1">
                <div className="text-[10px] font-bold text-emerald-700">
                  ครบแล้ว ({readiness.completedItems.length})
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {readiness.completedItems.map((item) => (
                    <div
                      key={item.key}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-600 min-w-0"
                    >
                      <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};

function useHoverAnchor() {
  const [anchorRect, setAnchorRect] = useState<AnchorRect | null>(null);

  const openFromElement = useCallback((el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    setAnchorRect({
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      width: rect.width,
    });
  }, []);

  const close = useCallback(() => {
    setAnchorRect(null);
  }, []);

  useEffect(() => {
    if (!anchorRect) return;
    const handleScrollOrResize = () => setAnchorRect(null);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [anchorRect]);

  return { anchorRect, openFromElement, close };
}

/**
 * Flush 5px top-edge Framer Motion progress bar along the rounded top border of an Episode Card.
 * Animates from 0% when scrolled into view and glides a smooth light sheen along the filled portion.
 * Hovering anywhere along this top strip opens the animated 7-pillar missing-items checklist.
 */
export const EpisodeCardTopProgressBar: React.FC<{
  readiness: EpisodeProductionReadiness;
}> = ({ readiness }) => {
  const prefersReducedMotion = useReducedMotion();
  const barRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(barRef, { once: true, amount: 0.1 });
  const { anchorRect, openFromElement, close } = useHoverAnchor();

  const barClass = getProgressBarFillClass(
    readiness.percent,
    readiness.isFullyComplete
  );
  const visibleClipRight = isInView
    ? Math.max(0, Math.min(100, 100 - readiness.percent))
    : 100;

  return (
    <>
      <div
        ref={barRef}
        onMouseEnter={(e) => openFromElement(e.currentTarget)}
        onMouseLeave={close}
        aria-label={`ความครบถ้วน ${readiness.percent}% (${readiness.completedCount}/${readiness.totalCount} หมวด)`}
        className="absolute top-0 inset-x-0 h-3.5 rounded-t-2xl overflow-hidden z-10 cursor-help"
      >
        <div className="w-full h-[5px] bg-slate-200/75 overflow-hidden relative">
          <motion.div
            initial={
              prefersReducedMotion
                ? false
                : { clipPath: 'inset(0 100% 0 0)' }
            }
            animate={{
              clipPath: `inset(0 ${
                prefersReducedMotion
                  ? Math.max(0, Math.min(100, 100 - readiness.percent))
                  : visibleClipRight
              }% 0 0)`,
            }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.75, ease: BAR_EASE }
            }
            className={`relative w-full h-full overflow-hidden ${barClass}`}
          >
            {!prefersReducedMotion && isInView && readiness.percent > 0 && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '260%' }}
                transition={{
                  duration: 1.75,
                  repeat: Infinity,
                  repeatDelay: 2.0,
                  ease: 'easeInOut',
                }}
                className="absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-white/75 to-transparent pointer-events-none"
              />
            )}
          </motion.div>
        </div>
      </div>

      <ReadinessHoverChecklistPortal
        readiness={readiness}
        anchorRect={anchorRect}
      />
    </>
  );
};

/**
 * Compact top-right animated percentage readout for Episode Cards.
 * Synchronizes count-up with viewport entry, shows a micro-spring check at 100%,
 * and opens the animated checklist on hover/focus.
 */
export const EpisodeReadinessPercentChip: React.FC<{
  readiness: EpisodeProductionReadiness;
}> = ({ readiness }) => {
  const prefersReducedMotion = useReducedMotion();
  const chipRef = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(chipRef, { once: true, amount: 0.1 });
  const { anchorRect, openFromElement, close } = useHoverAnchor();
  const pctClass = getPercentTextClass(
    readiness.percent,
    readiness.isFullyComplete
  );

  return (
    <>
      <span
        ref={chipRef}
        tabIndex={0}
        onMouseEnter={(e) => openFromElement(e.currentTarget)}
        onMouseLeave={close}
        onFocus={(e) => openFromElement(e.currentTarget)}
        onBlur={close}
        onClick={(e) => e.stopPropagation()}
        aria-label={`ความครบถ้วน ${readiness.percent}%${
          readiness.missingItems.length > 0
            ? ` ขาด ${readiness.missingItems.length} รายการ`
            : ' ครบทุกองค์ประกอบ'
        }`}
        className={`inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-extrabold cursor-help select-none shrink-0 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-300 rounded px-1 py-0.5 ${pctClass}`}
      >
        {readiness.isFullyComplete && (
          <motion.span
            initial={
              prefersReducedMotion ? false : { scale: 0.5, opacity: 0 }
            }
            animate={
              isInView || prefersReducedMotion
                ? { scale: 1, opacity: 1 }
                : { scale: 0.5, opacity: 0 }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 440, damping: 22 }
            }
            className="inline-flex shrink-0"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          </motion.span>
        )}
        <AnimatedPercentNumber value={readiness.percent} active={isInView} />
      </span>

      <ReadinessHoverChecklistPortal
        readiness={readiness}
        anchorRect={anchorRect}
        preferAlignRight
      />
    </>
  );
};

/**
 * Compact animated mini progress bar + percentage readout for Table View status cells.
 * Hovering or focusing opens the same animated viewport-safe checklist portal.
 */
export const EpisodeReadinessTableBar: React.FC<{
  readiness: EpisodeProductionReadiness;
}> = ({ readiness }) => {
  const prefersReducedMotion = useReducedMotion();
  const cellRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(cellRef, { once: true, amount: 0.1 });
  const { anchorRect, openFromElement, close } = useHoverAnchor();

  const barClass = getProgressBarFillClass(
    readiness.percent,
    readiness.isFullyComplete
  );
  const pctClass = getPercentTextClass(
    readiness.percent,
    readiness.isFullyComplete
  );
  const clippedRight =
    isInView || prefersReducedMotion
      ? Math.max(0, Math.min(100, 100 - readiness.percent))
      : 100;

  return (
    <>
      <div
        ref={cellRef}
        tabIndex={0}
        onMouseEnter={(e) => openFromElement(e.currentTarget)}
        onMouseLeave={close}
        onFocus={(e) => openFromElement(e.currentTarget)}
        onBlur={close}
        onClick={(e) => e.stopPropagation()}
        aria-label={`ความครบถ้วน ${readiness.percent}% (${readiness.completedCount}/${readiness.totalCount} หมวด)`}
        className="inline-flex items-center gap-1.5 mt-1 cursor-help select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-300 rounded"
      >
        <div className="w-16 h-1.5 rounded-full bg-slate-200/80 overflow-hidden shrink-0">
          <motion.div
            initial={
              prefersReducedMotion
                ? false
                : { clipPath: 'inset(0 100% 0 0 round 9999px)' }
            }
            animate={{
              clipPath: `inset(0 ${clippedRight}% 0 0 round 9999px)`,
            }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.72, ease: BAR_EASE }
            }
            className={`relative w-full h-full rounded-full overflow-hidden ${barClass}`}
          >
            {!prefersReducedMotion && isInView && readiness.percent > 0 && (
              <motion.div
                aria-hidden="true"
                initial={{ x: '-120%' }}
                animate={{ x: '260%' }}
                transition={{
                  duration: 1.75,
                  repeat: Infinity,
                  repeatDelay: 2.2,
                  ease: 'easeInOut',
                }}
                className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/75 to-transparent pointer-events-none"
              />
            )}
          </motion.div>
        </div>
        <span
          className={`font-mono tabular-nums text-[11px] font-extrabold ${pctClass}`}
        >
          <AnimatedPercentNumber value={readiness.percent} active={isInView} />
        </span>
        {!readiness.isFullyComplete && (
          <span className="font-mono tabular-nums text-[10px] text-slate-400">
            ขาด {readiness.missingItems.length}
          </span>
        )}
      </div>

      <ReadinessHoverChecklistPortal
        readiness={readiness}
        anchorRect={anchorRect}
      />
    </>
  );
};
