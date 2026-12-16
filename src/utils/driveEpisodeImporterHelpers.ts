import type { ComputedFootage } from '../types/footage.types';
import type { RankNumber } from '../components/episodes/builder/builder.types';
import type { DiscoveredDriveVideo } from '../services/driveScannerService';
import { extractGoogleDriveFileId } from '../services/driveScannerService';
import { cleanFootageTitle } from './fileNameGenerator';

export const RANK_DISPLAY_ORDER_5_TO_1: RankNumber[] = [5, 4, 3, 2, 1];

export interface DriveCandidateClip {
  driveFileId: string;
  name: string;
  cleanTitle: string;
  webViewLink: string;
  thumbnailUrl?: string;
  sizeBytes: number;
  durationSec: number;
  createdTime: string;
  detectedRankHint: RankNumber | null;
  looksLikeMasterVideo: boolean;
  matchedFootage: ComputedFootage | null;
  titleMatchedFootage: ComputedFootage | null;
  isDuplicateInVault: boolean;
  usageCount: number;
  lastUsedDate: string | null;
  cooldownStatusLabel: string;
}

export interface DriveRankSlotDraft {
  rank: RankNumber;
  candidate: DriveCandidateClip | null;
  rankTitle: string;
  punchlineNote: string;
  mascotScript: string;
}

const MASTER_HINT_REGEX =
  /(?:\bmaster\b|\bfinal\b|ตัดเสร็จ|ฉบับเต็ม|รวม\s*5\s*อันดับ|^ep[-_\s]?\d+)/i;

/**
 * Extracts rank hint 1..5 from filenames like:
 * "5_ชื่อคลิป.mp4", "#5 ชื่อคลิป.mp4", "อันดับ 5 ...", "[5] ...", "05. ..."
 */
