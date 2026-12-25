import { ComputedFootage } from '../types/footage.types';
import { cleanFootageTitle } from './fileNameGenerator';
import {
  extractDriveFileId,
  normalizeTitleForComparison,
  normalizeUrlForComparison,
} from './duplicateDetector';

export type SimilarityLevel =
  | 'EXACT_MEDIA'
  | 'HIGH_SIMILARITY'
  | 'MODERATE_SIMILARITY';

export type SimilarityReason =
  | 'DRIVE_ID'
  | 'MEDIA_ID'
  | 'URL_EXACT'
  | 'TITLE_EXACT'
  | 'TITLE_SIMILAR'
  | 'DURATION_CLOSE'
  | 'SAME_CATEGORY';

export interface SimilarFootageCandidate {
  footage: ComputedFootage;
  score: number; // 0..100
  level: SimilarityLevel;
  reasons: SimilarityReason[];
  matchedFragments: string[];
  source: 'LOCAL_INDEX' | 'CLOUD_RPC';
}

export interface SimilarFootageQuery {
  title?: string;
  originalUrl?: string;
  driveFileUrl?: string;
  durationSec?: number;
  tags?: string[];
  extraSearchText?: string;
  excludeFootageId?: string;
}

export interface SimilarFootageResult {
  candidates: SimilarFootageCandidate[];
  exactCount: number;
  highCount: number;
  moderateCount: number;
  totalScanned: number;
  elapsedMs: number;
}

interface IndexedFootageDoc {
  footage: ComputedFootage;
  normalizedTitle: string;
  cleanCompactTitle: string;
  trigrams: Set<string>;
  tokens: Set<string>;
  mediaKeys: Set<string>;
  driveId: string | null;
  normalizedUrls: Set<string>;
  realTagSet: Set<string>;
}

export interface FootageSimilarityIndex {
  docs: IndexedFootageDoc[];
  byMediaKey: Map<string, number[]>;
  byDriveId: Map<string, number[]>;
  byNormalizedUrl: Map<string, number[]>;
  byExactTitle: Map<string, number[]>;
  byTrigram: Map<string, number[]>;
  byToken: Map<string, number[]>;
}

const STAGING_IDS = new Set(['TAG-STAGING', 'cat_staging']);
const MAX_TRIGRAM_POSTINGS = 850; // Skip overly generic 3-char sequences to stay < 5ms at 10,000+ rows

/**
 * Extracts platform-independent canonical media keys so different URL forms
 * of the exact same video (e.g. youtu.be/ID vs youtube.com/shorts/ID vs watch?v=ID)
 * collide cleanly in O(1) time.
 */
export function extractCanonicalMediaKey(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length < 6) return null;

  const driveId = extractDriveFileId(trimmed);
  if (driveId) return `gdrive:${driveId}`;

  // YouTube (watch?v=, youtu.be/, /shorts/, /embed/)
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i
  );
  if (ytMatch?.[1]) return `yt:${ytMatch[1]}`;

  // TikTok (/video/123456 or /photo/123456)
  const ttMatch = trimmed.match(/tiktok\.com\/(?:@[^/]+\/)?(?:video|photo)\/(\d{8,})/i);
  if (ttMatch?.[1]) return `tt:${ttMatch[1]}`;

  // Instagram (/reel/CODE, /reels/CODE, /p/CODE, /tv/CODE)
  const igMatch = trimmed.match(
    /instagram\.com\/(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]{5,})/i
  );
  if (igMatch?.[1]) return `ig:${igMatch[1]}`;

  // Facebook (/reel/123, /videos/123, watch/?v=123)
  const fbMatch = trimmed.match(
    /(?:facebook\.com|fb\.watch)\/(?:.*\/(?:reel|videos)\/|watch\/?\?(?:.*&)?v=)(\d{6,})/i
  );
  if (fbMatch?.[1]) return `fb:${fbMatch[1]}`;

  return null;
}

/**
 * Cleans title for fuzzy similarity: strips rank/FT prefixes, extensions,
 * punctuation, and collapses whitespace while preserving Thai + Latin letters & digits.
 */
