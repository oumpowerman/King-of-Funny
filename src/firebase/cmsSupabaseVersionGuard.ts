import { getCmsSupabaseClient } from './cmsSupabaseConfig';
import { CMS_TABLES, fetchCmsSingleRow, upsertCmsSingleRow } from './cmsSupabaseBackend';
import { sanitizeForFirestore } from './firestoreBatchUtils';
import {
  CmsVersionConflictError,
  GuardedEntityKind,
  GuardedEntityRecord,
  VersionGuardCommitMeta,
  VersionGuardSaveOptions,
} from '../types/concurrency.types';

const ENTITY_KIND_TO_TABLE: Record<GuardedEntityKind, string> = {
  footage: CMS_TABLES.footages,
  episode: CMS_TABLES.episodes,
  source: CMS_TABLES.sources,
};

interface VersionGuardRpcResponse {
  conflict?: boolean;
  reason?: 'VERSION_MISMATCH' | 'ID_ALREADY_EXISTS' | 'EPISODE_DUPLICATE_IDENTITY';
  conflict_kind?: 'TITLE' | 'EPISODE_NO' | 'BOTH' | null;
  conflicting_episode_id?: string | null;
  conflicting_episode_title?: string | null;
  conflicting_episode_no?: number | null;
  suggested_next_episode_no?: number | null;
  version?: number;
  updated_at?: string;
  updated_by_name?: string | null;
  updated_by_email?: string | null;
  data?: Record<string, unknown>;
  server_version?: number;
  server_updated_at?: string;
  server_updated_by_name?: string | null;
  server_updated_by_email?: string | null;
  server_data?: Record<string, unknown>;
}

let cachedRpcUnavailable = false;

function isRpcMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string; hint?: string };
  const code = (e.code || '').toUpperCase();
  const combined = `${code} ${e.message || ''} ${e.details || ''} ${e.hint || ''}`.toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    combined.includes('could not find the function') ||
    combined.includes('does not exist') ||
    combined.includes('upsert_cms_entity_with_version_guard')
  );
}

/**
 * Performs an atomic version-guarded upsert on `cms_footages`, `cms_episodes`, or `cms_sources`.
 * Uses PostgreSQL `SELECT ... FOR UPDATE` RPC + Episode identity guard when the migration is applied.
 * When `options.failClosed` is true, refuses to fall back to unguarded client writes if RPC/DB is unavailable.
 */
