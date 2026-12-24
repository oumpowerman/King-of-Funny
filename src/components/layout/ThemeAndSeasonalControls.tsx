import React from 'react';
import { WorkspaceThemeSwitcher } from './WorkspaceThemeSwitcher';
import { SeasonalVisibilityToggle } from '../seasonal/SeasonalVisibilityToggle';

interface ThemeAndSeasonalControlsProps {
  variant: 'icon' | 'sidebar-collapsed' | 'mobile-drawer';
  onAfterChange?: () => void;
}

export const ThemeAndSeasonalControls: React.FC<
  ThemeAndSeasonalControlsProps
> = ({ variant, onAfterChange }) => {
  if (variant === 'icon') {
    return (
      <>
        <WorkspaceThemeSwitcher variant="icon" onAfterChange={onAfterChange} />
        <SeasonalVisibilityToggle
          variant="icon"
          onAfterChange={onAfterChange}
        />
      </>
    );
  }

  if (variant === 'sidebar-collapsed') {
    return (
      <>
        <WorkspaceThemeSwitcher
          variant="sidebar"
          expanded={false}
          onAfterChange={onAfterChange}
        />
        <SeasonalVisibilityToggle
          variant="sidebar-rail"
          onAfterChange={onAfterChange}
        />
      </>
    );
  }

  return (
    <div className="space-y-2">
      <WorkspaceThemeSwitcher
        variant="mobile-drawer"
        onAfterChange={onAfterChange}
      />
      <SeasonalVisibilityToggle
        variant="mobile-drawer"
        onAfterChange={onAfterChange}
      />
    </div>
  );
};
