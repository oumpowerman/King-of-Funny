export type SlotMixSourceType =
  | 'NEW'
  | 'FRESH'
  | 'RETRO_CUSTOM'
  | 'SERIES_HISTORY'
  | 'ANY_USABLE';

export type SeriesRankTargetFilter =
  | 'ANY'
  | 'RANK_1'
  | 'RANK_2'
  | 'RANK_3'
  | 'RANK_4'
  | 'RANK_5'
  | 'TOP_3';

export interface SlotMixRule {
  rank: 1 | 2 | 3 | 4 | 5;
  locked: boolean;
  sourceType: SlotMixSourceType;
  minRestDays?: number; // For FRESH / RETRO_CUSTOM (0, 30, 60, 90)
  seriesLookbackCount?: number; // For SERIES_HISTORY (1 = last EP, 3, 5, 10, 0 = all)
  targetRankFilter?: SeriesRankTargetFilter; // For SERIES_HISTORY
  crossCategory?: boolean; // Per-slot cross-category override
}

export interface SavedMixPreset {
  id: string;
  name: string;
  lookbackGuardCount: number; // 0 = off, 3, 5, 10
  slotRules: SlotMixRule[]; // 5 rules ordered rank 1..5
  createdAt: string;
}

export type MixPresetCategoryId =
  | 'BALANCED'
  | 'CHAMPIONS'
  | 'RETRO'
  | 'SPECIAL';

export interface MixPresetCategoryMeta {
  id: MixPresetCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export interface BuiltInMixPreset {
  id: string;
  name: string;
  category: MixPresetCategoryId;
  summary: string;
  bestFor: string;
  minLookbackGuard: number; // Enforced minimum (always >= 5 for built-in catalog)
  slotRules: SlotMixRule[]; // 5 rules ordered rank 1..5
}
