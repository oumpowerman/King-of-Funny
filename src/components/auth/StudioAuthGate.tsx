import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Lightbulb, LightbulbOff, Loader2, Monitor } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { LegalRouteKind } from '../../constants/legalDocuments';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import { fetchPublicChannelBrand } from '../../services/publicChannelBrandService';
import {
  StudioCameraViewMode,
  StudioHoverTarget,
  StudioRoom3DCanvas,
} from './studio3d/StudioRoom3DCanvas';
import { StudioMonitorLoginPanel } from './StudioMonitorLoginPanel';
import { SeasonalSlot } from '../seasonal/SeasonalSlot';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';

interface StudioAuthGateProps {
  children: React.ReactNode;
  onNavigateLegal: (kind: LegalRouteKind) => void;
}

type LogoutStage = 'IDLE' | 'PREWARMING' | 'SHRINKING_OUT';

interface MonitorModalMotionContext {
  enteringStudio: boolean;
  reduced: boolean;
}

const SEAMLESS_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MONITOR_MODAL_VARIANTS = {
  hidden: (ctx: MonitorModalMotionContext) =>
    ctx.reduced
      ? { opacity: 0, scale: 1, y: 0 }
      : { opacity: 0, scale: 0.72, y: 18 },
  visible: (ctx: MonitorModalMotionContext) => ({
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      duration: ctx.reduced ? 0.16 : 0.42,
      ease: SEAMLESS_EASE,
    },
  }),
  exit: (ctx: MonitorModalMotionContext) => {
    if (ctx.reduced) {
      return {
        opacity: 0,
        scale: 1,
        y: 0,
        transition: { duration: 0.16, ease: SEAMLESS_EASE },
      };
    }
    if (ctx.enteringStudio) {
      return {
        opacity: 0,
        scale: 1.06,
        y: 0,
        transition: { duration: 0.22, ease: SEAMLESS_EASE },
      };
    }
    return {
      opacity: 0,
      scale: 0.72,
      y: 14,
      transition: { duration: 0.3, ease: SEAMLESS_EASE },
    };
  },
};