export function normalizeForFuzzyMatch(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = cleanFootageTitle(raw)
    .replace(/\.(mp4|mov|mkv|avi|webm|m4v)$/i, '')
    .replace(/^FT[-_]?\d+[-_\s]*/i, '')
    .replace(/^CLP[-_]?\d+[-_\s]*/i, '')
    .toLowerCase();

  return cleaned
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCharacterTrigrams(normalized: string): Set<string> {
  const trigrams = new Set<string>();
  const compact = normalized.replace(/\s+/g, '');
  if (compact.length < 2) return trigrams;
  if (compact.length === 2) {
    trigrams.add(compact);
    return trigrams;
  }
  for (let i = 0; i <= compact.length - 3; i++) {
    trigrams.add(compact.slice(i, i + 3));
  }
  return trigrams;
}

export function extractSearchTokens(normalized: string): Set<string> {
  const tokens = new Set<string>();
  if (!normalized) return tokens;
  const parts = normalized.split(' ');
  for (const p of parts) {
    if (p.length >= 2) {
      tokens.add(p);
    }
  }
  return tokens;
}

function pushPosting(map: Map<string, number[]>, key: string, docIdx: number): void {
  const existing = map.get(key);
  if (existing) {
    existing.push(docIdx);
  } else {
    map.set(key, [docIdx]);
  }
}

/**
 * Builds an in-memory Hash + Inverted Trigram Index once per library update.
 * Designed to index 1,000–15,000+ footage items in a few milliseconds and
 * answer every similarity query in < 5ms.
 */
export function buildFootageSimilarityIndex(
  footages: ComputedFootage[]
): FootageSimilarityIndex {
  const docs: IndexedFootageDoc[] = [];
  const byMediaKey = new Map<string, number[]>();
  const byDriveId = new Map<string, number[]>();
  const byNormalizedUrl = new Map<string, number[]>();
  const byExactTitle = new Map<string, number[]>();
  const byTrigram = new Map<string, number[]>();
  const byToken = new Map<string, number[]>();

  for (let i = 0; i < footages.length; i++) {
    const f = footages[i];
    const combinedText = `${f.title || ''} ${f.rankTitle || ''} ${f.punchlineNote || ''}`;
    const normalizedTitle = normalizeForFuzzyMatch(f.title);
    const normalizedAll = normalizeForFuzzyMatch(combinedText);
    const cleanCompactTitle = normalizedTitle.replace(/\s+/g, '');

    const trigrams = buildCharacterTrigrams(normalizedAll);
    const tokens = extractSearchTokens(normalizedAll);
    const mediaKeys = new Set<string>();
    const normalizedUrls = new Set<string>();

    const origKey = extractCanonicalMediaKey(f.originalUrl);
    if (origKey) mediaKeys.add(origKey);
    const driveKey = extractCanonicalMediaKey(f.driveFileUrl);
    if (driveKey) mediaKeys.add(driveKey);

    const driveId =
      extractDriveFileId(f.driveFileUrl) || extractDriveFileId(f.originalUrl);

    const normOrig = normalizeUrlForComparison(f.originalUrl);
    if (normOrig && normOrig.length >= 8) normalizedUrls.add(normOrig);
    const normDrive = normalizeUrlForComparison(f.driveFileUrl);
    if (normDrive && normDrive.length >= 8) normalizedUrls.add(normDrive);

    const realTagSet = new Set<string>(
      (f.tags || []).filter((t) => Boolean(t) && !STAGING_IDS.has(t))
    );

    docs.push({
      footage: f,
      normalizedTitle,
      cleanCompactTitle,
      trigrams,
      tokens,
      mediaKeys,
      driveId,
      normalizedUrls,
      realTagSet,
    });

    mediaKeys.forEach((mk) => pushPosting(byMediaKey, mk, i));
    if (driveId) pushPosting(byDriveId, driveId, i);
    normalizedUrls.forEach((u) => pushPosting(byNormalizedUrl, u, i));

    const exactKey = normalizeTitleForComparison(f.title);
    if (exactKey.length >= 2) pushPosting(byExactTitle, exactKey, i);
    if (normalizedTitle.length >= 2 && normalizedTitle !== exactKey) {
      pushPosting(byExactTitle, normalizedTitle, i);
    }

    trigrams.forEach((tri) => pushPosting(byTrigram, tri, i));
    tokens.forEach((tok) => pushPosting(byToken, tok, i));
  }

  return {
    docs,
    byMediaKey,
    byDriveId,
    byNormalizedUrl,
    byExactTitle,
    byTrigram,
    byToken,
  };
}

export function getSimilarityReasonLabel(reason: SimilarityReason): string {
  switch (reason) {
    case 'DRIVE_ID':
      return 'ไฟล์ Drive เดียวกัน';
    case 'MEDIA_ID':
      return 'รหัสวิดีโอเดียวกัน';
    case 'URL_EXACT':
      return 'ลิงก์ตรงกัน';
    case 'TITLE_EXACT':
      return 'ชื่อคลิปตรงกันเป๊ะ';
    case 'TITLE_SIMILAR':
      return 'ชื่อคลิปใกล้เคียง';
    case 'DURATION_CLOSE':
      return 'ความยาวใกล้เคียง';
    case 'SAME_CATEGORY':
      return 'หมวดเดียวกัน';
  }
}

function collectMatchedFragments(
  queryNorm: string,
  docNorm: string,
  queryTokens: Set<string>
): string[] {
  const fragments: string[] = [];
  if (!queryNorm || !docNorm) return fragments;

  for (const tok of queryTokens) {
    if (tok.length >= 2 && docNorm.includes(tok)) {
      fragments.push(tok);
    }
  }

  // Fallback for unspaced Thai phrases: extract contiguous overlapping chunks >= 3 chars
  if (fragments.length === 0) {
    const qCompact = queryNorm.replace(/\s+/g, '');
    const dCompact = docNorm.replace(/\s+/g, '');
    if (qCompact.length >= 3 && dCompact.length >= 3) {
      let bestStart = -1;
      let bestLen = 0;
      for (let i = 0; i <= qCompact.length - 3; i++) {
        let len = 3;
        while (
          i + len <= qCompact.length &&
          dCompact.includes(qCompact.slice(i, i + len))
        ) {
          if (len > bestLen) {
            bestLen = len;
            bestStart = i;
          }
          len++;
        }
      }
      if (bestStart >= 0 && bestLen >= 3) {
        fragments.push(qCompact.slice(bestStart, bestStart + bestLen));
      }
    }
  }

  return fragments.slice(0, 5);
}

/**
 * Queries the pre-built index for exact duplicates and fuzzy near-matches.
 */
export function searchSimilarFootages(
  index: FootageSimilarityIndex,
  query: SimilarFootageQuery,
  options?: { limit?: number; minScore?: number }
): SimilarFootageResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const limit = options?.limit ?? 25;
  const minScore = options?.minScore ?? 34;

  const titleText = (query.title || '').trim();
  const extraText = (query.extraSearchText || '').trim();
  const searchQueryText = extraText || titleText;

  const queryExactTitle = normalizeTitleForComparison(searchQueryText);
  const queryNormTitle = normalizeForFuzzyMatch(searchQueryText);
  const queryCompactTitle = queryNormTitle.replace(/\s+/g, '');
  const queryTrigrams = buildCharacterTrigrams(queryNormTitle);
  const queryTokens = extractSearchTokens(queryNormTitle);

  const queryOrigUrl = normalizeUrlForComparison(query.originalUrl);
  const queryDriveUrl = normalizeUrlForComparison(query.driveFileUrl);
  const queryDriveId =
    extractDriveFileId(query.driveFileUrl) || extractDriveFileId(query.originalUrl);
  const queryMediaKeys = new Set<string>();
  const origMk = extractCanonicalMediaKey(query.originalUrl);
  if (origMk) queryMediaKeys.add(origMk);
  const driveMk = extractCanonicalMediaKey(query.driveFileUrl);
  if (driveMk) queryMediaKeys.add(driveMk);

  const queryRealTags = new Set<string>(
    (query.tags || []).filter((t) => Boolean(t) && !STAGING_IDS.has(t))
  );

  // Candidate accumulator: docIdx -> trigram overlap count
  const candidatePool = new Map<number, number>();
  const markCandidate = (docIdx: number, weight = 0) => {
    candidatePool.set(docIdx, (candidatePool.get(docIdx) ?? 0) + weight);
  };

  // 1. O(1) exact media key, Drive ID, normalized URL, and exact title hits
  queryMediaKeys.forEach((mk) => {
    index.byMediaKey.get(mk)?.forEach((idx) => markCandidate(idx, 10));
  });
  if (queryDriveId) {
    index.byDriveId.get(queryDriveId)?.forEach((idx) => markCandidate(idx, 10));
  }
  if (queryOrigUrl && queryOrigUrl.length >= 8) {
    index.byNormalizedUrl.get(queryOrigUrl)?.forEach((idx) => markCandidate(idx, 10));
  }
  if (queryDriveUrl && queryDriveUrl.length >= 8) {
    index.byNormalizedUrl.get(queryDriveUrl)?.forEach((idx) => markCandidate(idx, 10));
  }
  if (queryExactTitle.length >= 2) {
    index.byExactTitle.get(queryExactTitle)?.forEach((idx) => markCandidate(idx, 8));
  }
  if (queryNormTitle.length >= 2 && queryNormTitle !== queryExactTitle) {
    index.byExactTitle.get(queryNormTitle)?.forEach((idx) => markCandidate(idx, 8));
  }

  // 2. Inverted Trigram + Token posting intersection for fuzzy title matches
  queryTrigrams.forEach((tri) => {
    const list = index.byTrigram.get(tri);
    if (!list || list.length > MAX_TRIGRAM_POSTINGS) return;
    for (let j = 0; j < list.length; j++) {
      markCandidate(list[j], 1);
    }
  });
  queryTokens.forEach((tok) => {
    const list = index.byToken.get(tok);
    if (!list || list.length > MAX_TRIGRAM_POSTINGS) return;
    for (let j = 0; j < list.length; j++) {
      markCandidate(list[j], 2);
    }
  });

  // Also support searching directly by FT-XXXX ID in extraSearchText
  if (extraText && /^(ft|clp)[-_]?\d+/i.test(extraText)) {
    const needle = extraText.toLowerCase();
    for (let i = 0; i < index.docs.length; i++) {
      if (index.docs[i].footage.id.toLowerCase().includes(needle)) {
        markCandidate(i, 12);
      }
    }
  }

  const scored: SimilarFootageCandidate[] = [];

  candidatePool.forEach((_hits, docIdx) => {
    const doc = index.docs[docIdx];
    if (query.excludeFootageId && doc.footage.id === query.excludeFootageId) {
      return;
    }

    const reasons: SimilarityReason[] = [];
    let isExactMedia = false;

    // Signal A: Drive File ID match
    if (queryDriveId && doc.driveId && queryDriveId === doc.driveId) {
      reasons.push('DRIVE_ID');
      isExactMedia = true;
    }

    // Signal B: Canonical Video ID (YouTube / TikTok / IG / FB) match
    let mediaMatch = false;
    queryMediaKeys.forEach((mk) => {
      if (!mk.startsWith('gdrive:') && doc.mediaKeys.has(mk)) {
        mediaMatch = true;
      }
    });
    if (mediaMatch) {
      reasons.push('MEDIA_ID');
      isExactMedia = true;
    }

    // Signal C: Normalized URL exact match
    const urlExact =
      (Boolean(queryOrigUrl) && doc.normalizedUrls.has(queryOrigUrl)) ||
      (Boolean(queryDriveUrl) && doc.normalizedUrls.has(queryDriveUrl));
    if (urlExact && !isExactMedia) {
      reasons.push('URL_EXACT');
      isExactMedia = true;
    }

    // Signal D: Title exact / fuzzy Dice + containment similarity
    let titleScore = 0;
    if (queryNormTitle.length >= 2 && doc.normalizedTitle.length >= 2) {
      if (
        doc.normalizedTitle === queryNormTitle ||
        normalizeTitleForComparison(doc.footage.title) === queryExactTitle
      ) {
        titleScore = 96;
        reasons.push('TITLE_EXACT');
      } else {
        // Dice coefficient over character trigrams (works seamlessly on unspaced Thai!)
        let overlap = 0;
        if (queryTrigrams.size > 0 && doc.trigrams.size > 0) {
          queryTrigrams.forEach((t) => {
            if (doc.trigrams.has(t)) overlap++;
          });
        }
        const dice =
          queryTrigrams.size + doc.trigrams.size > 0
            ? (2 * overlap) / (queryTrigrams.size + doc.trigrams.size)
            : 0;

        // Substring containment boost (when user enters a shorter/longer version of the clip title)
        let containment = 0;
        if (
          queryCompactTitle.length >= 3 &&
          doc.cleanCompactTitle.length >= 3
        ) {
          if (doc.cleanCompactTitle.includes(queryCompactTitle)) {
            containment = Math.min(
              0.9,
              0.56 + (queryCompactTitle.length / doc.cleanCompactTitle.length) * 0.34
            );
          } else if (queryCompactTitle.includes(doc.cleanCompactTitle)) {
            containment = Math.min(
              0.88,
              0.52 + (doc.cleanCompactTitle.length / queryCompactTitle.length) * 0.34
            );
          }
        }

        // Token overlap bonus
        let tokenOverlap = 0;
        queryTokens.forEach((tk) => {
          if (doc.tokens.has(tk)) tokenOverlap++;
        });
        const tokenRatio =
          queryTokens.size > 0 ? tokenOverlap / queryTokens.size : 0;

        const blended = Math.max(dice, containment, dice * 0.65 + tokenRatio * 0.35);
        titleScore = Math.round(blended * 92);
        if (titleScore >= 32) {
          reasons.push('TITLE_SIMILAR');
        }
      }
    }

    // Direct ID match in manual search bar
    const idDirectHit =
      Boolean(extraText) &&
      doc.footage.id.toLowerCase().includes(extraText.toLowerCase());
    if (idDirectHit && titleScore < 88) {
      titleScore = 88;
      if (!reasons.includes('TITLE_SIMILAR')) reasons.push('TITLE_SIMILAR');
    }

    // Signal E: Duration proximity boost (only when title already has meaningful overlap)
    let bonus = 0;
    if (
      titleScore >= 36 &&
      query.durationSec &&
      doc.footage.durationSec &&
      Math.abs(query.durationSec - doc.footage.durationSec) <= 3
    ) {
      bonus += 5;
      reasons.push('DURATION_CLOSE');
    }

    // Signal F: Same real category tag boost
    if (titleScore >= 32 && queryRealTags.size > 0 && doc.realTagSet.size > 0) {
      let sharedTag = false;
      queryRealTags.forEach((t) => {
        if (doc.realTagSet.has(t)) sharedTag = true;
      });
      if (sharedTag) {
        bonus += 6;
        reasons.push('SAME_CATEGORY');
      }
    }

    const finalScore = isExactMedia
      ? 100
      : Math.min(99, titleScore + bonus);

    if (finalScore < minScore && !isExactMedia) {
      return;
    }

    const level: SimilarityLevel = isExactMedia
      ? 'EXACT_MEDIA'
      : finalScore >= 70
      ? 'HIGH_SIMILARITY'
      : 'MODERATE_SIMILARITY';

    scored.push({
      footage: doc.footage,
      score: finalScore,
      level,
      reasons,
      matchedFragments: collectMatchedFragments(
        queryNormTitle,
        doc.normalizedTitle,
        queryTokens
      ),
      source: 'LOCAL_INDEX',
    });
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.footage.totalUsageCount || 0) - (a.footage.totalUsageCount || 0);
  });

  const sliced = scored.slice(0, limit);
  let exactCount = 0;
  let highCount = 0;
  let moderateCount = 0;
  for (const item of scored) {
    if (item.level === 'EXACT_MEDIA') exactCount++;
    else if (item.level === 'HIGH_SIMILARITY') highCount++;
    else moderateCount++;
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    candidates: sliced,
    exactCount,
    highCount,
    moderateCount,
    totalScanned: index.docs.length,
    elapsedMs: Math.max(0.1, Number((endMs - startMs).toFixed(1))),
  };
}
