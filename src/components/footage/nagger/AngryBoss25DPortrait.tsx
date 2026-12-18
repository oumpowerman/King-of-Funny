import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'motion/react';
import { type NaggerAngerLevel } from './naggerConfig';

export type NaggerBonkSide = 'left' | 'right' | 'top' | 'bottom';

export interface NaggerEdgeBonkEvent {
  count: number;
  side: NaggerBonkSide;
}

interface AngryBoss25DPortraitProps {
  src: string;
  level: NaggerAngerLevel;
  pokeCount: number;
  bonkEvent?: NaggerEdgeBonkEvent;
  enableParallax: boolean;
  isRealPhotoMode?: boolean;
  onPoke: () => void;
  onOpenCustomizer: () => void;
}

const SPRING_TILT = { stiffness: 230, damping: 20, mass: 0.55 };

// Focused strictly on head/face region so real/uploaded portraits omit neck & shoulders
const REAL_PHOTO_HEAD_ONLY_MASK: React.CSSProperties = {
  WebkitMaskImage:
    'radial-gradient(ellipse 41% 41% at 50% 41%, #000 62%, transparent 96%)',
  maskImage:
    'radial-gradient(ellipse 41% 41% at 50% 41%, #000 62%, transparent 96%)',
};

const BONK_LABELS = ['โป๊ก!', 'ปึ้ง!', 'โอ๊ย!'] as const;

