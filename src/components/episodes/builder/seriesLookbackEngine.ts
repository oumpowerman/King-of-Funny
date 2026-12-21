import { Episode, EpisodeRankingSlot } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import {
  SeriesRankTargetFilter,
  SlotMixRule,
} from '../../../types/mixPreset.types';
import { CategoryTag } from '../../../types/tag.types';
import { MixRecipeId } from '../../../utils/collisionDetector';
import { extractEpisodeSeriesInfo } from '../../../utils/seriesExtractor';
import {
  BuilderScopeMatchMode,
  RANK_ORDER_1_TO_5,
  RankNumber,
} from './builder.types';

export interface SeriesOrderedEpisode {
  episode: Episode;
  episodeNo: number;
}

export interface SeriesLookbackBlockedInfo {
  episodeId: string;
  episodeNo: number;
  rank: number;
  publishDate: string;
}

export interface SeriesLookbackBlocklistResult {
  blockedFootageIds: Set<string>;
  blockedEpisodeMap: Record<string, SeriesLookbackBlockedInfo>;
  checkedEpisodesCount: number;
}

/**
 * Returns all historical episodes belonging to `activeSeriesKey`, ordered newest -> oldest.
 */
export function getSeriesOrderedEpisodes(
  episodes: Episode[],
  activeSeriesKey: string,
  tagMap: Record<string, CategoryTag>
): SeriesOrderedEpisode[] {
  if (!activeSeriesKey) return [];

  const matched: SeriesOrderedEpisode[] = [];
  for (const ep of episodes) {
    const info = extractEpisodeSeriesInfo(ep, tagMap);
    if (info.seriesKey === activeSeriesKey) {
      matched.push({
        episode: ep,
        episodeNo: Math.max(1, info.parsedEpisodeNo || ep.categoryEpisodeNo || 1),
      });
    }
  }

  matched.sort((a, b) => {
    if (b.episodeNo !== a.episodeNo) {
      return b.episodeNo - a.episodeNo;
    }
    const pubB = b.episode.publishDate || '';
    const pubA = a.episode.publishDate || '';
    if (pubB !== pubA) {
      return pubB.localeCompare(pubA);
    }
    return (b.episode.createdAt || '').localeCompare(a.episode.createdAt || '');
  });

  return matched;
}

/**
 * Builds the lookback blocklist from the latest `lookbackCount` episodes of the active series.
 * If the series has fewer than `lookbackCount` episodes, blocks all available prior episodes.
 */
export function buildSeriesLookbackBlocklist(
  seriesEpisodes: SeriesOrderedEpisode[],
  lookbackCount: number
): SeriesLookbackBlocklistResult {
  const blockedFootageIds = new Set<string>();
  const blockedEpisodeMap: Record<string, SeriesLookbackBlockedInfo> = {};

  if (lookbackCount <= 0 || seriesEpisodes.length === 0) {
    return {
      blockedFootageIds,
      blockedEpisodeMap,
      checkedEpisodesCount: 0,
    };
  }

  const targetEpisodes = seriesEpisodes.slice(0, lookbackCount);
  for (const { episode, episodeNo } of targetEpisodes) {
    for (const slot of episode.rankings) {
      if (!slot.footageId) continue;
      blockedFootageIds.add(slot.footageId);
      if (!blockedEpisodeMap[slot.footageId]) {
        blockedEpisodeMap[slot.footageId] = {
          episodeId: episode.id,
          episodeNo,
          rank: slot.rank,
          publishDate: episode.publishDate,
        };
      }
    }
  }

  return {
    blockedFootageIds,
    blockedEpisodeMap,
    checkedEpisodesCount: targetEpisodes.length,
  };
}

/**
 * Converts one of the 4 standard recipes into 5 explicit SlotMixRules (ranks 1..5).
 */
