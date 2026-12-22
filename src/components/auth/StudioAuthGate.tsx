import React, { useCallback, useEffect, useState } from 'react';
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

interface StudioAuthGateProps {
  children: React.ReactNode;
  onNavigateLegal: (kind: LegalRouteKind) => void;
}

export const StudioAuthGate: React.FC<StudioAuthGateProps> = ({
  children,
  onNavigateLegal,
}) => {
  const {
    authStatus,
    authErrorMessage,
    isPasswordRecoveryMode,
    isAuthenticated,
  } = useAuth();
  const { brand, logoSrc } = useChannelBrand();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [viewMode, setViewMode] = useState<StudioCameraViewMode>('ROOM');
  const [showMonitorPanel, setShowMonitorPanel] = useState(false);
  const [isLampOn, setIsLampOn] = useState(true);
  const [hoveredTarget, setHoveredTarget] = useState<StudioHoverTarget>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);

  useEffect(() => {
    void fetchPublicChannelBrand();
  }, [authStatus]);

  const requiresImmediatePanel =
    !webglAvailable ||
    isPasswordRecoveryMode ||
    authStatus === 'UNCONFIGURED' ||
    authStatus === 'TABLE_MISSING' ||
    Boolean(authErrorMessage);

  // Automatically zoom into the monitor when an urgent auth/recovery/setup state is active
  useEffect(() => {
    if (requiresImmediatePanel) {
      setViewMode('MONITOR');
    }
  }, [requiresImmediatePanel]);

  // Pace Monitor OS panel reveal cleanly with the 3D camera zoom-in
  useEffect(() => {
    if (viewMode !== 'MONITOR') {
      setShowMonitorPanel(false);
      return;
    }
    if (prefersReducedMotion || !webglAvailable || requiresImmediatePanel) {
      setShowMonitorPanel(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowMonitorPanel(true);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [viewMode, prefersReducedMotion, webglAvailable, requiresImmediatePanel]);

  // Esc key returns smoothly from Monitor OS back to the 3D studio room
  useEffect(() => {
    if (viewMode !== 'MONITOR' || requiresImmediatePanel) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewMode('ROOM');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, requiresImmediatePanel]);

  const handleSelectMonitor = useCallback(() => {
    setViewMode('MONITOR');
  }, []);

  const handleReturnToRoom = useCallback(() => {
    if (requiresImmediatePanel) return;
    setViewMode('ROOM');
  }, [requiresImmediatePanel]);

  const handleToggleLamp = useCallback(() => {
    setIsLampOn((prev) => !prev);
  }, []);

  const handleWebGlFallback = useCallback(() => {
    setWebglAvailable(false);
    setViewMode('MONITOR');
    setShowMonitorPanel(true);
  }, []);

  // Authenticated & Allowlisted -> Render CMS Workspace (unless in Password Recovery flow)
  if (isAuthenticated && !isPasswordRecoveryMode) {
    return <>{children}</>;
  }

  // Initial Session Verification
  if (authStatus === 'LOADING' && !isPasswordRecoveryMode) {
    return (
      <div className="min-h-dvh w-full bg-[#111626] text-slate-200 flex items-center justify-center p-4">
        <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#161d33] border border-white/10 text-xs font-semibold text-slate-200">
          <Loader2 className="w-4 h-4 animate-spin text-amber-400 shrink-0" />
          <span>กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-dvh w-full overflow-hidden bg-[#111626] text-slate-100">
      {/* 1. Full-Viewport 3D Studio Room Canvas (or Styled Nocturnal Studio Fallback) */}
      {webglAvailable ? (
        <StudioRoom3DCanvas
          viewMode={viewMode}
          isLampOn={isLampOn}
          channelName={brand.channelName}
          channelSubtitle={brand.channelSubtitle}
          logoSrc={logoSrc}
          reducedMotion={prefersReducedMotion}
          onSelectMonitor={handleSelectMonitor}
          onToggleLamp={handleToggleLamp}
          onHoverChange={setHoveredTarget}
          onWebGlFallback={handleWebGlFallback}
        />
      ) : (
        <div
          className="fixed inset-0 bg-gradient-to-br from-[#0f1424] via-[#181f38] to-[#231922]"
          aria-hidden="true"
        />
      )}

      {/* 2. Subtle Scrim When Zoomed into Monitor OS (ensures >= 4.5:1 readability) */}
      <AnimatePresence>
        {showMonitorPanel && (
          <motion.div
            key="monitor-focus-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={handleReturnToRoom}
            className="fixed inset-0 z-10 bg-[#080c17]/68"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* 3. Minimal Top-Left Brand Mark (Room Idle Mode Only — Unobstructed Center) */}
      <AnimatePresence>
        {viewMode === 'ROOM' && webglAvailable && (
          <motion.header
            key="room-top-brand"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="fixed top-[max(1rem,env(safe-area-inset-top))] left-4 right-4 sm:top-6 sm:left-6 sm:right-auto z-20 pointer-events-none flex items-center gap-2.5 min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0e1424]/90 border border-white/12 p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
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
            <span className="text-sm font-bold text-white tracking-tight truncate drop-shadow min-w-0">
              {brand.channelName}
            </span>
          </motion.header>
        )}
      </AnimatePresence>

      {/* 4. Compact Bottom Control Dock (Room Idle Mode — 1-Tap Mobile & Lamp Toggle) */}
      <AnimatePresence>
        {viewMode === 'ROOM' && webglAvailable && (
          <motion.div
            key="room-bottom-dock"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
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
      <AnimatePresence>
        {showMonitorPanel && (
          <motion.div
            key="monitor-os-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-20 overflow-y-auto flex flex-col items-center justify-center p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pointer-events-none"
          >
            <div className="w-full max-w-[440px] my-auto pointer-events-auto">
              <StudioMonitorLoginPanel
                brand={brand}
                logoSrc={logoSrc}
                canReturnToRoom={webglAvailable && !requiresImmediatePanel}
                onReturnToRoom={handleReturnToRoom}
                onNavigateLegal={onNavigateLegal}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
