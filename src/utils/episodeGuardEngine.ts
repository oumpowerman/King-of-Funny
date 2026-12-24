import type { Episode } from '../types/episode.types';
import type { CategoryTag } from '../types/tag.types';
import type { BuilderSeriesCatalogItem } from '../components/episodes/builder/builder.types';
import {
  buildCanonicalSeriesKeyFromName,
  cleanSeriesDisplayName,
} from '../components/episodes/builder/builderSeriesEngine';
import type { SeriesLookbackSlotViolation } from '../components/episodes/builder/seriesLookbackEngine';
import type { EpisodeValidationReport } from './collisionDetector';
import { extractEpisodeSeriesInfo, stripSeriesMoodSuffixes } from './seriesExtractor';
import {
  computeSeriesSequenceAuditWithEpisodes,
  EMPTY_SERIES_SEQUENCE_AUDIT,
  SeriesSequenceAudit,
} from './seriesSequenceAudit';
import {
  computeThaiStringSimilarityPercent,
  extractCoreEpisodeSubject,
  toCompactComparable,
} from './thaiFuzzyMatcher';

export interface ConflictingEpisodeRef {
  id: string;
  title: string;
  episodeNo: number;
  publishDate: string;
}

export interface EpisodeIdentityDuplicateResult {
  targetSeriesKey: string | null;
  seriesEpisodeCount: number;
  audit: SeriesSequenceAudit;
  hasDuplicate: boolean;
  isNumberDuplicate: boolean;
  isTitleDuplicate: boolean;
  isTitleEpNumberDuplicate: boolean;
  isExactTitleDuplicate: boolean;
  titleParsedEpNo: number | null;
  conflictingEpisodes: ConflictingEpisodeRef[];
  isSkippingNumber: boolean;
  isFillingMissing: boolean;
  duplicateMessage: string | null;
}

export interface SimilarSeriesSuggestion {
  item: BuilderSeriesCatalogItem;
  similarityPercent: number;
}

export interface EpisodeSaveGuardEvaluation {
  isHardBlocked: boolean;
  hardBlockReason: string | null;
  hasSingleEpisodeCollision: boolean;
  hasScatteredOverlap: boolean;
  hasLookbackViolations: boolean;
  needsSoftConfirmation: boolean;
  softGateCategoryCount: number;
}

/**
 * Extracts explicit EP number from a user-typed episode title such as:
 * "5 อันดับ พูดผิด สุดฮา! EP.4", "... #4", "... ตอนที่ 4"
 */
