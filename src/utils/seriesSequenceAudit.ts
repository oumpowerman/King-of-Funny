import type { Episode } from '../types/episode.types';
import type { CategoryTag } from '../types/tag.types';
import { extractEpisodeSeriesInfo } from './seriesExtractor';

export interface DuplicateEpisodeEntry {
  episodeNo: number;
  count: number;
  episodeIds: string[];
}

export interface SeriesSequenceAudit {
  maxEpisodeNo: number;
  distinctEpisodeNos: number[];
  missingEpisodeNos: number[];
  duplicateEpisodes: DuplicateEpisodeEntry[];
  hasMissing: boolean;
  hasDuplicate: boolean;
  hasIssue: boolean;
  nextSequentialEpisodeNo: number;
  recommendedNextEpisodeNo: number;
  isFillingMissing: boolean;
}

const MAX_SEQUENCE_AUDIT_CEILING = 5000;

export const EMPTY_SERIES_SEQUENCE_AUDIT: SeriesSequenceAudit = {
  maxEpisodeNo: 0,
  distinctEpisodeNos: [],
  missingEpisodeNos: [],
  duplicateEpisodes: [],
  hasMissing: false,
  hasDuplicate: false,
  hasIssue: false,
  nextSequentialEpisodeNo: 1,
  recommendedNextEpisodeNo: 1,
  isFillingMissing: false,
};

/**
 * Audits all episodes of a series from EP.1 through the highest EP number found:
 * - Detects skipped/missing EP numbers in 1..maxEpisodeNo
 * - Detects duplicate EP numbers (count >= 2)
 */
export function computeSeriesSequenceAudit(
  seriesEpisodes: Episode[],
  tagMap?: Record<string, CategoryTag>
): SeriesSequenceAudit {
  if (!seriesEpisodes || seriesEpisodes.length === 0) {
    return EMPTY_SERIES_SEQUENCE_AUDIT;
  }

  const epNoToIds = new Map<number, string[]>();
  let maxEpisodeNo = 0;

  for (let i = 0; i < seriesEpisodes.length; i++) {
    const ep = seriesEpisodes[i];
    const parsedNo = extractEpisodeSeriesInfo(ep, tagMap).parsedEpisodeNo;
    const epNo =
      Number.isFinite(parsedNo) && parsedNo >= 1
        ? Math.floor(parsedNo)
        : ep.categoryEpisodeNo && ep.categoryEpisodeNo >= 1
        ? Math.floor(ep.categoryEpisodeNo)
        : 1;

    if (epNo > maxEpisodeNo) {
      maxEpisodeNo = epNo;
    }

    const bucket = epNoToIds.get(epNo);
    if (bucket) {
      bucket.push(ep.id);
    } else {
      epNoToIds.set(epNo, [ep.id]);
    }
  }

  const distinctEpisodeNos = Array.from(epNoToIds.keys()).sort((a, b) => a - b);

  // Guard against extreme typo numbers like EP.999999 so loop stays bounded
  const auditCeiling = Math.min(maxEpisodeNo, MAX_SEQUENCE_AUDIT_CEILING);
  const missingEpisodeNos: number[] = [];
  for (let n = 1; n <= auditCeiling; n++) {
    if (!epNoToIds.has(n)) {
      missingEpisodeNos.push(n);
    }
  }

  const duplicateEpisodes: DuplicateEpisodeEntry[] = [];
  for (const [episodeNo, episodeIds] of epNoToIds.entries()) {
    if (episodeIds.length > 1) {
      duplicateEpisodes.push({
        episodeNo,
        count: episodeIds.length,
        episodeIds,
      });
    }
  }
  duplicateEpisodes.sort((a, b) => a.episodeNo - b.episodeNo);

  const hasMissing = missingEpisodeNos.length > 0;
  const hasDuplicate = duplicateEpisodes.length > 0;
  const hasIssue = hasMissing || hasDuplicate;
  const nextSequentialEpisodeNo = maxEpisodeNo + 1;
  const recommendedNextEpisodeNo = hasMissing
    ? missingEpisodeNos[0]
    : nextSequentialEpisodeNo;

  return {
    maxEpisodeNo,
    distinctEpisodeNos,
    missingEpisodeNos,
    duplicateEpisodes,
    hasMissing,
    hasDuplicate,
    hasIssue,
    nextSequentialEpisodeNo,
    recommendedNextEpisodeNo,
    isFillingMissing: hasMissing,
  };
}

function formatEpisodeNumberPreview(nums: number[], maxPreview = 3): string {
  if (nums.length === 0) return '';
  const head = nums
    .slice(0, maxPreview)
    .map((n) => `EP.${n}`)
    .join(', ');
  const rest = nums.length - maxPreview;
  return rest > 0 ? `${head} +${rest}` : head;
}

export function formatSequenceIssueShortLabel(
  audit: SeriesSequenceAudit
): string {
  const parts: string[] = [];
  if (audit.hasMissing) {
    const preview = formatEpisodeNumberPreview(audit.missingEpisodeNos, 3);
    parts.push(`ข้าม ${audit.missingEpisodeNos.length} EP (${preview})`);
  }
  if (audit.hasDuplicate) {
    const dupPreview = audit.duplicateEpisodes
      .slice(0, 2)
      .map((d) => `EP.${d.episodeNo} ×${d.count}`)
      .join(', ');
    const restDup = audit.duplicateEpisodes.length - 2;
    parts.push(
      `ซ้ำ ${dupPreview}${restDup > 0 ? ` +${restDup}` : ''}`
    );
  }
  return parts.join(' · ');
}

export function formatSequenceIssueTooltip(
  audit: SeriesSequenceAudit
): string {
  const lines: string[] = [];
  if (audit.hasMissing) {
    const allMissing = audit.missingEpisodeNos
      .slice(0, 20)
      .map((n) => `EP.${n}`)
      .join(', ');
    const extra =
      audit.missingEpisodeNos.length > 20
        ? ` และอีก ${audit.missingEpisodeNos.length - 20} ตอน`
        : '';
    lines.push(
      `ข้าม ${audit.missingEpisodeNos.length} ตอน (ตรวจ 1–${audit.maxEpisodeNo}): ขาด ${allMissing}${extra}`
    );
  }
  if (audit.hasDuplicate) {
    const allDup = audit.duplicateEpisodes
      .map((d) => `EP.${d.episodeNo} (${d.count} คลิป: ${d.episodeIds.join(', ')})`)
      .join(' · ');
    lines.push(`เลข EP ซ้ำ: ${allDup}`);
  }
  lines.push('คลิกเพื่อดูตอนทั้งหมดของรายการนี้และแก้ไข');
  return lines.join('\n');
}
