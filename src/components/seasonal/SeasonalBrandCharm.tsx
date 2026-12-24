import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { SeasonalThemeId } from '../../types/seasonalTheme.types';
import { isSafeBrandLogoUrl } from '../../utils/channelBrandUtils';

interface SeasonalBrandCharmProps {
  festival: SeasonalThemeId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  customStickerUrl?: string;
}

const SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-5 h-5 -top-1.5 -right-1.5',
  md: 'w-6 h-6 -top-2 -right-2',
  lg: 'w-7 h-7 -top-2.5 -right-2.5',
};

const ChristmasHatSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M7 20C8.5 11.5 14.5 6.5 22.5 8.5C25.2 9.2 26.8 11.2 27 13.5L23.5 14C21.8 12.2 19.5 12 18 14L19 20H7Z"
      fill="#BE123C"
      stroke="#881337"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 17.8C13 17.2 16 17.4 18.6 18"
      stroke="#F59E0B"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <rect
      x="5.5"
      y="19"
      width="16"
      height="4.4"
      rx="2.2"
      fill="#FFFDF9"
      stroke="#E2E8F0"
      strokeWidth="1"
    />
    <circle cx="26.5" cy="14.5" r="2.7" fill="#FFFDF9" stroke="#E2E8F0" strokeWidth="1" />
    <path
      d="M6.5 19.5C4.5 18 4.2 16 5.6 15C6.8 15.8 7.5 17.5 7.2 19.2"
      fill="#15803D"
      stroke="#14532D"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
    <circle cx="7.4" cy="19.1" r="1.2" fill="#F59E0B" />
  </svg>
);

const NewYearSparkSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M17.5 4L19.8 11.7L27.5 14L19.8 16.3L17.5 24L15.2 16.3L7.5 14L15.2 11.7L17.5 4Z"
      fill="#F59E0B"
      stroke="#B45309"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <path
      d="M17.5 7.5L18.8 12.7L24 14L18.8 15.3L17.5 20.5L16.2 15.3L11 14L16.2 12.7L17.5 7.5Z"
      fill="#FEF3C7"
    />
    <path
      d="M8.5 5.5L9.4 8.1L12 9L9.4 9.9L8.5 12.5L7.6 9.9L5 9L7.6 8.1L8.5 5.5Z"
      fill="#FDE68A"
      stroke="#D97706"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    <path
      d="M7 22.5C10.5 25 14.5 25.2 17.5 23.5"
      stroke="#D97706"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <circle cx="24.5" cy="21" r="1.5" fill="#FBBF24" />
  </svg>
);

const ChineseLanternSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <line x1="16" y1="3" x2="16" y2="7" stroke="#D97706" strokeWidth="1.5" strokeLinecap="round" />
    <rect x="12" y="6.5" width="8" height="2.4" rx="1" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
    <ellipse cx="16" cy="15.5" rx="8" ry="6.8" fill="#DC2626" stroke="#991B1B" strokeWidth="1.1" />
    <ellipse cx="16" cy="15.5" rx="3.8" ry="6.6" stroke="#FCA5A5" strokeWidth="0.9" strokeOpacity="0.7" />
    <rect x="12.5" y="21.5" width="7" height="2.2" rx="1" fill="#F59E0B" stroke="#B45309" strokeWidth="0.9" />
    <path d="M14.5 24L14 28M16 24V29M17.5 24L18 28" stroke="#F59E0B" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const ValentinesHeartSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M16 26C16 26 6.5 19.8 6.5 12.6C6.5 9.4 9 7 12.1 7C14 7 15.4 8 16 9.3C16.6 8 18 7 19.9 7C23 7 25.5 9.4 25.5 12.6C25.5 19.8 16 26 16 26Z"
      fill="#F43F5E"
      stroke="#BE123C"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M10.5 11.2C11.1 9.8 12.5 9.5 13.5 10"
      stroke="#FFE4E6"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <circle cx="24" cy="7.5" r="2" fill="#FDA4AF" stroke="#E11D48" strokeWidth="0.8" />
  </svg>
);

const SongkranDropSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M16 5C16 5 9 13.2 9 18.2C9 22.1 12.1 25.2 16 25.2C19.9 25.2 23 22.1 23 18.2C23 13.2 16 5 16 5Z"
      fill="#38BDF8"
      stroke="#0284C7"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <path
      d="M12.5 18.2C12.5 16.5 13.5 14.5 14.5 13.2"
      stroke="#E0F2FE"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    {/* Small Yellow Ratchaphruek Blossom */}
    <circle cx="23.5" cy="22" r="3.4" fill="#FACC15" stroke="#CA8A04" strokeWidth="0.9" />
    <circle cx="23.5" cy="22" r="1.1" fill="#FEF9C3" />
  </svg>
);

const HalloweenPumpkinSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M16 6.5C16.2 4.8 17.5 4 19 4.2"
      stroke="#15803D"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <ellipse cx="16" cy="17.5" rx="9.5" ry="7.8" fill="#EA580C" stroke="#9A3412" strokeWidth="1.1" />
    <ellipse cx="16" cy="17.5" rx="4.6" ry="7.6" fill="#F97316" stroke="#9A3412" strokeWidth="0.9" />
    <path d="M11.5 15.5L13.5 13.8L14.5 16Z" fill="#FEF08A" />
    <path d="M20.5 15.5L18.5 13.8L17.5 16Z" fill="#FEF08A" />
    <path
      d="M11.5 19.8C13.5 21.8 18.5 21.8 20.5 19.8"
      stroke="#FEF08A"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const LoyKrathongSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    {/* Candle Flame */}
    <path
      d="M16 5.5C16 5.5 18 8 18 9.6C18 10.7 17.1 11.5 16 11.5C14.9 11.5 14 10.7 14 9.6C14 8 16 5.5 16 5.5Z"
      fill="#FBBF24"
      stroke="#D97706"
      strokeWidth="0.8"
    />
    <rect x="15" y="11.5" width="2" height="5" rx="0.8" fill="#FEF3C7" />
    {/* Lotus Petals */}
    <path
      d="M6.5 19.5C9.5 14.5 13 15 16 17.5C19 15 22.5 14.5 25.5 19.5H6.5Z"
      fill="#F472B6"
      stroke="#BE185D"
      strokeWidth="1"
      strokeLinejoin="round"
    />
    {/* Banana Leaf Base */}
    <path
      d="M6 19.5H26L23.5 24.5H8.5L6 19.5Z"
      fill="#16A34A"
      stroke="#14532D"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
    <path d="M8 26.5C12 27.5 20 27.5 24 26.5" stroke="#60A5FA" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const CustomSparkleSvg: React.FC = () => (
  <svg viewBox="0 0 32 32" fill="none" className="w-full h-full drop-shadow-xs">
    <path
      d="M16 5L20 12L27 16L20 20L16 27L12 20L5 16L12 12L16 5Z"
      fill="var(--seasonal-primary, #6366F1)"
      stroke="#FFFFFF"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <circle cx="16" cy="16" r="3.4" fill="var(--seasonal-accent, #F59E0B)" />
  </svg>
);

const CHARM_RENDERERS: Record<Exclude<SeasonalThemeId, 'NONE'>, React.FC> = {
  CHRISTMAS: ChristmasHatSvg,
  NEW_YEAR: NewYearSparkSvg,
  CHINESE_NEW_YEAR: ChineseLanternSvg,
  VALENTINES: ValentinesHeartSvg,
  SONGKRAN: SongkranDropSvg,
  HALLOWEEN: HalloweenPumpkinSvg,
  LOY_KRATHONG: LoyKrathongSvg,
  CUSTOM: CustomSparkleSvg,
};

export const SeasonalBrandCharm: React.FC<SeasonalBrandCharmProps> = ({
  festival,
  size = 'md',
  className = '',
  customStickerUrl,
}) => {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [stickerError, setStickerError] = useState(false);

  const trimmedStickerUrl = (customStickerUrl || '').trim();
  const hasSafeCustomSticker =
    festival === 'CUSTOM' &&
    trimmedStickerUrl.length > 0 &&
    isSafeBrandLogoUrl(trimmedStickerUrl) &&
    !stickerError;

  useEffect(() => {
    setStickerError(false);
  }, [trimmedStickerUrl]);

  if (festival === 'NONE') {
    return null;
  }

  const CharmSvg = CHARM_RENDERERS[festival];

  return (
    <motion.span
      aria-hidden="true"
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.72, rotate: -10 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.78 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className={`pointer-events-none absolute z-20 select-none ${SIZE_CLASS[size]} ${className}`}
    >
      {hasSafeCustomSticker ? (
        <img
          src={trimmedStickerUrl}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setStickerError(true)}
          className="w-full h-full object-contain drop-shadow-xs"
        />
      ) : (
        <CharmSvg />
      )}
    </motion.span>
  );
};
