import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Clock, RotateCcw, Sparkles } from 'lucide-react';

interface SeriesStockBreakdownTooltipProps {
  totalFootageInCat: number;
  usedFootageInCat: number;
  untouchedFootageInCat: number;
  readyFreshFootageInCat: number;
  cooldownBlockedFootageInCat: number;
  usableFootageInCat: number;
  estProducibleEps: number;
  hasMatchedTags: boolean;
  episodeCount: number;
  children: React.ReactNode;
}

interface FloatingCoords {
  top: number;
  left: number;
  placement: 'top' | 'bottom';
}

export const SeriesStockBreakdownTooltip: React.FC<
  SeriesStockBreakdownTooltipProps
> = ({
  totalFootageInCat,
  usedFootageInCat,
  untouchedFootageInCat,
  readyFreshFootageInCat,
  cooldownBlockedFootageInCat,
  usableFootageInCat,
  estProducibleEps,
  hasMatchedTags,
  episodeCount,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const tooltipId = useId();
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<FloatingCoords | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current || typeof window === 'undefined') return;
    const rect = triggerRef.current.getBoundingClientRect();
    const tooltipWidth = Math.min(320, window.innerWidth - 24);
    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' = spaceAbove >= 230 ? 'top' : 'bottom';
    const top = placement === 'top' ? rect.top - 8 : rect.bottom + 8;
    const rawLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
    const left = Math.max(
      12,
      Math.min(rawLeft, window.innerWidth - tooltipWidth - 12)
    );
    setCoords({ top, left, placement });
  }, []);

  const openTooltip = useCallback(() => {
    clearCloseTimer();
    updateCoords();
    setIsOpen(true);
  }, [clearCloseTimer, updateCoords]);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 80);
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = () => updateCoords();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const handlePointerDownOutside = (e: PointerEvent) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node | null)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDownOutside);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [isOpen, updateCoords]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const tooltipNode =
    typeof document !== 'undefined'
      ? createPortal(
          <AnimatePresence>
            {isOpen && coords && (
              <div
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  width: Math.min(320, window.innerWidth - 24),
                  transform:
                    coords.placement === 'top'
                      ? 'translateY(-100%)'
                      : 'translateY(0)',
                }}
                onMouseEnter={clearCloseTimer}
                onMouseLeave={scheduleClose}
                className="z-70 pointer-events-auto"
              >
                <motion.div
                  id={tooltipId}
                  role="tooltip"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : {
                          opacity: 0,
                          y: coords.placement === 'top' ? 4 : -4,
                        }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          y: coords.placement === 'top' ? 4 : -4,
                        }
                  }
                  transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                  className="rounded-2xl border border-indigo-200/90 bg-white/98 backdrop-blur-md shadow-lg p-3.5 text-xs text-slate-700 space-y-2.5"
                >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    สถานะฟุตเทจในหมวดนี้
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-700">
                    รวม {totalFootageInCat} ฟุต
                  </span>
                </div>

                <div className="space-y-1.5 py-2 border-y border-indigo-100/80 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>ฟุตใหม่ (ยังไม่เคยใช้)</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-emerald-700">
                      {untouchedFootageInCat} ฟุต
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <RotateCcw className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>พักครบกำหนดพร้อมวนใช้</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-sky-700">
                      {readyFreshFootageInCat} ฟุต
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
                      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>ติดคูลดาวน์ / ใช้ถี่</span>
                    </span>
                    <span className="font-mono tabular-nums font-bold text-amber-700">
                      {cooldownBlockedFootageInCat} ฟุต
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] leading-snug">
                  <div className="flex items-center justify-between gap-2 font-semibold text-slate-800">
                    <span>พร้อมใช้ (ใหม่ + พักพร้อมวน)</span>
                    <span className="font-mono tabular-nums text-emerald-700 font-bold">
                      {usableFootageInCat} ฟุต (~{estProducibleEps} EP)
                    </span>
                  </div>
                  <div className="text-slate-500 font-mono tabular-nums">
                    หลอดสีเขียว = เคยลงคลิปแล้ว {usedFootageInCat}/
                    {totalFootageInCat} ฟุต
                  </div>
                  {!hasMatchedTags && episodeCount > 0 && (
                    <div className="text-amber-700 font-medium pt-0.5">
                      ยังไม่ผูกแท็ก จึงนับเฉพาะฟุตจากตอนเก่า (กด &quot;ผูกแท็ก&quot; เพื่อดึงฟุตใหม่เพิ่ม)
                    </div>
                  )}
                </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <div
      ref={triggerRef}
      tabIndex={0}
      aria-describedby={isOpen ? tooltipId : undefined}
      onMouseEnter={openTooltip}
      onMouseLeave={scheduleClose}
      onFocus={openTooltip}
      onBlur={scheduleClose}
      onClick={(e) => {
        e.stopPropagation();
        if (isOpen) {
          setIsOpen(false);
        } else {
          openTooltip();
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (isOpen) {
            setIsOpen(false);
          } else {
            openTooltip();
          }
        }
      }}
      className="cursor-help rounded-lg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-indigo-300"
    >
      {children}
      {tooltipNode}
    </div>
  );
};
