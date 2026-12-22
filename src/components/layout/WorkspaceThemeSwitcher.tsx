import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Gem, LampDesk } from 'lucide-react';
import {
  useWorkspaceTheme,
  WorkspaceThemeId,
} from '../../context/WorkspaceThemeContext';

interface WorkspaceThemeSwitcherProps {
  variant: 'icon' | 'sidebar' | 'mobile-drawer';
  expanded?: boolean;
  onAfterChange?: () => void;
}

const THEME_OPTIONS: {
  id: WorkspaceThemeId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'ios-glass',
    label: 'กระจก iOS',
    shortLabel: 'กระจก iOS',
    icon: Gem,
  },
  {
    id: 'studio-wood',
    label: 'โต๊ะไม้',
    shortLabel: 'โต๊ะไม้',
    icon: LampDesk,
  },
];

const THUMB_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.7,
};

export const WorkspaceThemeSwitcher: React.FC<WorkspaceThemeSwitcherProps> = ({
  variant,
  expanded = true,
  onAfterChange,
}) => {
  const { theme, isWoodTheme, setTheme, toggleTheme } = useWorkspaceTheme();
  const prefersReducedMotion = Boolean(useReducedMotion());

  const handleSelect = (next: WorkspaceThemeId) => {
    if (next !== theme) {
      setTheme(next);
    }
    onAfterChange?.();
  };

  const handleToggle = () => {
    toggleTheme();
    onAfterChange?.();
  };

  if (variant === 'icon' || (variant === 'sidebar' && !expanded)) {
    const ActiveIcon = isWoodTheme ? LampDesk : Gem;
    const nextLabel = isWoodTheme ? 'กระจก iOS' : 'โต๊ะไม้';
    const currentLabel = isWoodTheme ? 'โต๊ะไม้' : 'กระจก iOS';
    const isInlineIcon = variant === 'icon';

    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-label={`ธีมหน้าจอ: ${currentLabel} — คลิกสลับเป็น${nextLabel}`}
        title={`ธีม: ${currentLabel} (คลิกสลับเป็น${nextLabel})`}
        className={`rounded-xl flex items-center justify-center border cursor-pointer transition-colors shrink-0 bg-white/75 hover:bg-white border-indigo-100/80 text-indigo-600 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#8C5A32] ${
          isInlineIcon ? 'w-8 h-8' : 'w-10 h-10'
        }`}
      >
        <ActiveIcon className="w-4 h-4 shrink-0" />
      </button>
    );
  }

  const isMobile = variant === 'mobile-drawer';
  const layoutId = isMobile ? 'mobile-theme-thumb' : 'sidebar-theme-thumb';

  return (
    <div
      role="radiogroup"
      aria-label="เลือกธีมหน้าจอทำงาน"
      className={`w-full grid grid-cols-2 gap-1 p-1 rounded-xl border transition-colors bg-indigo-50/70 border-indigo-100/85 wood:bg-[#EFE5D6] wood:border-[#DFD2C0] ${
        isMobile ? 'min-h-[44px]' : 'h-9'
      }`}
    >
      {THEME_OPTIONS.map((option) => {
        const isActive = theme === option.id;
        const Icon = option.icon;

        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => handleSelect(option.id)}
            className={`relative rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 wood:focus-visible:ring-[#8C5A32] ${
              isMobile ? 'min-h-[36px] px-2.5' : 'h-full px-2'
            } ${
              isActive
                ? 'text-indigo-950 wood:text-[#2C221A]'
                : 'text-slate-600 hover:text-slate-900 wood:text-[#6B5B4D] wood:hover:text-[#2C221A]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={
                  prefersReducedMotion ? { duration: 0.1 } : THUMB_SPRING
                }
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg bg-white border border-indigo-200/80 shadow-2xs wood:bg-[#FFFDF9] wood:border-[#D3C0A5]"
              />
            )}
            <Icon
              className={`relative z-10 w-3.5 h-3.5 shrink-0 ${
                isActive
                  ? 'text-indigo-600 wood:text-[#8C5A32]'
                  : 'text-slate-500 wood:text-[#857262]'
              }`}
            />
            <span className="relative z-10 truncate">{option.shortLabel}</span>
          </button>
        );
      })}
    </div>
  );
};
