import { Episode, EpisodeRankingSlot } from '../types/episode.types';
import { ComputedFootage } from '../types/footage.types';

export type MixRecipeId =
  | 'FORMULA_2_NEW_3_FRESH'
  | 'FORMULA_3_NEW_2_FRESH'
  | 'FORMULA_CLASSIC_RETRO_60D'
  | 'FORMULA_ALL_NEW';

export interface PairwiseCollisionWarning {
  footageA: ComputedFootage;
  footageB: ComputedFootage;
  rankA: number;
  rankB: number;
  sharedEpisodes: {
    episodeId: string;
    episodeTitle: string;
    publishDate: string;
  }[];
}

export interface CooldownSlotViolation {
  footage: ComputedFootage;
  rank: number;
  daysSinceLastUsed: number | null;
  lastEpisodeId: string;
}

export interface VelocitySlotWarning {
  footage: ComputedFootage;
  rank: number;
  usageLast90Days: number;
  averageDaysBetweenUses: number | null;
}

export interface EpisodeSimilarityComparisonItem {
  currentRank: number;
  footageId: string;
  footageTitle: string;
  matchedRankInOriginal: number | null;
  status: 'EXACT_RANK' | 'SWAPPED_RANK' | 'NEW_CLIP';
}

export interface EpisodeSimilarityMatch {
  matchedEpisode: Episode;
  similarityPercentage: number; // 0..100%
  sharedCount: number;          // 0..5 clips
  isExactRankMatch: boolean;    // all 5 clips match in exact identical ranks
  isReordered100: boolean;      // all 5 clips match, but ranks were swapped
  severity:
    | 'EXACT_DUPLICATE_100'
    | 'REORDERED_DUPLICATE_100'
    | 'HIGH_SIMILARITY'
    | 'MODERATE_SIMILARITY'
    | 'LOW';
  rankComparisons: EpisodeSimilarityComparisonItem[];
}

export interface ScatteredOverlapEpisodeContributor {
  episode: Episode;
  sharedCount: number;
  sharedFootageIds: string[];
  sharedRanks: number[];
}

export interface ScatteredEpisodeOverlapMatch {
  episodeA: ScatteredOverlapEpisodeContributor;
  episodeB: ScatteredOverlapEpisodeContributor;
  combinedSharedCount: number; // 4 or 5
  combinedPercentage: number;  // 80 or 100
  combinedFootageIds: string[];
  /** True when neither episode alone reaches >= 3/5 (e.g. classic 2 + 2 + 1) */
  isPureScattered: boolean;
}

export interface EpisodeValidationReport {
  cooldownViolations: CooldownSlotViolation[];
  velocityWarnings: VelocitySlotWarning[];
  pairwiseCollisions: PairwiseCollisionWarning[];
  topSimilarityMatch: EpisodeSimilarityMatch | null;
  similarityMatches: EpisodeSimilarityMatch[];
  topScatteredOverlap: ScatteredEpisodeOverlapMatch | null;
  scatteredOverlaps: ScatteredEpisodeOverlapMatch[];
  isClean: boolean;
}

/**
 * High-performance Inverted Index Map: footageId -> array of { episode: Episode, rank: number }
 * Enables O(1) sub-millisecond candidate lookup even with 5,000+ footages and thousands of episodes.
 */
export function buildFootageToEpisodeIndex(
  episodes: Episode[],
  editingEpisodeId?: string | null
): Map<string, { episode: Episode; rank: number }[]> {
  const index = new Map<string, { episode: Episode; rank: number }[]>();
  for (const ep of episodes) {
    if (editingEpisodeId && ep.id === editingEpisodeId) continue;
    for (const slot of ep.rankings) {
      if (!slot.footageId) continue;
      const list = index.get(slot.footageId) || [];
      list.push({ episode: ep, rank: slot.rank });
      index.set(slot.footageId, list);
    }
  }
  return index;
}

/**
 * Calculates Episode-Level Similarity Index across all historical episodes using Inverted Index.
 */
