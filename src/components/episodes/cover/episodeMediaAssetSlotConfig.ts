import { Episode, MasterVideoInfo } from '../../../types/episode.types';
import { EpisodeMediaAssetKind } from '../../../services/episodeMediaDriveService';

export interface MediaAssetSlotVisualConfig {
  title: string;
  acceptAttr: string;
  formatHint: string;
  emptyDropLabel: string;
  fallbackDisplayName: string;
  readyBadgeLabel: string;
  playButtonLabel: string;
  iconBgClass: string;
  manualActiveClass: string;
  progressBgClass: string;
  progressFillClass: string;
  spinnerClass: string;
  populatedBgClass: string;
  dropzoneClass: string;
  dropzoneIconClass: string;
  playBtnClass: string;
}

export const MEDIA_ASSET_SLOT_CONFIG: Record<
  EpisodeMediaAssetKind,
  MediaAssetSlotVisualConfig
> = {
  VOICEOVER: {
    title: 'ไฟล์เสียงพากย์จริง',
    acceptAttr: 'audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac',
    formatHint: 'MP3 · WAV · M4A · สูงสุด 100 MB',
    emptyDropLabel: 'ลากไฟล์เสียงมาวาง หรือคลิกเลือก',
    fallbackDisplayName: 'ไฟล์เสียงพากย์ประจำตอน',
    readyBadgeLabel: 'รวมใน ZIP แล้ว',
    playButtonLabel: 'ฟังเสียง',
    iconBgClass: 'bg-sky-50 text-sky-600',
    manualActiveClass: 'bg-sky-50 text-sky-700 border-sky-200',
    progressBgClass: 'bg-sky-50/70',
    progressFillClass: 'bg-gradient-to-r from-sky-500 to-indigo-500',
    spinnerClass: 'text-sky-600',
    populatedBgClass: 'bg-sky-50/50',
    dropzoneClass:
      'border-sky-200/90 bg-sky-50/30 hover:border-sky-400 hover:bg-sky-50/55',
    dropzoneIconClass: 'text-sky-500',
    playBtnClass:
      'bg-sky-50 hover:bg-sky-100/80 text-sky-700 border-sky-200/80',
  },
  INTRO: {
    title: 'Intro เปิดคลิป (MP4)',
    acceptAttr: 'video/*,.mp4,.mov,.webm,.mkv,.m4v',
    formatHint: 'MP4 · MOV · WebM · สูงสุด 500 MB',
    emptyDropLabel: 'ลากไฟล์ Intro MP4 มาวาง หรือคลิกเลือก',
    fallbackDisplayName: 'ไฟล์ Intro ประจำตอน',
    readyBadgeLabel: 'รวมใน ZIP แล้ว',
    playButtonLabel: 'ดูตัวอย่าง',
    iconBgClass: 'bg-pink-50 text-pink-600',
    manualActiveClass: 'bg-pink-50 text-pink-700 border-pink-200',
    progressBgClass: 'bg-pink-50/70',
    progressFillClass: 'bg-gradient-to-r from-pink-500 to-indigo-500',
    spinnerClass: 'text-pink-600',
    populatedBgClass: 'bg-pink-50/50',
    dropzoneClass:
      'border-pink-200/90 bg-pink-50/30 hover:border-pink-400 hover:bg-pink-50/55',
    dropzoneIconClass: 'text-pink-500',
    playBtnClass:
      'bg-pink-50 hover:bg-pink-100/80 text-pink-700 border-pink-200/80',
  },
  MASTER_VIDEO: {
    title: 'คลิปหลังตัดเสร็จ (Master MP4)',
    acceptAttr: 'video/*,.mp4,.mov,.webm,.mkv,.m4v',
    formatHint: 'MP4 · MOV · WebM · สูงสุด 2 GB',
    emptyDropLabel: 'ลากคลิปหลังตัดเสร็จมาวาง หรือคลิกเลือก',
    fallbackDisplayName: 'คลิปหลังตัดเสร็จประจำตอน',
    readyBadgeLabel: 'คลิปตัดเสร็จแล้ว',
    playButtonLabel: 'ดูตัวอย่าง',
    iconBgClass: 'bg-emerald-50 text-emerald-600',
    manualActiveClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    progressBgClass: 'bg-emerald-50/70',
    progressFillClass: 'bg-gradient-to-r from-emerald-500 to-sky-500',
    spinnerClass: 'text-emerald-600',
    populatedBgClass: 'bg-emerald-50/50',
    dropzoneClass:
      'border-emerald-200/90 bg-emerald-50/30 hover:border-emerald-400 hover:bg-emerald-50/55',
    dropzoneIconClass: 'text-emerald-500',
    playBtnClass:
      'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-700 border-emerald-200/80',
  },
};

export function getFallbackMediaFileName(
  episode: Episode,
  kind: EpisodeMediaAssetKind
): string {
  if (kind === 'VOICEOVER') return `${episode.id}_VOICEOVER.mp3`;
  if (kind === 'INTRO') return `${episode.id}_INTRO.mp4`;
  return episode.masterVideoInfo?.masterFileName || `${episode.id}_MASTER.mp4`;
}

export function buildMediaAssetPatch(
  kind: EpisodeMediaAssetKind,
  payload: {
    url: string;
    driveFileId: string;
    fileName: string;
    sizeBytes?: number;
    updatedAt: string;
  }
): Partial<MasterVideoInfo> {
  if (kind === 'VOICEOVER') {
    return {
      voiceoverUrl: payload.url,
      voiceoverDriveFileId: payload.driveFileId,
      voiceoverFileName: payload.fileName,
      voiceoverSizeBytes: payload.sizeBytes ?? 0,
      voiceoverUpdatedAt: payload.updatedAt,
    };
  }
  if (kind === 'INTRO') {
    return {
      introVideoUrl: payload.url,
      introDriveFileId: payload.driveFileId,
      introFileName: payload.fileName,
      introSizeBytes: payload.sizeBytes ?? 0,
      introUpdatedAt: payload.updatedAt,
    };
  }
  return {
    masterDriveUrl: payload.url,
    masterDriveFileId: payload.driveFileId,
    masterVideoFileName: payload.fileName,
    masterSizeBytes: payload.sizeBytes ?? 0,
    masterUpdatedAt: payload.updatedAt,
  };
}
