import { CategoryMatrixStat } from '../../../context/CMSContext';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeRankingSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  MixRecipeId,
  analyzeEpisodeCollisions,
  generateSmartMixByRecipe,
} from '../../../utils/collisionDetector';
import { extractDefaultRankFields } from '../../../utils/episodeScriptGenerator';
import {
  DuplicateSubcategoryWarning,
  RANK_ORDER_1_TO_5,
  RankNumber,
  RecipeShortfallNotice,
  TagLiveStockSummary,
} from './builder.types';
import { buildScopeSummaryLabel } from './builderPoolFilter';
import { CustomSlotMixResult } from './seriesLookbackEngine';

export function computeActiveCategoryStat(params: {
  categoryMatrix: CategoryMatrixStat[];
  mainCategoryTagId: string;
  tagMap: Record<string, CategoryTag>;
  tagStockMap: Record<string, TagLiveStockSummary>;
  computedFootage: ComputedFootage[];
}): CategoryMatrixStat | null {
  const {
    categoryMatrix,
    mainCategoryTagId,
    tagMap,
    tagStockMap,
    computedFootage,
  } = params;

  const found = categoryMatrix.find((c) => c.tag.id === mainCategoryTagId);
  if (found) return found;

  const fallbackTag = tagMap[mainCategoryTagId];
  if (!fallbackTag) return null;

  const stock = tagStockMap[mainCategoryTagId];
  const allFt = computedFootage.filter((ft) =>
    ft.tags.includes(mainCategoryTagId)
  );
  const usableFt = allFt.filter(
    (ft) =>
      ft.cooldownStatus === 'NEW_UNTOUCHED' ||
      ft.cooldownStatus === 'READY_FRESH'
  );
  const newCount = stock?.newCount || 0;
  const readyCount = stock?.freshCount || 0;
  const usableCount = stock?.usable || usableFt.length;

  return {
    tag: fallbackTag,
    totalCount: stock?.total || allFt.length,
    newCount,
    readyCount,
    frequentCount: 0,
    cooldownCount: 0,
    directFlowCount: allFt.filter((f) => f.ingestionFlow === 'DIRECT_1_TO_1')
      .length,
    splitFlowCount: allFt.filter((f) => f.ingestionFlow !== 'DIRECT_1_TO_1')
      .length,
    usableCount,
    producibleEpisodesCount:
      stock?.producibleEpisodes || Math.floor(usableCount / 5),
    remainingForNextEp: 5 - (usableCount % 5),
    allNewEpisodesCount: Math.floor(newCount / 5),
    canMakeAllNew5: newCount >= 5,
    canMakeMix2New3Fresh: newCount >= 2 && usableCount >= 5,
    usableFootages: usableFt,
    allFootages: allFt,
    subcategoriesCount: 0,
    subcategoryStats: [],
    varietyEpisodeQuota: Math.floor(usableCount / 5),
    specialEpisodeSubcategories: [],
  };
}

export function computeDuplicateSubcategories(params: {
  productionTarget: EpisodeProductionTarget;
  rankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
  currentSubcategories: CategoryTag[];
}): DuplicateSubcategoryWarning[] {
  const {
    productionTarget,
    rankings,
    computedFootageMap,
    currentSubcategories,
  } = params;

  if (productionTarget !== 'MAIN_CATEGORY_VARIETY') return [];
  const entityUsage: Record<string, DuplicateSubcategoryWarning> = {};

  rankings.forEach((slot) => {
    if (!slot.footageId) return;
    const ft = computedFootageMap[slot.footageId];
    if (!ft) return;
    const child = currentSubcategories.find((s) => ft.tags.includes(s.id));
    if (child) {
      if (!entityUsage[child.id]) {
        entityUsage[child.id] = { tag: child, ranks: [] };
      }
      entityUsage[child.id].ranks.push(slot.rank);
    }
  });

  return Object.values(entityUsage).filter((item) => item.ranks.length > 1);
}

export function buildRankingsFromPickedFootage(
  pickedList: ComputedFootage[],
  customFootageIds?: string[]
): EpisodeRankingSlot[] {
  return RANK_ORDER_1_TO_5.map((rankNum, idx) => {
    const picked = pickedList[idx] || null;
    const defaults = extractDefaultRankFields(picked);
    return {
      rank: rankNum,
      footageId: picked ? picked.id : null,
      rankTitle: defaults.rankTitle,
      punchlineNote: defaults.punchlineNote,
      mascotScript: picked
        ? `อันดับที่ ${rankNum}: ${picked.mascotNotes || picked.title}`
        : '',
      snapshotNote: picked
        ? customFootageIds?.includes(picked.id)
          ? 'คัดตรงจากสตูดิโอหั่นไลฟ์สด (1:N)'
          : picked.cooldownStatus === 'NEW_UNTOUCHED'
          ? 'ฟุตใหม่แกะกล่อง'
          : `วนใช้หลังพัก ${picked.daysSinceLastUsed ?? 0} วัน`
        : '',
    };
  });
}