export function calculateEpisodeSimilarity(
  filledSlots: { rank: number; footage: ComputedFootage }[],
  episodes: Episode[],
  editingEpisodeId?: string | null,
  prebuiltIndex?: Map<string, { episode: Episode; rank: number }[]>
): { topSimilarityMatch: EpisodeSimilarityMatch | null; similarityMatches: EpisodeSimilarityMatch[] } {
  if (filledSlots.length === 0) {
    return { topSimilarityMatch: null, similarityMatches: [] };
  }

  const index = prebuiltIndex || buildFootageToEpisodeIndex(episodes, editingEpisodeId);

  // Group candidate episodes that share at least one footage
  const candidateMap = new Map<
    string,
    {
      episode: Episode;
      sharedFootageIds: Set<string>;
      rankMap: Map<string, number>;
    }
  >();

  for (const slot of filledSlots) {
    const occurrences = index.get(slot.footage.id);
    if (!occurrences) continue;

    for (const item of occurrences) {
      const epId = item.episode.id;
      let candidate = candidateMap.get(epId);
      if (!candidate) {
        candidate = {
          episode: item.episode,
          sharedFootageIds: new Set<string>(),
          rankMap: new Map<string, number>(),
        };
        candidateMap.set(epId, candidate);
      }
      candidate.sharedFootageIds.add(slot.footage.id);
      candidate.rankMap.set(slot.footage.id, item.rank);
    }
  }

  const matches: EpisodeSimilarityMatch[] = [];

  for (const candidate of candidateMap.values()) {
    const sharedCount = candidate.sharedFootageIds.size;
    if (sharedCount < 2) continue; // Only evaluate if 2 or more clips collide

    const similarityPercentage = Math.round((sharedCount / 5) * 100);

    let exactRankCount = 0;
    const rankComparisons: EpisodeSimilarityComparisonItem[] = filledSlots.map((slot) => {
      const matchedRank = candidate.rankMap.get(slot.footage.id) ?? null;
      let status: 'EXACT_RANK' | 'SWAPPED_RANK' | 'NEW_CLIP' = 'NEW_CLIP';
      if (matchedRank !== null) {
        if (matchedRank === slot.rank) {
          status = 'EXACT_RANK';
          exactRankCount++;
        } else {
          status = 'SWAPPED_RANK';
        }
      }
      return {
        currentRank: slot.rank,
        footageId: slot.footage.id,
        footageTitle: slot.footage.title,
        matchedRankInOriginal: matchedRank,
        status,
      };
    });

    const isAll5Filled = filledSlots.length === 5;
    const isExactRankMatch = isAll5Filled && sharedCount === 5 && exactRankCount === 5;
    const isReordered100 = isAll5Filled && sharedCount === 5 && !isExactRankMatch;

    let severity: EpisodeSimilarityMatch['severity'] = 'LOW';
    if (isExactRankMatch) {
      severity = 'EXACT_DUPLICATE_100';
    } else if (isReordered100) {
      severity = 'REORDERED_DUPLICATE_100';
    } else if (similarityPercentage >= 60) {
      severity = 'HIGH_SIMILARITY';
    } else if (similarityPercentage >= 40) {
      severity = 'MODERATE_SIMILARITY';
    }

    matches.push({
      matchedEpisode: candidate.episode,
      similarityPercentage,
      sharedCount,
      isExactRankMatch,
      isReordered100,
      severity,
      rankComparisons,
    });
  }

  // Sort by highest similarity percentage descending, then exact match first
  matches.sort((a, b) => {
    if (b.similarityPercentage !== a.similarityPercentage) {
      return b.similarityPercentage - a.similarityPercentage;
    }
    if (a.isExactRankMatch !== b.isExactRankMatch) {
      return a.isExactRankMatch ? -1 : 1;
    }
    if (a.isReordered100 !== b.isReordered100) {
      return a.isReordered100 ? -1 : 1;
    }
    return new Date(b.matchedEpisode.publishDate).getTime() - new Date(a.matchedEpisode.publishDate).getTime();
  });

  const topMatch = matches.length > 0 && matches[0].similarityPercentage >= 40 ? matches[0] : null;

  return {
    topSimilarityMatch: topMatch,
    similarityMatches: matches,
  };
}

function countBits5(mask: number): number {
  let n = mask & 0b11111;
  let count = 0;
  while (n > 0) {
    count += n & 1;
    n >>= 1;
  }
  return count;
}

function getEpisodeRecencyKey(ep: Episode): string {
  return `${ep.publishDate || '0000-00-00'}|${ep.createdAt || ''}|${ep.id}`;
}

/**
 * Detects cross-episode scattered overlap where any 2 distinct historical episodes
 * together cover >= 4 out of 5 currently selected clips (e.g. 2+2+1, 2+3, 3+1).
 *
 * Uses a 5-bit bitmask bucket reduction:
 * All historical episodes collapse into at most 31 non-zero mask buckets,
 * bounding pairwise evaluation to <= 465 bitwise checks (< 0.1ms even with 10,000+ episodes).
 */
