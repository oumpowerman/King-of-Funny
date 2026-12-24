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

export type SeriesLookbackReason = 'LATEST_EP_NO' | 'LATEST_CREATED' | 'BOTH';

export interface SeriesLookbackBlockedInfo {
  episodeId: string;
  episodeTitle: string;
  episodeNo: number;
  rank: number;
  publishDate: string;
  sourceReason: SeriesLookbackReason;
}

export interface SeriesLookbackSlotViolation {
  rank: number;
  footage: ComputedFootage;
  episodeId: string;
  episodeTitle: string;
  episodeNo: number;
  matchedRank: number;
  publishDate: string;
  sourceReason: SeriesLookbackReason;
}

export interface SeriesLookbackBlocklistResult {
  blockedFootageIds: Set<string>;
  blockedEpisodeMap: Record<string, SeriesLookbackBlockedInfo>;
  guardedEpisodeIds: Set<string>;
  checkedEpisodesCount: number;
  checkedByEpNoCount: number;
  checkedByCreatedCount: number;
}

function parseNumericEpisodeId(episodeId: string): number {
  const match = episodeId.match(/(\d+)$/);
  if (!match) return 0;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) ? num : 0;
}

function compareByRecencyDesc(a: SeriesOrderedEpisode, b: SeriesOrderedEpisode): number {
  const createdB = b.episode.createdAt || '';
  const createdA = a.episode.createdAt || '';
  if (createdB !== createdA) {
    return createdB.localeCompare(createdA);
  }
  const pubB = b.episode.publishDate || '';
  const pubA = a.episode.publishDate || '';
  if (pubB !== pubA) {
    return pubB.localeCompare(pubA);
  }
  const idDiff = parseNumericEpisodeId(b.episode.id) - parseNumericEpisodeId(a.episode.id);
  if (idDiff !== 0) {
    return idDiff;
  }
  return b.episodeNo - a.episodeNo;
}

/**
 * Returns all historical episodes belonging to `activeSeriesKey`, ordered newest -> oldest by EP number.
 * Optionally excludes `excludeEpisodeId` (used when editing an existing episode).
 */
export function getSeriesOrderedEpisodes(
  episodes: Episode[],
  activeSeriesKey: string,
  tagMap: Record<string, CategoryTag>,
  excludeEpisodeId?: string | null
): SeriesOrderedEpisode[] {
  if (!activeSeriesKey) return [];

  const matched: SeriesOrderedEpisode[] = [];
  for (const ep of episodes) {
    if (excludeEpisodeId && ep.id === excludeEpisodeId) continue;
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
 * Builds the Union Lookback blocklist from the active series:
 * Union of (latest `lookbackCount` episodes by EP number) AND (latest `lookbackCount` episodes by creation/publish recency).
 * This protects against backfilling older EP numbers (e.g., EP.4 when the series is at EP.20) while still guarding the highest EP numbers.
 */
export function buildSeriesLookbackBlocklist(
  seriesEpisodes: SeriesOrderedEpisode[],
  lookbackCount: number
): SeriesLookbackBlocklistResult {
  const blockedFootageIds = new Set<string>();
  const blockedEpisodeMap: Record<string, SeriesLookbackBlockedInfo> = {};
  const guardedEpisodeIds = new Set<string>();

  if (lookbackCount <= 0 || seriesEpisodes.length === 0) {
    return {
      blockedFootageIds,
      blockedEpisodeMap,
      guardedEpisodeIds,
      checkedEpisodesCount: 0,
      checkedByEpNoCount: 0,
      checkedByCreatedCount: 0,
    };
  }

  const latestByEpNo = seriesEpisodes.slice(0, lookbackCount);
  const latestByCreated = [...seriesEpisodes]
    .sort(compareByRecencyDesc)
    .slice(0, lookbackCount);

  const byEpNoIds = new Set<string>(latestByEpNo.map((item) => item.episode.id));
  const byCreatedIds = new Set<string>(latestByCreated.map((item) => item.episode.id));

  // Build deduplicated union preserving EP-no priority first, then recency-only episodes
  const unionEpisodes: Array<{
    entry: SeriesOrderedEpisode;
    reason: SeriesLookbackReason;
  }> = [];

  for (const entry of latestByEpNo) {
    const epId = entry.episode.id;
    guardedEpisodeIds.add(epId);
    unionEpisodes.push({
      entry,
      reason: byCreatedIds.has(epId) ? 'BOTH' : 'LATEST_EP_NO',
    });
  }

  for (const entry of latestByCreated) {
    const epId = entry.episode.id;
    if (byEpNoIds.has(epId)) continue;
    guardedEpisodeIds.add(epId);
    unionEpisodes.push({
      entry,
      reason: 'LATEST_CREATED',
    });
  }

  for (const { entry, reason } of unionEpisodes) {
    const { episode, episodeNo } = entry;
    for (const slot of episode.rankings) {
      if (!slot.footageId) continue;
      blockedFootageIds.add(slot.footageId);
      if (!blockedEpisodeMap[slot.footageId]) {
        blockedEpisodeMap[slot.footageId] = {
          episodeId: episode.id,
          episodeTitle: episode.title,
          episodeNo,
          rank: slot.rank,
          publishDate: episode.publishDate,
          sourceReason: reason,
        };
      }
    }
  }

  return {
    blockedFootageIds,
    blockedEpisodeMap,
    guardedEpisodeIds,
    checkedEpisodesCount: unionEpisodes.length,
    checkedByEpNoCount: latestByEpNo.length,
    checkedByCreatedCount: latestByCreated.length,
  };
}

/**
 * Checks currently selected rankings against a Series Lookback blocklist map
 * to produce structured soft-gate violations (e.g., if user manually picked a revealed recent clip
 * or disabled lookback in the picker).
 */
export function findSeriesLookbackViolations(
  rankings: EpisodeRankingSlot[],
  blockedEpisodeMap: Record<string, SeriesLookbackBlockedInfo>,
  computedFootageMap: Record<string, ComputedFootage>
): SeriesLookbackSlotViolation[] {
  const violations: SeriesLookbackSlotViolation[] = [];
  for (const slot of rankings) {
    if (!slot.footageId) continue;
    const blocked = blockedEpisodeMap[slot.footageId];
    if (!blocked) continue;
    const footage = computedFootageMap[slot.footageId];
    if (!footage) continue;
    violations.push({
      rank: slot.rank,
      footage,
      episodeId: blocked.episodeId,
      episodeTitle: blocked.episodeTitle,
      episodeNo: blocked.episodeNo,
      matchedRank: blocked.rank,
      publishDate: blocked.publishDate,
      sourceReason: blocked.sourceReason,
    });
  }
  return violations.sort((a, b) => a.rank - b.rank);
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
 * 2. Resolves SERIES_HISTORY (Callback) slots (narrowest first) — respecting Series Lookback Guard by default (`enforceLookbackOnHistory = true`).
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
   * When true (default), SERIES_HISTORY (callback) slots strictly respect `seriesLookbackBlockedIds`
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
    enforceLookbackOnHistory = true,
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