export const StudioAuthGate: React.FC<StudioAuthGateProps> = ({
  children,
  onNavigateLegal,
}) => {
  const {
    authStatus,
    authErrorMessage,
    isPasswordRecoveryMode,
    isAuthenticated,
    isLoggingOut,
  } = useAuth();
  const { brand, logoSrc } = useChannelBrand();
  const { effectiveFestival } = useSeasonalTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [viewMode, setViewMode] = useState<StudioCameraViewMode>('ROOM');
  const [showMonitorPanel, setShowMonitorPanel] = useState(false);
  const [isLampOn, setIsLampOn] = useState(true);
  const [hoveredTarget, setHoveredTarget] = useState<StudioHoverTarget>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);

  // Seamless Single-Shot Portal States (no splash cut, no black screen, no sound)
  const [isLoginPortalActive, setIsLoginPortalActive] = useState(false);
  const [logoutStage, setLogoutStage] = useState<LogoutStage>('IDLE');
  const [isRoomFrameReady, setIsRoomFrameReady] = useState(false);

  // Track interactive login screen so cold page reload enters CMS instantly with zero delay
  const sawInteractiveLoginRef = useRef(false);
  const prevAuthenticatedRef = useRef(isAuthenticated);
  const timersRef = useRef<number[]>([]);

  // Synchronously detect exact Login / Logout transition frames to prevent any 1-frame flash
  const isLoginStartFrame =
    !prevAuthenticatedRef.current &&
    isAuthenticated &&
    !isPasswordRecoveryMode &&
    sawInteractiveLoginRef.current;
  const isLogoutStartFrame = prevAuthenticatedRef.current && !isAuthenticated;

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    void fetchPublicChannelBrand();
  }, [authStatus]);

  useEffect(() => {
    if (
      authStatus === 'UNAUTHENTICATED' ||
      authStatus === 'DENIED' ||
      authStatus === 'TABLE_MISSING' ||
      authStatus === 'UNCONFIGURED'
    ) {
      sawInteractiveLoginRef.current = true;
    }
  }, [authStatus]);

  // Pre-warm the 3D Studio Room silently behind the visible CMS workspace the instant Logout begins
  useEffect(() => {
    if (!isLoggingOut || !isAuthenticated || prefersReducedMotion || !webglAvailable) {
      return;
    }
    clearTimers();
    setIsRoomFrameReady(false);
    setLogoutStage('PREWARMING');
    setViewMode('ENTER_STUDIO');
  }, [isLoggingOut, isAuthenticated, prefersReducedMotion, webglAvailable, clearTimers]);

  // Orchestrate Single-Shot Login Portal Expansion & Mirror-Image Logout Shrink-Into-Monitor
  useEffect(() => {
    const wasAuthenticated = prevAuthenticatedRef.current;
    prevAuthenticatedRef.current = isAuthenticated;

    // Case A: Interactive Sign-In -> 3D monitor expands directly into live CMS workspace
    if (!wasAuthenticated && isAuthenticated && !isPasswordRecoveryMode) {
      if (!sawInteractiveLoginRef.current) {
        return;
      }
      clearTimers();
      setLogoutStage('IDLE');
      setShowMonitorPanel(false);
      setHoveredTarget(null);
      setIsLoginPortalActive(true);
      setViewMode('ENTER_STUDIO');

      const totalMs = prefersReducedMotion ? 220 : 680;
      schedule(() => {
        setIsLoginPortalActive(false);
      }, totalMs);
      return;
    }

    // Case B: Interactive Sign-Out -> Keep live workspace on top until 3D frame 1 is painted (ZERO black screen!)
    if (wasAuthenticated && !isAuthenticated) {
      clearTimers();
      setIsLoginPortalActive(false);
      setShowMonitorPanel(false);
      setHoveredTarget(null);

      if (prefersReducedMotion || !webglAvailable) {
        setLogoutStage('IDLE');
        setViewMode('ROOM');
        return;
      }

      if (isRoomFrameReady) {
        // 3D canvas already finished warming behind the workspace during signOut()!
        setLogoutStage('SHRINKING_OUT');
        setViewMode('ROOM');
        schedule(() => {
          setLogoutStage('IDLE');
        }, 520);
      } else {
        // Hold live workspace visible on top while 3D canvas finishes painting frame 1
        setLogoutStage('PREWARMING');
        setViewMode('ENTER_STUDIO');
        schedule(() => {
          setLogoutStage((curr) => {
            if (curr !== 'PREWARMING') return curr;
            setViewMode('ROOM');
            return 'SHRINKING_OUT';
          });
        }, 500);
        schedule(() => {
          setLogoutStage('IDLE');
        }, 1020);
      }
    }
  }, [
    isAuthenticated,
    isPasswordRecoveryMode,
    isRoomFrameReady,
    prefersReducedMotion,
    webglAvailable,
    clearTimers,
    schedule,
  ]);

  // Fired right after StudioRoom3DCanvas paints frame 1 — triggers the shrink-out smoothly if signed out!
  const handleFirstFrameRendered = useCallback(() => {
    setIsRoomFrameReady(true);
    setLogoutStage((curr) => {
      if (curr !== 'PREWARMING') return curr;
      // Only start shrinking out once signOut has completed (isAuthenticated === false)
      if (prevAuthenticatedRef.current) return curr;
      clearTimers();
      setViewMode('ROOM');
      schedule(() => {
        setLogoutStage('IDLE');
      }, 520);
      return 'SHRINKING_OUT';
    });
  }, [clearTimers, schedule]);

  // If sign-out finishes while already in PREWARMING and frame just became ready
  useEffect(() => {
    if (!isAuthenticated && logoutStage === 'PREWARMING' && isRoomFrameReady) {
      clearTimers();
      setLogoutStage('SHRINKING_OUT');
      setViewMode('ROOM');
      schedule(() => {
        setLogoutStage('IDLE');
      }, 520);
    }
  }, [isAuthenticated, logoutStage, isRoomFrameReady, clearTimers, schedule]);

  const isLoginDissolving = isLoginPortalActive || isLoginStartFrame;
  const activeLogoutStage: LogoutStage =
    isLogoutStartFrame && !prefersReducedMotion && webglAvailable
      ? isRoomFrameReady
        ? 'SHRINKING_OUT'
        : 'PREWARMING'
      : isLoggingOut && isAuthenticated && !prefersReducedMotion && webglAvailable
      ? 'PREWARMING'
      : logoutStage;

  const requiresImmediatePanel =
    !webglAvailable ||
    isPasswordRecoveryMode ||
    authStatus === 'UNCONFIGURED' ||
    authStatus === 'TABLE_MISSING' ||
    Boolean(authErrorMessage);

  useEffect(() => {
    if (requiresImmediatePanel && !isLoginDissolving && activeLogoutStage === 'IDLE') {
      setViewMode('MONITOR');
    }
  }, [requiresImmediatePanel, isLoginDissolving, activeLogoutStage]);

  useEffect(() => {
    if (viewMode !== 'MONITOR' || isLoginDissolving || activeLogoutStage !== 'IDLE') {
      setShowMonitorPanel(false);
      return;
    }
    if (prefersReducedMotion || !webglAvailable || requiresImmediatePanel) {
      setShowMonitorPanel(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowMonitorPanel(true);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [
    viewMode,
    isLoginDissolving,
    activeLogoutStage,
    prefersReducedMotion,
    webglAvailable,
    requiresImmediatePanel,
  ]);

  useEffect(() => {
    if (viewMode !== 'MONITOR' || requiresImmediatePanel || isLoginDissolving) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowMonitorPanel(false);
        setViewMode('ROOM');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, requiresImmediatePanel, isLoginDissolving]);

  const handleSelectMonitor = useCallback(() => {
    if (isLoginDissolving || activeLogoutStage !== 'IDLE') return;
    setViewMode('MONITOR');
  }, [isLoginDissolving, activeLogoutStage]);

  const handleReturnToRoom = useCallback(() => {
    if (requiresImmediatePanel || isLoginDissolving) return;
    setShowMonitorPanel(false);
    setViewMode('ROOM');
  }, [requiresImmediatePanel, isLoginDissolving]);

  const handleToggleLamp = useCallback(() => {
    setIsLampOn((prev) => !prev);
  }, []);

  const handleWebGlFallback = useCallback(() => {
    setWebglAvailable(false);
    setLogoutStage('IDLE');
    setViewMode('MONITOR');
    setShowMonitorPanel(true);
  }, []);

  // Initial Session Verification (only on cold boot before any room or workspace shows)
  if (
    authStatus === 'LOADING' &&
    !isPasswordRecoveryMode &&
    !isLoginDissolving &&
    activeLogoutStage === 'IDLE'
  ) {
    return (
      <div className="min-h-dvh w-full bg-[#0b1020] text-slate-200 flex items-center justify-center p-4">
        <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#141b30] border border-white/10 text-xs font-semibold text-slate-200">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
          <span>กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</span>
        </div>
      </div>
    );
  }

  const isLogoutTransitioning = activeLogoutStage !== 'IDLE';
  const isLogoutShrinking = activeLogoutStage === 'SHRINKING_OUT';
  const showWorkspace =
    (isAuthenticated && !isPasswordRecoveryMode) || isLogoutTransitioning;
  const showStudioPortalLayer =
    !isAuthenticated ||
    isPasswordRecoveryMode ||
    isLoginDissolving ||
    isLogoutTransitioning;

  const effectiveViewMode: StudioCameraViewMode = isLoginDissolving
    ? 'ENTER_STUDIO'
    : activeLogoutStage === 'PREWARMING'
    ? 'ENTER_STUDIO'
    : viewMode;

  const effectiveInitialMode: StudioCameraViewMode =
    activeLogoutStage === 'PREWARMING' ? 'ENTER_STUDIO' : effectiveViewMode;

  const showRoomHud =
    effectiveViewMode === 'ROOM' &&
    webglAvailable &&
    !isLoginDissolving &&
    activeLogoutStage === 'IDLE';

  const showMonitorScrim =
    (effectiveViewMode === 'MONITOR' || showMonitorPanel) &&
    !isLoginDissolving &&
    activeLogoutStage === 'IDLE';

  const monitorModalMotion: MonitorModalMotionContext = {
    enteringStudio: isLoginDissolving,
    reduced: prefersReducedMotion,
  };

  return (
    <div className="relative min-h-dvh w-full">
      {/* A. Live CMS Workspace
          - On Login: rises cleanly underneath the expanding 3D monitor.
          - On Logout: stays visible on top (z-40) while 3D room pre-warms behind it,
            then shrinks smoothly directly BACK INTO the glowing 3D monitor (zero black screen!). */}
      {showWorkspace && (
        <motion.div
          key="studio-workspace-root"
          initial={
            isLoginDissolving && !prefersReducedMotion
              ? { opacity: 0.15, scale: 0.94 }
              : false
          }
          animate={
            isLogoutShrinking
              ? prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.86 }
              : { opacity: 1, scale: 1 }
          }
          transition={
            isLogoutShrinking
              ? {
                  duration: prefersReducedMotion ? 0.18 : 0.48,
                  ease: SEAMLESS_EASE,
                }
              : {
                  duration: prefersReducedMotion ? 0.18 : 0.54,
                  delay: isLoginDissolving && !prefersReducedMotion ? 0.12 : 0,
                  ease: SEAMLESS_EASE,
                }
          }
          className={
            isLogoutTransitioning
              ? 'relative z-40 pointer-events-none'
              : 'relative z-10'
          }
        >
          {children}
        </motion.div>
      )}

      {/* B. Continuous 3D Studio Portal Layer
          - On Login: stays on top (z-40) expanding directly into the live workspace.
          - On Logout: mounts quietly underneath (z-10) during signOut(), then pulls back to ROOM! */}
      {showStudioPortalLayer && (
        <motion.div
          key="studio-3d-portal-layer"
          initial={false}
          animate={
            isLoginDissolving
              ? prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 1.14 }
              : { opacity: 1, scale: 1 }
          }
          transition={
            isLoginDissolving
              ? {
                  duration: prefersReducedMotion ? 0.18 : 0.52,
                  delay: prefersReducedMotion ? 0 : 0.14,
                  ease: SEAMLESS_EASE,
                }
              : { duration: 0 }
          }
          className={`fixed inset-0 overflow-hidden bg-[#0b1020] text-slate-100 ${
            isLoginDissolving
              ? 'z-40 pointer-events-none'
              : isLogoutTransitioning
              ? 'z-10 pointer-events-none'
              : 'z-20'
          }`}
        >
          {/* 1. Full-Viewport 3D Studio Room Canvas */}
          {webglAvailable ? (
            <StudioRoom3DCanvas
              viewMode={effectiveViewMode}
              initialViewMode={effectiveInitialMode}
              isLampOn={isLampOn}
              isChristmasMode={effectiveFestival === 'CHRISTMAS'}
              isNewYearMode={effectiveFestival === 'NEW_YEAR'}
              channelName={brand.channelName}
              channelSubtitle={brand.channelSubtitle}
              logoSrc={logoSrc}
              reducedMotion={prefersReducedMotion}
              onSelectMonitor={handleSelectMonitor}
              onToggleLamp={handleToggleLamp}
              onHoverChange={setHoveredTarget}
              onFirstFrameRendered={handleFirstFrameRendered}
              onWebGlFallback={handleWebGlFallback}
            />
          ) : (
            <div
              className="fixed inset-0 bg-gradient-to-br from-[#0b1020] via-[#151c33] to-[#1f1720]"
              aria-hidden="true"
            />
          )}

          {/* 1.5 Non-intrusive Seasonal Ambient Glow over Studio Room Edge (Zero 3D loop cost) */}
          {showRoomHud && <SeasonalSlot slot="login-ambient-glow" />}

          {/* 2. Subtle Scrim When Zoomed into Monitor OS */}
          <AnimatePresence>
            {showMonitorScrim && (
              <motion.div
                key="monitor-focus-scrim"
                initial={{ opacity: 0 }}
                animate={{
                  opacity: 1,
                  transition: {
                    duration: prefersReducedMotion ? 0.16 : 0.34,
                    ease: SEAMLESS_EASE,
                  },
                }}
                exit={{
                  opacity: 0,
                  transition: {
                    duration: prefersReducedMotion ? 0.14 : 0.28,
                    ease: SEAMLESS_EASE,
                  },
                }}
                onClick={handleReturnToRoom}
                className="fixed inset-0 z-10 bg-[#080c17]/68"
                aria-hidden="true"
              />
            )}
          </AnimatePresence>

          {/* 3. Minimal Top-Left Brand Mark */}
          <AnimatePresence>
            {showRoomHud && (
              <motion.header
                key="room-top-brand"
                initial={{ opacity: 0, y: -8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: {
                    duration: prefersReducedMotion ? 0.14 : 0.28,
                    delay: prefersReducedMotion ? 0 : 0.12,
                    ease: SEAMLESS_EASE,
                  },
                }}
                exit={{
                  opacity: 0,
                  y: -8,
                  transition: { duration: 0.18, ease: SEAMLESS_EASE },
                }}
                className="fixed top-[max(1rem,env(safe-area-inset-top))] left-4 right-4 sm:top-6 sm:left-6 sm:right-auto z-20 pointer-events-none flex items-center gap-2.5 min-w-0"
              >
                <div className="relative w-9 h-9 rounded-xl bg-[#0e1424]/90 border border-white/12 p-1.5 flex items-center justify-center shrink-0 overflow-visible">
                  <div className="w-full h-full overflow-hidden rounded-md flex items-center justify-center">
                    <img
                      src={logoSrc}
                      alt={brand.channelName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-md"
                      onError={(e) => {
                        e.currentTarget.src = '/logo.png';
                      }}
                    />
                  </div>
                  <SeasonalSlot slot="login-brand-charm" />
                </div>
                <span className="text-sm font-bold text-white tracking-tight truncate drop-shadow min-w-0">
                  {brand.channelName}
                </span>
              </motion.header>
            )}
          </AnimatePresence>

          {/* 4. Compact Bottom Control Dock */}
          <AnimatePresence>
            {showRoomHud && (
              <motion.div
                key="room-bottom-dock"
                initial={{ opacity: 0, y: 12 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: {
                    duration: prefersReducedMotion ? 0.14 : 0.3,
                    delay: prefersReducedMotion ? 0 : 0.14,
                    ease: SEAMLESS_EASE,
                  },
                }}
                exit={{
                  opacity: 0,
                  y: 12,
                  transition: { duration: 0.18, ease: SEAMLESS_EASE },
                }}
                className="fixed bottom-0 inset-x-0 z-20 flex flex-col items-center gap-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-6 pointer-events-none"
              >
                <div className="pointer-events-auto inline-flex items-center gap-2 p-1.5 rounded-2xl bg-[#0e1424]/92 border border-white/14 shadow-xl shadow-black/50">
                  <button
                    type="button"
                    onClick={handleToggleLamp}
                    aria-label={isLampOn ? 'ปิดไฟโคมโต๊ะ' : 'เปิดไฟโคมโต๊ะ'}
                    title={isLampOn ? 'ปิดไฟโคมโต๊ะ' : 'เปิดไฟโคมโต๊ะ'}
                    className={`h-10 w-10 rounded-xl flex items-center justify-center border cursor-pointer shrink-0 ${
                      isLampOn
                        ? 'bg-amber-500/18 border-amber-400/40 text-amber-300 hover:bg-amber-500/28'
                        : 'bg-white/6 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {isLampOn ? (
                      <Lightbulb className="w-4 h-4" />
                    ) : (
                      <LightbulbOff className="w-4 h-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSelectMonitor}
                    className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Monitor className="w-4 h-4 shrink-0" />
                    <span>
                      {hoveredTarget === 'MONITOR'
                        ? 'คลิกที่จอคอมได้เลย'
                        : hoveredTarget === 'LAMP'
                        ? 'คลิกเพื่อเปิด/ปิดโคมไฟ'
                        : 'เข้าสู่ระบบ'}
                    </span>
                  </button>
                </div>

                <div className="pointer-events-auto flex items-center justify-center gap-2 text-xs text-slate-300/75">
                  <button
                    type="button"
                    onClick={() => onNavigateLegal('privacy')}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    นโยบายความเป็นส่วนตัว
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onNavigateLegal('terms')}
                    className="hover:text-white hover:underline cursor-pointer"
                  >
                    ข้อกำหนดการใช้งาน
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 5. Zoomed-In Studio Monitor OS Login Panel */}
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget && showMonitorPanel && !isLoginDissolving) {
                handleReturnToRoom();
              }
            }}
            className={`fixed inset-0 z-20 overflow-y-auto flex flex-col items-center justify-center p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${
              showMonitorPanel && !isLoginDissolving
                ? 'pointer-events-auto'
                : 'pointer-events-none'
            }`}
          >
            <AnimatePresence custom={monitorModalMotion}>
              {showMonitorPanel && !isLoginDissolving && (
                <motion.div
                  key="monitor-os-card"
                  custom={monitorModalMotion}
                  variants={MONITOR_MODAL_VARIANTS}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="w-full max-w-[440px] my-auto origin-center pointer-events-auto"
                >
                  <StudioMonitorLoginPanel
                    brand={brand}
                    logoSrc={logoSrc}
                    canReturnToRoom={webglAvailable && !requiresImmediatePanel}
                    onReturnToRoom={handleReturnToRoom}
                    onNavigateLegal={onNavigateLegal}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </div>
  );
};
