import { CategoryTier } from '../../../types/tag.types';
import {
  TIER_THEME_CONFIGS,
  type TierThemeConfig,
} from '../../tags/constants/tierThemeConfigs';

/**
 * Pure visual theme overrides for Episode Builder (iOS Pastel Glassmorphism).
 * Preserves all metadata/labels from TIER_THEME_CONFIGS while replacing
 * legacy Earth Tone hex tokens with soft Sky / Lavender / Rose pastel glass.
 */
export const BUILDER_TIER_THEME_CONFIGS: Record<CategoryTier, TierThemeConfig> = {
  1: {
    ...TIER_THEME_CONFIGS[1],
    headerBg: 'bg-sky-50/75 backdrop-blur-sm',
    headerBorder: 'border-sky-200/80',
    badgeBg: 'bg-sky-500',
    badgeTextCls: 'text-white',
    accentText: 'text-sky-900',
    accentBtnBg: 'bg-sky-500',
    accentBtnHover: 'hover:bg-sky-600',
    subHeaderBg: 'bg-sky-50/55',
    subHeaderBorder: 'border-sky-200/70',
  },
  2: {
    ...TIER_THEME_CONFIGS[2],
    headerBg: 'bg-violet-50/75 backdrop-blur-sm',
    headerBorder: 'border-violet-200/80',
    badgeBg: 'bg-violet-500',
    badgeTextCls: 'text-white',
    accentText: 'text-violet-900',
    accentBtnBg: 'bg-violet-500',
    accentBtnHover: 'hover:bg-violet-600',
    subHeaderBg: 'bg-violet-50/55',
    subHeaderBorder: 'border-violet-200/70',
  },
  3: {
    ...TIER_THEME_CONFIGS[3],
    headerBg: 'bg-pink-50/75 backdrop-blur-sm',
    headerBorder: 'border-pink-200/80',
    badgeBg: 'bg-pink-500',
    badgeTextCls: 'text-white',
    accentText: 'text-pink-900',
    accentBtnBg: 'bg-pink-500',
    accentBtnHover: 'hover:bg-pink-600',
    subHeaderBg: 'bg-pink-50/55',
    subHeaderBorder: 'border-pink-200/70',
  },
};
