import type { ComputedFootage } from '../../../../../types/footage.types';
import type { DriveCandidateClip } from '../../../../../utils/driveEpisodeImporterHelpers';
import type { RankNumber } from '../../../builder/builder.types';

export const DRIVE_IMPORTER_DRAG_MIME = 'application/x-rrl-drive-importer';

export type DriveImporterDragPayload =
  | { type: 'SLOT_SWAP'; fromRank: RankNumber }
  | { type: 'DRIVE_CANDIDATE'; candidate: DriveCandidateClip }
  | { type: 'VAULT_FOOTAGE'; footage: ComputedFootage };

export function writeDriveImporterDragPayload(
  e: React.DragEvent<HTMLElement>,
  payload: DriveImporterDragPayload
): void {
  e.dataTransfer.effectAllowed = payload.type === 'SLOT_SWAP' ? 'move' : 'copyMove';
  try {
    e.dataTransfer.setData(
      DRIVE_IMPORTER_DRAG_MIME,
      JSON.stringify(
        payload.type === 'SLOT_SWAP'
          ? { type: 'SLOT_SWAP', fromRank: payload.fromRank }
          : payload.type === 'DRIVE_CANDIDATE'
          ? { type: 'DRIVE_CANDIDATE', driveFileId: payload.candidate.driveFileId }
          : { type: 'VAULT_FOOTAGE', footageId: payload.footage.id }
      )
    );
  } catch {
    // ignore browser restrictions on custom mime types
  }
  e.dataTransfer.setData(
    'text/plain',
    payload.type === 'SLOT_SWAP'
      ? `SLOT:${payload.fromRank}`
      : payload.type === 'DRIVE_CANDIDATE'
      ? `DRIVE:${payload.candidate.driveFileId}`
      : `VAULT:${payload.footage.id}`
  );
}
