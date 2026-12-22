import { ComputedFootage, Footage } from '../../../types/footage.types';
import { hasLeadingRankPrefix } from '../../../utils/fileNameGenerator';
import {
  hasRealVaultPunchline,
  hasSystemPlaceholderPunchlineToClear,
} from './vaultPunchlineFilter';

export type FootageDataQualityFilter =
  | 'ALL'
  | 'NEEDS_CLEANUP'
  | 'MISSING_PUNCHLINE'
  | 'INCOMPLETE_TITLE'
  | 'COMPLETE';

export interface VaultDataQualitySummary {
  all: number;
  needsCleanup: number;
  missingPunchline: number;
  incompleteTitle: number;
  complete: number;
}

export interface FootageDataQualityFlags {
  hasRealPunchline: boolean;
  hasCleanTitle: boolean;
  needsCleanup: boolean;
  hasSystemPunchlineToClear: boolean;
}

const GENERIC_EMPTY_TITLES = new Set([
  '-',
  '—',
  'ไม่มีชื่อ',
  'ไม่มีชื่อคลิป',
  'รอตั้งชื่อ',
  'คลิปฟุตเทจ',
  'คลิปฟุตเทจใหม่',
  'คลิปใหม่',
  'untitled',
  'video',
  'clip',
  'new clip',
  'new video',
  'download',
  'test',
]);

const MEDIA_EXT_SUFFIX_REGEX = /\.(mp4|mov|mkv|avi|webm|flv|m4v|mp3|wav)$/i;

const AUTO_GENERATED_TITLE_PATTERNS: RegExp[] = [
  /^คลิปจาก\s+/i,
  /^คลิปจากไดรฟ์_ลำดับ_/i,
  /^คลิปฟุตเทจใหม่\b/i,
  /^คลิปใหม่จาก/i,
  /^คลิปจาก\s*LINE\b/i,
];

const RAW_FILENAME_PATTERNS: RegExp[] = [
  /^(?:IMG|VID|MOV|DCIM|PXL|MVI|DSC|GOPR|GH\d+|GX\d+|DJI|C\d{4})[\s_-]?\d+/i,
  /^(?:WhatsApp\s+Video|Screen[\s_-]?Recording|RPReplay|lv_0_|SnapTik|ssstik|tikwm|SaveInsta|Download|Copy\s+of)\b/i,
  /^[\d_\-\s()]+$/,
  /^[0-9a-f]{8,}$/i,
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
];

/**
 * Determines whether a Footage title is incomplete and needs human cleanup:
 * - Empty, dash, or generic placeholders ("ไม่มีชื่อ", "คลิปฟุตเทจ", "untitled", < 2 chars)
 * - Auto-generated titles from Quick Save / LINE OA / Google Drive fallback ("คลิปจาก TikTok (...)", "คลิปจาก LINE รอตั้งชื่อ")
 * - Raw camera/downloader/hash filenames ("IMG_1234", "VID_2026...", "Download (1)", ".mp4", pure digits)
 * - Titles still carrying leading rank prefixes ("1. ", "2) ", "3- ", "อันดับ 1 ")
 */
export function isIncompleteVaultTitle(
  rawTitle: string | null | undefined
): boolean {
  const trimmed = (rawTitle || '').trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  if (GENERIC_EMPTY_TITLES.has(lower)) return true;

  const meaningfulChars = trimmed.replace(/[\s\-_.,()[\]/\\:;!?]+/g, '');
  if (meaningfulChars.length < 2) return true;

  if (MEDIA_EXT_SUFFIX_REGEX.test(trimmed)) return true;

  if (hasLeadingRankPrefix(trimmed)) return true;

  if (AUTO_GENERATED_TITLE_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return true;
  }

  if (RAW_FILENAME_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return true;
  }

  return false;
}

export function getFootageDataQualityFlags(
  footage: ComputedFootage | Footage | null | undefined
): FootageDataQualityFlags {
  if (!footage) {
    return {
      hasRealPunchline: false,
      hasCleanTitle: false,
      needsCleanup: true,
      hasSystemPunchlineToClear: false,
    };
  }
  const hasRealPunchline = hasRealVaultPunchline(footage);
  const hasCleanTitle = !isIncompleteVaultTitle(footage.title);
  return {
    hasRealPunchline,
    hasCleanTitle,
    needsCleanup: !hasRealPunchline || !hasCleanTitle,
    hasSystemPunchlineToClear: hasSystemPlaceholderPunchlineToClear(footage),
  };
}

export function matchesFootageDataQualityFilter(
  footage: ComputedFootage | Footage,
  filter: FootageDataQualityFilter
): boolean {
  if (filter === 'ALL') return true;
  const flags = getFootageDataQualityFlags(footage);
  if (filter === 'NEEDS_CLEANUP') return flags.needsCleanup;
  if (filter === 'MISSING_PUNCHLINE') return !flags.hasRealPunchline;
  if (filter === 'INCOMPLETE_TITLE') return !flags.hasCleanTitle;
  return !flags.needsCleanup;
}

export function computeVaultDataQualitySummary(
  items: readonly ComputedFootage[]
): VaultDataQualitySummary {
  let needsCleanup = 0;
  let missingPunchline = 0;
  let incompleteTitle = 0;
  let complete = 0;

  for (let i = 0; i < items.length; i += 1) {
    const flags = getFootageDataQualityFlags(items[i]);
    if (!flags.hasRealPunchline) missingPunchline += 1;
    if (!flags.hasCleanTitle) incompleteTitle += 1;
    if (flags.needsCleanup) {
      needsCleanup += 1;
    } else {
      complete += 1;
    }
  }

  return {
    all: items.length,
    needsCleanup,
    missingPunchline,
    incompleteTitle,
    complete,
  };
}

export function dataQualityToPunchlineFilter(
  filter: FootageDataQualityFilter
): 'ALL' | 'MISSING' | 'HAS_PUNCHLINE' {
  if (filter === 'MISSING_PUNCHLINE') return 'MISSING';
  if (filter === 'COMPLETE') return 'HAS_PUNCHLINE';
  return 'ALL';
}

export function punchlineToDataQualityFilter(
  filter: 'ALL' | 'MISSING' | 'HAS_PUNCHLINE'
): FootageDataQualityFilter {
  if (filter === 'MISSING') return 'MISSING_PUNCHLINE';
  if (filter === 'HAS_PUNCHLINE') return 'COMPLETE';
  return 'ALL';
}

export function toVaultPunchlineCounts(summary: VaultDataQualitySummary) {
  return {
    all: summary.all,
    missing: summary.missingPunchline,
    hasPunchline: summary.all - summary.missingPunchline,
  };
}
