import type { Episode } from '../types/episode.types';
import type { ComputedFootage, Footage } from '../types/footage.types';
import { getEpisodeCoverPreviewUrls } from '../services/episodeCoverDriveService';
import { getEpisodeMediaAssetsInfo } from '../services/episodeMediaDriveService';
import { resolveSlotScriptValues } from './episodeScriptGenerator';
import { validateEpisodeStandard } from './episodeValidator';

export type EpisodeReadinessCheckKey =
  | 'TITLE'
  | 'FOOTAGE_TITLES'
  | 'PUNCHLINES'
  | 'VOICEOVER'
  | 'INTRO'
  | 'COVER'
  | 'MASTER_VIDEO';

export interface EpisodeReadinessCheckItem {
  key: EpisodeReadinessCheckKey;
  label: string;
  isDone: boolean;
  /** Progress ratio for this pillar in [0, 1] */
  ratio: number;
  /** Compact status note shown on hover (e.g. "ครบ 5/5" or "ขาด #2, #5") */
  statusText: string;
  /** Actionable missing summary if !isDone */
  missingSummary?: string;
}

export interface EpisodeProductionReadiness {
  percent: number;
  isFullyComplete: boolean;
  completedCount: number;
  totalCount: number;
  items: EpisodeReadinessCheckItem[];
  missingItems: EpisodeReadinessCheckItem[];
  completedItems: EpisodeReadinessCheckItem[];
}

export type EpisodePublishStatusFilter = 'ALL' | 'UNPUBLISHED' | 'PUBLISHED';

export type EpisodeMissingAssetKey =
  | 'MISSING_COVER'
  | 'MISSING_VOICEOVER'
  | 'MISSING_INTRO';

export type EpisodeMissingAssetMatchMode = 'ANY' | 'ALL';

export interface EpisodeAssetPresence {
  hasCover: boolean;
  hasVoiceover: boolean;
  hasIntro: boolean;
  hasMasterVideo: boolean;
  missingCover: boolean;
  missingVoiceover: boolean;
  missingIntro: boolean;
}

const assetPresenceCache = new WeakMap<
  Episode,
  { sig: string; result: EpisodeAssetPresence }
>();

/**
 * Fast, cached single-source asset presence checker for Episode Archive filters & indicators.
 */
export function getEpisodeAssetPresence(episode: Episode): EpisodeAssetPresence {
  const m = episode.masterVideoInfo;
  const sig = [
    m?.coverImageUrl || '',
    m?.coverDriveFileId || '',
    m?.voiceoverUrl || '',
    m?.voiceoverDriveFileId || '',
    m?.introVideoUrl || '',
    m?.introDriveFileId || '',
    m?.masterDriveUrl || '',
    m?.masterDriveFileId || '',
  ].join('|');

  const cached = assetPresenceCache.get(episode);
  if (cached && cached.sig === sig) {
    return cached.result;
  }

  const coverPreview = getEpisodeCoverPreviewUrls(m, 240);
  const mediaAssets = getEpisodeMediaAssetsInfo(m);

  const hasCover = coverPreview.hasCover;
  const hasVoiceover = mediaAssets.voiceover.hasAsset;
  const hasIntro = mediaAssets.intro.hasAsset;
  const hasMasterVideo = mediaAssets.masterVideo.hasAsset;

  const result: EpisodeAssetPresence = {
    hasCover,
    hasVoiceover,
    hasIntro,
    hasMasterVideo,
    missingCover: !hasCover,
    missingVoiceover: !hasVoiceover,
    missingIntro: !hasIntro,
  };

  assetPresenceCache.set(episode, { sig, result });
  return result;
}

/**
 * An episode counts as "ลงแล้ว" when either:
 * 1. Its finished Master Video ("คลิปหลัก") has been uploaded (real Drive file/URL), OR
 * 2. A teammate manually toggled "ลงแล้ว" (e.g. uploaded via an external system).
 */
export function isEpisodePublishedOrUploaded(episode: Episode): boolean {
  return Boolean(episode.isPublished) || getEpisodeAssetPresence(episode).hasMasterVideo;
}