export function buildRankingsFromCustomMixOutcomes(params: {
  mixResult: CustomSlotMixResult;
  existingRankings: EpisodeRankingSlot[];
}): EpisodeRankingSlot[] {
  const { mixResult, existingRankings } = params;
  return RANK_ORDER_1_TO_5.map((rankNum) => {
    const outcome = mixResult.outcomesByRank[rankNum];
    const existingSlot = existingRankings.find((s) => s.rank === rankNum);

    if (outcome?.lockedPreserved && existingSlot) {
      return existingSlot;
    }

    const picked = outcome?.footage || null;
    const defaults = extractDefaultRankFields(picked);

    return {
      rank: rankNum,
      footageId: picked ? picked.id : null,
      rankTitle: defaults.rankTitle,
      punchlineNote: defaults.punchlineNote,
      isCustomOverride: false,
      mascotScript: picked
        ? `อันดับที่ ${rankNum}: ${picked.mascotNotes || picked.title}`
        : '',
      snapshotNote: picked
        ? outcome.isCallbackSlot && outcome.callbackSourceLabel
          ? `ดึงย้อนหลัง (${outcome.callbackSourceLabel})`
          : picked.cooldownStatus === 'NEW_UNTOUCHED'
          ? 'ฟุตใหม่แกะกล่อง'
          : `วนใช้หลังพัก ${picked.daysSinceLastUsed ?? 0} วัน`
        : '',
      isCallbackSlot: Boolean(picked && outcome.isCallbackSlot),
      callbackSourceLabel:
        picked && outcome.isCallbackSlot
          ? outcome.callbackSourceLabel
          : undefined,
    };
  });
}

/**
 * Evaluates a candidate 5-rank lineup against historical episodes using a prebuilt inverted index.
 * Returns 0 when free of single-episode >= 60% similarity and 2-episode >= 4/5 scattered overlap.
 */
export function scoreRankingsCollisionPenalty(params: {
  rankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
  episodes: Episode[];
  footageToEpisodeIndex?: Map<string, { episode: Episode; rank: number }[]>;
}): number {
  const { rankings, computedFootageMap, episodes, footageToEpisodeIndex } = params;
  const report = analyzeEpisodeCollisions(
    rankings,
    computedFootageMap,
    episodes,
    null,
    footageToEpisodeIndex
  );
  let penalty = 0;
  if (report.topSimilarityMatch && report.topSimilarityMatch.similarityPercentage >= 60) {
    penalty += 1000 + report.topSimilarityMatch.similarityPercentage * 10;
  }
  if (report.topScatteredOverlap) {
    penalty += 500 + report.topScatteredOverlap.combinedSharedCount * 20;
  }
  penalty += report.pairwiseCollisions.length * 10;
  return penalty;
}

export function buildCustomSlotMixWithRetry(params: {
  runOnce: () => CustomSlotMixResult;
  existingRankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
  episodes: Episode[];
  footageToEpisodeIndex?: Map<string, { episode: Episode; rank: number }[]>;
  maxAttempts?: number;
}): { mixResult: CustomSlotMixResult; nextRankings: EpisodeRankingSlot[] } {
  const {
    runOnce,
    existingRankings,
    computedFootageMap,
    episodes,
    footageToEpisodeIndex,
    maxAttempts = 5,
  } = params;

  const evalAttempt = () => {
    const mixResult = runOnce();
    const nextRankings = buildRankingsFromCustomMixOutcomes({
      mixResult,
      existingRankings,
    });
    const penalty = scoreRankingsCollisionPenalty({
      rankings: nextRankings,
      computedFootageMap,
      episodes,
      footageToEpisodeIndex,
    });
    return { mixResult, nextRankings, penalty };
  };

  let best = evalAttempt();
  for (let i = 1; i < maxAttempts && best.penalty >= 500; i++) {
    const next = evalAttempt();
    if (next.penalty < best.penalty) {
      best = next;
    }
  }
  return { mixResult: best.mixResult, nextRankings: best.nextRankings };
}

