import { EpisodeWorkflowStage } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';

export const NEXT_STAGE_MAP: Partial<Record<EpisodeWorkflowStage, EpisodeWorkflowStage>> = {
  '1_MIXING': '2_MASCOT_SCRIPTING',
  '2_MASCOT_SCRIPTING': '3_VIDEO_EDITING',
  '3_VIDEO_EDITING': '4_PUBLISHED',
};

export const STAGE_BADGE_LABELS: Record<EpisodeWorkflowStage, string> = {
  '1_MIXING': '1. เลือกผสม 5 ฟุต',
  '2_MASCOT_SCRIPTING': '2. เขียนบทมาสคอต',
  '3_VIDEO_EDITING': '3. ตัดต่อรวม 5 ฟุต',
  '4_PUBLISHED': '4. โพสต์ลงช่องแล้ว',
};

export type Col1ReadinessFilter =
  | 'ALL_CATEGORIES'
  | 'READY_5_PLUS'
  | 'RECIPE_ALL_NEW'
  | 'RECIPE_SMART_MIX'
  | 'ACCUMULATING_UNDER_5'
  | 'INCOMPLETE_FOOTAGE';

export type FootageSortMode = 'REST_DAYS_DESC' | 'USAGE_90D_ASC' | 'NEWEST_FIRST';

export function sortUsableFootages(
  list: ComputedFootage[],
  sortMode: FootageSortMode
): ComputedFootage[] {
  return [...list].sort((a, b) => {
    if (sortMode === 'REST_DAYS_DESC') {
      // NEW_UNTOUCHED has null daysSinceLastUsed -> treat as 9999 days rested
      const daysA = a.daysSinceLastUsed === null ? 9999 : a.daysSinceLastUsed;
      const daysB = b.daysSinceLastUsed === null ? 9999 : b.daysSinceLastUsed;
      if (daysB !== daysA) return daysB - daysA;
      return a.usageLast90Days - b.usageLast90Days;
    }
    if (sortMode === 'USAGE_90D_ASC') {
      if (a.usageLast90Days !== b.usageLast90Days) {
        return a.usageLast90Days - b.usageLast90Days;
      }
      return a.totalUsageCount - b.totalUsageCount;
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}
