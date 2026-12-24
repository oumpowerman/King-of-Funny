export type SeasonalThemeId =
  | 'NONE'
  | 'NEW_YEAR'
  | 'CHINESE_NEW_YEAR'
  | 'VALENTINES'
  | 'SONGKRAN'
  | 'HALLOWEEN'
  | 'LOY_KRATHONG'
  | 'CHRISTMAS'
  | 'CUSTOM';

export type SeasonalSlotName =
  | 'sidebar-brand-charm'
  | 'sidebar-festive-3d'
  | 'mobile-navbar-accent'
  | 'mobile-drawer-charm'
  | 'login-brand-charm'
  | 'login-monitor-header'
  | 'login-ambient-glow'
  | 'workspace-ambient-canvas'
  | 'dashboard-banner';

export type SeasonalParticleKind =
  | 'STAR_CONFETTI'
  | 'GOLD_BLOSSOM'
  | 'ROSE_PETAL'
  | 'WATER_DROP'
  | 'AUTUMN_SPARK'
  | 'LANTERN_GLOW'
  | 'SNOWFLAKE';

export type SeasonalParticleIntensity = 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH';

export interface SeasonalPaletteSwatch {
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  surfaceTint: string;
}

export interface SeasonalParticlePreset {
  kind: SeasonalParticleKind;
  colors: string[];
  desktopCount: number;
  mobileCount: number;
  riseUp?: boolean;
  driftSpeed: number;
  fallSpeed: number;
  minSize: number;
  maxSize: number;
  maxAlpha: number;
}

export interface SeasonalThemeDefinition {
  id: SeasonalThemeId;
  dataAttrValue:
    | 'none'
    | 'new-year'
    | 'chinese-new-year'
    | 'valentines'
    | 'songkran'
    | 'halloween'
    | 'loy-krathong'
    | 'christmas'
    | 'custom';
  label: string;
  shortLabel: string;
  dashboardGreeting: string;
  dashboardSubtext: string;
  celebrationTitle: string;
  description: string;
  iosGlassPalette: SeasonalPaletteSwatch;
  studioWoodPalette: SeasonalPaletteSwatch;
  particles: SeasonalParticlePreset | null;
}

export interface SeasonalScheduleRule {
  id: string;
  label: string;
  themeId: Exclude<SeasonalThemeId, 'NONE'>;
  /** Local calendar date YYYY-MM-DD (inclusive) */
  startDate: string;
  /** Local calendar date YYYY-MM-DD (inclusive) */
  endDate: string;
  enabled: boolean;
}

export interface CustomSeasonalThemeConfig {
  label: string;
  dashboardGreeting: string;
  dashboardSubtext: string;
  celebrationTitle: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  stickerUrl: string;
  bannerUrl: string;
  particleKind: SeasonalParticleKind;
}

export interface SeasonalSlotConfig {
  manualTheme: SeasonalThemeId;
  autoScheduleEnabled: boolean;
  schedules: SeasonalScheduleRule[];
  particleIntensity: SeasonalParticleIntensity;
  customTheme: CustomSeasonalThemeConfig;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ResolvedSeasonalMatch {
  activeTheme: SeasonalThemeId;
  source: 'SCHEDULE' | 'MANUAL';
  matchedRule: SeasonalScheduleRule | null;
}