export function buildRecipeRankingsAndNotice(params: {
  computedFootage: ComputedFootage[];
  recipeId: MixRecipeId;
  tagId: string;
  cleanFacets: string[];
  mode: 'AND' | 'OR';
  effectiveAllowCross: boolean;
  tagMap: Record<string, CategoryTag>;
  excludedFootageIds?: Set<string>;
  existingRankings?: EpisodeRankingSlot[];
  lockedRanks?: Partial<Record<RankNumber, boolean>>;
  computedFootageMap?: Record<string, ComputedFootage>;
  episodes?: Episode[];
  footageToEpisodeIndex?: Map<string, { episode: Episode; rank: number }[]>;
  maxAutoRetryAttempts?: number;
}): {
  nextRankings: EpisodeRankingSlot[];
  shortfallNotice: RecipeShortfallNotice | null;
} {
  const {
    computedFootage,
    recipeId,
    tagId,
    cleanFacets,
    mode,
    effectiveAllowCross,
    tagMap,
    excludedFootageIds,
    existingRankings,
    lockedRanks,
    computedFootageMap,
    episodes,
    footageToEpisodeIndex,
    maxAutoRetryAttempts = 5,
  } = params;

  const targetTags = effectiveAllowCross ? [] : [tagId, ...cleanFacets];

  // Reserve any locked slots first
  const lockedFootages: ComputedFootage[] = [];
  const combinedExclude = new Set<string>(excludedFootageIds || []);
  if (existingRankings && lockedRanks && computedFootageMap) {
    for (const slot of existingRankings) {
      if (lockedRanks[slot.rank] && slot.footageId && computedFootageMap[slot.footageId]) {
        lockedFootages.push(computedFootageMap[slot.footageId]);
        combinedExclude.add(slot.footageId);
      }
    }
  }

  const buildSingleAttempt = (): EpisodeRankingSlot[] => {
    const autoPicked = generateSmartMixByRecipe(
      computedFootage,
      recipeId,
      targetTags,
      effectiveAllowCross,
      mode,
      combinedExclude
    );

    if (lockedFootages.length > 0 && existingRankings) {
      let pickIdx = 0;
      return RANK_ORDER_1_TO_5.map((rankNum) => {
        const existingSlot = existingRankings.find((s) => s.rank === rankNum);
        if (lockedRanks?.[rankNum] && existingSlot?.footageId) {
          return existingSlot;
        }
        const picked = autoPicked[pickIdx++] || null;
        const defaults = extractDefaultRankFields(picked);
        return {
          rank: rankNum,
          footageId: picked ? picked.id : null,
          rankTitle: defaults.rankTitle,
          punchlineNote: defaults.punchlineNote,
          mascotScript: picked
            ? `อันดับที่ ${rankNum}: ${picked.mascotNotes || picked.title}`
            : '',
          snapshotNote: picked
            ? picked.cooldownStatus === 'NEW_UNTOUCHED'
              ? 'ฟุตใหม่แกะกล่อง'
              : `วนใช้หลังพัก ${picked.daysSinceLastUsed ?? 0} วัน`
            : '',
          isCallbackSlot: false,
        };
      });
    }
    return buildRankingsFromPickedFootage(autoPicked);
  };

  const canEvaluateCollision = Boolean(
    episodes && episodes.length > 0 && computedFootageMap
  );
  const attempts = canEvaluateCollision ? Math.max(1, maxAutoRetryAttempts) : 1;

  let nextRankings = buildSingleAttempt();
  if (canEvaluateCollision && computedFootageMap && episodes) {
    let bestPenalty = scoreRankingsCollisionPenalty({
      rankings: nextRankings,
      computedFootageMap,
      episodes,
      footageToEpisodeIndex,
    });

    for (let attempt = 1; attempt < attempts && bestPenalty >= 500; attempt++) {
      const candidateRankings = buildSingleAttempt();
      const penalty = scoreRankingsCollisionPenalty({
        rankings: candidateRankings,
        computedFootageMap,
        episodes,
        footageToEpisodeIndex,
      });
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        nextRankings = candidateRankings;
      }
    }
  }

  const filledCount = nextRankings.filter((s) => Boolean(s.footageId)).length;

  if (filledCount < 5) {
    return {
      nextRankings,
      shortfallNotice: {
        matchedCount: filledCount,
        missingCount: 5 - filledCount,
        scopeMatchMode: mode,
        wasCrossCategory: effectiveAllowCross,
        scopeSummaryLabel: buildScopeSummaryLabel(
          tagId,
          cleanFacets,
          mode,
          tagMap
        ),
        hasFacetTags: cleanFacets.length > 0,
      },
    };
  }

  return {
    nextRankings,
    shortfallNotice: null,
  };
}

