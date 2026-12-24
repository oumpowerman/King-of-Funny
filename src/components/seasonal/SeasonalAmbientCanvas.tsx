import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { getSeasonalThemeDefinition } from '../../constants/seasonalThemes';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { useWorkspaceTheme } from '../../context/WorkspaceThemeContext';
import { SeasonalThemeId } from '../../types/seasonalTheme.types';

interface SeasonalAmbientCanvasProps {
  festival: SeasonalThemeId;
  mode?: 'workspace' | 'login';
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const SeasonalAmbientCanvas: React.FC<SeasonalAmbientCanvasProps> = ({
  festival,
  mode = 'workspace',
}) => {
  const { isWoodTheme } = useWorkspaceTheme();
  const { activeDefinition, customTheme } = useSeasonalTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());

  if (festival === 'NONE') {
    return null;
  }

  const def =
    activeDefinition.id === festival
      ? activeDefinition
      : getSeasonalThemeDefinition(festival, customTheme);
  const palette = isWoodTheme ? def.studioWoodPalette : def.iosGlassPalette;

  const getGradientStyle = (): string => {
    if (mode === 'login') {
      return [
        `radial-gradient(40% 35% at 10% 10%, ${hexToRgba(palette.primaryHex, 0.16)} 0%, ${hexToRgba(palette.primaryHex, 0)} 70%)`,
        `radial-gradient(38% 34% at 90% 12%, ${hexToRgba(palette.secondaryHex, 0.15)} 0%, ${hexToRgba(palette.secondaryHex, 0)} 72%)`,
      ].join(', ');
    }

    const alphaBoost = isWoodTheme ? 0.08 : 0.065;
    return [
      `radial-gradient(48% 42% at 6% 4%, ${hexToRgba(palette.primaryHex, alphaBoost)} 0%, ${hexToRgba(palette.primaryHex, 0)} 72%)`,
      `radial-gradient(50% 44% at 94% 6%, ${hexToRgba(palette.secondaryHex, alphaBoost)} 0%, ${hexToRgba(palette.secondaryHex, 0)} 72%)`,
      `radial-gradient(42% 38% at 86% 94%, ${hexToRgba(palette.accentHex, alphaBoost * 0.85)} 0%, ${hexToRgba(palette.accentHex, 0)} 70%)`,
    ].join(', ');
  };

  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: prefersReducedMotion ? 0.1 : 0.24 }}
      style={{ backgroundImage: getGradientStyle() }}
      className={`pointer-events-none fixed inset-0 overflow-hidden ${
        mode === 'login' ? 'z-[5]' : 'z-0'
      }`}
    >
      {mode === 'workspace' && (
        <div className="hidden sm:block absolute top-3 right-5 opacity-[0.18] wood:opacity-[0.22]">
          <svg width="92" height="44" viewBox="0 0 92 44" fill="none">
            <path
              d="M10 14C30 24 54 24 82 9"
              stroke={palette.secondaryHex}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx="30" cy="18" r="2.6" fill={palette.primaryHex} />
            <circle cx="55" cy="18" r="2.4" fill={palette.accentHex} />
            <circle cx="72" cy="12" r="2.2" fill={palette.primaryHex} />
          </svg>
        </div>
      )}
    </motion.div>
  );
};
