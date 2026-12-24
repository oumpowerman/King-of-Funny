import React, { Suspense, lazy } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { useWorkspaceTheme } from '../../context/WorkspaceThemeContext';
import { SeasonalSlotName } from '../../types/seasonalTheme.types';
import { DashboardSeasonalBanner } from './DashboardSeasonalBanner';
import { SeasonalAmbientCanvas } from './SeasonalAmbientCanvas';
import { SeasonalBrandCharm } from './SeasonalBrandCharm';
import { SeasonalSlotBoundary } from './SeasonalSlotBoundary';

const ChristmasMini3DCanvas = lazy(() =>
  import('./christmas3d/ChristmasMini3DCanvas').then((m) => ({
    default: m.ChristmasMini3DCanvas,
  }))
);

const NewYearMini3DCanvas = lazy(() =>
  import('./newyear3d/NewYearMini3DCanvas').then((m) => ({
    default: m.NewYearMini3DCanvas,
  }))
);

interface SeasonalSlotProps {
  slot: SeasonalSlotName;
  className?: string;
}

const SeasonalSlotInner: React.FC<SeasonalSlotProps> = ({
  slot,
  className = '',
}) => {
  const { effectiveFestival, activeDefinition, customTheme } = useSeasonalTheme();
  const { isWoodTheme } = useWorkspaceTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (effectiveFestival === 'NONE') {
    return null;
  }

  const def = activeDefinition;
  const palette = isWoodTheme ? def.studioWoodPalette : def.iosGlassPalette;
  const stickerUrl =
    effectiveFestival === 'CUSTOM' ? customTheme.stickerUrl : undefined;

  switch (slot) {
    case 'sidebar-brand-charm':
    case 'mobile-drawer-charm':
      return (
        <SeasonalBrandCharm
          festival={effectiveFestival}
          size="md"
          className={className}
          customStickerUrl={stickerUrl}
        />
      );

    case 'sidebar-festive-3d':
      if (effectiveFestival === 'CHRISTMAS') {
        return (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`w-full rounded-xl overflow-hidden border border-rose-200/60 wood:border-[#D7C3A8] bg-gradient-to-b from-sky-100/55 via-white/45 to-white/75 wood:from-[#EFE6D8]/85 wood:to-[#FFFDF9]/95 ${className}`}
          >
            <Suspense fallback={<div className="h-[88px] w-full" />}>
              <ChristmasMini3DCanvas
                sceneVariant="sidebar-snowman"
                className="w-full h-[88px]"
              />
            </Suspense>
          </motion.div>
        );
      }
      if (effectiveFestival === 'NEW_YEAR') {
        return (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`w-full rounded-xl overflow-hidden border border-amber-300/60 wood:border-[#C9A463] bg-gradient-to-b from-slate-900/85 via-indigo-950/75 to-slate-900/90 wood:from-[#2C221A]/90 wood:to-[#1F1711]/95 ${className}`}
          >
            <Suspense fallback={<div className="h-[88px] w-full" />}>
              <NewYearMini3DCanvas
                sceneVariant="sidebar-mascot"
                className="w-full h-[88px]"
              />
            </Suspense>
          </motion.div>
        );
      }
      return null;

    case 'login-brand-charm':
      return (
        <SeasonalBrandCharm
          festival={effectiveFestival}
          size="sm"
          className={className}
          customStickerUrl={stickerUrl}
        />
      );

    case 'mobile-navbar-accent':
      return (
        <motion.span
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.2 }}
          style={{
            backgroundImage: `linear-gradient(90deg, ${palette.primaryHex}, ${palette.secondaryHex}, ${palette.accentHex})`,
          }}
          className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] opacity-80 ${className}`}
        />
      );

    case 'login-monitor-header': {
      const darkPalette = def.iosGlassPalette;
      return (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 0.2 }}
          style={{
            backgroundImage: `linear-gradient(90deg, ${darkPalette.primaryHex}, ${darkPalette.accentHex}, ${darkPalette.secondaryHex})`,
          }}
          className={`pointer-events-none h-[2.5px] w-full opacity-90 ${className}`}
        />
      );
    }

    case 'login-ambient-glow':
      return <SeasonalAmbientCanvas festival={effectiveFestival} mode="login" />;

    case 'workspace-ambient-canvas':
      return (
        <SeasonalAmbientCanvas festival={effectiveFestival} mode="workspace" />
      );

    case 'dashboard-banner':
      return <DashboardSeasonalBanner />;

    default:
      return null;
  }
};

export const SeasonalSlot: React.FC<SeasonalSlotProps> = ({
  slot,
  className,
}) => {
  return (
    <SeasonalSlotBoundary>
      <AnimatePresence mode="wait">
        <SeasonalSlotInner key={slot} slot={slot} className={className} />
      </AnimatePresence>
    </SeasonalSlotBoundary>
  );
};
