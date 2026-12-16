import type { Footage } from '../types/footage.types';
import { cleanFootageTitle } from './fileNameGenerator';

export type BatchLocalVideoMatchSource = 'ID' | 'TITLE' | 'MANUAL' | 'UNMATCHED';

export type BatchLocalVideoUploadStatus =
  | 'PENDING'
  | 'UPLOADING'
  | 'DONE'
  | 'ERROR'
  | 'SKIPPED';

export interface BatchLocalVideoDraft {
  draftId: string;
  file: File;
  matchedFootageId: string | null;
  matchSource: BatchLocalVideoMatchSource;
  status: BatchLocalVideoUploadStatus;
  errorMessage?: string;
}

const VIDEO_EXT_REGEX = /\.(mp4|mov|mkv|webm|m4v|avi)$/i;

export function isEligibleLocalVideoFile(file: File): boolean {
  if (!file) return false;
  if (file.type && file.type.toLowerCase().startsWith('video/')) return true;
  return VIDEO_EXT_REGEX.test(file.name || '');
}

/**
 * Normalizes a footage ID string into canonical "<PREFIX>:<NUMBER>" (e.g. "FT-1293" -> "FT:1293", "FT005" -> "FT:5")
 * so matching works regardless of dash, underscore, or zero-padding variations.
 */
function buildIdCanonicalKey(rawId: string): string | null {
  const m = rawId.trim().match(/^(FT|CLP)[-_ ]?0*(\d+)$/i);
  if (!m) return null;
  return `${m[1].toUpperCase()}:${Number(m[2])}`;
}

/**
 * Extracts a Footage ID token (FT-xxxx or CLP-xxx) from an uploaded filename.
 */
export function extractFootageIdTokenFromFileName(
  fileName: string
): string | null {
  if (!fileName) return null;
  const baseName = fileName.replace(VIDEO_EXT_REGEX, '');
  const match = baseName.match(/\b(FT|CLP)[-_ ]?(\d{1,6})\b/i);
  if (!match) return null;
  return `${match[1].toUpperCase()}:${Number(match[2])}`;
}

function normalizeTitleForMatching(raw: string): string {
  return cleanFootageTitle(raw)
    .toLowerCase()
    .replace(/[\s_.\-–—!！?？"'()[\]{}]+/g, '')
    .trim();
}

export function formatLocalVideoBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Matches multiple local video files against queued/available Footage records:
 * 1. Exact/canonical ID match in filename (FT-xxxx / CLP-xxx)
 * 2. Fallback clean title match (when filename mirrors footage title)
 * 3. Avoids double-claiming the same footage across multiple dropped files when possible
 */
export function matchLocalVideoFilesToQueue(params: {
  files: File[];
  queueFootages: Footage[];
  getLiveTitle: (ft: Footage) => string;
  existingDrafts?: BatchLocalVideoDraft[];
}): BatchLocalVideoDraft[] {
  const { files, queueFootages, getLiveTitle, existingDrafts = [] } = params;

  const byCanonicalId = new Map<string, Footage>();
  const byTitleKey = new Map<string, Footage[]>();

  for (const ft of queueFootages) {
    const idKey = buildIdCanonicalKey(ft.id);
    if (idKey && !byCanonicalId.has(idKey)) {
      byCanonicalId.set(idKey, ft);
    }

    const titleKey = normalizeTitleForMatching(getLiveTitle(ft));
    if (titleKey) {
      const bucket = byTitleKey.get(titleKey);
      if (bucket) {
        bucket.push(ft);
      } else {
        byTitleKey.set(titleKey, [ft]);
      }
    }
  }

  const existingFileSignatures = new Set(
    existingDrafts.map(
      (d) => `${d.file.name}::${d.file.size}::${d.file.lastModified}`
    )
  );
  const claimedFootageIds = new Set(
    existingDrafts
      .map((d) => d.matchedFootageId)
      .filter((id): id is string => Boolean(id))
  );

  const createdDrafts: BatchLocalVideoDraft[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!isEligibleLocalVideoFile(file)) continue;

    const signature = `${file.name}::${file.size}::${file.lastModified}`;
    if (existingFileSignatures.has(signature)) continue;
    existingFileSignatures.add(signature);

    let matchedFootageId: string | null = null;
    let matchSource: BatchLocalVideoMatchSource = 'UNMATCHED';

    // Priority 1: Match by FT-xxxx / CLP-xxx inside filename
    const idToken = extractFootageIdTokenFromFileName(file.name);
    if (idToken) {
      const foundById = byCanonicalId.get(idToken);
      if (foundById && !claimedFootageIds.has(foundById.id)) {
        matchedFootageId = foundById.id;
        matchSource = 'ID';
      }
    }

    // Priority 2: Match by normalized clip title
    if (!matchedFootageId) {
      const fileTitleKey = normalizeTitleForMatching(file.name);
      if (fileTitleKey) {
        const candidates = byTitleKey.get(fileTitleKey) || [];
        const availableCandidate = candidates.find(
          (ft) => !claimedFootageIds.has(ft.id)
        );
        if (availableCandidate) {
          matchedFootageId = availableCandidate.id;
          matchSource = 'TITLE';
        }
      }
    }

    if (matchedFootageId) {
      claimedFootageIds.add(matchedFootageId);
    }

    createdDrafts.push({
      draftId: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      file,
      matchedFootageId,
      matchSource,
      status: 'PENDING',
    });
  }

  return createdDrafts;
}

/**
 * Finds footage IDs claimed more than once across active (PENDING/ERROR/UPLOADING) drafts.
 */
export function findDuplicateTargetFootageIds(
  drafts: BatchLocalVideoDraft[]
): Set<string> {
  const counts = new Map<string, number>();
  for (const d of drafts) {
    if (!d.matchedFootageId || d.status === 'DONE' || d.status === 'SKIPPED') {
      continue;
    }
    counts.set(d.matchedFootageId, (counts.get(d.matchedFootageId) || 0) + 1);
  }
  const duplicates = new Set<string>();
  for (const [id, count] of counts.entries()) {
    if (count > 1) duplicates.add(id);
  }
  return duplicates;
}
