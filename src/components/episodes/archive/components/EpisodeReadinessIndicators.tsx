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
import { CheckCircle2 } from 'lucide-react';
import type {
  EpisodeProductionReadiness,
  EpisodeReadinessCheckItem,
} from '../../../../utils/episodeProductionReadiness';

interface AnchorRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
}

const POPOVER_WIDTH = 256;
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
    return 'bg-gradient-to-r from-sky-400 via-indigo-400 to-violet-400';
  }
  if (percent >= 40) {
    return 'bg-gradient-to-r from-indigo-400 to-violet-400';
  }
  return 'bg-gradient-to-r from-rose-300 via-pink-400 to-indigo-400';
}

function getPercentTextClass(
  percent: number,
  isFullyComplete: boolean
): string {
  if (isFullyComplete || percent >= 100) return 'text-emerald-600';
  if (percent >= 70) return 'text-indigo-600';
  if (percent >= 40) return 'text-violet-600';
  return 'text-rose-500';
}

/**
 * Returns concise right-aligned detail ONLY when an SVG cross alone is not enough
 * (e.g. partial 5-slot progress like "3/5 · ขาด #2, #5" or title format rule).
 * Binary missing assets return null so the crisp cross SVG speaks cleanly without text repetition.
 */
function getCompactItemDetail(item: EpisodeReadinessCheckItem): string | null {
  if (item.isDone) return null;
  if (item.key === 'FOOTAGE_TITLES' || item.key === 'PUNCHLINES') {
    return item.ratio === 0 ? '0/5' : item.statusText;
  }
  if (item.key === 'TITLE' && item.missingSummary?.includes('5 อันดับ')) {
    return 'ไม่ขึ้นต้น "5 อันดับ"';
  }
  return null;
}

const ReadinessStatusSvg: React.FC<{ isDone: boolean }> = ({ isDone }) =>
  isDone ? (
    <span
      aria-hidden="true"
      className="w-[18px] h-[18px] rounded-full bg-emerald-50/95 border border-emerald-200/80 text-emerald-600 inline-flex items-center justify-center shrink-0"
    >
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
        <path
          d="M2.5 6.2L4.9 8.6L9.5 3.6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  ) : (
    <span
      aria-hidden="true"
      className="w-[18px] h-[18px] rounded-full bg-rose-50/95 border border-rose-200/80 text-rose-500 inline-flex items-center justify-center shrink-0"
    >
      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5" fill="none">
        <path
          d="M3.25 3.25L8.75 8.75M8.75 3.25L3.25 8.75"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );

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

  const pctTextClass = getPercentTextClass(
    readiness.percent,
    readiness.isFullyComplete
  );

  let left = 0;
  let top = 0;
  let openAbove = false;

  if (anchorRect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const estimatedHeight = readiness.isFullyComplete ? 268 : 244;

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
            className="rounded-2xl border border-indigo-100/90 bg-white/95 backdrop-blur-xl shadow-[0_14px_36px_rgba(99,102,241,0.13)] p-3.5 text-xs text-slate-800 space-y-2.5"
          >
            {/* Compact Header + 7-Segment Micro Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 tracking-tight">
                  ความครบถ้วน
                </span>
                <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
                  <span className="text-slate-400">
                    {readiness.completedCount}/{readiness.totalCount}
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className={`font-extrabold ${pctTextClass}`}>
                    {readiness.percent}%
                  </span>
                </div>
              </div>

              <div
                className="grid grid-cols-7 gap-1"
                aria-hidden="true"
              >
                {readiness.items.map((item) => {
                  const pct = Math.max(0, Math.min(100, Math.round(item.ratio * 100)));
                  return (
                    <div
                      key={item.key}
                      className="h-1.5 rounded-full bg-slate-100/95 overflow-hidden"
                    >
                      {pct > 0 && (
                        <div
                          className={`h-full rounded-full ${
                            item.isDone
                              ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                              : 'bg-gradient-to-r from-sky-300 to-indigo-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Unified 7-Item Checklist with Crisp SVG Marks */}
            <ul className="space-y-1.5 pt-0.5">
              {readiness.items.map((item) => {
                const detail = getCompactItemDetail(item);
                return (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-[11.5px] leading-tight"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <ReadinessStatusSvg isDone={item.isDone} />
                      <span
                        className={`truncate ${
                          item.isDone
                            ? 'text-slate-400 font-normal'
                            : 'text-slate-800 font-semibold'
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {detail && (
                      <span className="font-mono tabular-nums text-[10px] text-rose-500/90 font-semibold shrink-0">
                        {detail}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Quiet Mint Confirmation Strip When 100% Complete */}
            {readiness.isFullyComplete && (
              <div className="pt-2 border-t border-emerald-100/90 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>ครบทุกองค์ประกอบ พร้อมเผยแพร่</span>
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
        className={`mobile-compact-count inline-flex items-center gap-0.5 sm:gap-1 font-mono tabular-nums text-[11px] font-extrabold cursor-help select-none shrink-0 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-300 rounded px-0.5 sm:px-1 py-0.5 ${pctClass}`}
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
            <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600" />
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
