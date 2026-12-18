import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { useMotionValue, type MotionValue } from 'motion/react';
import type { NaggerBonkSide } from './AngryBoss25DPortrait';

const DESKTOP_ROAM_SPEED_PX_PER_SEC = 44;
const MOBILE_ROAM_SPEED_PX_PER_SEC = 32;
const MOBILE_BREAKPOINT_PX = 640;
const MOBILE_HEAD_SIZE_PX = 64;
const DESKTOP_HEAD_SIZE_PX = 92;
const EDGE_MARGIN_PX = 10;
const BUBBLE_EDGE_PAD_PX = 8;
const MOBILE_FALLBACK_BUBBLE_WIDTH_PX = 176;
const DRAG_THRESHOLD_PX = 5;
const VELOCITY_WINDOW_MS = 85;
const VELOCITY_STALE_RELEASE_MS = 75;
const FLING_MIN_SPEED_PX_PER_SEC = 95;
const DESKTOP_MAX_FLING_SPEED_PX_PER_SEC = 1450;
const MOBILE_MAX_FLING_SPEED_PX_PER_SEC = 1050;
const FLING_FRICTION_PER_SEC = 2.45;
const WALL_RESTITUTION = 0.76;
const FLING_SETTLE_SPEED_PX_PER_SEC = 58;

interface UseNaggerBannerPhysicsParams {
  shouldShow: boolean;
  isPaused: boolean;
  prefersReducedMotion: boolean;
  activeLine: string;
  onEdgeBonk: (side: NaggerBonkSide, isFastFling: boolean) => void;
  onDragStartCancelLongPress: () => void;
}

export interface UseNaggerBannerPhysicsResult {
  overlayRef: React.RefObject<HTMLDivElement | null>;
  bubbleRef: React.RefObject<HTMLButtonElement | null>;
  isNarrowViewport: boolean;
  bubbleSide: 'right' | 'left';
  mobileVerticalSide: 'bottom' | 'top';
  roamX: MotionValue<number>;
  roamY: MotionValue<number>;
  flingRotateZ: MotionValue<number>;
  bubbleShiftX: MotionValue<number>;
  bubbleTailX: MotionValue<number>;
  didDragRef: React.RefObject<boolean>;
  handleRoamerPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  handleRoamerClickCapture: (e: React.MouseEvent<HTMLDivElement>) => void;
}

