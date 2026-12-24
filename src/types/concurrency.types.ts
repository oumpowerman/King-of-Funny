import type { Episode } from './episode.types';
import type { Footage } from './footage.types';
import type { RawSource } from './source.types';

export type GuardedEntityKind = 'footage' | 'episode' | 'source';

export type GuardedEntityRecord = Footage | Episode | RawSource;

export interface VersionedEntityMeta {
  version?: number;
  updatedAt?: string;
  updatedByName?: string;
  updatedByEmail?: string;
}

export interface VersionGuardSaveOptions {
  expectedVersion?: number | null;
  forceOverwrite?: boolean;
  /** When true, rejects the write if the entity ID already exists instead of overwriting it. */
  requireNew?: boolean;
  /** When true, rejects the write if the server RPC is unavailable or offline instead of falling back or queueing to outbox. */
  failClosed?: boolean;
}

export type EpisodeIdentityConflictKind = 'TITLE' | 'EPISODE_NO' | 'BOTH';

export interface EpisodeIdentityConflictMeta {
  conflictKind: EpisodeIdentityConflictKind;
  conflictingEpisodeId: string;
  conflictingEpisodeTitle: string;
  conflictingEpisodeNo: number | null;
  suggestedNextEpisodeNo: number | null;
}

export interface VersionGuardCommitMeta {
  version: number;
  updatedAt: string;
  updatedByName?: string | null;
  updatedByEmail?: string | null;
}

export interface CmsConflictPayload<T extends GuardedEntityRecord = GuardedEntityRecord> {
  entityKind: GuardedEntityKind;
  entityId: string;
  expectedVersion: number | null;
  serverVersion: number;
  serverUpdatedAt: string;
  serverUpdatedByName: string | null;
  serverUpdatedByEmail: string | null;
  serverRecord: T;
  localRecord: T;
  sourceLabel?: string;
  reason?: 'VERSION_MISMATCH' | 'ID_ALREADY_EXISTS' | 'EPISODE_DUPLICATE_IDENTITY';
  episodeIdentityConflict?: EpisodeIdentityConflictMeta;
}

export class CmsVersionConflictError<
  T extends GuardedEntityRecord = GuardedEntityRecord
> extends Error {
  public readonly isVersionConflict = true;
  public readonly conflict: CmsConflictPayload<T>;

  constructor(conflict: CmsConflictPayload<T>) {
    const editorLabel =
      conflict.serverUpdatedByName || conflict.serverUpdatedByEmail || 'เพื่อนร่วมทีม';
    let message: string;
    if (conflict.reason === 'EPISODE_DUPLICATE_IDENTITY') {
      const meta = conflict.episodeIdentityConflict;
      const targetLabel = meta
        ? `${meta.conflictingEpisodeId}${
            meta.conflictingEpisodeTitle ? ` "${meta.conflictingEpisodeTitle}"` : ''
          }`
        : conflict.entityId;
      if (meta?.conflictKind === 'EPISODE_NO') {
        message = `เลข EP.${meta.conflictingEpisodeNo ?? ''} ถูกบันทึกไปก่อนแล้วโดย ${editorLabel} (${targetLabel})`;
      } else if (meta?.conflictKind === 'BOTH') {
        message = `ชื่อคลิปและเลข EP ซ้ำกับตอนที่ ${editorLabel} เพิ่งบันทึกไป (${targetLabel})`;
      } else {
        message = `ชื่อคลิปนี้ถูกบันทึกไปก่อนแล้วโดย ${editorLabel} (${targetLabel})`;
      }
    } else if (conflict.reason === 'ID_ALREADY_EXISTS') {
      message = `รหัส ${conflict.entityId} มีอยู่ในระบบแล้ว (สร้างโดย ${editorLabel}) กรุณาลองบันทึกใหม่อีกครั้งเพื่อรับรหัสไม่ซ้ำ`;
    } else {
      message = `${conflict.entityId} ถูกบันทึกเวอร์ชันใหม่กว่า (v.${conflict.serverVersion}) โดย ${editorLabel}`;
    }
    super(message);
    this.name = 'CmsVersionConflictError';
    this.conflict = conflict;
  }
}

export function isCmsVersionConflictError(
  err: unknown
): err is CmsVersionConflictError {
  return (
    err instanceof CmsVersionConflictError ||
    (typeof err === 'object' &&
      err !== null &&
      'isVersionConflict' in err &&
      (err as { isVersionConflict?: unknown }).isVersionConflict === true)
  );
}

export interface CmsConflictQueueItem {
  id: string; // `${entityKind}::${entityId}`
  entityKind: GuardedEntityKind;
  entityId: string;
  entityTitle: string;
  expectedVersion: number | null;
  serverVersion: number;
  serverUpdatedAt: string;
  serverUpdatedByName: string | null;
  serverUpdatedByEmail: string | null;
  serverRecord: GuardedEntityRecord;
  localRecord: GuardedEntityRecord;
  detectedAt: string;
  sourceLabel?: string;
}

export interface EntityPresenceMember {
  sessionId: string;
  userId: string;
  displayName: string;
  email: string;
  entityKind: GuardedEntityKind;
  entityId: string;
  mode: 'VIEWING' | 'EDITING';
  joinedAt: string;
  isSameUserOtherTab: boolean;
}

export interface EntityFieldDiff {
  fieldKey: string;
  label: string;
  cloudValue: string;
  localValue: string;
}
