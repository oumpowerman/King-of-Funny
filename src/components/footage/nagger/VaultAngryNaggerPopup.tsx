import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Flame } from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import type { NaggerAvatarConfig } from '../../../types/tag.types';
import {
  getModalStackSnapshot,
  subscribeModalStack,
} from '../../ui/modalStack';
import {
  AngryBoss25DPortrait,
  type NaggerBonkSide,
  type NaggerEdgeBonkEvent,
} from './AngryBoss25DPortrait';
import { NaggerAvatarCustomizerModal } from './NaggerAvatarCustomizerModal';
import {
  buildCheekyNagLines,
  DEFAULT_NAGGER_CONFIG,
  NAGGER_COMPACT_MOOD_BADGES,
  NAGGER_MOOD_SPECS,
  resolveNaggerAngerLevel,
  resolveNaggerAvatarSrc,
  type NaggerBacklogItem,
} from './naggerConfig';
import { useNaggerBannerPhysics } from './useNaggerBannerPhysics';

interface VaultAngryNaggerPopupProps {
  duplicateClusterCount: number;
  missingDriveCount: number;
  stagingCount: number;
  missingPunchlineCount: number;
  isSuppressed?: boolean;
}

const EDGE_BONK_COOLDOWN_ROAM_MS = 650;
const EDGE_BONK_COOLDOWN_FLING_MS = 190;

const EDGE_BONK_QUOTES = [
  'โอ๊ย! ชนขอบแบนเนอร์แล้วนะ รีบเคลียร์ให้โล่งที!',
  'ปึ้ง! ขอบมันแคบ เคลียร์งานค้างให้จบไวๆ เลย!',
  'หัวโขกขอบแล้ว! งานยังไม่ลดอีกเรอะ?!',
] as const;

const COMPACT_EDGE_BONK_QUOTES = [
  'โอ๊ย! ชนขอบแล้ว รีบเคลียร์!',
  'ปึ้ง! ที่แคบนะ เคลียร์ไวๆ!',
  'หัวโขก! งานยังไม่ลดอีก?!',
] as const;

