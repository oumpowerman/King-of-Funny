import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { useWorkspaceTheme } from '../../context/WorkspaceThemeContext';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import { isSafeBrandLogoUrl } from '../../utils/channelBrandUtils';
import { SeasonalBrandCharm } from './SeasonalBrandCharm';
import {
  DEFAULT_BANNER_CAPTION,
  hasAnySavedBannerLayout,
} from './christmas3d/christmasBannerStories';

const ChristmasBannerPanoramaCanvas = lazy(() =>
  import('./christmas3d/ChristmasBannerPanoramaCanvas').then((m) => ({
    default: m.ChristmasBannerPanoramaCanvas,
  }))
);

const NewYearMini3DCanvas = lazy(() =>
  import('./newyear3d/NewYearMini3DCanvas').then((m) => ({
    default: m.NewYearMini3DCanvas,
  }))
);

export const DashboardSeasonalBanner: React.FC = () => {
  const { effectiveFestival, activeDefinition, customTheme } = useSeasonalTheme();
  const { isWoodTheme } = useWorkspaceTheme();
  const { brand, logoSrc } = useChannelBrand();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [bannerError, setBannerError] = useState(false);
  const [liveCaption, setLiveCaption] = useState<string>(DEFAULT_BANNER_CAPTION);
  const [hasCustomLayout, setHasCustomLayout] = useState<boolean>(() =>
    hasAnySavedBannerLayout()
  );
  const [resetSignal, setResetSignal] = useState(0);

  const trimmedBannerUrl = (customTheme.bannerUrl || '').trim();
  const hasBannerImage =
    effectiveFestival === 'CUSTOM' &&
    trimmedBannerUrl.length > 0 &&
    isSafeBrandLogoUrl(trimmedBannerUrl) &&
    !bannerError;

  useEffect(() => {
    setBannerError(false);
  }, [trimmedBannerUrl]);

  useEffect(() => {
    if (effectiveFestival === 'CHRISTMAS') {
      setLiveCaption(DEFAULT_BANNER_CAPTION);
      setHasCustomLayout(hasAnySavedBannerLayout());
    }
  }, [effectiveFestival]);

  const handleResetLayout = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      setResetSignal((n) => n + 1);
      setHasCustomLayout(false);
      setLiveCaption(DEFAULT_BANNER_CAPTION);
    },
    []
  );

  if (effectiveFestival === 'NONE') {
    return null;
  }

  const def = activeDefinition;
  const palette = isWoodTheme ? def.studioWoodPalette : def.iosGlassPalette;

  if (effectiveFestival === 'CHRISTMAS') {
    return (
      <motion.div
        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
        animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        style={{
          borderColor: `${palette.primaryHex}35`,
          backgroundImage: `linear-gradient(180deg, ${palette.surfaceTint} 0%, transparent 72%)`,
        }}
        className="relative ios-glass-panel border rounded-2xl h-[128px] overflow-hidden"
      >
        {/* Layer 1 (Background z-0): Clean boxless upper-left typography so 2.5D sky sleigh & foreground actors glide cleanly across */}
        <div
          aria-live="polite"
          className="relative z-0 pointer-events-none h-full flex items-start px-4 sm:px-5 pt-3"
        >
          <div className="flex items-center gap-3 min-w-0 max-w-[72%] sm:max-w-[440px]">
            <div className="relative w-9 h-9 rounded-xl bg-white/80 wood:bg-[#FFFDF9]/85 border border-white/90 wood:border-[#DFD2C0] p-1 flex items-center justify-center shrink-0 overflow-visible">
              <img
                src={logoSrc}
                alt={brand.channelName}
                className="w-full h-full object-contain rounded-lg"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
              <SeasonalBrandCharm festival="CHRISTMAS" size="sm" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0 text-sm sm:text-base">
                <span className="font-extrabold tracking-tight text-slate-900/90 wood:text-[#2C221A]/90 truncate">
                  {def.dashboardGreeting}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-400/80">
                  ·
                </span>
                <span className="hidden sm:inline text-xs font-semibold text-rose-700/80 wood:text-[#2F5D3A]/85 truncate">
                  {def.shortLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600/90 wood:text-[#6B5B4D]/90 truncate mt-0.5">
                {liveCaption}
              </p>
            </div>
          </div>
        </div>

        {/* Layer 2 (Foreground z-10): Distortion-free Orthographic 3D actors walking in front & draggable */}
        <div className="absolute inset-0 z-10">
          <Suspense fallback={null}>
            <ChristmasBannerPanoramaCanvas
              resetSignal={resetSignal}
              onCaptionChange={setLiveCaption}
              onLayoutDirtyChange={setHasCustomLayout}
            />
          </Suspense>
        </div>

        {/* Layer 3 (Top-Right z-20): Quiet icon-only Reset button when user rearranged actors */}
        {hasCustomLayout && (
          <button
            type="button"
            onClick={handleResetLayout}
            aria-label="รีเซ็ตตำแหน่งตัวละคร 3 มิติ"
            title="รีเซ็ตตำแหน่งตัวละครกลับค่าเริ่มต้น"
            className="absolute top-3 right-3 z-20 w-7 h-7 rounded-lg bg-white/85 hover:bg-white wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] border border-slate-200/80 wood:border-[#DFD2C0] text-slate-600 hover:text-slate-900 wood:text-[#6B5B4D] wood:hover:text-[#2C221A] flex items-center justify-center shadow-2xs transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </motion.div>
    );
  }

  const isNewYear = effectiveFestival === 'NEW_YEAR';

  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      style={{
        borderColor: `${palette.primaryHex}35`,
        backgroundImage: hasBannerImage
          ? undefined
          : `linear-gradient(90deg, ${palette.surfaceTint} 0%, transparent 60%)`,
      }}
      className="relative ios-glass-panel border rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 overflow-hidden"
    >
      {hasBannerImage && (
        <>
          <img
            src={trimmedBannerUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setBannerError(true)}
            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/70 to-slate-950/35"
          />
        </>
      )}

      <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
        <div className="relative w-9 h-9 rounded-xl bg-white/90 wood:bg-[#FFFDF9] border border-white/95 wood:border-[#DFD2C0] p-1 flex items-center justify-center shrink-0 overflow-visible">
          <img
            src={logoSrc}
            alt={brand.channelName}
            className="w-full h-full object-contain rounded-lg"
            onError={(e) => {
              e.currentTarget.src = '/logo.png';
            }}
          />
          <SeasonalBrandCharm
            festival={effectiveFestival}
            size="sm"
            customStickerUrl={
              effectiveFestival === 'CUSTOM' ? customTheme.stickerUrl : undefined
            }
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0 text-xs sm:text-sm">
            <span
              className={`font-bold truncate ${
                hasBannerImage
                  ? 'text-white'
                  : 'text-slate-900 wood:text-[#2C221A]'
              }`}
            >
              {def.dashboardGreeting}
            </span>
            <span
              aria-hidden="true"
              className={`hidden sm:inline ${
                hasBannerImage ? 'text-white/55' : 'text-slate-400'
              }`}
            >
              ·
            </span>
            <span
              className={`hidden sm:inline text-xs font-medium truncate ${
                hasBannerImage
                  ? 'text-white/85'
                  : 'text-slate-600 wood:text-[#6B5B4D]'
              }`}
            >
              {def.label}
            </span>
          </div>
          <p
            className={`text-[11px] truncate mt-0.5 ${
              hasBannerImage
                ? 'text-white/85'
                : 'text-slate-600 wood:text-[#6B5B4D]'
            }`}
          >
            {def.dashboardSubtext}
          </p>
        </div>
      </div>

      {isNewYear ? (
        <div className="relative z-10 hidden sm:block shrink-0 rounded-xl border border-amber-300/65 wood:border-[#C9A463] bg-gradient-to-b from-slate-900/88 via-indigo-950/80 to-slate-900/92 wood:from-[#2C221A]/92 wood:to-[#1F1711]/95 overflow-hidden">
          <Suspense fallback={<div className="w-[224px] h-[68px]" />}>
            <NewYearMini3DCanvas
              sceneVariant="dashboard-diorama"
              className="w-[224px] h-[68px]"
            />
          </Suspense>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="relative z-10 hidden sm:flex items-center gap-1.5 shrink-0 pr-1"
        >
          <span
            className="w-2 h-2 rounded-full border border-white/40"
            style={{ backgroundColor: palette.primaryHex }}
          />
          <span
            className="w-2 h-2 rounded-full border border-white/40"
            style={{ backgroundColor: palette.secondaryHex }}
          />
          <span
            className="w-2 h-2 rounded-full border border-white/40"
            style={{ backgroundColor: palette.accentHex }}
          />
        </div>
      )}
    </motion.div>
  );
};
