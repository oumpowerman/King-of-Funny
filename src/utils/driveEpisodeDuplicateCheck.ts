import type { Episode } from '../types/episode.types';
import type { CategoryTag } from '../types/tag.types';
import {
  buildCanonicalSeriesKeyFromName,
  cleanSeriesDisplayName,
} from '../components/episodes/builder/builderSeriesEngine';
import { extractEpisodeSeriesInfo } from './seriesExtractor';
import {
  computeSeriesSequenceAuditWithEpisodes,
  EMPTY_SERIES_SEQUENCE_AUDIT,
  SeriesSequenceAudit,
} from './seriesSequenceAudit';

export interface ConflictingEpisodeRef {
  id: string;
  title: string;
  episodeNo: number;
  publishDate: string;
}

export interface DriveEpisodeDuplicateCheckResult {
  targetSeriesKey: string | null;
  seriesEpisodeCount: number;
  audit: SeriesSequenceAudit;
  hasDuplicate: boolean;
  isNumberDuplicate: boolean;
  isTitleDuplicate: boolean;
  titleParsedEpNo: number | null;
  conflictingEpisodes: ConflictingEpisodeRef[];
  isSkippingNumber: boolean;
  isFillingMissing: boolean;
  duplicateMessage: string | null;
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

function normalizeTitleCompare(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function checkDriveEpisodeDuplicate(params: {
  episodes: Episode[];
  selectedSeriesKey: string;
  customSeriesName: string;
  episodeNo: number;
  title: string;
  tagMap: Record<string, CategoryTag>;
}): DriveEpisodeDuplicateCheckResult {
  const {
    episodes,
    selectedSeriesKey,
    customSeriesName,
    episodeNo,
    title,
    tagMap,
  } = params;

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
    ? episodes.filter((ep) => {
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
  const normalizedDraftTitle = normalizeTitleCompare(title);

  const matchedByInputNo =
    safeInputNo > 0 ? epByNumber.get(safeInputNo) || [] : [];
  const matchedByTitleNo =
    titleParsedEpNo !== null ? epByNumber.get(titleParsedEpNo) || [] : [];

  const matchedByExactTitle: Array<{ ep: Episode; epNo: number }> = [];
  if (normalizedDraftTitle) {
    for (let i = 0; i < episodes.length; i++) {
      const ep = episodes[i];
      if (normalizeTitleCompare(ep.title) === normalizedDraftTitle) {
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
  const isTitleDuplicate =
    matchedByTitleNo.length > 0 || matchedByExactTitle.length > 0;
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
    } else if (matchedByTitleNo.length > 0 && titleParsedEpNo !== null) {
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
    titleParsedEpNo,
    conflictingEpisodes,
    isSkippingNumber,
    isFillingMissing,
    duplicateMessage,
  };
}
