import { Episode, PublishSlot } from '../../../types/episode.types';
import { CategoryTier } from '../../../types/tag.types';
import {
  computeThaiStringSimilarityPercent,
  extractCoreEpisodeSubject,
  extractExplicitEpNumber,
} from '../../../utils/thaiFuzzyMatcher';
import { stripHashtagsFromTitle } from '../../episodes/youtubeDateSync/youtubeDateSyncParser';
import {
  EpisodeMatchMethod,
  ParsedEpisodeGroup,
  ParsedSheetRow,
  RankingOrderDirection,
  SheetColumnSyncConfig,
  SheetDetectedColumnFormat,
  SheetSyncSummaryStats,
} from './sheetImport.types';
import {
  normalizeCompareKey,
  parseEpisodeTitleAndNumber,
} from './sheetImportParser';

export function buildSheetEpisodeGroupsAndStats(params: {
  parsedRows: ParsedSheetRow[];
  episodes: Episode[];
  episodeByNormalizedTitle: Map<string, Episode>;
  rankingOrder: RankingOrderDirection;
  columnSyncConfig: SheetColumnSyncConfig;
  customPublishDateByGroupKey: Record<string, string>;
  customPublishSlotByGroupKey: Record<string, PublishSlot>;
  dominantFormat: SheetDetectedColumnFormat;
}): {
  episodeGroups: ParsedEpisodeGroup[];
  stats: SheetSyncSummaryStats;
} {
  const {
    parsedRows,
    episodes,
    episodeByNormalizedTitle,
    rankingOrder,
    columnSyncConfig,
    customPublishDateByGroupKey,
    customPublishSlotByGroupKey,
    dominantFormat,
  } = params;

  // Group rows by episodeTitle (Col B in 10-Col mode, or Col D in legacy 4-Col mode)
  const episodeGroupMap = new Map<string, ParsedSheetRow[]>();
  parsedRows.forEach((row) => {
    if (!row.episodeTitle) return;
    const key = normalizeCompareKey(row.episodeTitle);
    const existingList = episodeGroupMap.get(key) || [];
    existingList.push(row);
    episodeGroupMap.set(key, existingList);
  });

  const episodeGroups: ParsedEpisodeGroup[] = [];
  const rankSequence: Array<5 | 4 | 3 | 2 | 1> =
    rankingOrder === 'RANK_5_TO_1' ? [5, 4, 3, 2, 1] : [1, 2, 3, 4, 5];

  episodeGroupMap.forEach((groupRows, groupKey) => {
    const firstRow = groupRows[0];
    const sheetEpisodeTitle = firstRow.episodeTitle;
    const { seriesBaseName, episodeNo } =
      parseEpisodeTitleAndNumber(sheetEpisodeTitle);

    const youtubeUrl =
      groupRows.find((r) => Boolean(r.episodeUrl))?.episodeUrl || '';

    // 4-Stage Smart Episode Matcher with % Similarity:
    // Stage 1: Exact normalized title match (100%)
    let existingEpisode = episodeByNormalizedTitle.get(groupKey) || null;
    let epMatchSimilarityPercent = existingEpisode ? 100 : 0;
    let epMatchMethod: EpisodeMatchMethod = existingEpisode
      ? 'EXACT_TITLE'
      : 'NONE';

    // Stage 2: Match by YouTube Shorts URL (100%)
    if (!existingEpisode && youtubeUrl) {
      const cleanUrl = youtubeUrl.trim();
      const normSeries = normalizeCompareKey(seriesBaseName);
      existingEpisode =
        episodes.find(
          (ep) =>
            ep.masterVideoInfo?.youtubeUrl?.trim() === cleanUrl &&
            normalizeCompareKey(ep.title).includes(normSeries)
        ) ||
        episodes.find(
          (ep) => ep.masterVideoInfo?.youtubeUrl?.trim() === cleanUrl
        ) ||
        null;
      if (existingEpisode) {
        epMatchSimilarityPercent = 100;
        epMatchMethod = 'YOUTUBE_URL';
      }
    }

    // Stage 3: Match by 5-Footage Rank Set Overlap (>= 3 matched footages in common)
    if (!existingEpisode) {
      const groupFootageIds = new Set(
        groupRows
          .map((r) => r.matchedFootage?.id)
          .filter((id): id is string => Boolean(id))
      );
      if (groupFootageIds.size >= 3) {
        let bestOverlapEp: Episode | null = null;
        let bestOverlapCount = 0;
        for (const ep of episodes) {
          let overlap = 0;
          for (const slot of ep.rankings) {
            if (slot.footageId && groupFootageIds.has(slot.footageId)) {
              overlap += 1;
            }
          }
          if (overlap >= 3 && overlap > bestOverlapCount) {
            bestOverlapCount = overlap;
            bestOverlapEp = ep;
          }
        }
        if (bestOverlapEp) {
          existingEpisode = bestOverlapEp;
          epMatchSimilarityPercent = Math.round((bestOverlapCount / 5) * 100);
          epMatchMethod = 'FOOTAGE_OVERLAP';
        }
      }
    }

    // Stage 4: Thai-Aware Fuzzy Episode Title Similarity (>= 82% with strict EP.X number guard!)
    if (!existingEpisode) {
      const sheetEpNum = extractExplicitEpNumber(sheetEpisodeTitle);
      const sheetCoreSubject = extractCoreEpisodeSubject(sheetEpisodeTitle);
      let bestFuzzyEp: Episode | null = null;
      let bestFuzzySim = 0;

      for (const ep of episodes) {
        const cleanExistingTitle = stripHashtagsFromTitle(ep.title);
        const existingEpNum = extractExplicitEpNumber(cleanExistingTitle);

        // Strict EP Number Guard: if both specify EP.X (or if either specifies EP > 1), they must match!
        if (sheetEpNum !== null && existingEpNum !== null) {
          if (sheetEpNum !== existingEpNum) continue;
        } else if (
          (sheetEpNum !== null && sheetEpNum > 1) ||
          (existingEpNum !== null && existingEpNum > 1)
        ) {
          continue;
        }

        const fullSim = computeThaiStringSimilarityPercent(
          sheetEpisodeTitle,
          cleanExistingTitle
        );
        const existingCoreSubject = extractCoreEpisodeSubject(cleanExistingTitle);
        const coreSim =
          sheetCoreSubject && existingCoreSubject
            ? computeThaiStringSimilarityPercent(
                sheetCoreSubject,
                existingCoreSubject
              )
            : fullSim;

        const effectiveSim = Math.max(fullSim, coreSim);
        if (effectiveSim >= 82 && effectiveSim > bestFuzzySim) {
          bestFuzzySim = effectiveSim;
          bestFuzzyEp = ep;
        }
      }

      if (bestFuzzyEp) {
        existingEpisode = bestFuzzyEp;
        epMatchSimilarityPercent = bestFuzzySim;
        epMatchMethod = 'FUZZY_TITLE';
      }
    }

    // If existingEpisode is matched and Col B (syncColB_EpTitle) is disabled, preserve existingEpisode.title!
    const episodeTitle =
      existingEpisode && !columnSyncConfig.syncColB_EpTitle
        ? existingEpisode.title
        : sheetEpisodeTitle;

    // Resolve publishDate & publishSlot from Col I & Col J, or custom override, or existingEpisode
    const rowWithDate = columnSyncConfig.syncColIJ_DateAndTime
      ? groupRows.find((r) => Boolean(r.publishDate))
      : undefined;
    const rowWithTime = columnSyncConfig.syncColIJ_DateAndTime
      ? groupRows.find((r) => Boolean(r.publishTime))
      : undefined;
    const customDate = customPublishDateByGroupKey[groupKey];
    const customSlot = customPublishSlotByGroupKey[groupKey];

    const effectivePublishDate =
      customDate ||
      rowWithDate?.publishDate ||
      existingEpisode?.publishDate ||
      '';
    const effectivePublishTime =
      rowWithTime?.publishTime ||
      (customSlot === 'MORNING_0600'
        ? '06:00'
        : customSlot === 'EVENING_1800'
        ? '18:00'
        : '');
    const effectivePublishSlot: PublishSlot =
      customSlot ||
      (rowWithTime ? rowWithTime.publishSlot : null) ||
      (rowWithDate ? rowWithDate.publishSlot : null) ||
      existingEpisode?.publishSlot ||
      'EVENING_1800';

    const hasExplicitDateInSheet = Boolean(
      customDate || rowWithDate?.publishDate
    );

    const primaryTagName =
      firstRow.tier3TagNames[0] ||
      firstRow.tier1TagNames[0] ||
      seriesBaseName ||
      firstRow.tagNames[0] ||
      'ทั่วไป';

    const isCompleteFiveRanks = groupRows.length === 5;
    const missingFootageCount = groupRows.filter(
      (r) => r.matchedFootage === null
    ).length;

    const seenTitlesInEp = new Set<string>();
    let hasDuplicateClipsInGroup = false;
    groupRows.forEach((r) => {
      const k = normalizeCompareKey(r.title);
      if (seenTitlesInEp.has(k)) {
        hasDuplicateClipsInGroup = true;
      }
      seenTitlesInEp.add(k);
    });

    const rankingsPreview: Array<{
      rank: 5 | 4 | 3 | 2 | 1;
      row: ParsedSheetRow | null;
    }> = ([5, 4, 3, 2, 1] as const).map((rankSlot) => {
      const seqIdx = rankSequence.indexOf(rankSlot);
      const correspondingRow = seqIdx >= 0 ? groupRows[seqIdx] || null : null;
      return {
        rank: rankSlot,
        row: correspondingRow,
      };
    });

    episodeGroups.push({
      groupKey,
      episodeTitle,
      rawFullTitleWithTags: firstRow.rawEpisodeColB || episodeTitle,
      episodeHashtags: firstRow.episodeHashtags,
      seriesBaseName,
      episodeNo,
      youtubeUrl,
      publishDate: effectivePublishDate,
      publishTime: effectivePublishTime,
      publishSlot: effectivePublishSlot,
      hasExplicitDateInSheet,
      rows: groupRows,
      existingEpisode,
      epMatchSimilarityPercent,
      epMatchMethod,
      primaryTagName,
      isCompleteFiveRanks,
      missingFootageCount,
      hasDuplicateClipsInGroup,
      rankingsPreview,
    });
  });

  // Compute summary stats including 3-Tier breakdown
  let matchedCount = 0;
  let stagingMatchedCount = 0;
  let unmatchedCount = 0;
  let duplicateRowsInSheetCount = 0;
  const uniqueNewTagsByTier = new Map<string, CategoryTier>();

  parsedRows.forEach((r) => {
    if (r.matchedFootage !== null) {
      matchedCount += 1;
      if (r.isInStaging) {
        stagingMatchedCount += 1;
      }
    } else {
      unmatchedCount += 1;
    }

    if (r.occurrenceCountInSheet > 1) {
      duplicateRowsInSheetCount += 1;
    }

    r.resolvedTags.forEach((rt) => {
      if (rt.isNew && !uniqueNewTagsByTier.has(rt.name.toLowerCase())) {
        uniqueNewTagsByTier.set(rt.name.toLowerCase(), rt.tier);
      }
    });
  });

  let newTier1TagsCount = 0;
  let newTier2TagsCount = 0;
  let newTier3TagsCount = 0;
  uniqueNewTagsByTier.forEach((tier) => {
    if (tier === 1) newTier1TagsCount += 1;
    else if (tier === 2) newTier2TagsCount += 1;
    else if (tier === 3) newTier3TagsCount += 1;
  });

  const existingEpisodesToUpdateCount = episodeGroups.filter(
    (g) => g.existingEpisode !== null
  ).length;
  const newEpisodesCount = episodeGroups.length - existingEpisodesToUpdateCount;
  const completeEpisodesCount = episodeGroups.filter(
    (g) => g.isCompleteFiveRanks
  ).length;
  const incompleteEpisodesCount =
    episodeGroups.length - completeEpisodesCount;
  const episodesWithExplicitDateCount = episodeGroups.filter(
    (g) => g.hasExplicitDateInSheet
  ).length;

  const uniqueNewTagDisplayNames: string[] = [];
  const seenLower = new Set<string>();
  parsedRows.forEach((r) => {
    r.tagsToCreate.forEach((name) => {
      const l = name.toLowerCase();
      if (!seenLower.has(l)) {
        seenLower.add(l);
        uniqueNewTagDisplayNames.push(name);
      }
    });
  });

  return {
    episodeGroups,
    stats: {
      totalRows: parsedRows.length,
      detectedFormat: dominantFormat,
      matchedCount,
      stagingMatchedCount,
      unmatchedCount,
      duplicateRowsInSheetCount,
      newTagsCount: uniqueNewTagDisplayNames.length,
      newTier1TagsCount,
      newTier2TagsCount,
      newTier3TagsCount,
      newTagNames: uniqueNewTagDisplayNames,
      episodeGroupsCount: episodeGroups.length,
      completeEpisodesCount,
      incompleteEpisodesCount,
      newEpisodesCount,
      existingEpisodesToUpdateCount,
      episodesWithExplicitDateCount,
    },
  };
}