export function assignFootageToRankingsList(params: {
  prevRankings: EpisodeRankingSlot[];
  targetRank: RankNumber;
  footageId: string;
  computedFootageMap: Record<string, ComputedFootage>;
}): EpisodeRankingSlot[] {
  const { prevRankings, targetRank, footageId, computedFootageMap } = params;
  const ft = computedFootageMap[footageId];
  const defaults = extractDefaultRankFields(ft);
  const snapText =
    ft?.cooldownStatus === 'NEW_UNTOUCHED'
      ? 'ฟุตใหม่แกะกล่อง (NEW)'
      : `นำฟุตเก่าพัก ${ft?.daysSinceLastUsed ?? 0} วันมาวนใช้`;

  return prevRankings.map((slot) => {
    if (slot.footageId === footageId && slot.rank !== targetRank) {
      return {
        ...slot,
        footageId: null,
        rankTitle: '',
        punchlineNote: '',
        mascotScript: '',
        snapshotNote: '',
        isCallbackSlot: false,
        callbackSourceLabel: undefined,
      };
    }
    if (slot.rank !== targetRank) return slot;
    return {
      ...slot,
      footageId,
      rankTitle: defaults.rankTitle,
      punchlineNote: defaults.punchlineNote,
      mascotScript: ft?.mascotNotes
        ? `อันดับที่ ${slot.rank}: ${ft.mascotNotes}`
        : `มาต่อกันที่อันดับ ${slot.rank} ช็อตนี้บอกเลยว่าพีคจัด!`,
      snapshotNote: snapText,
      isCallbackSlot: false,
      callbackSourceLabel: undefined,
    };
  });
}

export function swapRankingsSlotsList(
  prevRankings: EpisodeRankingSlot[],
  fromRank: RankNumber,
  toRank: RankNumber
): EpisodeRankingSlot[] {
  if (fromRank === toRank) return prevRankings;
  const fromSlot = prevRankings.find((s) => s.rank === fromRank);
  const toSlot = prevRankings.find((s) => s.rank === toRank);
  if (!fromSlot || !toSlot) return prevRankings;

  return prevRankings.map((s) => {
    if (s.rank === fromRank) {
      return {
        ...s,
        footageId: toSlot.footageId,
        rankTitle: toSlot.rankTitle,
        punchlineNote: toSlot.punchlineNote,
        isCustomOverride: toSlot.isCustomOverride,
        mascotScript: toSlot.mascotScript,
        snapshotNote: toSlot.snapshotNote,
        isCallbackSlot: toSlot.isCallbackSlot,
        callbackSourceLabel: toSlot.callbackSourceLabel,
      };
    }
    if (s.rank === toRank) {
      return {
        ...s,
        footageId: fromSlot.footageId,
        rankTitle: fromSlot.rankTitle,
        punchlineNote: fromSlot.punchlineNote,
        isCustomOverride: fromSlot.isCustomOverride,
        mascotScript: fromSlot.mascotScript,
        snapshotNote: fromSlot.snapshotNote,
        isCallbackSlot: fromSlot.isCallbackSlot,
        callbackSourceLabel: fromSlot.callbackSourceLabel,
      };
    }
    return s;
  });
}

export function updateSlotRankFieldInList(params: {
  prevRankings: EpisodeRankingSlot[];
  rank: RankNumber;
  field: 'rankTitle' | 'punchlineNote' | 'mascotScript' | 'isCustomOverride';
  value: string | boolean;
  computedFootageMap: Record<string, ComputedFootage>;
}): EpisodeRankingSlot[] {
  const { prevRankings, rank, field, value, computedFootageMap } = params;
  return prevRankings.map((s) => {
    if (s.rank !== rank) return s;
    const ft = s.footageId ? computedFootageMap[s.footageId] : null;
    const defaults = extractDefaultRankFields(ft);

    if (field === 'isCustomOverride') {
      const nextCustom = Boolean(value);
      return {
        ...s,
        isCustomOverride: nextCustom,
        rankTitle: nextCustom
          ? s.rankTitle || defaults.rankTitle
          : defaults.rankTitle,
        punchlineNote: nextCustom
          ? s.punchlineNote ?? defaults.punchlineNote
          : defaults.punchlineNote,
      };
    }

    return { ...s, [field]: String(value) };
  });
}

export function resolveRankingsForSave(
  rankings: EpisodeRankingSlot[],
  computedFootageMap: Record<string, ComputedFootage>
): EpisodeRankingSlot[] {
  return rankings.map((slot) => {
    const ft = slot.footageId ? computedFootageMap[slot.footageId] : null;
    const defaults = extractDefaultRankFields(ft);
    const isCustom = Boolean(slot.isCustomOverride);
    return {
      ...slot,
      isCustomOverride: isCustom,
      rankTitle: isCustom ? slot.rankTitle : defaults.rankTitle,
      punchlineNote: isCustom ? slot.punchlineNote : defaults.punchlineNote,
      isCallbackSlot: Boolean(slot.isCallbackSlot),
      ...(slot.callbackSourceLabel
        ? { callbackSourceLabel: slot.callbackSourceLabel }
        : {}),
    };
  });
}