export function calculateScatteredEpisodeOverlaps(
  filledSlots: { rank: number; footage: ComputedFootage }[],
  episodes: Episode[],
  editingEpisodeId?: string | null,
  prebuiltIndex?: Map<string, { episode: Episode; rank: number }[]>,
  minCombinedClips = 4
): {
  topScatteredOverlap: ScatteredEpisodeOverlapMatch | null;
  scatteredOverlaps: ScatteredEpisodeOverlapMatch[];
} {
  // Deduplicate slots by footageId (max 5 unique clips)
  const uniqueSlots: { rank: number; footage: ComputedFootage }[] = [];
  const seenFootageIds = new Set<string>();
  for (const slot of filledSlots) {
    if (seenFootageIds.has(slot.footage.id)) continue;
    seenFootageIds.add(slot.footage.id);
    uniqueSlots.push(slot);
    if (uniqueSlots.length >= 5) break;
  }

  if (uniqueSlots.length < minCombinedClips) {
    return { topScatteredOverlap: null, scatteredOverlaps: [] };
  }

  const index =
    prebuiltIndex || buildFootageToEpisodeIndex(episodes, editingEpisodeId);

  const episodeBitmasks = new Map<
    string,
    {
      episode: Episode;
      mask: number;
      sharedFootageIds: string[];
      sharedRanks: number[];
    }
  >();

  for (let bitIdx = 0; bitIdx < uniqueSlots.length; bitIdx++) {
    const slot = uniqueSlots[bitIdx];
    const occurrences = index.get(slot.footage.id);
    if (!occurrences) continue;
    const bit = 1 << bitIdx;

    for (const item of occurrences) {
      const ep = item.episode;
      if (editingEpisodeId && ep.id === editingEpisodeId) continue;

      let entry = episodeBitmasks.get(ep.id);
      if (!entry) {
        entry = {
          episode: ep,
          mask: 0,
          sharedFootageIds: [],
          sharedRanks: [],
        };
        episodeBitmasks.set(ep.id, entry);
      }
      if ((entry.mask & bit) === 0) {
        entry.mask |= bit;
        entry.sharedFootageIds.push(slot.footage.id);
        entry.sharedRanks.push(slot.rank);
      }
    }
  }

  // Collapse candidates into at most 31 bitmask buckets, keeping the newest episode per exact mask
  const bestByMask = new Map<
    number,
    {
      episode: Episode;
      mask: number;
      sharedCount: number;
      sharedFootageIds: string[];
      sharedRanks: number[];
      recencyKey: string;
    }
  >();

  for (const entry of episodeBitmasks.values()) {
    const sharedCount = countBits5(entry.mask);
    if (sharedCount === 0) continue;
    const recencyKey = getEpisodeRecencyKey(entry.episode);
    const existing = bestByMask.get(entry.mask);
    if (!existing || recencyKey > existing.recencyKey) {
      bestByMask.set(entry.mask, {
        episode: entry.episode,
        mask: entry.mask,
        sharedCount,
        sharedFootageIds: entry.sharedFootageIds,
        sharedRanks: entry.sharedRanks,
        recencyKey,
      });
    }
  }

  const buckets = Array.from(bestByMask.values());
  const matches: ScatteredEpisodeOverlapMatch[] = [];

  for (let i = 0; i < buckets.length; i++) {
    for (let j = i + 1; j < buckets.length; j++) {
      const b1 = buckets[i];
      const b2 = buckets[j];
      if (b1.episode.id === b2.episode.id) continue;

      // Both episodes must strictly contribute at least 1 unique clip not in the other
      if ((b1.mask & ~b2.mask) === 0 || (b2.mask & ~b1.mask) === 0) {
        continue;
      }

      const unionMask = b1.mask | b2.mask;
      const combinedSharedCount = countBits5(unionMask);
      if (combinedSharedCount < minCombinedClips) continue;

      const combinedFootageIds: string[] = [];
      for (let bitIdx = 0; bitIdx < uniqueSlots.length; bitIdx++) {
        if ((unionMask & (1 << bitIdx)) !== 0) {
          combinedFootageIds.push(uniqueSlots[bitIdx].footage.id);
        }
      }

      // Order contributor A first (higher sharedCount, then newer)
      const [first, second] =
        b1.sharedCount > b2.sharedCount ||
        (b1.sharedCount === b2.sharedCount && b1.recencyKey >= b2.recencyKey)
          ? [b1, b2]
          : [b2, b1];

      matches.push({
        episodeA: {
          episode: first.episode,
          sharedCount: first.sharedCount,
          sharedFootageIds: first.sharedFootageIds,
          sharedRanks: first.sharedRanks,
        },
        episodeB: {
          episode: second.episode,
          sharedCount: second.sharedCount,
          sharedFootageIds: second.sharedFootageIds,
          sharedRanks: second.sharedRanks,
        },
        combinedSharedCount,
        combinedPercentage: Math.round((combinedSharedCount / 5) * 100),
        combinedFootageIds,
        isPureScattered: first.sharedCount < 3 && second.sharedCount < 3,
      });
    }
  }

  matches.sort((a, b) => {
    if (b.combinedSharedCount !== a.combinedSharedCount) {
      return b.combinedSharedCount - a.combinedSharedCount;
    }
    const minShareA = Math.min(a.episodeA.sharedCount, a.episodeB.sharedCount);
    const minShareB = Math.min(b.episodeA.sharedCount, b.episodeB.sharedCount);
    if (minShareB !== minShareA) {
      return minShareB - minShareA;
    }
    const recencyA =
      getEpisodeRecencyKey(a.episodeA.episode) >= getEpisodeRecencyKey(a.episodeB.episode)
        ? getEpisodeRecencyKey(a.episodeA.episode)
        : getEpisodeRecencyKey(a.episodeB.episode);
    const recencyB =
      getEpisodeRecencyKey(b.episodeA.episode) >= getEpisodeRecencyKey(b.episodeB.episode)
        ? getEpisodeRecencyKey(b.episodeA.episode)
        : getEpisodeRecencyKey(b.episodeB.episode);
    return recencyB.localeCompare(recencyA);
  });

  const capped = matches.slice(0, 5);
  return {
    topScatteredOverlap: capped[0] || null,
    scatteredOverlaps: capped,
  };
}