export function detectRankHintFromFileName(fileName: string): RankNumber | null {
  if (!fileName) return null;
  const trimmed = fileName.trim();

  const leadingMatch = trimmed.match(
    /^(?:อันดับ(?:ที่)?\s*|#|\[|\(|No\.?\s*|R)?0?([1-5])(?:\s*[.)\-_:\]]|\s+)/i
  );
  if (leadingMatch && leadingMatch[1]) {
    return Number(leadingMatch[1]) as RankNumber;
  }

  const inlineRankMatch = trimmed.match(
    /(?:อันดับ(?:ที่)?\s*|#|rank[\s_-]*)0?([1-5])\b/i
  );
  if (inlineRankMatch && inlineRankMatch[1]) {
    return Number(inlineRankMatch[1]) as RankNumber;
  }

  return null;
}

export function getCooldownStatusLabel(ft: ComputedFootage): string {
  if (ft.totalUsageCount === 0) return 'ยังไม่เคยใช้ลงคลิป';
  if (ft.cooldownStatus === 'RECENT_COOLDOWN') {
    return `เพิ่งลงไป (${ft.daysSinceLastUsed ?? 0} วันก่อน · ใช้แล้ว ${ft.totalUsageCount} ครั้ง)`;
  }
  if (ft.cooldownStatus === 'HIGH_VELOCITY_WARNING') {
    return `ใช้ถี่ (${ft.usageLast90Days} ครั้ง/90วัน · รวม ${ft.totalUsageCount} ครั้ง)`;
  }
  if (ft.cooldownStatus === 'READY_FRESH') {
    return `พร้อมวนใช้ (พัก ${ft.daysSinceLastUsed ?? 0} วัน · รวม ${ft.totalUsageCount} ครั้ง)`;
  }
  return `เคยลงแล้ว ${ft.totalUsageCount} ครั้ง`;
}

/**
 * Matches discovered Google Drive videos against existing Footage Vault items:
 * - Primary match: exact Google Drive File ID (strict deduplication key)
 * - Secondary hint: normalized clean title (informational only; Drive ID remains authoritative)
 * - Existing/used clips stay fully selectable so users can reuse previously published clips.
 */
export function matchDriveVideosToVault(
  videos: DiscoveredDriveVideo[],
  computedFootage: ComputedFootage[]
): DriveCandidateClip[] {
  const byDriveFileId = new Map<string, ComputedFootage>();
  const byCleanTitleLower = new Map<string, ComputedFootage>();

  for (let i = 0; i < computedFootage.length; i++) {
    const ft = computedFootage[i];
    const fileId = extractGoogleDriveFileId(ft.driveFileUrl || '');
    if (fileId && !byDriveFileId.has(fileId)) {
      byDriveFileId.set(fileId, ft);
    }
    const titleKey = cleanFootageTitle(ft.title).toLowerCase().trim();
    if (titleKey && !byCleanTitleLower.has(titleKey)) {
      byCleanTitleLower.set(titleKey, ft);
    }
  }

  return videos.map((video) => {
    const matchedById = byDriveFileId.get(video.id) || null;
    const titleKey = cleanFootageTitle(video.cleanTitle || video.name)
      .toLowerCase()
      .trim();
    const matchedByTitle =
      !matchedById && titleKey ? byCleanTitleLower.get(titleKey) || null : null;

    return {
      driveFileId: video.id,
      name: video.name,
      cleanTitle: video.cleanTitle || cleanFootageTitle(video.name),
      webViewLink:
        video.webViewLink || `https://drive.google.com/file/d/${video.id}/view`,
      thumbnailUrl: video.thumbnailUrl,
      sizeBytes: video.sizeBytes || 0,
      durationSec: video.durationSec || 25,
      createdTime: video.createdTime,
      detectedRankHint: detectRankHintFromFileName(video.name),
      looksLikeMasterVideo: MASTER_HINT_REGEX.test(video.name),
      matchedFootage: matchedById,
      titleMatchedFootage: matchedByTitle,
      isDuplicateInVault: matchedById !== null,
      usageCount: matchedById ? matchedById.totalUsageCount : 0,
      lastUsedDate: matchedById ? matchedById.lastUsedDate : null,
      cooldownStatusLabel: matchedById
        ? getCooldownStatusLabel(matchedById)
        : 'คลิปใหม่ (ยังไม่เคยลงคลัง)',
    };
  });
}

export function createEmptyDriveRankSlots(): DriveRankSlotDraft[] {
  return RANK_DISPLAY_ORDER_5_TO_1.map((rank) => ({
    rank,
    candidate: null,
    rankTitle: '',
    punchlineNote: '',
    mascotScript: '',
  }));
}

export function buildRankSlotDraftFromCandidate(
  rank: RankNumber,
  candidate: DriveCandidateClip
): DriveRankSlotDraft {
  const matched = candidate.matchedFootage;
  return {
    rank,
    candidate,
    rankTitle: matched?.title || candidate.cleanTitle,
    punchlineNote: matched?.punchlineNote || '',
    mascotScript: matched?.mascotNotes
      ? `อันดับที่ ${rank}: ${matched.mascotNotes}`
      : `อันดับที่ ${rank}: ${candidate.cleanTitle}`,
  };
}

/**
 * Automatically assigns up to 5 candidates into Ranks 5 -> 1:
 * - If >5 videos exist in folder, skips obvious Master MP4 candidates first
 * - Honors filename rank hints (#5..#1) without conflicts
 * - Fills remaining empty slots in natural filename order
 */
export function buildAutoRankedSlotsFromCandidates(
  candidates: DriveCandidateClip[]
): DriveRankSlotDraft[] {
  const slots = createEmptyDriveRankSlots();
  if (candidates.length === 0) return slots;

  const nonMasterPool =
    candidates.length > 5
      ? candidates.filter((c) => !c.looksLikeMasterVideo)
      : candidates;
  const sourcePool = (
    nonMasterPool.length >= 5 ? nonMasterPool : candidates
  ).slice(0, 5);

  const slotMap = new Map<RankNumber, DriveCandidateClip>();
  const remaining: DriveCandidateClip[] = [];

  for (const cand of sourcePool) {
    if (cand.detectedRankHint && !slotMap.has(cand.detectedRankHint)) {
      slotMap.set(cand.detectedRankHint, cand);
    } else {
      remaining.push(cand);
    }
  }

  remaining.sort((a, b) => a.name.localeCompare(b.name, 'th'));

  let remIdx = 0;
  for (const rank of RANK_DISPLAY_ORDER_5_TO_1) {
    if (!slotMap.has(rank) && remIdx < remaining.length) {
      slotMap.set(rank, remaining[remIdx++]);
    }
  }

  return RANK_DISPLAY_ORDER_5_TO_1.map((rank) => {
    const cand = slotMap.get(rank) || null;
    if (!cand) {
      return {
        rank,
        candidate: null,
        rankTitle: '',
        punchlineNote: '',
        mascotScript: '',
      };
    }
    return buildRankSlotDraftFromCandidate(rank, cand);
  });
}

export function formatDriveFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Streams a Google Drive file via authenticated Drive API v3 and triggers local browser download.
 */
export async function downloadAuthenticatedDriveFileToDisk(params: {
  fileId: string;
  fileName: string;
  accessToken: string;
  signal?: AbortSignal;
  onProgress?: (loadedBytes: number, totalBytes: number) => void;
}): Promise<void> {
  const { fileId, fileName, accessToken, signal, onProgress } = params;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media&supportsAllDrives=true`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    }
  );

  if (res.status === 401) {
    throw new Error('AUTH_EXPIRED');
  }
  if (!res.ok) {
    throw new Error(`ดาวน์โหลดไฟล์จาก Google Drive ไม่สำเร็จ (HTTP ${res.status})`);
  }

  const totalBytes = Number(res.headers.get('content-length') || 0);
  const reader = res.body?.getReader();

  let blob: Blob;
  if (reader) {
    const chunks: BlobPart[] = [];
    let loaded = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        const copy = new Uint8Array(value.byteLength);
        copy.set(value);
        chunks.push(copy);
        loaded += value.byteLength;
        onProgress?.(loaded, totalBytes);
      }
    }
    blob = new Blob(chunks, {
      type: res.headers.get('content-type') || 'video/mp4',
    });
  } else {
    blob = await res.blob();
    onProgress?.(blob.size, blob.size);
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName || `${fileId}.mp4`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
