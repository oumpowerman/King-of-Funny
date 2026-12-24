import React from 'react';

interface SeasonalSlotBoundaryState {
  hasError: boolean;
}

/**
 * Isolates every seasonal gimmick slot from the core CMS UI.
 * Any unexpected render fault inside a decorative slot degrades silently to null.
 */
export class SeasonalSlotBoundary extends React.Component<
  { children: React.ReactNode },
  SeasonalSlotBoundaryState
> {
  state: SeasonalSlotBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SeasonalSlotBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Intentionally silent: seasonal ornaments must never disrupt core studio workflows
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}