export function useNaggerBannerPhysics({
  shouldShow,
  isPaused,
  prefersReducedMotion,
  activeLine,
  onEdgeBonk,
  onDragStartCancelLongPress,
}: UseNaggerBannerPhysicsParams): UseNaggerBannerPhysicsResult {
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const bubbleRef = useRef<HTMLButtonElement | null>(null);
  const containerWidthRef = useRef<number>(960);
  const containerHeightRef = useRef<number>(120);

  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < MOBILE_BREAKPOINT_PX
      : false
  );
  const isNarrowRef = useRef<boolean>(isNarrowViewport);

  const [bubbleSide, setBubbleSide] = useState<'right' | 'left'>('right');
  const [mobileVerticalSide, setMobileVerticalSide] = useState<'bottom' | 'top'>(
    'bottom'
  );

  // High-frequency roam, fling physics & pointer-drag motion values (zero React re-renders per frame)
  const roamX = useMotionValue(EDGE_MARGIN_PX);
  const roamY = useMotionValue(0);
  const flingRotateZ = useMotionValue(0);
  const bubbleShiftX = useMotionValue(0);
  const bubbleTailX = useMotionValue(26);

  const xPosRef = useRef<number>(EDGE_MARGIN_PX);
  const baseYRef = useRef<number>(0);
  const dirRef = useRef<1 | -1>(1);
  const bobPhaseRef = useRef<number>(0);
  const bubbleSideRef = useRef<'right' | 'left'>('right');
  const mobileVerticalSideRef = useRef<'bottom' | 'top'>('bottom');
  const isPausedRef = useRef<boolean>(isPaused);
  const prevWasAtEdgeRef = useRef<NaggerBonkSide | null>(null);

  // Latest callback refs to avoid tearing down active RAF/window listeners
  const onEdgeBonkRef = useRef(onEdgeBonk);
  onEdgeBonkRef.current = onEdgeBonk;
  const onDragStartCancelLongPressRef = useRef(onDragStartCancelLongPress);
  onDragStartCancelLongPressRef.current = onDragStartCancelLongPress;

  // 2D Fling inertia physics refs
  const isFlingingRef = useRef<boolean>(false);
  const vxRef = useRef<number>(0);
  const vyRef = useRef<number>(0);
  const roamEaseProgressRef = useRef<number>(1);
  const pointerSamplesRef = useRef<Array<{ x: number; y: number; t: number }>>(
    []
  );

  // Drag tracking refs
  const isDraggingRef = useRef<boolean>(false);
  const didDragRef = useRef<boolean>(false);
  const suppressNextClickRef = useRef<boolean>(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  const syncBubblePlacement = (
    curX: number,
    curBaseY: number,
    width: number
  ) => {
    const isNarrow = isNarrowRef.current;
    const headW = isNarrow ? MOBILE_HEAD_SIZE_PX : DESKTOP_HEAD_SIZE_PX;

    if (isNarrow) {
      if (mobileVerticalSideRef.current === 'bottom' && curBaseY > 14) {
        mobileVerticalSideRef.current = 'top';
        setMobileVerticalSide('top');
      } else if (mobileVerticalSideRef.current === 'top' && curBaseY < -14) {
        mobileVerticalSideRef.current = 'bottom';
        setMobileVerticalSide('bottom');
      }

      const measuredW =
        bubbleRef.current?.offsetWidth || MOBILE_FALLBACK_BUBBLE_WIDTH_PX;
      const maxAllowedW = Math.max(120, width - BUBBLE_EDGE_PAD_PX * 2);
      const bubbleW = Math.min(measuredW, maxAllowedW);
      const headCenterX = curX + headW / 2;
      const idealLeft = headCenterX - bubbleW / 2;
      const minLeft = BUBBLE_EDGE_PAD_PX;
      const maxLeft = Math.max(minLeft, width - bubbleW - BUBBLE_EDGE_PAD_PX);
      const clampedLeft = Math.max(minLeft, Math.min(maxLeft, idealLeft));

      bubbleShiftX.set(clampedLeft - curX);
      const rawTailLeft = headCenterX - clampedLeft - 5;
      bubbleTailX.set(
        Math.max(12, Math.min(Math.max(12, bubbleW - 22), rawTailLeft))
      );
      return;
    }

    bubbleShiftX.set(0);
    const bubbleReserve = bubbleRef.current?.offsetWidth
      ? bubbleRef.current.offsetWidth + 10
      : 238;
    const rightSwitchX = width - headW - bubbleReserve - 14;
    const leftSwitchX = bubbleReserve + 14;

    if (rightSwitchX > leftSwitchX + 16) {
      if (bubbleSideRef.current === 'right' && curX >= rightSwitchX) {
        bubbleSideRef.current = 'left';
        setBubbleSide('left');
      } else if (bubbleSideRef.current === 'left' && curX <= leftSwitchX) {
        bubbleSideRef.current = 'right';
        setBubbleSide('right');
      }
    } else {
      const spaceRight = width - (curX + headW);
      const spaceLeft = curX;
      if (bubbleSideRef.current === 'right' && spaceLeft > spaceRight + 24) {
        bubbleSideRef.current = 'left';
        setBubbleSide('left');
      } else if (
        bubbleSideRef.current === 'left' &&
        spaceRight > spaceLeft + 24
      ) {
        bubbleSideRef.current = 'right';
        setBubbleSide('right');
      }
    }
  };

  // Track Banner container & bubble width changes cleanly on resize
  useEffect(() => {
    const el = overlayRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const narrow =
        w < MOBILE_BREAKPOINT_PX ||
        (typeof window !== 'undefined' &&
          window.innerWidth < MOBILE_BREAKPOINT_PX);

      isNarrowRef.current = narrow;
      setIsNarrowViewport((prev) => (prev === narrow ? prev : narrow));

      if (w > 0) {
        containerWidthRef.current = w;
        const headW = narrow ? MOBILE_HEAD_SIZE_PX : DESKTOP_HEAD_SIZE_PX;
        const maxX = Math.max(EDGE_MARGIN_PX, w - headW - EDGE_MARGIN_PX);
        if (xPosRef.current > maxX) {
          xPosRef.current = maxX;
          roamX.set(maxX);
        }
      }
      if (h > 0) {
        containerHeightRef.current = h;
        const maxOffset = Math.max(24, h / 2 - 14);
        if (Math.abs(baseYRef.current) > maxOffset) {
          baseYRef.current = Math.sign(baseYRef.current) * maxOffset;
          roamY.set(baseYRef.current);
        }
      }

      if (w > 0) {
        syncBubblePlacement(xPosRef.current, baseYRef.current, w);
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    if (bubbleRef.current) {
      observer.observe(bubbleRef.current);
    }
    return () => observer.disconnect();
  }, [shouldShow, roamX, roamY, bubbleShiftX, bubbleTailX]);

  // Re-clamp horizontal bubble offset whenever quote text or viewport mode changes
  useEffect(() => {
    if (!shouldShow || containerWidthRef.current <= 0) return;
    const rafId = window.requestAnimationFrame(() => {
      syncBubblePlacement(
        xPosRef.current,
        baseYRef.current,
        containerWidthRef.current
      );
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [shouldShow, activeLine, isNarrowViewport]);

  // Smooth 60fps physics loop: handles 2D fling inertia + 4-wall bounce & gentle autonomous patrol
  useEffect(() => {
    if (!shouldShow) return;

    if (prefersReducedMotion) {
      isFlingingRef.current = false;
      vxRef.current = 0;
      vyRef.current = 0;
      flingRotateZ.set(0);
      roamY.set(baseYRef.current);
      syncBubblePlacement(
        xPosRef.current,
        baseYRef.current,
        containerWidthRef.current
      );
      return;
    }

    let rafId = 0;
    let lastTs: number | null = null;

    const tick = (ts: number) => {
      if (isPausedRef.current || isDraggingRef.current) {
        lastTs = null;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      if (lastTs === null) {
        lastTs = ts;
      }
      const dtSec = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const width = containerWidthRef.current;
      const height = containerHeightRef.current;
      const isNarrow = isNarrowRef.current;
      const headW = isNarrow ? MOBILE_HEAD_SIZE_PX : DESKTOP_HEAD_SIZE_PX;
      const speedPx = isNarrow
        ? MOBILE_ROAM_SPEED_PX_PER_SEC
        : DESKTOP_ROAM_SPEED_PX_PER_SEC;
      const minX = EDGE_MARGIN_PX;
      const maxX = Math.max(minX, width - headW - EDGE_MARGIN_PX);
      const maxYOffset = Math.max(24, height / 2 - 14);

      if (isFlingingRef.current) {
        const damp = Math.exp(-FLING_FRICTION_PER_SEC * dtSec);
        let vx = vxRef.current * damp;
        let vy = vyRef.current * damp;

        let nextX = xPosRef.current + vx * dtSec;
        let nextY = baseYRef.current + vy * dtSec;

        if (nextX >= maxX) {
          nextX = maxX;
          if (vx > 20 && maxX > minX + 10) {
            vx = -Math.abs(vx) * WALL_RESTITUTION;
            dirRef.current = -1;
            onEdgeBonkRef.current('right', true);
          } else {
            vx = 0;
          }
        } else if (nextX <= minX) {
          nextX = minX;
          if (vx < -20 && maxX > minX + 10) {
            vx = Math.abs(vx) * WALL_RESTITUTION;
            dirRef.current = 1;
            onEdgeBonkRef.current('left', true);
          } else {
            vx = 0;
          }
        }

        if (nextY >= maxYOffset) {
          nextY = maxYOffset;
          if (vy > 20) {
            vy = -Math.abs(vy) * WALL_RESTITUTION;
            onEdgeBonkRef.current('bottom', true);
          } else {
            vy = 0;
          }
        } else if (nextY <= -maxYOffset) {
          nextY = -maxYOffset;
          if (vy < -20) {
            vy = Math.abs(vy) * WALL_RESTITUTION;
            onEdgeBonkRef.current('top', true);
          } else {
            vy = 0;
          }
        }

        vxRef.current = vx;
        vyRef.current = vy;
        xPosRef.current = nextX;
        baseYRef.current = nextY;
        roamX.set(nextX);
        roamY.set(nextY);
        flingRotateZ.set(Math.max(-22, Math.min(22, vx * 0.022)));
        syncBubblePlacement(nextX, nextY, width);

        if (Math.hypot(vx, vy) < FLING_SETTLE_SPEED_PX_PER_SEC) {
          if (Math.abs(vx) > 8) {
            dirRef.current = vx >= 0 ? 1 : -1;
          }
          isFlingingRef.current = false;
          vxRef.current = 0;
          vyRef.current = 0;
          roamEaseProgressRef.current = 0;
          bobPhaseRef.current = 0;
        }
      } else {
        roamEaseProgressRef.current = Math.min(
          1,
          roamEaseProgressRef.current + dtSec * 2.1
        );
        const easeAlpha = roamEaseProgressRef.current;

        let nextX =
          xPosRef.current + dirRef.current * speedPx * easeAlpha * dtSec;

        if (nextX >= maxX) {
          nextX = maxX;
          if (dirRef.current === 1 && maxX > minX + 10) {
            onEdgeBonkRef.current('right', false);
          }
          dirRef.current = -1;
        } else if (nextX <= minX) {
          nextX = minX;
          if (dirRef.current === -1 && maxX > minX + 10) {
            onEdgeBonkRef.current('left', false);
          }
          dirRef.current = 1;
        }

        xPosRef.current = nextX;
        roamX.set(nextX);

        bobPhaseRef.current += dtSec * 2.2;
        const bobOffset =
          Math.sin(bobPhaseRef.current) * (isNarrow ? 3.5 : 5) * easeAlpha;
        roamY.set(baseYRef.current + bobOffset);

        const curTilt = flingRotateZ.get();
        if (Math.abs(curTilt) > 0.1) {
          flingRotateZ.set(curTilt * Math.exp(-10 * dtSec));
        } else if (curTilt !== 0) {
          flingRotateZ.set(0);
        }

        syncBubblePlacement(nextX, baseYRef.current, width);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    shouldShow,
    prefersReducedMotion,
    roamX,
    roamY,
    flingRotateZ,
    bubbleShiftX,
    bubbleTailX,
  ]);

  // Global pointer listeners during active drag + velocity sampling for fling launch
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStartRef.current;
      if (!drag) return;

      const nowMs = performance.now();
      const samples = pointerSamplesRef.current;
      samples.push({ x: e.clientX, y: e.clientY, t: nowMs });
      while (samples.length > 2 && nowMs - samples[0].t > VELOCITY_WINDOW_MS) {
        samples.shift();
      }
      if (samples.length > 10) {
        samples.shift();
      }

      const dx = e.clientX - drag.clientX;
      const dy = e.clientY - drag.clientY;
      if (!didDragRef.current) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
        didDragRef.current = true;
        isDraggingRef.current = true;
        onDragStartCancelLongPressRef.current();
      }

      const width = containerWidthRef.current;
      const height = containerHeightRef.current;
      const isNarrow = isNarrowRef.current;
      const headW = isNarrow ? MOBILE_HEAD_SIZE_PX : DESKTOP_HEAD_SIZE_PX;
      const minX = EDGE_MARGIN_PX;
      const maxX = Math.max(minX, width - headW - EDGE_MARGIN_PX);
      const maxYOffset = Math.max(24, height / 2 - 14);

      const nextX = Math.max(minX, Math.min(maxX, drag.originX + dx));
      const nextY = Math.max(
        -maxYOffset,
        Math.min(maxYOffset, drag.originY + dy)
      );

      let hitSide: NaggerBonkSide | null = null;
      if (maxX > minX + 10) {
        if (nextX >= maxX - 0.5) hitSide = 'right';
        else if (nextX <= minX + 0.5) hitSide = 'left';
      }
      if (!hitSide) {
        if (nextY >= maxYOffset - 0.5) hitSide = 'bottom';
        else if (nextY <= -maxYOffset + 0.5) hitSide = 'top';
      }

      if (hitSide) {
        if (prevWasAtEdgeRef.current !== hitSide) {
          onEdgeBonkRef.current(hitSide, false);
          prevWasAtEdgeRef.current = hitSide;
        }
      } else {
        prevWasAtEdgeRef.current = null;
      }

      if (Math.abs(nextX - xPosRef.current) > 0.5) {
        dirRef.current = nextX >= xPosRef.current ? 1 : -1;
      }

      if (samples.length >= 2) {
        const prev = samples[samples.length - 2];
        const dt = Math.max(0.004, (nowMs - prev.t) / 1000);
        const instantVx = (e.clientX - prev.x) / dt;
        flingRotateZ.set(Math.max(-14, Math.min(14, instantVx * 0.012)));
      }

      xPosRef.current = nextX;
      baseYRef.current = nextY;
      roamX.set(nextX);
      roamY.set(nextY);
      syncBubblePlacement(nextX, nextY, width);
    };

    const handlePointerEnd = () => {
      if (!dragStartRef.current) return;
      const wasDrag = didDragRef.current;

      if (wasDrag) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 60);

        const nowMs = performance.now();
        const recent = pointerSamplesRef.current.filter(
          (s) => nowMs - s.t <= VELOCITY_WINDOW_MS
        );
        const newest = recent[recent.length - 1];
        const oldest = recent[0];

        if (
          !prefersReducedMotion &&
          recent.length >= 2 &&
          newest &&
          oldest &&
          nowMs - newest.t <= VELOCITY_STALE_RELEASE_MS
        ) {
          const dtSec = (newest.t - oldest.t) / 1000;
          if (dtSec >= 0.008) {
            const rawVx = (newest.x - oldest.x) / dtSec;
            const rawVy = (newest.y - oldest.y) / dtSec;
            const rawSpeed = Math.hypot(rawVx, rawVy);

            if (rawSpeed >= FLING_MIN_SPEED_PX_PER_SEC) {
              const maxSpeed = isNarrowRef.current
                ? MOBILE_MAX_FLING_SPEED_PX_PER_SEC
                : DESKTOP_MAX_FLING_SPEED_PX_PER_SEC;
              const scale = rawSpeed > maxSpeed ? maxSpeed / rawSpeed : 1;
              vxRef.current = rawVx * scale;
              vyRef.current = rawVy * scale;
              isFlingingRef.current = true;
              if (Math.abs(vxRef.current) > 25) {
                dirRef.current = vxRef.current >= 0 ? 1 : -1;
              }
            }
          }
        }
      }

      pointerSamplesRef.current = [];
      dragStartRef.current = null;
      isDraggingRef.current = false;
      didDragRef.current = false;
      prevWasAtEdgeRef.current = null;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [prefersReducedMotion, roamX, roamY, flingRotateZ, bubbleShiftX, bubbleTailX]);

  const handleRoamerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const currentRenderedY = roamY.get();
    baseYRef.current = currentRenderedY;
    isFlingingRef.current = false;
    vxRef.current = 0;
    vyRef.current = 0;
    pointerSamplesRef.current = [
      { x: e.clientX, y: e.clientY, t: performance.now() },
    ];

    didDragRef.current = false;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      originX: xPosRef.current,
      originY: currentRenderedY,
    };
  };

  const handleRoamerClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextClickRef.current = false;
    }
  };

  return {
    overlayRef,
    bubbleRef,
    isNarrowViewport,
    bubbleSide,
    mobileVerticalSide,
    roamX,
    roamY,
    flingRotateZ,
    bubbleShiftX,
    bubbleTailX,
    didDragRef,
    handleRoamerPointerDown,
    handleRoamerClickCapture,
  };
}
