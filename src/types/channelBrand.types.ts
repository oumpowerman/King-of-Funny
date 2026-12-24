import { SeasonalSlotConfig, SeasonalThemeId } from './seasonalTheme.types';

export type ScriptDateEra = 'BE' | 'AD';

export interface ChannelBrandProfile {
  channelName: string;
  channelSubtitle: string;
  channelLogoUrl: string;
  defaultFileNameSlug: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ChannelScriptTemplate {
  dateEra: ScriptDateEra;
  seriesPrefix: string;
  episodePrefix: string;
  fallbackCategoryLabel: string;
  editorScriptHeaderPrefix: string;
  editorSeriesLabel: string;
  editorClipLabel: string;
  editorPunchlineLabel: string;
  voiceoverRankPrefix: string;
  defaultIntroScript: string;
  defaultOutroScript: string;
  exportCreditLine: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PublicChannelBrandSnapshot {
  channelName: string;
  channelSubtitle: string;
  channelLogoUrl: string;
  seasonalTheme?: SeasonalThemeId;
  seasonalConfig?: SeasonalSlotConfig;
  updatedAt?: string;
}

export type ChannelBrandPresetId = 'TH_DEFAULT' | 'EN_COMEDY';

export interface ChannelBrandPreset {
  id: ChannelBrandPresetId;
  label: string;
  description: string;
  brandProfile: ChannelBrandProfile;
  scriptTemplate: ChannelScriptTemplate;
}