export function analyzeEpisodeCollisions(
  rankings: EpisodeRankingSlot[],
  computedFootageMap: Record<string, ComputedFootage>,
  episodes: Episode[],
  editingEpisodeId?: string | null,
  prebuiltIndex?: Map<string, { episode: Episode; rank: number }[]>
): EpisodeValidationReport {
  const cooldownViolations: CooldownSlotViolation[] = [];
  const velocityWarnings: VelocitySlotWarning[] = [];
  const pairwiseCollisions: PairwiseCollisionWarning[] = [];

  const filledSlots = rankings
    .filter((slot): slot is EpisodeRankingSlot & { footageId: string } => Boolean(slot.footageId))
    .map((slot) => ({
      rank: slot.rank,
      footage: computedFootageMap[slot.footageId],
      isCallbackSlot: Boolean(slot.isCallbackSlot),
    }))
    .filter((item) => Boolean(item.footage));

  for (const item of filledSlots) {
    if (item.isCallbackSlot) continue;
    if (item.footage.cooldownStatus === 'RECENT_COOLDOWN') {
      cooldownViolations.push({
        footage: item.footage,
        rank: item.rank,
        daysSinceLastUsed: item.footage.daysSinceLastUsed,
        lastEpisodeId: item.footage.usageHistory[0]?.episodeId || '-',
      });
    } else if (item.footage.cooldownStatus === 'HIGH_VELOCITY_WARNING') {
      velocityWarnings.push({
        footage: item.footage,
        rank: item.rank,
        usageLast90Days: item.footage.usageLast90Days,
        averageDaysBetweenUses: item.footage.averageDaysBetweenUses,
      });
    }
  }

  const index =
    prebuiltIndex || buildFootageToEpisodeIndex(episodes, editingEpisodeId);

  // Pairwise historical collision check via O(1) Inverted Index intersection (exempt intentional callback slots)
  for (let i = 0; i < filledSlots.length; i++) {
    for (let j = i + 1; j < filledSlots.length; j++) {
      const slotA = filledSlots[i];
      const slotB = filledSlots[j];

      if (slotA.isCallbackSlot || slotB.isCallbackSlot) continue;
      if (slotA.footage.id === slotB.footage.id) continue;

      const occA = index.get(slotA.footage.id);
      const occB = index.get(slotB.footage.id);
      if (!occA || occA.length === 0 || !occB || occB.length === 0) continue;

      const epIdsInB = new Set<string>();
      for (const item of occB) {
        if (editingEpisodeId && item.episode.id === editingEpisodeId) continue;
        epIdsInB.add(item.episode.id);
      }

      const seenSharedIds = new Set<string>();
      const sharedEpisodes: PairwiseCollisionWarning['sharedEpisodes'] = [];
      for (const item of occA) {
        const ep = item.episode;
        if (editingEpisodeId && ep.id === editingEpisodeId) continue;
        if (!epIdsInB.has(ep.id) || seenSharedIds.has(ep.id)) continue;
        seenSharedIds.add(ep.id);
        sharedEpisodes.push({
          episodeId: ep.id,
          episodeTitle: ep.title,
          publishDate: ep.publishDate,
        });
      }

      if (sharedEpisodes.length > 0) {
        pairwiseCollisions.push({
          footageA: slotA.footage,
          footageB: slotB.footage,
          rankA: slotA.rank,
          rankB: slotB.rank,
          sharedEpisodes,
        });
      }
    }
  }

  // High-performance Episode Similarity Index Analysis (single-episode + 2-episode scattered)
  const { topSimilarityMatch, similarityMatches } = calculateEpisodeSimilarity(
    filledSlots,
    episodes,
    editingEpisodeId,
    index
  );
  const { topScatteredOverlap, scatteredOverlaps } =
    calculateScatteredEpisodeOverlaps(
      filledSlots,
      episodes,
      editingEpisodeId,
      index,
      4
    );

  return {
    cooldownViolations,
    velocityWarnings,
    pairwiseCollisions,
    topSimilarityMatch,
    similarityMatches,
    topScatteredOverlap,
    scatteredOverlaps,
    isClean:
      cooldownViolations.length === 0 &&
      pairwiseCollisions.length === 0 &&
      velocityWarnings.length === 0 &&
      (!topSimilarityMatch || topSimilarityMatch.similarityPercentage < 60) &&
      scatteredOverlaps.length === 0,
  };
}