export function parseEpisodeNoFromTitleText(title: string): number | null {
  if (!title) return null;
  const match = title.match(/(?:EP\.?\s*|ตอนที่\s*|#)(\d+)\b/i);
  if (!match || !match[1]) return null;
  const num = parseInt(match[1], 10);
  return Number.isFinite(num) && num >= 1 ? num : null;
}

/**
 * Normalizes episode titles for Hard-Block duplicate comparison.
 * Strips spaces and punctuation (`! ? . -`) while preserving exact Thai letters, tone marks, and digits
 * so "5 อันดับ น้าค่อมสุดฮา! EP.3" and "5 อันดับ น้าค่อมสุดฮา EP.3" match, while EP.3 vs EP.4 stay distinct.
 */
export function normalizeEpisodeTitleForGuard(title: string): string {
  return toCompactComparable(title);
}

/**
 * Unified Hard-Block Identity Duplicate Detector shared across:
 * - Episode Builder (create)
 * - Drive Episode Importer (import)
 * - Episode Detail Modal (edit — passes `excludeEpisodeId`)
 */
export function checkEpisodeIdentityDuplicate(params: {
  episodes: Episode[];
  selectedSeriesKey: string;
  customSeriesName: string;
  episodeNo: number;
  title: string;
  tagMap: Record<string, CategoryTag>;
  excludeEpisodeId?: string | null;
}): EpisodeIdentityDuplicateResult {
  const {
    episodes,
    selectedSeriesKey,
    customSeriesName,
    episodeNo,
    title,
    tagMap,
    excludeEpisodeId,
  } = params;

  const comparableEpisodes = excludeEpisodeId
    ? episodes.filter((ep) => ep.id !== excludeEpisodeId)
    : episodes;

  let targetSeriesKey: string | null = null;
  if (selectedSeriesKey && selectedSeriesKey !== '__NEW__') {
    targetSeriesKey = selectedSeriesKey;
  } else if (customSeriesName.trim()) {
    const clean = cleanSeriesDisplayName(customSeriesName);
    if (clean) {
      targetSeriesKey = buildCanonicalSeriesKeyFromName(clean);
    }
  } else if (title.trim()) {
    targetSeriesKey = extractEpisodeSeriesInfo(
      {
        id: '__DRAFT__',
        title: title.trim(),
        categoryEpisodeNo: episodeNo,
        mainCategoryTagId: '',
        publishDate: '',
        publishSlot: 'MORNING_0600',
        workflowStage: '3_VIDEO_EDITING',
        introMascotScript: '',
        outroMascotScript: '',
        rankings: [],
        masterVideoInfo: {
          masterFileName: '',
          masterDriveUrl: '',
          youtubeUrl: '',
          facebookUrl: '',
          viewsCount: 0,
          performanceNote: '',
        },
        createdAt: '',
      },
      tagMap
    ).seriesKey;
  }

  const seriesEpisodes = targetSeriesKey
    ? comparableEpisodes.filter((ep) => {
        const info = extractEpisodeSeriesInfo(ep, tagMap);
        return (
          info.seriesKey === targetSeriesKey || ep.seriesId === targetSeriesKey
        );
      })
    : [];

  const { audit } = targetSeriesKey
    ? computeSeriesSequenceAuditWithEpisodes(
        targetSeriesKey,
        customSeriesName || '',
        seriesEpisodes,
        tagMap
      )
    : { audit: EMPTY_SERIES_SEQUENCE_AUDIT };

  const epByNumber = new Map<number, Array<{ ep: Episode; epNo: number }>>();
  for (let i = 0; i < seriesEpisodes.length; i++) {
    const ep = seriesEpisodes[i];
    const parsedNo = extractEpisodeSeriesInfo(ep, tagMap).parsedEpisodeNo;
    const effectiveNo =
      Number.isFinite(parsedNo) && parsedNo >= 1
        ? Math.floor(parsedNo)
        : ep.categoryEpisodeNo && ep.categoryEpisodeNo >= 1
        ? Math.floor(ep.categoryEpisodeNo)
        : 1;
    const bucket = epByNumber.get(effectiveNo);
    if (bucket) {
      bucket.push({ ep, epNo: effectiveNo });
    } else {
      epByNumber.set(effectiveNo, [{ ep, epNo: effectiveNo }]);
    }
  }

  const safeInputNo =
    Number.isFinite(episodeNo) && episodeNo >= 1 ? Math.floor(episodeNo) : 0;
  const titleParsedEpNo = parseEpisodeNoFromTitleText(title);
  const normalizedDraftTitle = normalizeEpisodeTitleForGuard(title);

  const matchedByInputNo =
    safeInputNo > 0 ? epByNumber.get(safeInputNo) || [] : [];
  const matchedByTitleNo =
    titleParsedEpNo !== null ? epByNumber.get(titleParsedEpNo) || [] : [];

  const matchedByExactTitle: Array<{ ep: Episode; epNo: number }> = [];
  if (normalizedDraftTitle) {
    for (let i = 0; i < comparableEpisodes.length; i++) {
      const ep = comparableEpisodes[i];
      if (normalizeEpisodeTitleForGuard(ep.title) === normalizedDraftTitle) {
        const parsedNo = extractEpisodeSeriesInfo(ep, tagMap).parsedEpisodeNo;
        matchedByExactTitle.push({ ep, epNo: parsedNo });
      }
    }
  }

  const conflictMap = new Map<string, ConflictingEpisodeRef>();
  const addConflicts = (items: Array<{ ep: Episode; epNo: number }>) => {
    for (const item of items) {
      if (!conflictMap.has(item.ep.id)) {
        conflictMap.set(item.ep.id, {
          id: item.ep.id,
          title: item.ep.title,
          episodeNo: item.epNo,
          publishDate: item.ep.publishDate,
        });
      }
    }
  };

  addConflicts(matchedByInputNo);
  addConflicts(matchedByTitleNo);
  addConflicts(matchedByExactTitle);

  const conflictingEpisodes = Array.from(conflictMap.values());
  const isNumberDuplicate = matchedByInputNo.length > 0;
  const isTitleEpNumberDuplicate = matchedByTitleNo.length > 0;
  const isExactTitleDuplicate = matchedByExactTitle.length > 0;
  const isTitleDuplicate = isTitleEpNumberDuplicate || isExactTitleDuplicate;
  const hasDuplicate = isNumberDuplicate || isTitleDuplicate;

  const isSkippingNumber =
    !hasDuplicate &&
    audit.maxEpisodeNo > 0 &&
    safeInputNo > audit.maxEpisodeNo + 1;
  const isFillingMissing =
    !hasDuplicate &&
    safeInputNo > 0 &&
    audit.missingEpisodeNos.includes(safeInputNo);

  let duplicateMessage: string | null = null;
  if (hasDuplicate) {
    const firstConflict = conflictingEpisodes[0];
    if (isNumberDuplicate && isTitleDuplicate) {
      duplicateMessage = `EP.${safeInputNo} และชื่อตอนซ้ำกับตอนที่มีอยู่ในซีรีส์นี้แล้ว (${firstConflict.id} · ${firstConflict.title})`;
    } else if (isNumberDuplicate) {
      duplicateMessage = `เลขตอน EP.${safeInputNo} มีอยู่ในซีรีส์นี้แล้ว (${firstConflict.id} · ${firstConflict.title})`;
    } else if (isTitleEpNumberDuplicate && titleParsedEpNo !== null) {
      duplicateMessage = `ชื่อตอนระบุเป็น EP.${titleParsedEpNo} ซึ่งซ้ำกับที่มีอยู่แล้ว (${firstConflict.id} · ${firstConflict.title})`;
    } else {
      duplicateMessage = `ชื่อตอนซ้ำกับตอนที่มีอยู่ในระบบแล้ว (${firstConflict.id} · ${firstConflict.title})`;
    }
  }

  return {
    targetSeriesKey,
    seriesEpisodeCount: seriesEpisodes.length,
    audit,
    hasDuplicate,
    isNumberDuplicate,
    isTitleDuplicate,
    isTitleEpNumberDuplicate,
    isExactTitleDuplicate,
    titleParsedEpNo,
    conflictingEpisodes,
    isSkippingNumber,
    isFillingMissing,
    duplicateMessage,
  };
}

function normalizeSeriesFuzzyCore(raw: string): string {
  return stripSeriesMoodSuffixes(
    extractCoreEpisodeSubject(cleanSeriesDisplayName(raw))
  ).trim();
}

/**
 * Thai-aware fuzzy matcher for near-duplicate series names when typing a new series
 * (catches tone-mark typos, missing thanthakhat, spacing differences, or extra comedic suffixes).
 * Excludes exact canonical key matches (which are handled by `findExistingSeriesByName`).
 */
export function findSimilarExistingSeries(params: {
  typedName: string;
  catalog: BuilderSeriesCatalogItem[];
  excludeSeriesKey?: string | null;
  minSimilarityPercent?: number;
  limit?: number;
}): SimilarSeriesSuggestion[] {
  const {
    typedName,
    catalog,
    excludeSeriesKey,
    minSimilarityPercent = 78,
    limit = 3,
  } = params;

  const trimmed = typedName.trim();
  if (trimmed.length < 2 || catalog.length === 0) return [];

  const candidateKey = buildCanonicalSeriesKeyFromName(trimmed);
  const candidateCore = normalizeSeriesFuzzyCore(trimmed);
  if (candidateCore.length < 2) return [];

  const suggestions: SimilarSeriesSuggestion[] = [];

  for (const item of catalog) {
    if (excludeSeriesKey && item.seriesKey === excludeSeriesKey) continue;
    if (item.seriesKey === candidateKey) continue;

    const existingCore = normalizeSeriesFuzzyCore(item.seriesName);
    if (existingCore.length < 2) continue;

    const similarityPercent = computeThaiStringSimilarityPercent(
      candidateCore,
      existingCore
    );

    if (similarityPercent >= minSimilarityPercent) {
      suggestions.push({ item, similarityPercent });
    }
  }

  suggestions.sort((a, b) => {
    if (b.similarityPercent !== a.similarityPercent) {
      return b.similarityPercent - a.similarityPercent;
    }
    return b.item.episodeCount - a.item.episodeCount;
  });

  return suggestions.slice(0, limit);
}

/**
 * Unified Policy Evaluator combining:
 * - Hard Block: Duplicate title or duplicate EP number in series (cannot bypass)
 * - Soft Gate (confirmable): Single-episode >= 60% overlap, 2-episode scattered >= 4/5 overlap,
 *   or footage used in the series Union Lookback window.
 */
export function evaluateEpisodeSaveGuard(params: {
  identityDuplicate: EpisodeIdentityDuplicateResult;
  validationReport: EpisodeValidationReport;
  lookbackViolations: SeriesLookbackSlotViolation[];
}): EpisodeSaveGuardEvaluation {
  const { identityDuplicate, validationReport, lookbackViolations } = params;

  const hasSingleEpisodeCollision = Boolean(
    validationReport.topSimilarityMatch &&
      validationReport.topSimilarityMatch.similarityPercentage >= 60
  );
  const hasScatteredOverlap = validationReport.scatteredOverlaps.length > 0;
  const hasLookbackViolations = lookbackViolations.length > 0;

  const softGateCategoryCount =
    (hasSingleEpisodeCollision ? 1 : 0) +
    (hasScatteredOverlap ? 1 : 0) +
    (hasLookbackViolations ? 1 : 0);

  return {
    isHardBlocked: identityDuplicate.hasDuplicate,
    hardBlockReason: identityDuplicate.duplicateMessage,
    hasSingleEpisodeCollision,
    hasScatteredOverlap,
    hasLookbackViolations,
    needsSoftConfirmation: softGateCategoryCount > 0,
    softGateCategoryCount,
  };
}