export const VaultAngryNaggerPopup: React.FC<VaultAngryNaggerPopupProps> = ({
  duplicateClusterCount,
  missingDriveCount,
  stagingCount,
  missingPunchlineCount,
  isSuppressed = false,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const { settings, updateSettings } = useCMS();
  const modalStack = useSyncExternalStore(
    subscribeModalStack,
    getModalStackSnapshot,
    getModalStackSnapshot
  );

  const bubbleLongPressRef = useRef<number | null>(null);
  const bubbleLongPressFiredRef = useRef<boolean>(false);
  const lastBonkAtRef = useRef<number>(0);
  const bonkCountRef = useRef<number>(0);

  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [pokeCount, setPokeCount] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const [isBoostedRage, setIsBoostedRage] = useState(false);
  const [bonkEvent, setBonkEvent] = useState<NaggerEdgeBonkEvent>({
    count: 0,
    side: 'right',
  });
  const [edgeBonkQuoteIdx, setEdgeBonkQuoteIdx] = useState<number | null>(null);

  const activeItems = useMemo<NaggerBacklogItem[]>(() => {
    const noop = () => {};
    const list: NaggerBacklogItem[] = [];
    if (stagingCount > 0) {
      list.push({
        key: 'STAGING',
        shortLabel: 'คลิปไร้หมวด',
        count: stagingCount,
        accentClass: '',
        onAction: noop,
      });
    }
    if (missingPunchlineCount > 0) {
      list.push({
        key: 'PUNCHLINE',
        shortLabel: 'ขาดคำสร้อย',
        count: missingPunchlineCount,
        accentClass: '',
        onAction: noop,
      });
    }
    if (missingDriveCount > 0) {
      list.push({
        key: 'DRIVE',
        shortLabel: 'ขาดลิงก์ Drive',
        count: missingDriveCount,
        accentClass: '',
        onAction: noop,
      });
    }
    if (duplicateClusterCount > 0) {
      list.push({
        key: 'DUPLICATE',
        shortLabel: 'กลุ่มคลิปซ้ำ',
        count: duplicateClusterCount,
        accentClass: '',
        onAction: noop,
      });
    }
    return list;
  }, [
    stagingCount,
    missingPunchlineCount,
    missingDriveCount,
    duplicateClusterCount,
  ]);

  const totalPendingItems = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.count, 0),
    [activeItems]
  );

  const baseLevel = resolveNaggerAngerLevel(
    activeItems.length,
    totalPendingItems
  );
  const displayLevel = isBoostedRage ? 3 : baseLevel;
  const moodSpec = NAGGER_MOOD_SPECS[displayLevel];

  const avatarConfig: NaggerAvatarConfig =
    settings.naggerAvatarConfig || DEFAULT_NAGGER_CONFIG;
  const avatarSrc = resolveNaggerAvatarSrc(avatarConfig, displayLevel);
  const isRealPhotoMode = avatarConfig.mode !== '3D_ANGRY';

  const hasBacklog = activeItems.length > 0;
  const shouldShow = hasBacklog && modalStack.length === 0 && !isSuppressed;

  const clearBubbleLongPress = () => {
    if (bubbleLongPressRef.current !== null) {
      window.clearTimeout(bubbleLongPressRef.current);
      bubbleLongPressRef.current = null;
    }
  };

  const handleEdgeBonk = (side: NaggerBonkSide, isFastFling: boolean) => {
    const now = Date.now();
    const cooldownMs = isFastFling
      ? EDGE_BONK_COOLDOWN_FLING_MS
      : EDGE_BONK_COOLDOWN_ROAM_MS;
    if (now - lastBonkAtRef.current < cooldownMs) return;
    lastBonkAtRef.current = now;

    bonkCountRef.current += 1;
    const nextCount = bonkCountRef.current;
    setBonkEvent({ count: nextCount, side });
    setEdgeBonkQuoteIdx(nextCount);
    setIsBoostedRage(true);
  };

  // Initial line string for physics hook (safe fallback before hook returns viewport flag)
  const previewNagLines = useMemo(
    () =>
      buildCheekyNagLines(
        baseLevel,
        activeItems,
        avatarConfig.customAngryLine
      ),
    [baseLevel, activeItems, avatarConfig.customAngryLine]
  );

  const {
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
  } = useNaggerBannerPhysics({
    shouldShow,
    isPaused: isCustomizerOpen || prefersReducedMotion,
    prefersReducedMotion,
    activeLine:
      edgeBonkQuoteIdx !== null
        ? String(edgeBonkQuoteIdx)
        : previewNagLines[lineIndex % previewNagLines.length] || '',
    onEdgeBonk: handleEdgeBonk,
    onDragStartCancelLongPress: clearBubbleLongPress,
  });

  const badgeLabel = isNarrowViewport
    ? NAGGER_COMPACT_MOOD_BADGES[displayLevel]
    : moodSpec.badgeText;

  const nagLines = useMemo(
    () =>
      buildCheekyNagLines(
        baseLevel,
        activeItems,
        avatarConfig.customAngryLine,
        { compact: isNarrowViewport }
      ),
    [baseLevel, activeItems, avatarConfig.customAngryLine, isNarrowViewport]
  );

  const activeBonkQuote =
    edgeBonkQuoteIdx !== null
      ? (isNarrowViewport ? COMPACT_EDGE_BONK_QUOTES : EDGE_BONK_QUOTES)[
          edgeBonkQuoteIdx % EDGE_BONK_QUOTES.length
        ]
      : null;

  const activeLine =
    activeBonkQuote || nagLines[lineIndex % nagLines.length] || nagLines[0];

  useEffect(() => {
    return () => clearBubbleLongPress();
  }, []);

  // Auto-cycle cheeky nag lines subtly every 8.5s
  useEffect(() => {
    if (!shouldShow) return;
    const intervalId = window.setInterval(() => {
      setLineIndex((prev) => prev + 1);
    }, 8500);
    return () => window.clearInterval(intervalId);
  }, [shouldShow]);

  // Brief Level-3 fury expression surge when clicked or bonked
  useEffect(() => {
    if (!isBoostedRage) return;
    const timer = window.setTimeout(() => setIsBoostedRage(false), 1800);
    return () => window.clearTimeout(timer);
  }, [isBoostedRage]);

  // Clear temporary edge-bonk exclamation quote after 2.2s
  useEffect(() => {
    if (edgeBonkQuoteIdx === null) return;
    const timer = window.setTimeout(() => setEdgeBonkQuoteIdx(null), 2200);
    return () => window.clearTimeout(timer);
  }, [edgeBonkQuoteIdx]);

  const handlePoke = () => {
    setEdgeBonkQuoteIdx(null);
    setPokeCount((c) => c + 1);
    setLineIndex((i) => i + 1);
    setIsBoostedRage(true);
  };

  const handleBubbleTouchStart = () => {
    clearBubbleLongPress();
    bubbleLongPressFiredRef.current = false;
    bubbleLongPressRef.current = window.setTimeout(() => {
      if (didDragRef.current) return;
      bubbleLongPressFiredRef.current = true;
      setIsCustomizerOpen(true);
    }, 550);
  };

  const handleBubbleClick = () => {
    if (bubbleLongPressFiredRef.current) {
      bubbleLongPressFiredRef.current = false;
      return;
    }
    handlePoke();
  };

  const handleBubbleContextMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    clearBubbleLongPress();
    setIsCustomizerOpen(true);
  };

  const handleSaveAvatarConfig = (nextConfig: NaggerAvatarConfig) => {
    updateSettings({ naggerAvatarConfig: nextConfig });
  };

  const bubblePlacementClass = isNarrowViewport
    ? mobileVerticalSide === 'top'
      ? 'left-0 bottom-full mb-1.5'
      : 'left-0 top-full mt-1.5'
    : bubbleSide === 'right'
    ? 'top-1/2 -translate-y-1/2 left-full ml-1.5'
    : 'top-1/2 -translate-y-1/2 right-full mr-1.5';

  return (
    <>
      <AnimatePresence>
        {shouldShow && (
          <div
            ref={overlayRef}
            aria-label="หัวตัวละคร 2.5D ลอยกวนเตือนเคลียร์แบนเนอร์"
            className="absolute inset-0 pointer-events-none z-20 flex items-center overflow-visible"
          >
            <motion.div
              key="nagger-banner-roamer"
              style={{ x: roamX, y: roamY }}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.84 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.84 }
              }
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              onPointerDown={handleRoamerPointerDown}
              onClickCapture={handleRoamerClickCapture}
              className="relative pointer-events-auto flex items-center touch-none select-none cursor-grab active:cursor-grabbing"
            >
              {/* Frameless Head-Only 2.5D Cutout (Drag/Fling to slide & bounce, Click to shake/talk, Right-click to customize) */}
              <motion.div
                style={{ rotateZ: prefersReducedMotion ? 0 : flingRotateZ }}
                className="shrink-0"
              >
                <AngryBoss25DPortrait
                  src={avatarSrc}
                  level={displayLevel}
                  pokeCount={pokeCount}
                  bonkEvent={bonkEvent}
                  enableParallax={modalStack.length === 0}
                  isRealPhotoMode={isRealPhotoMode}
                  onPoke={handlePoke}
                  onOpenCustomizer={() => setIsCustomizerOpen(true)}
                />
              </motion.div>

              {/* Edge-Clamped Floating Speech Bubble (Vertical stack on mobile, Side-by-side on desktop) */}
              <motion.div
                style={{ x: isNarrowViewport ? bubbleShiftX : 0 }}
                className={`absolute z-10 pointer-events-auto ${bubblePlacementClass}`}
              >
                <motion.button
                  ref={bubbleRef}
                  type="button"
                  onClick={handleBubbleClick}
                  onContextMenu={handleBubbleContextMenu}
                  onTouchStart={handleBubbleTouchStart}
                  onTouchEnd={clearBubbleLongPress}
                  onTouchMove={clearBubbleLongPress}
                  onTouchCancel={clearBubbleLongPress}
                  aria-label="ลากเหวี่ยงย้ายตัวละคร คลิกเปลี่ยนคำบ่น หรือคลิกขวาตั้งค่ารูป"
                  title="ลากเหวี่ยงได้ · คลิกเปลี่ยนคำบ่น · คลิกขวาตั้งค่ารูป"
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, scale: 0.92 }
                  }
                  animate={{ opacity: 1, scale: 1 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                  className="relative w-max max-w-[186px] sm:max-w-[230px] min-h-[44px] text-left bg-white/95 backdrop-blur-md border border-rose-200/95 rounded-xl sm:rounded-2xl px-2.5 py-1.5 shadow-[0_8px_22px_-8px_rgba(225,29,72,0.28)] cursor-grab active:cursor-grabbing focus:outline-hidden focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  {/* Speech tail pointing cleanly to head */}
                  {isNarrowViewport ? (
                    <motion.span
                      aria-hidden="true"
                      style={{ left: bubbleTailX }}
                      className={`absolute w-2.5 h-2.5 bg-white/95 border-rose-200/95 rotate-45 ${
                        mobileVerticalSide === 'top'
                          ? '-bottom-[5px] border-r border-b'
                          : '-top-[5px] border-l border-t'
                      }`}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white/95 border-rose-200/95 rotate-45 ${
                        bubbleSide === 'right'
                          ? '-left-[5px] border-l border-b'
                          : '-right-[5px] border-r border-t'
                      }`}
                    />
                  )}

                  <div className="relative flex items-center gap-1 text-[10px] font-extrabold text-rose-700 mb-0.5">
                    <Flame className="w-3 h-3 text-rose-600 shrink-0" />
                    <span className="truncate">{badgeLabel}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono tabular-nums shrink-0 text-rose-600">
                      {totalPendingItems.toLocaleString()}
                    </span>
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={activeLine}
                      initial={
                        prefersReducedMotion ? false : { opacity: 0, y: 3 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, y: -3 }
                      }
                      transition={{ duration: 0.15 }}
                      className="relative text-[11px] sm:text-xs font-bold text-slate-800 leading-snug line-clamp-2"
                    >
                      &ldquo;{activeLine}&rdquo;
                    </motion.p>
                  </AnimatePresence>
                </motion.button>
              </motion.div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <NaggerAvatarCustomizerModal
        isOpen={isCustomizerOpen}
        onClose={() => setIsCustomizerOpen(false)}
        config={avatarConfig}
        onSave={handleSaveAvatarConfig}
      />
    </>
  );
};