export const AngryBoss25DPortrait: React.FC<AngryBoss25DPortraitProps> = ({
  src,
  level,
  pokeCount,
  bonkEvent,
  enableParallax,
  isRealPhotoMode = false,
  onPoke,
  onOpenCustomizer,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const stageRef = useRef<HTMLButtonElement | null>(null);
  const [shakeScope, animateShake] = useAnimate<HTMLDivElement>();
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const [activeBonk, setActiveBonk] = useState<NaggerEdgeBonkEvent | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, SPRING_TILT);
  const rotateY = useSpring(rawRotateY, SPRING_TILT);

  useEffect(() => {
    if (!enableParallax || prefersReducedMotion || typeof window === 'undefined') {
      rawRotateX.set(0);
      rawRotateY.set(0);
      return;
    }

    const handlePointerMove = (e: PointerEvent) => {
      const el = stageRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / 340));
      const dy = Math.max(-1, Math.min(1, (e.clientY - cy) / 340));
      rawRotateY.set(dx * 16);
      rawRotateX.set(-dy * 13);
    };

    const handleWindowBlur = () => {
      rawRotateX.set(0);
      rawRotateY.set(0);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [enableParallax, prefersReducedMotion, rawRotateX, rawRotateY]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  // Guaranteed one-shot rage shake on every click without remounting the portrait image
  useEffect(() => {
    if (pokeCount === 0 || prefersReducedMotion || !shakeScope.current) return;
    void animateShake(
      shakeScope.current,
      {
        rotateZ: [0, -10, 10, -7, 5, -2, 0],
        scale: [1, 1.12, 0.95, 1.06, 1],
      },
      { duration: 0.42, ease: [0.16, 1, 0.3, 1] }
    );
  }, [pokeCount, prefersReducedMotion, animateShake, shakeScope]);

  // Cartoon wall-squash & rebound + floating impact spark when bumping into edges
  const bonkCount = bonkEvent?.count ?? 0;
  const bonkSide = bonkEvent?.side ?? 'right';

  useEffect(() => {
    if (bonkCount === 0) return;

    setActiveBonk({ count: bonkCount, side: bonkSide });
    const clearTimer = window.setTimeout(() => {
      setActiveBonk((prev) =>
        prev?.count === bonkCount ? null : prev
      );
    }, 520);

    if (!prefersReducedMotion && shakeScope.current) {
      if (bonkSide === 'top' || bonkSide === 'bottom') {
        const yDir = bonkSide === 'bottom' ? 1 : -1;
        void animateShake(
          shakeScope.current,
          {
            scaleX: [1, 1.18, 0.92, 1.04, 1],
            scaleY: [1, 0.78, 1.12, 0.96, 1],
            rotateZ: [0, -7 * yDir, 6 * yDir, -2 * yDir, 0],
            y: [0, 5 * yDir, -6 * yDir, 0],
          },
          { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
        );
      } else {
        const tiltDir = bonkSide === 'right' ? 1 : -1;
        void animateShake(
          shakeScope.current,
          {
            scaleX: [1, 0.8, 1.12, 0.96, 1],
            scaleY: [1, 1.16, 0.92, 1.03, 1],
            rotateZ: [0, 12 * tiltDir, -8 * tiltDir, 3 * tiltDir, 0],
            x: [0, 5 * tiltDir, -6 * tiltDir, 0],
          },
          { duration: 0.34, ease: [0.16, 1, 0.3, 1] }
        );
      }
    }

    return () => window.clearTimeout(clearTimer);
  }, [bonkCount, bonkSide, prefersReducedMotion, animateShake, shakeScope]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const handleTouchStart = () => {
    clearLongPress();
    longPressFiredRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      onOpenCustomizer();
    }, 550);
  };

  const handleClick = () => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    onPoke();
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    clearLongPress();
    onOpenCustomizer();
  };

  const cutoutShadowStyle: React.CSSProperties = {
    filter:
      level === 3
        ? 'drop-shadow(0 10px 16px rgba(225, 29, 72, 0.36)) drop-shadow(0 4px 8px rgba(15, 23, 42, 0.18))'
        : 'drop-shadow(0 10px 14px rgba(15, 23, 42, 0.22)) drop-shadow(0 3px 6px rgba(249, 115, 22, 0.16))',
  };

  return (
    <div
      className="relative shrink-0 select-none"
      style={{ perspective: '720px' }}
    >
      <motion.button
        ref={stageRef}
        type="button"
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        onTouchStart={handleTouchStart}
        onTouchEnd={clearLongPress}
        onTouchMove={clearLongPress}
        onTouchCancel={clearLongPress}
        aria-label="ลากย้ายตำแหน่ง คลิกเพื่อสั่นโกรธเปลี่ยนคำบ่น หรือคลิกขวาตั้งค่ารูป"
        title="ลากย้ายได้ · คลิกเพื่อสั่น & เปลี่ยนคำบ่น · คลิกขวาตั้งค่ารูป"
        style={{
          rotateX: prefersReducedMotion ? 0 : rotateX,
          rotateY: prefersReducedMotion ? 0 : rotateY,
          transformStyle: 'preserve-3d',
        }}
        whileHover={prefersReducedMotion ? undefined : { scale: 1.07 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
        className="relative w-16 h-16 sm:w-[92px] sm:h-[92px] cursor-grab active:cursor-grabbing focus:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-500 rounded-full"
      >
        <div
          ref={shakeScope}
          className="relative w-full h-full"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Depth Layer 0 (Back): Subtle soft ambient glow behind head on high anger */}
          {level >= 2 && (
            <div
              aria-hidden="true"
              style={{ transform: 'translateZ(-14px)' }}
              className={`absolute inset-2 rounded-full blur-lg pointer-events-none ${
                level === 3 ? 'bg-rose-400/35' : 'bg-orange-300/30'
              }`}
            />
          )}

          {/* Depth Layer 1 (Mid): Frameless Head-Only 3D Cutout or Feathered Head Mask */}
          <div
            style={{
              transform: 'translateZ(0px)',
              ...cutoutShadowStyle,
            }}
            className="relative w-full h-full pointer-events-none"
          >
            <div
              style={isRealPhotoMode ? REAL_PHOTO_HEAD_ONLY_MASK : undefined}
              className="w-full h-full"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.img
                  key={src}
                  src={src}
                  alt="หัวตัวละครหน้าโกรธลอยเตือนเคลียร์งานค้าง"
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="async"
                  initial={
                    prefersReducedMotion ? false : { opacity: 0.5, scale: 1.05 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : { opacity: 0.3, scale: 0.96 }
                  }
                  transition={{ duration: 0.16 }}
                  className={`w-full h-full ${
                    isRealPhotoMode ? 'object-cover' : 'object-contain'
                  } ${
                    isRealPhotoMode && level === 3
                      ? 'contrast-110 saturate-125'
                      : ''
                  }`}
                />
              </AnimatePresence>
            </div>
          </div>

          {/* Depth Layer 2 (Front Floating 2.5D Comic Stickers) */}
          <div
            aria-hidden="true"
            style={{ transform: 'translateZ(26px)' }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Comic Anger Vein Mark (Level 2 & 3) */}
            {level >= 2 && (
              <motion.svg
                viewBox="0 0 32 32"
                className="w-4 h-4 sm:w-6 sm:h-6 absolute top-0.5 right-0.5 drop-shadow-xs"
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { scale: [1, 1.2, 0.95, 1.14, 1] }
                }
                transition={{
                  duration: level === 3 ? 0.85 : 1.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
              >
                <g
                  fill="none"
                  stroke="#e11d48"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M5 13 Q13 13 13 5" />
                  <path d="M27 13 Q19 13 19 5" />
                  <path d="M5 19 Q13 19 13 27" />
                  <path d="M27 19 Q19 19 19 27" />
                </g>
              </motion.svg>
            )}

            {/* Shock Exclamation Spark (Level 1) */}
            {level === 1 && (
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { y: [0, -3, 0], rotate: [-7, 7, -7] }
                }
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  ease: 'easeInOut',
                }}
                className="absolute top-0 right-0 px-1.5 py-0.5 rounded-lg bg-amber-500 text-white font-mono text-[10px] font-black shadow-xs border border-white/95"
              >
                ?!
              </motion.div>
            )}

            {/* Wall-Bonk Comic Impact Burst (4-wall aware) */}
            <AnimatePresence>
              {activeBonk && (
                <motion.div
                  key={activeBonk.count}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          scale: 0.4,
                          x:
                            activeBonk.side === 'right'
                              ? -4
                              : activeBonk.side === 'left'
                              ? 4
                              : 0,
                          y: activeBonk.side === 'top' ? 4 : -4,
                        }
                  }
                  animate={{
                    opacity: [0, 1, 1, 0],
                    scale: [0.5, 1.15, 1.05, 0.85],
                    x:
                      activeBonk.side === 'right'
                        ? 8
                        : activeBonk.side === 'left'
                        ? -8
                        : 0,
                    y: activeBonk.side === 'bottom' ? 10 : -11,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.46, ease: 'easeOut' }}
                  className={`absolute ${
                    activeBonk.side === 'top'
                      ? '-top-2 left-1/2 -translate-x-1/2'
                      : activeBonk.side === 'bottom'
                      ? '-bottom-2 left-1/2 -translate-x-1/2'
                      : activeBonk.side === 'right'
                      ? 'top-2 -right-2'
                      : 'top-2 -left-2'
                  } px-1.5 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black shadow-sm border border-white/90 whitespace-nowrap`}
                >
                  {BONK_LABELS[activeBonk.count % BONK_LABELS.length]}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Floating Steam Puffs on Level 3 */}
            {level === 3 && !prefersReducedMotion && (
              <>
                <motion.span
                  animate={{
                    x: [0, -10, -16],
                    y: [0, -6, -13],
                    opacity: [0, 0.9, 0],
                    scale: [0.55, 1, 1.25],
                  }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                  className="absolute top-[48%] left-0 w-3.5 h-3.5 rounded-full bg-white/95 border border-rose-200/80 shadow-2xs"
                />
                <motion.span
                  animate={{
                    x: [0, 10, 16],
                    y: [0, -6, -13],
                    opacity: [0, 0.9, 0],
                    scale: [0.55, 1, 1.25],
                  }}
                  transition={{
                    duration: 1.4,
                    delay: 0.45,
                    repeat: Infinity,
                    ease: 'easeOut',
                  }}
                  className="absolute top-[48%] right-0 w-3.5 h-3.5 rounded-full bg-white/95 border border-rose-200/80 shadow-2xs"
                />
              </>
            )}
          </div>
        </div>
      </motion.button>
    </div>
  );
};