export function createDefaultSlotRulesForRecipe(
  recipeId: MixRecipeId,
  existingLockedMap?: Partial<Record<RankNumber, boolean>>
): SlotMixRule[] {
  const buildRule = (
    rank: RankNumber,
    sourceType: SlotMixRule['sourceType'],
    minRestDays = 0
  ): SlotMixRule => ({
    rank,
    locked: Boolean(existingLockedMap?.[rank]),
    sourceType,
    minRestDays,
    seriesLookbackCount: 5,
    targetRankFilter: 'ANY',
    crossCategory: false,
  });

  if (recipeId === 'FORMULA_3_NEW_2_FRESH') {
    return [
      buildRule(1, 'NEW'),
      buildRule(2, 'NEW'),
      buildRule(3, 'NEW'),
      buildRule(4, 'FRESH'),
      buildRule(5, 'FRESH'),
    ];
  }

  if (recipeId === 'FORMULA_ALL_NEW') {
    return RANK_ORDER_1_TO_5.map((r) => buildRule(r, 'NEW'));
  }

  if (recipeId === 'FORMULA_CLASSIC_RETRO_60D') {
    return RANK_ORDER_1_TO_5.map((r) => buildRule(r, 'RETRO_CUSTOM', 60));
  }

  // Default: FORMULA_2_NEW_3_FRESH (Rank 1 & 2 NEW + Rank 3..5 FRESH)
  return [
    buildRule(1, 'NEW'),
    buildRule(2, 'NEW'),
    buildRule(3, 'FRESH'),
    buildRule(4, 'FRESH'),
    buildRule(5, 'FRESH'),
  ];
}

function matchesSeriesRankFilter(
  rank: number,
  filter: SeriesRankTargetFilter | undefined
): boolean {
  switch (filter) {
    case 'RANK_1':
      return rank === 1;
    case 'RANK_2':
      return rank === 2;
    case 'RANK_3':
      return rank === 3;
    case 'RANK_4':
      return rank === 4;
    case 'RANK_5':
      return rank === 5;
    case 'TOP_3':
      return rank >= 1 && rank <= 3;
    case 'ANY':
    default:
      return true;
  }
}

function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickBestNonCollidingSingle(
  candidates: ComputedFootage[],
  alreadyPicked: ComputedFootage[]
): ComputedFootage | null {
  if (candidates.length === 0) return null;
  const shuffled = shuffleArray(candidates);
  const nonColliding = shuffled.find(
    (cand) =>
      !alreadyPicked.some(
        (existing) => (existing.coUsedWithMap[cand.id] || 0) > 0
      )
  );
  return nonColliding || shuffled[0];
}

export interface CustomSlotPickOutcome {
  rank: RankNumber;
  footage: ComputedFootage | null;
  isCallbackSlot: boolean;
  callbackSourceLabel?: string;
  isCustomOverride?: boolean;
  lockedPreserved?: boolean;
  shortfallReason?: string;
}

export interface CustomSlotMixResult {
  outcomesByRank: Record<RankNumber, CustomSlotPickOutcome>;
  matchedCount: number;
  missingRanks: RankNumber[];
}

/**
 * Constraint-First Slot-by-Slot Mix Engine:
 * 1. Preserves locked slots first.
 * 2. Resolves SERIES_HISTORY (Callback) slots (narrowest first) — intentionally bypassing Lookback & Cooldown.
 * 3. Resolves narrow stock slots (NEW / RETRO_CUSTOM / FRESH with minRestDays) before ANY_USABLE — strictly respecting Series Lookback Guard.
 */