/**
 * Helper to pick N non-colliding footages from a candidate pool, respecting already-selected items.
 */
function pickNonCollidingFromPool(
  pool: ComputedFootage[],
  countNeeded: number,
  alreadySelected: ComputedFootage[]
): ComputedFootage[] {
  const picked: ComputedFootage[] = [];
  const shuffled = [...pool].sort(() => Math.random() - 0.5);

  // Pass 1: Zero pairwise collision with alreadySelected + picked
  for (const candidate of shuffled) {
    if (picked.length >= countNeeded) break;
    if (
      alreadySelected.some((s) => s.id === candidate.id) ||
      picked.some((p) => p.id === candidate.id)
    ) {
      continue;
    }
    const allCurrent = [...alreadySelected, ...picked];
    const hasCollision = allCurrent.some(
      (existing) => (existing.coUsedWithMap[candidate.id] || 0) > 0
    );
    if (!hasCollision) {
      picked.push(candidate);
    }
  }

  // Pass 2: If still short, relax pairwise check within the eligible pool
  if (picked.length < countNeeded) {
    for (const candidate of shuffled) {
      if (picked.length >= countNeeded) break;
      if (
        !alreadySelected.some((s) => s.id === candidate.id) &&
        !picked.some((p) => p.id === candidate.id)
      ) {
        picked.push(candidate);
      }
    }
  }

  return picked;
}

/**
 * Smart Mix Recipe Engine:
 * Builds a 5-footage lineup according to the selected Mix Formula:
 * - FORMULA_2_NEW_3_FRESH: 2 NEW_UNTOUCHED + 3 READY_FRESH
 * - FORMULA_3_NEW_2_FRESH: 3 NEW_UNTOUCHED + 2 READY_FRESH
 * - FORMULA_CLASSIC_RETRO_60D: 5 READY_FRESH rested > 60 days
 * - FORMULA_ALL_NEW: 5 NEW_UNTOUCHED
 */
