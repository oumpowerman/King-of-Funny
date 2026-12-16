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

export interface EpisodeSequenceIssueInfo {
  seriesKey: string;
  seriesName: string;
  episodeNo: number;
  isDuplicate: boolean;
  duplicateCount: number;
  duplicatePeerIds: string[];
  skippedBeforeNos: number[];
  hasIssue: boolean;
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
 * - Maps per-episode duplicate peers and preceding skipped EP gaps in O(N)
 */
export function computeSeriesSequenceAuditWithEpisodes(
  seriesKey: string,
  seriesName: string,
  seriesEpisodes: Episode[],
  tagMap?: Record<string, CategoryTag>
): {
  audit: SeriesSequenceAudit;
  episodeIssues: Record<string, EpisodeSequenceIssueInfo>;
} {
  if (!seriesEpisodes || seriesEpisodes.length === 0) {
    return {
      audit: EMPTY_SERIES_SEQUENCE_AUDIT,
      episodeIssues: {},
    };
  }

  const epNoToEpisodes = new Map<number, Episode[]>();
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

    const bucket = epNoToEpisodes.get(epNo);
    if (bucket) {
      bucket.push(ep);
    } else {
      epNoToEpisodes.set(epNo, [ep]);
    }
  }

  const distinctEpisodeNos = Array.from(epNoToEpisodes.keys()).sort(
    (a, b) => a - b
  );

  // Guard against extreme typo numbers like EP.999999 so loop stays bounded
  const auditCeiling = Math.min(maxEpisodeNo, MAX_SEQUENCE_AUDIT_CEILING);
  const missingEpisodeNos: number[] = [];
  for (let n = 1; n <= auditCeiling; n++) {
    if (!epNoToEpisodes.has(n)) {
      missingEpisodeNos.push(n);
    }
  }

  const duplicateEpisodes: DuplicateEpisodeEntry[] = [];
  for (const [episodeNo, group] of epNoToEpisodes.entries()) {
    if (group.length > 1) {
      duplicateEpisodes.push({
        episodeNo,
        count: group.length,
        episodeIds: group.map((e) => e.id),
      });
    }
  }
  duplicateEpisodes.sort((a, b) => a.episodeNo - b.episodeNo);

  // Build O(1) lookup info per episode: preceding skipped gaps + duplicate peer IDs
  const episodeIssues: Record<string, EpisodeSequenceIssueInfo> = {};
  let prevExistingEpNo = 0;
  for (let i = 0; i < distinctEpisodeNos.length; i++) {
    const epNo = distinctEpisodeNos[i];
    const skippedBeforeNos: number[] = [];
    const gapEnd = Math.min(epNo - 1, MAX_SEQUENCE_AUDIT_CEILING);
    for (let gap = prevExistingEpNo + 1; gap <= gapEnd; gap++) {
      skippedBeforeNos.push(gap);
    }

    const group = epNoToEpisodes.get(epNo) || [];
    const isDuplicate = group.length > 1;
    for (let j = 0; j < group.length; j++) {
      const ep = group[j];
      const duplicatePeerIds = isDuplicate
        ? group.filter((other) => other.id !== ep.id).map((other) => other.id)
        : [];
      episodeIssues[ep.id] = {
        seriesKey,
        seriesName,
        episodeNo: epNo,
        isDuplicate,
        duplicateCount: group.length,
        duplicatePeerIds,
        skippedBeforeNos,
        hasIssue: isDuplicate || skippedBeforeNos.length > 0,
      };
    }

    prevExistingEpNo = epNo;
  }

  const hasMissing = missingEpisodeNos.length > 0;
  const hasDuplicate = duplicateEpisodes.length > 0;
  const hasIssue = hasMissing || hasDuplicate;
  const nextSequentialEpisodeNo = maxEpisodeNo + 1;
  const recommendedNextEpisodeNo = hasMissing
    ? missingEpisodeNos[0]
    : nextSequentialEpisodeNo;

  return {
    audit: {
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
    },
    episodeIssues,
  };
}

export function computeSeriesSequenceAudit(
  seriesEpisodes: Episode[],
  tagMap?: Record<string, CategoryTag>
): SeriesSequenceAudit {
  return computeSeriesSequenceAuditWithEpisodes(
    '',
    '',
    seriesEpisodes,
    tagMap
  ).audit;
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

export function formatEpisodeSkippedBeforeLabel(
  skippedBeforeNos: number[]
): string {
  if (skippedBeforeNos.length === 0) return '';
  if (skippedBeforeNos.length <= 2) {
    return `ข้าม ${skippedBeforeNos.map((n) => `EP.${n}`).join(', ')} ก่อนหน้า`;
  }
  return `ข้าม ${skippedBeforeNos.length} EP ก่อนหน้า (${skippedBeforeNos
    .slice(0, 2)
    .map((n) => `EP.${n}`)
    .join(', ')} +${skippedBeforeNos.length - 2})`;
}

export function formatEpisodeSequenceIssueTooltip(
  issue: EpisodeSequenceIssueInfo
): string {
  const lines: string[] = [];
  if (issue.isDuplicate) {
    const peers =
      issue.duplicatePeerIds.length > 0
        ? ` · ชนกับ ${issue.duplicatePeerIds.join(', ')}`
        : '';
    lines.push(
      `ใช้เลข EP.${issue.episodeNo} ซ้ำ (${issue.duplicateCount} คลิปในรายการ "${issue.seriesName}"${peers})`
    );
  }
  if (issue.skippedBeforeNos.length > 0) {
    const missingText = issue.skippedBeforeNos
      .slice(0, 12)
      .map((n) => `EP.${n}`)
      .join(', ');
    const extra =
      issue.skippedBeforeNos.length > 12
        ? ` และอีก ${issue.skippedBeforeNos.length - 12} ตอน`
        : '';
    lines.push(`ต่อจากช่วงที่ข้ามไป: ขาด ${missingText}${extra}`);
  }
  lines.push('คลิกการ์ดเพื่อเปิดแก้ไขชื่อหรือเลข EP');
  return lines.join('\n');
}
