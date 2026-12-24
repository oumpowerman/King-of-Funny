import React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { getSeasonalThemeDefinition } from '../../constants/seasonalThemes';
import { useSeasonalTheme } from '../../context/SeasonalThemeContext';
import { SeasonalSlotBoundary } from './SeasonalSlotBoundary';

interface SeasonalVisibilityToggleProps {
  variant: 'icon' | 'sidebar-rail' | 'mobile-drawer';
  onAfterChange?: () => void;
}

const SeasonalVisibilityToggleInner: React.FC<
  SeasonalVisibilityToggleProps
> = ({ variant, onAfterChange }) => {
  const {
    activeFestival,
    isFestivalEnabledByAdmin,
    isLocallyHidden,
    toggleLocallyHidden,
  } = useSeasonalTheme();

  if (!isFestivalEnabledByAdmin) {
    return null;
  }

  const festivalMeta = getSeasonalThemeDefinition(activeFestival);
  const actionLabel = isLocallyHidden
    ? `แสดงกิมมิกเทศกาล${festivalMeta.shortLabel}บนเครื่องนี้`
    : `ซ่อนกิมมิกเทศกาล${festivalMeta.shortLabel}เฉพาะเครื่องนี้`;

  const handleClick = () => {
    toggleLocallyHidden();
    onAfterChange?.();
  };

  if (variant === 'mobile-drawer') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isLocallyHidden}
        aria-label={actionLabel}
        title={actionLabel}
        className={`min-h-[44px] w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
          isLocallyHidden
            ? 'bg-white/75 hover:bg-white border-indigo-100/85 text-slate-600 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#6B5B4D]'
            : 'bg-amber-50/75 hover:bg-amber-100/80 border-amber-200/80 text-amber-950 wood:bg-[#F5ECE0] wood:hover:bg-[#EFE3D2] wood:border-[#D3C0A5] wood:text-[#2C221A]'
        }`}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {isLocallyHidden ? (
            <Eye className="w-4 h-4 text-slate-500 wood:text-[#8C5A32] shrink-0" />
          ) : (
            <EyeOff className="w-4 h-4 text-amber-700 wood:text-[#8C5A32] shrink-0" />
          )}
          <span className="truncate">
            {isLocallyHidden
              ? `กิมมิก${festivalMeta.shortLabel}: ซ่อนอยู่ (แตะเพื่อแสดง)`
              : `ซ่อนกิมมิก${festivalMeta.shortLabel}เฉพาะเครื่องนี้`}
          </span>
        </span>
      </button>
    );
  }

  const isSidebarRail = variant === 'sidebar-rail';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isLocallyHidden}
      aria-label={actionLabel}
      title={actionLabel}
      className={`rounded-xl flex items-center justify-center border cursor-pointer transition-colors shrink-0 ${
        isSidebarRail ? 'w-10 h-10' : 'w-8 h-8'
      } ${
        isLocallyHidden
          ? 'bg-white/75 hover:bg-white border-indigo-100/80 text-slate-400 hover:text-slate-700 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#857262]'
          : 'bg-amber-50/85 hover:bg-amber-100/90 border-amber-200/80 text-amber-700 wood:bg-[#F5ECE0] wood:hover:bg-[#EFE3D2] wood:border-[#D3C0A5] wood:text-[#8C5A32]'
      }`}
    >
      {isLocallyHidden ? (
        <Eye className="w-4 h-4 shrink-0" />
      ) : (
        <EyeOff className="w-4 h-4 shrink-0" />
      )}
    </button>
  );
};

export const SeasonalVisibilityToggle: React.FC<
  SeasonalVisibilityToggleProps
> = (props) => (
  <SeasonalSlotBoundary>
    <SeasonalVisibilityToggleInner {...props} />
  </SeasonalSlotBoundary>
);