export async function upsertCmsEntityWithVersionGuard<T extends GuardedEntityRecord>(
  entityKind: GuardedEntityKind,
  entityId: string,
  entityRecord: T,
  options?: VersionGuardSaveOptions
): Promise<VersionGuardCommitMeta> {
  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error('ไม่สามารถเชื่อมต่อฐานข้อมูลกลาง Supabase ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
  }

  const tableName = ENTITY_KIND_TO_TABLE[entityKind];
  const expectedVersion =
    options?.expectedVersion !== undefined
      ? options.expectedVersion
      : typeof entityRecord.version === 'number'
      ? entityRecord.version
      : null;
  const forceOverwrite = Boolean(options?.forceOverwrite);
  const requireNew = Boolean(options?.requireNew);
  const failClosed = Boolean(options?.failClosed);

  const sanitizedPayload = sanitizeForFirestore({
    ...entityRecord,
  }) as Record<string, unknown>;

  if (!cachedRpcUnavailable || failClosed) {
    const baseArgs = {
      p_table_name: tableName,
      p_entity_id: entityId,
      p_payload: sanitizedPayload,
      p_expected_version: expectedVersion,
      p_force_overwrite: forceOverwrite,
    };

    let { data, error } = await client.rpc(
      'upsert_cms_entity_with_version_guard',
      {
        ...baseArgs,
        p_require_new: requireNew,
      }
    );

    // Backward compatibility if DB still has the 5-arg function before migration 20261224 runs
    if (error && isRpcMissingError(error) && !requireNew && !failClosed) {
      const legacyAttempt = await client.rpc(
        'upsert_cms_entity_with_version_guard',
        baseArgs
      );
      data = legacyAttempt.data;
      error = legacyAttempt.error;
    }

    if (!error && data && typeof data === 'object') {
      cachedRpcUnavailable = false;
      const res = data as VersionGuardRpcResponse;
      if (res.conflict) {
        const serverRecord = (res.server_data || {}) as unknown as T;
        const serverVersion = Number(res.server_version ?? serverRecord.version ?? 1);
        const serverUpdatedAt =
          typeof res.server_updated_at === 'string'
            ? res.server_updated_at
            : typeof serverRecord.updatedAt === 'string'
            ? serverRecord.updatedAt
            : new Date().toISOString();

        const reason =
          res.reason ?? (requireNew ? 'ID_ALREADY_EXISTS' : 'VERSION_MISMATCH');
        const episodeIdentityConflict =
          reason === 'EPISODE_DUPLICATE_IDENTITY'
            ? {
                conflictKind: (res.conflict_kind || 'TITLE') as
                  | 'TITLE'
                  | 'EPISODE_NO'
                  | 'BOTH',
                conflictingEpisodeId: String(
                  res.conflicting_episode_id || serverRecord.id || entityId
                ),
                conflictingEpisodeTitle: String(
                  res.conflicting_episode_title ||
                    (serverRecord as { title?: string }).title ||
                    ''
                ),
                conflictingEpisodeNo:
                  typeof res.conflicting_episode_no === 'number' &&
                  Number.isFinite(res.conflicting_episode_no)
                    ? res.conflicting_episode_no
                    : null,
                suggestedNextEpisodeNo:
                  typeof res.suggested_next_episode_no === 'number' &&
                  Number.isFinite(res.suggested_next_episode_no)
                    ? res.suggested_next_episode_no
                    : null,
              }
            : undefined;

        throw new CmsVersionConflictError<T>({
          entityKind,
          entityId,
          expectedVersion,
          serverVersion,
          serverUpdatedAt,
          serverUpdatedByName: res.server_updated_by_name ?? serverRecord.updatedByName ?? null,
          serverUpdatedByEmail:
            res.server_updated_by_email ?? serverRecord.updatedByEmail ?? null,
          reason,
          episodeIdentityConflict,
          serverRecord: {
            ...serverRecord,
            version: serverVersion,
            updatedAt: serverUpdatedAt,
            ...(res.server_updated_by_name
              ? { updatedByName: res.server_updated_by_name }
              : {}),
            ...(res.server_updated_by_email
              ? { updatedByEmail: res.server_updated_by_email }
              : {}),
          },
          localRecord: entityRecord,
        });
      }

      const nextVersion = Number(res.version ?? (expectedVersion ? expectedVersion + 1 : 1));
      const updatedAt =
        typeof res.updated_at === 'string' ? res.updated_at : new Date().toISOString();

      return {
        version: nextVersion,
        updatedAt,
        updatedByName: res.updated_by_name ?? null,
        updatedByEmail: res.updated_by_email ?? null,
      };
    }

    if (error && isRpcMissingError(error)) {
      if (failClosed) {
        throw new Error(
          'ยังไม่ได้ติดตั้งด่านตรวจสอบการบันทึกซ้ำบนฐานข้อมูลกลาง (upsert_cms_entity_with_version_guard) กรุณาแจ้ง Admin รันไฟล์ SQL Migration 20261224_atomic_ep_sequence_and_identity_guard.sql ก่อนบันทึก'
        );
      }
      cachedRpcUnavailable = true;
    } else if (error) {
      throw new Error(
        `บันทึกข้อมูลขึ้นฐานข้อมูลกลางไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ (${error.message})`
      );
    }
  }

  if (failClosed) {
    throw new Error(
      'ไม่สามารถยืนยันการบันทึกกับฐานข้อมูลกลางได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง'
    );
  }

  // Graceful fallback when SQL migration hasn't been executed yet (non-failClosed paths):
  // Read current row & compare version / updatedAt before upserting.
  const existing = await fetchCmsSingleRow<T>(tableName, entityId).catch(() => null);
  if (existing && (requireNew || !forceOverwrite)) {
    const existingVersion =
      typeof existing.version === 'number' && existing.version >= 1 ? existing.version : 1;
    const localUpdatedAt = entityRecord.updatedAt || '';
    const serverUpdatedAt = existing.updatedAt || '';

    const versionMismatch =
      expectedVersion !== null && existingVersion !== expectedVersion;
    const timestampNewerOnServer =
      expectedVersion === null &&
      Boolean(localUpdatedAt) &&
      Boolean(serverUpdatedAt) &&
      serverUpdatedAt > localUpdatedAt;

    if (requireNew || versionMismatch || timestampNewerOnServer) {
      throw new CmsVersionConflictError<T>({
        entityKind,
        entityId,
        expectedVersion,
        serverVersion: existingVersion,
        serverUpdatedAt: serverUpdatedAt || new Date().toISOString(),
        serverUpdatedByName: existing.updatedByName ?? null,
        serverUpdatedByEmail: existing.updatedByEmail ?? null,
        reason: requireNew ? 'ID_ALREADY_EXISTS' : 'VERSION_MISMATCH',
        serverRecord: {
          ...existing,
          version: existingVersion,
        },
        localRecord: entityRecord,
      });
    }
  }

  const nextVersion = existing
    ? Math.max(typeof existing.version === 'number' ? existing.version : 1, 1) + 1
    : 1;
  const nowIso = new Date().toISOString();

  await upsertCmsSingleRow(tableName, entityId, {
    ...sanitizedPayload,
    version: nextVersion,
    updatedAt: nowIso,
  });

  return {
    version: nextVersion,
    updatedAt: nowIso,
    updatedByName: entityRecord.updatedByName ?? null,
    updatedByEmail: entityRecord.updatedByEmail ?? null,
  };
}