const ALL_RANKS: Array<1 | 2 | 3 | 4 | 5> = [1, 2, 3, 4, 5];

function formatMissingRanks(ranks: number[]): string {
  return ranks.map((r) => `#${r}`).join(', ');
}

/**
 * Evaluates full 7-pillar production readiness of a Master Episode:
 * 1. ชื่อคลิป (มาตรฐาน 5 อันดับ)
 * 2. ชื่อฟุต (ครบทั้ง 5 อันดับ)
 * 3. คำสร้อยแต่ละฟุตในคลิป (ครบทั้ง 5 อันดับ)
 * 4. ไฟล์เสียงพากย์
 * 5. ไฟล์อินโทร
 * 6. รูปปกคลิป
 * 7. ไฟล์คลิปหลังตัดเสร็จ (อัปโหลดกลับขึ้น Drive แล้ว)
 *
 * Each pillar has equal weight (1/7). The 5-slot pillars earn proportional partial credit (k/5),
 * and `percent` reaches 100% strictly when all 7 pillars are complete.
 */
export function evaluateEpisodeProductionReadiness(
  episode: Episode,
  footageMap: Record<string, ComputedFootage | Footage | undefined>
): EpisodeProductionReadiness {
  const std = validateEpisodeStandard(episode);
  const mediaAssets = getEpisodeMediaAssetsInfo(episode.masterVideoInfo);
  const coverPreview = getEpisodeCoverPreviewUrls(episode.masterVideoInfo, 240);

  // 1. ชื่อคลิป
  const titleDone = !std.hasMissingTitle && !std.hasNon5Rank;
  const titleMissing = std.hasMissingTitle
    ? 'ยังไม่ตั้งชื่อคลิป'
    : std.hasNon5Rank
    ? 'ชื่อยังไม่ขึ้นต้นด้วย "5 อันดับ"'
    : undefined;
  const titleItem: EpisodeReadinessCheckItem = {
    key: 'TITLE',
    label: 'ชื่อคลิป',
    isDone: titleDone,
    ratio: titleDone ? 1 : 0,
    statusText: titleDone ? 'ครบมาตรฐาน' : titleMissing || 'ยังไม่ครบ',
    missingSummary: titleMissing,
  };

  // Build rank lookup from rankings array
  const slotByRank = new Map<number, Episode['rankings'][number]>();
  for (const slot of episode.rankings || []) {
    slotByRank.set(slot.rank, slot);
  }

  // 2. ชื่อฟุต (5 อันดับ) & 3. คำสร้อยแต่ละฟุต (5 อันดับ)
  let footageTitleCount = 0;
  let punchlineCount = 0;
  const missingTitleRanks: number[] = [];
  const missingPunchlineRanks: number[] = [];

  for (const rank of ALL_RANKS) {
    const slot = slotByRank.get(rank);
    const footageId = slot?.footageId?.trim() || '';
    const footage = footageId ? footageMap[footageId] : null;
    const resolved = resolveSlotScriptValues(slot, footage);

    const hasSlotAndTitle =
      Boolean(footageId) && Boolean(resolved.rankTitle.trim());
    if (hasSlotAndTitle) {
      footageTitleCount += 1;
    } else {
      missingTitleRanks.push(rank);
    }

    const hasSlotAndPunchline =
      Boolean(footageId) && Boolean(resolved.punchlineNote.trim());
    if (hasSlotAndPunchline) {
      punchlineCount += 1;
    } else {
      missingPunchlineRanks.push(rank);
    }
  }

  const footageTitlesDone = footageTitleCount === 5;
  const footageTitlesItem: EpisodeReadinessCheckItem = {
    key: 'FOOTAGE_TITLES',
    label: 'ชื่อฟุต 5 อันดับ',
    isDone: footageTitlesDone,
    ratio: footageTitleCount / 5,
    statusText: footageTitlesDone
      ? 'ครบ 5/5'
      : `${footageTitleCount}/5 · ขาด ${formatMissingRanks(missingTitleRanks)}`,
    missingSummary: footageTitlesDone
      ? undefined
      : `ชื่อฟุต (${footageTitleCount}/5) ขาด ${formatMissingRanks(missingTitleRanks)}`,
  };

  const punchlinesDone = punchlineCount === 5;
  const punchlinesItem: EpisodeReadinessCheckItem = {
    key: 'PUNCHLINES',
    label: 'คำสร้อย 5 อันดับ',
    isDone: punchlinesDone,
    ratio: punchlineCount / 5,
    statusText: punchlinesDone
      ? 'ครบ 5/5'
      : `${punchlineCount}/5 · ขาด ${formatMissingRanks(missingPunchlineRanks)}`,
    missingSummary: punchlinesDone
      ? undefined
      : `คำสร้อย (${punchlineCount}/5) ขาด ${formatMissingRanks(missingPunchlineRanks)}`,
  };

  // 4. ไฟล์เสียงพากย์
  const hasVoiceover = mediaAssets.voiceover.hasAsset;
  const voiceoverItem: EpisodeReadinessCheckItem = {
    key: 'VOICEOVER',
    label: 'ไฟล์เสียงพากย์',
    isDone: hasVoiceover,
    ratio: hasVoiceover ? 1 : 0,
    statusText: hasVoiceover ? 'มีไฟล์แล้ว' : 'ยังไม่มีไฟล์เสียง',
    missingSummary: hasVoiceover ? undefined : 'ยังไม่มีไฟล์เสียงพากย์',
  };

  // 5. ไฟล์อินโทร
  const hasIntro = mediaAssets.intro.hasAsset;
  const introItem: EpisodeReadinessCheckItem = {
    key: 'INTRO',
    label: 'ไฟล์อินโทร',
    isDone: hasIntro,
    ratio: hasIntro ? 1 : 0,
    statusText: hasIntro ? 'มีไฟล์แล้ว' : 'ยังไม่มีไฟล์อินโทร',
    missingSummary: hasIntro ? undefined : 'ยังไม่มีไฟล์อินโทร',
  };

  // 6. รูปปกคลิป
  const hasCover = coverPreview.hasCover;
  const coverItem: EpisodeReadinessCheckItem = {
    key: 'COVER',
    label: 'รูปปกคลิป',
    isDone: hasCover,
    ratio: hasCover ? 1 : 0,
    statusText: hasCover ? 'มีปกแล้ว' : 'ยังไม่มีรูปปก',
    missingSummary: hasCover ? undefined : 'ยังไม่มีรูปปกคลิป',
  };

  // 7. ไฟล์คลิปหลังตัดเสร็จ (Master MP4)
  const hasMasterVideo = mediaAssets.masterVideo.hasAsset;
  const masterVideoItem: EpisodeReadinessCheckItem = {
    key: 'MASTER_VIDEO',
    label: 'คลิปหลังตัดเสร็จ',
    isDone: hasMasterVideo,
    ratio: hasMasterVideo ? 1 : 0,
    statusText: hasMasterVideo ? 'อัปคลิปกลับมาแล้ว' : 'ยังไม่อัปคลิปตัดเสร็จ',
    missingSummary: hasMasterVideo ? undefined : 'ยังไม่อัปไฟล์คลิปหลังตัดเสร็จ',
  };

  const items: EpisodeReadinessCheckItem[] = [
    titleItem,
    footageTitlesItem,
    punchlinesItem,
    voiceoverItem,
    introItem,
    coverItem,
    masterVideoItem,
  ];

  const missingItems = items.filter((item) => !item.isDone);
  const completedItems = items.filter((item) => item.isDone);
  const completedCount = completedItems.length;
  const totalCount = items.length;
  const isFullyComplete = missingItems.length === 0;

  const rawRatioSum = items.reduce((sum, item) => sum + item.ratio, 0);
  const percent = isFullyComplete
    ? 100
    : Math.min(99, Math.max(0, Math.round((rawRatioSum / totalCount) * 100)));

  return {
    percent,
    isFullyComplete,
    completedCount,
    totalCount,
    items,
    missingItems,
    completedItems,
  };
}
