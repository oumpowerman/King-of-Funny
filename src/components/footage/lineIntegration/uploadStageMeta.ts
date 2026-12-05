import type { ItemUploadPhase } from '../../../services/socialDriveAutoUploadService';

export interface UploadPipelineStage {
  index: 0 | 1 | 2;
  shortLabel: string;
  label: string;
}

export const UPLOAD_PIPELINE_STAGES: readonly UploadPipelineStage[] = [
  { index: 0, shortLabel: 'โฟลเดอร์', label: 'เตรียมโฟลเดอร์' },
  { index: 1, shortLabel: 'ดึงคลิป', label: 'ดึงคลิปต้นทาง' },
  { index: 2, shortLabel: 'ขึ้น Drive', label: 'บันทึกขึ้น Drive' },
] as const;

export function getActiveStageIndex(phase?: ItemUploadPhase): number {
  switch (phase) {
    case 'ENSURING_FOLDER':
      return 0;
    case 'EXTRACTING_SOCIAL':
      return 1;
    case 'UPLOADING_DRIVE':
      return 2;
    case 'SUCCESS':
      return 3;
    default:
      return -1;
  }
}

export function getIntraClipStageFraction(phase?: ItemUploadPhase): number {
  switch (phase) {
    case 'ENSURING_FOLDER':
      return 0.18;
    case 'EXTRACTING_SOCIAL':
      return 0.55;
    case 'UPLOADING_DRIVE':
      return 0.84;
    case 'SUCCESS':
      return 1;
    default:
      return 0.08;
  }
}

export function isPhaseInFlight(phase?: ItemUploadPhase): boolean {
  return (
    phase === 'ENSURING_FOLDER' ||
    phase === 'EXTRACTING_SOCIAL' ||
    phase === 'UPLOADING_DRIVE'
  );
}

/**
 * Formats elapsed milliseconds as compact tabular MM:SS clock (e.g. `0:42`, `2:15`).
 */
export function formatElapsedClock(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Computes a rolling ETA in Thai based on the last 5 completed clip durations.
 * Returns null when no clips have completed yet (caller renders "กำลังคำนวณเวลา...").
 */
export function computeRollingEtaLabel(params: {
  completedDurationsMs: number[];
  remainingItems: number;
}): string | null {
  const { completedDurationsMs, remainingItems } = params;
  if (remainingItems <= 0) return null;
  if (completedDurationsMs.length === 0) return null;

  const recent = completedDurationsMs.slice(-5);
  const avgMs =
    recent.reduce((sum, ms) => sum + Math.max(800, ms), 0) / recent.length;
  const estTotalSec = Math.max(1, Math.round((avgMs * remainingItems) / 1000));

  if (estTotalSec < 60) {
    return `เหลือ ~${estTotalSec} วิ`;
  }
  const mins = Math.floor(estTotalSec / 60);
  const secs = estTotalSec % 60;
  if (secs === 0) {
    return `เหลือ ~${mins} น.`;
  }
  return `เหลือ ~${mins} น. ${secs} วิ`;
}