export function generateSmartMixByRecipe(
  allFootage: ComputedFootage[],
  recipeId: MixRecipeId,
  preferredTagIds: string[],
  allowCrossCategoryFallback = false,
  tagMatchMode: 'AND' | 'OR' = 'OR',
  excludedFootageIds?: Set<string>
): ComputedFootage[] {
  const cleanTagIds = preferredTagIds.filter(Boolean);
  const isBlocked = (ft: ComputedFootage) =>
    Boolean(excludedFootageIds && excludedFootageIds.has(ft.id));

  const eligibleFootage = excludedFootageIds?.size
    ? allFootage.filter((ft) => !isBlocked(ft))
    : allFootage;

  const matchesTags = (ft: ComputedFootage) => {
    if (cleanTagIds.length === 0) return true;
    if (tagMatchMode === 'AND') {
      return cleanTagIds.every((tid) => ft.tags.includes(tid));
    }
    return cleanTagIds.some((tid) => ft.tags.includes(tid));
  };

  const tagMatchedNew = eligibleFootage.filter(
    (ft) => ft.cooldownStatus === 'NEW_UNTOUCHED' && matchesTags(ft)
  );
  const allNew = eligibleFootage.filter(
    (ft) => ft.cooldownStatus === 'NEW_UNTOUCHED'
  );

  const tagMatchedFresh = eligibleFootage.filter(
    (ft) => ft.cooldownStatus === 'READY_FRESH' && matchesTags(ft)
  );
  const allFresh = eligibleFootage.filter(
    (ft) => ft.cooldownStatus === 'READY_FRESH'
  );

  const tagMatchedUsable = [...tagMatchedNew, ...tagMatchedFresh];

  const tagMatchedRetro60 = eligibleFootage.filter(
    (ft) =>
      ft.cooldownStatus === 'READY_FRESH' &&
      (ft.daysSinceLastUsed ?? 0) >= 60 &&
      matchesTags(ft)
  );
  const allRetro60 = eligibleFootage.filter(
    (ft) =>
      ft.cooldownStatus === 'READY_FRESH' && (ft.daysSinceLastUsed ?? 0) >= 60
  );

  let selected: ComputedFootage[] = [];

  if (recipeId === 'FORMULA_2_NEW_3_FRESH') {
    const newPool =
      allowCrossCategoryFallback && tagMatchedNew.length < 2
        ? [...tagMatchedNew, ...allNew]
        : tagMatchedNew;
    const newPicked = pickNonCollidingFromPool(newPool, 2, selected);
    selected = [...selected, ...newPicked];

    const freshPool =
      allowCrossCategoryFallback && tagMatchedFresh.length < 3
        ? [...tagMatchedFresh, ...allFresh]
        : [...tagMatchedFresh, ...tagMatchedNew];
    const freshPicked = pickNonCollidingFromPool(
      freshPool,
      5 - selected.length,
      selected
    );
    selected = [...selected, ...freshPicked];
  } else if (recipeId === 'FORMULA_3_NEW_2_FRESH') {
    const newPool =
      allowCrossCategoryFallback && tagMatchedNew.length < 3
        ? [...tagMatchedNew, ...allNew]
        : tagMatchedNew;
    const newPicked = pickNonCollidingFromPool(newPool, 3, selected);
    selected = [...selected, ...newPicked];

    const freshPool =
      allowCrossCategoryFallback && tagMatchedFresh.length < 2
        ? [...tagMatchedFresh, ...allFresh]
        : [...tagMatchedFresh, ...tagMatchedNew];
    const freshPicked = pickNonCollidingFromPool(
      freshPool,
      5 - selected.length,
      selected
    );
    selected = [...selected, ...freshPicked];
  } else if (recipeId === 'FORMULA_CLASSIC_RETRO_60D') {
    const retroPool = allowCrossCategoryFallback
      ? [...tagMatchedRetro60, ...allRetro60, ...allFresh]
      : [...tagMatchedRetro60, ...tagMatchedFresh, ...tagMatchedNew];
    selected = pickNonCollidingFromPool(retroPool, 5, []);
  } else if (recipeId === 'FORMULA_ALL_NEW') {
    const newPool = allowCrossCategoryFallback
      ? [...tagMatchedNew, ...allNew]
      : [...tagMatchedNew, ...tagMatchedFresh];
    selected = pickNonCollidingFromPool(newPool, 5, []);
  }

  // Fill remaining from the category's usable pool first
  if (selected.length < 5) {
    const extraInCat = pickNonCollidingFromPool(
      tagMatchedUsable,
      5 - selected.length,
      selected
    );
    selected = [...selected, ...extraInCat];
  }

  // Only fall back across categories if explicitly allowed or preferredTagIds is empty
  if (selected.length < 5 && (allowCrossCategoryFallback || preferredTagIds.length === 0)) {
    const fallbackPool = eligibleFootage.filter(
      (ft) => ft.cooldownStatus !== 'RECENT_COOLDOWN'
    );
    const extra = pickNonCollidingFromPool(fallbackPool, 5 - selected.length, selected);
    selected = [...selected, ...extra];
  }

  return selected.slice(0, 5);
}