export function generateCustomSlotMix(params: {
  allFootage: ComputedFootage[];
  computedFootageMap: Record<string, ComputedFootage>;
  slotRules: SlotMixRule[];
  existingRankings: EpisodeRankingSlot[];
  preferredTagIds: string[];
  tagMatchMode: BuilderScopeMatchMode;
  globalAllowCrossCategory: boolean;
  seriesEpisodes: SeriesOrderedEpisode[];
  seriesLookbackBlockedIds: Set<string>;
  /**
   * When true, SERIES_HISTORY (callback) slots strictly respect `seriesLookbackBlockedIds`
   * so no footage from the guarded latest N episodes can ever be picked.
   */
  enforceLookbackOnHistory?: boolean;
}): CustomSlotMixResult {
  const {
    allFootage,
    computedFootageMap,
    slotRules,
    existingRankings,
    preferredTagIds,
    tagMatchMode,
    globalAllowCrossCategory,
    seriesEpisodes,
    seriesLookbackBlockedIds,
    enforceLookbackOnHistory = false,
  } = params;

  const cleanTagIds = preferredTagIds.filter(Boolean);
  const matchesTags = (ft: ComputedFootage, crossCategory?: boolean) => {
    if (crossCategory || globalAllowCrossCategory || cleanTagIds.length === 0) {
      return true;
    }
    return tagMatchMode === 'AND'
      ? cleanTagIds.every((tid) => ft.tags.includes(tid))
      : cleanTagIds.some((tid) => ft.tags.includes(tid));
  };

  const ruleMap = new Map<RankNumber, SlotMixRule>();
  for (const r of slotRules) {
    ruleMap.set(r.rank, r);
  }

  const usedIds = new Set<string>();
  const pickedStockFootage: ComputedFootage[] = [];
  const outcomesByRank = {} as Record<RankNumber, CustomSlotPickOutcome>;

  // Phase 1: Preserve locked slots that already have a clip
  for (const rankNum of RANK_ORDER_1_TO_5) {
    const rule = ruleMap.get(rankNum);
    const existingSlot = existingRankings.find((s) => s.rank === rankNum);
    if (rule?.locked && existingSlot?.footageId) {
      const existingFt = computedFootageMap[existingSlot.footageId] || null;
      if (existingFt) {
        usedIds.add(existingFt.id);
        if (!existingSlot.isCallbackSlot) {
          pickedStockFootage.push(existingFt);
        }
        outcomesByRank[rankNum] = {
          rank: rankNum,
          footage: existingFt,
          isCallbackSlot: Boolean(existingSlot.isCallbackSlot),
          callbackSourceLabel: existingSlot.callbackSourceLabel,
          isCustomOverride: existingSlot.isCustomOverride,
          lockedPreserved: true,
        };
      }
    }
  }

  // Phase 2: Resolve SERIES_HISTORY callback slots (narrowest lookback & rank filter first)
  const historyRules = RANK_ORDER_1_TO_5.map((r) => ruleMap.get(r))
    .filter(
      (r): r is SlotMixRule =>
        Boolean(r) && !outcomesByRank[r!.rank] && r!.sourceType === 'SERIES_HISTORY'
    )
    .sort((a, b) => {
      const winA = a.seriesLookbackCount === 0 ? 999 : a.seriesLookbackCount ?? 5;
      const winB = b.seriesLookbackCount === 0 ? 999 : b.seriesLookbackCount ?? 5;
      if (winA !== winB) return winA - winB;
      const specificA = a.targetRankFilter && a.targetRankFilter !== 'ANY' ? 0 : 1;
      const specificB = b.targetRankFilter && b.targetRankFilter !== 'ANY' ? 0 : 1;
      return specificA - specificB;
    });

  for (const rule of historyRules) {
    const lookbackWin = rule.seriesLookbackCount ?? 5;
    const windowEpisodes =
      lookbackWin === 0
        ? seriesEpisodes
        : seriesEpisodes.slice(0, lookbackWin);

    const candidateEntries: {
      footage: ComputedFootage;
      episodeNo: number;
      originalRank: number;
    }[] = [];

    for (const { episode, episodeNo } of windowEpisodes) {
      for (const slot of episode.rankings) {
        if (!slot.footageId) continue;
        if (usedIds.has(slot.footageId)) continue;
        if (
          enforceLookbackOnHistory &&
          seriesLookbackBlockedIds.has(slot.footageId)
        ) {
          continue;
        }
        if (!matchesSeriesRankFilter(slot.rank, rule.targetRankFilter)) {
          continue;
        }
        const ft = computedFootageMap[slot.footageId];
        if (!ft) continue;
        if (!candidateEntries.some((c) => c.footage.id === ft.id)) {
          candidateEntries.push({
            footage: ft,
            episodeNo,
            originalRank: slot.rank,
          });
        }
      }
    }

    if (candidateEntries.length > 0) {
      const chosen = shuffleArray(candidateEntries)[0];
      usedIds.add(chosen.footage.id);
      outcomesByRank[rule.rank] = {
        rank: rule.rank,
        footage: chosen.footage,
        isCallbackSlot: true,
        callbackSourceLabel: `EP.${chosen.episodeNo} · อันดับ ${chosen.originalRank}`,
      };
    } else {
      outcomesByRank[rule.rank] = {
        rank: rule.rank,
        footage: null,
        isCallbackSlot: true,
        shortfallReason: enforceLookbackOnHistory
          ? 'ไม่พบคลิปเก่าตามเงื่อนไขที่พ้นช่วงกันซ้ำล่าสุด'
          : 'ไม่พบฟุตในประวัติซีรีส์ตามเงื่อนไขช่องนี้',
      };
    }
  }

  // Phase 3: Resolve remaining unlocked stock slots (narrowest constraint first)
  const stockPriority = (sourceType: SlotMixRule['sourceType']) => {
    if (sourceType === 'NEW') return 0;
    if (sourceType === 'RETRO_CUSTOM') return 1;
    if (sourceType === 'FRESH') return 2;
    return 3;
  };

  const stockRules = RANK_ORDER_1_TO_5.map((r) => ruleMap.get(r))
    .filter(
      (r): r is SlotMixRule =>
        Boolean(r) && !outcomesByRank[r!.rank] && r!.sourceType !== 'SERIES_HISTORY'
    )
    .sort((a, b) => {
      const pDiff = stockPriority(a.sourceType) - stockPriority(b.sourceType);
      if (pDiff !== 0) return pDiff;
      return (b.minRestDays || 0) - (a.minRestDays || 0);
    });

  for (const rule of stockRules) {
    const minDays = rule.minRestDays ?? (rule.sourceType === 'RETRO_CUSTOM' ? 60 : 0);

    const eligible = allFootage.filter((ft) => {
      if (usedIds.has(ft.id)) return false;
      if (seriesLookbackBlockedIds.has(ft.id)) return false;
      if (!matchesTags(ft, rule.crossCategory)) return false;

      if (rule.sourceType === 'NEW') {
        return ft.cooldownStatus === 'NEW_UNTOUCHED';
      }
      if (rule.sourceType === 'RETRO_CUSTOM') {
        return (
          ft.cooldownStatus === 'READY_FRESH' &&
          (ft.daysSinceLastUsed ?? 0) >= minDays
        );
      }
      if (rule.sourceType === 'FRESH') {
        return (
          ft.cooldownStatus === 'READY_FRESH' &&
          (minDays <= 0 || (ft.daysSinceLastUsed ?? 0) >= minDays)
        );
      }
      // ANY_USABLE
      return (
        ft.cooldownStatus === 'NEW_UNTOUCHED' ||
        ft.cooldownStatus === 'READY_FRESH'
      );
    });

    const chosen = pickBestNonCollidingSingle(eligible, pickedStockFootage);
    if (chosen) {
      usedIds.add(chosen.id);
      pickedStockFootage.push(chosen);
      outcomesByRank[rule.rank] = {
        rank: rule.rank,
        footage: chosen,
        isCallbackSlot: false,
      };
    } else {
      outcomesByRank[rule.rank] = {
        rank: rule.rank,
        footage: null,
        isCallbackSlot: false,
        shortfallReason: 'ไม่มีฟุตพร้อมใช้ที่ผ่านเงื่อนไขช่องนี้',
      };
    }
  }

  let matchedCount = 0;
  const missingRanks: RankNumber[] = [];
  for (const rankNum of RANK_ORDER_1_TO_5) {
    if (!outcomesByRank[rankNum]) {
      outcomesByRank[rankNum] = {
        rank: rankNum,
        footage: null,
        isCallbackSlot: false,
      };
    }
    if (outcomesByRank[rankNum].footage) {
      matchedCount += 1;
    } else {
      missingRanks.push(rankNum);
    }
  }

  return {
    outcomesByRank,
    matchedCount,
    missingRanks,
  };
}
