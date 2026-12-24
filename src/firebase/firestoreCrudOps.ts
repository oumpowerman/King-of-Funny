import { doc, setDoc, deleteDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import { Footage } from '../types/footage.types';
import { RawSource } from '../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../types/tag.types';
import { Episode } from '../types/episode.types';
import {
  BatchChunkProgress,
  BatchWriteOp,
  commitOperationsInChunks,
  normalizeCategoryTag,
  sanitizeForFirestore,
} from './firestoreBatchUtils';
import {
  isQuotaExhaustedError,
  markFirestoreQuotaExhausted,
} from './firestoreErrorHandling';
import { emitSyncPulse } from './firestoreSyncPulse';
import {
  enqueueOutboxOperations,
  OutboxEnqueueInput,
  removeOutboxOperations,
} from './firestoreOutboxQueue';
import { isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  batchDeleteCmsRows,
  batchUpsertCmsRows,
  CMS_TABLES,
  deleteCmsSingleRow,
  fetchCmsSingleRow,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';
import { upsertCmsEntityWithVersionGuard } from './cmsSupabaseVersionGuard';
import {
  isCmsVersionConflictError,
  VersionGuardCommitMeta,
  VersionGuardSaveOptions,
} from '../types/concurrency.types';
import { enqueueConflictItem, removeConflictItem } from '../services/cmsConflictBus';

async function executeWithOutboxFallback<T = void>(
  cloudAction: () => Promise<T>,
  fallbackOps: OutboxEnqueueInput[],
  options?: { skipOutboxOnError?: boolean }
): Promise<T> {
  try {
    const result = await cloudAction();
    // If any of these entities had stale pending outbox items, clear them now that live write succeeded
    void removeOutboxOperations(
      fallbackOps.map((op) => ({
        collection: op.collection,
        entityId: op.entityId,
      }))
    );
    return result;
  } catch (err) {
    if (isCmsVersionConflictError(err)) {
      // Never blindly retry a 409 version conflict, duplicate-ID collision, or episode identity collision in the offline outbox
      void removeOutboxOperations(
        fallbackOps.map((op) => ({
          collection: op.collection,
          entityId: op.entityId,
        }))
      );
      if (
        err.conflict.reason !== 'ID_ALREADY_EXISTS' &&
        err.conflict.reason !== 'EPISODE_DUPLICATE_IDENTITY'
      ) {
        enqueueConflictItem(err.conflict);
      }
      throw err;
    }
    if (isQuotaExhaustedError(err)) {
      markFirestoreQuotaExhausted(true);
    }
    if (options?.skipOutboxOnError) {
      // Fail-closed operations must not silently queue broken/unverified records into the offline outbox
      throw err;
    }
    const errMsg = err instanceof Error ? err.message : String(err || '');
    await enqueueOutboxOperations(
      fallbackOps.map((op) => ({
        ...op,
        errorMessage: errMsg,
      }))
    );
    throw err;
  }
}

export async function fetchSettingsOnce(): Promise<SystemSettings | null> {
  if (isCmsSupabaseConfigured()) {
    return fetchCmsSingleRow<SystemSettings>(
      CMS_TABLES.system_settings,
      'global_rules'
    );
  }
  try {
    const docRef = doc(db, 'system_settings', 'global_rules');
    const snap = await getDoc(docRef);
    return snap.exists() ? (snap.data() as SystemSettings) : null;
  } catch (err) {
    if (isQuotaExhaustedError(err)) {
      markFirestoreQuotaExhausted(true);
    }
    throw err;
  }
}

export async function saveCategoryGroup(group: CategoryGroup) {
  const payload = sanitizeForFirestore({
    ...group,
    updatedAt: new Date().toISOString(),
  }) as Record<string, unknown>;

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await upsertCmsSingleRow(CMS_TABLES.category_groups, group.id, payload);
      } else {
        const docRef = doc(db, 'category_groups', group.id);
        await setDoc(docRef, payload, { merge: true });
      }
      emitSyncPulse({
        upsertedCollections: ['category_groups'],
        mutationType: 'category_groups:upsert',
      });
    },
    [{ collection: 'category_groups', action: 'upsert', entityId: group.id, payload }]
  );
}

export async function deleteCategoryGroup(groupId: string) {
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await deleteCmsSingleRow(CMS_TABLES.category_groups, groupId);
      } else {
        const docRef = doc(db, 'category_groups', groupId);
        await deleteDoc(docRef);
      }
      emitSyncPulse({
        deletedItems: [{ id: groupId, col: 'category_groups' }],
        mutationType: 'category_groups:delete',
      });
    },
    [{ collection: 'category_groups', action: 'delete', entityId: groupId }]
  );
}

export async function saveCategory(category: CategoryTag) {
  const normalized = normalizeCategoryTag(category);
  const payload = sanitizeForFirestore({
    ...normalized,
    updatedAt: new Date().toISOString(),
  }) as Record<string, unknown>;

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await upsertCmsSingleRow(CMS_TABLES.categories, category.id, payload);
      } else {
        const docRef = doc(db, 'categories', category.id);
        await setDoc(docRef, payload, { merge: true });
      }
      emitSyncPulse({
        upsertedCollections: ['categories'],
        mutationType: 'categories:upsert',
      });
    },
    [{ collection: 'categories', action: 'upsert', entityId: category.id, payload }]
  );
}

export async function batchSaveCategories(
  categories: CategoryTag[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!categories.length) return;
  const now = new Date().toISOString();
  const prepared = categories.map((cat) => {
    const normalized = normalizeCategoryTag(cat);
    const data = sanitizeForFirestore({
      ...normalized,
      updatedAt: now,
    }) as Record<string, unknown>;
    return { id: cat.id, data };
  });

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchUpsertCmsRows(CMS_TABLES.categories, prepared, onProgress);
      } else {
        const ops: BatchWriteOp[] = prepared.map((item) => ({
          type: 'set',
          ref: doc(db, 'categories', item.id),
          data: item.data,
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        upsertedCollections: ['categories'],
        mutationType: 'categories:batch_upsert',
      });
    },
    prepared.map((item) => ({
      collection: 'categories',
      action: 'upsert',
      entityId: item.id,
      payload: item.data,
    }))
  );
}

export async function deleteCategory(categoryId: string) {
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await deleteCmsSingleRow(CMS_TABLES.categories, categoryId);
      } else {
        const docRef = doc(db, 'categories', categoryId);
        await deleteDoc(docRef);
      }
      emitSyncPulse({
        deletedItems: [{ id: categoryId, col: 'categories' }],
        mutationType: 'categories:delete',
      });
    },
    [{ collection: 'categories', action: 'delete', entityId: categoryId }]
  );
}

export async function batchDeleteCategories(
  categoryIds: string[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!categoryIds.length) return;
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchDeleteCmsRows(CMS_TABLES.categories, categoryIds, onProgress);
      } else {
        const ops: BatchWriteOp[] = categoryIds.map((id) => ({
          type: 'delete',
          ref: doc(db, 'categories', id),
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        deletedItems: categoryIds.map((id) => ({ id, col: 'categories' })),
        mutationType: 'categories:batch_delete',
      });
    },
    categoryIds.map((id) => ({
      collection: 'categories',
      action: 'delete',
      entityId: id,
    }))
  );
}

export async function saveSource(
  source: RawSource,
  options?: VersionGuardSaveOptions
): Promise<VersionGuardCommitMeta | void> {
  const now = new Date().toISOString();
  const basePayload = sanitizeForFirestore({
    ...source,
    updatedAt: now,
  }) as Record<string, unknown>;
  const expectedVersion =
    options?.expectedVersion !== undefined
      ? options.expectedVersion
      : typeof source.version === 'number'
      ? source.version
      : null;

  return executeWithOutboxFallback(
    async () => {
      let commitMeta: VersionGuardCommitMeta | undefined;
      if (isCmsSupabaseConfigured()) {
        commitMeta = await upsertCmsEntityWithVersionGuard(
          'source',
          source.id,
          source,
          options
        );
      } else {
        const docRef = doc(db, 'sources', source.id);
        await setDoc(
          docRef,
          sanitizeForFirestore({
            ...basePayload,
            serverUpdatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      }
      removeConflictItem('source', source.id);
      emitSyncPulse({
        upsertedCollections: ['sources'],
        mutationType: 'sources:upsert',
      });
      return commitMeta;
    },
    [
      {
        collection: 'sources',
        action: 'upsert',
        entityId: source.id,
        payload: basePayload,
        expectedVersion,
      },
    ]
  );
}

export async function batchSaveSources(
  sources: RawSource[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!sources.length) return;
  const now = new Date().toISOString();
  const prepared = sources.map((src) => ({
    id: src.id,
    basePayload: sanitizeForFirestore({
      ...src,
      updatedAt: now,
    }) as Record<string, unknown>,
  }));

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchUpsertCmsRows(
          CMS_TABLES.sources,
          prepared.map((p) => ({ id: p.id, data: p.basePayload })),
          onProgress
        );
      } else {
        const ops: BatchWriteOp[] = prepared.map((item) => ({
          type: 'set',
          ref: doc(db, 'sources', item.id),
          data: sanitizeForFirestore({
            ...item.basePayload,
            serverUpdatedAt: serverTimestamp(),
          }) as Record<string, unknown>,
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        upsertedCollections: ['sources'],
        mutationType: 'sources:batch_upsert',
      });
    },
    prepared.map((item) => ({
      collection: 'sources',
      action: 'upsert',
      entityId: item.id,
      payload: item.basePayload,
    }))
  );
}

export async function deleteSource(sourceId: string) {
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await deleteCmsSingleRow(CMS_TABLES.sources, sourceId);
      } else {
        const docRef = doc(db, 'sources', sourceId);
        await deleteDoc(docRef);
      }
      emitSyncPulse({
        deletedItems: [{ id: sourceId, col: 'sources' }],
        mutationType: 'sources:delete',
      });
    },
    [{ collection: 'sources', action: 'delete', entityId: sourceId }]
  );
}

export async function saveFootage(
  footage: Footage,
  options?: VersionGuardSaveOptions
): Promise<VersionGuardCommitMeta | void> {
  const now = new Date().toISOString();
  const basePayload = sanitizeForFirestore({
    ...footage,
    updatedAt: now,
  }) as Record<string, unknown>;
  const expectedVersion =
    options?.expectedVersion !== undefined
      ? options.expectedVersion
      : typeof footage.version === 'number'
      ? footage.version
      : null;

  return executeWithOutboxFallback(
    async () => {
      let commitMeta: VersionGuardCommitMeta | undefined;
      if (isCmsSupabaseConfigured()) {
        commitMeta = await upsertCmsEntityWithVersionGuard(
          'footage',
          footage.id,
          footage,
          options
        );
      } else {
        const docRef = doc(db, 'footages', footage.id);
        await setDoc(
          docRef,
          sanitizeForFirestore({
            ...basePayload,
            serverUpdatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      }
      removeConflictItem('footage', footage.id);
      emitSyncPulse({
        upsertedCollections: ['footages'],
        mutationType: 'footages:upsert',
      });
      return commitMeta;
    },
    [
      {
        collection: 'footages',
        action: 'upsert',
        entityId: footage.id,
        payload: basePayload,
        expectedVersion,
      },
    ]
  );
}

export async function batchSaveFootages(
  footages: Footage[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!footages.length) return;
  const now = new Date().toISOString();
  const prepared = footages.map((ft) => ({
    id: ft.id,
    basePayload: sanitizeForFirestore({
      ...ft,
      updatedAt: now,
    }) as Record<string, unknown>,
  }));

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchUpsertCmsRows(
          CMS_TABLES.footages,
          prepared.map((p) => ({ id: p.id, data: p.basePayload })),
          onProgress
        );
      } else {
        const ops: BatchWriteOp[] = prepared.map((item) => ({
          type: 'set',
          ref: doc(db, 'footages', item.id),
          data: sanitizeForFirestore({
            ...item.basePayload,
            serverUpdatedAt: serverTimestamp(),
          }) as Record<string, unknown>,
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        upsertedCollections: ['footages'],
        mutationType: 'footages:batch_upsert',
      });
    },
    prepared.map((item) => ({
      collection: 'footages',
      action: 'upsert',
      entityId: item.id,
      payload: item.basePayload,
    }))
  );
}

export async function deleteFootage(footageId: string) {
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await deleteCmsSingleRow(CMS_TABLES.footages, footageId);
      } else {
        const docRef = doc(db, 'footages', footageId);
        await deleteDoc(docRef);
      }
      emitSyncPulse({
        deletedItems: [{ id: footageId, col: 'footages' }],
        mutationType: 'footages:delete',
      });
    },
    [{ collection: 'footages', action: 'delete', entityId: footageId }]
  );
}

export async function batchDeleteFootages(
  footageIds: string[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!footageIds.length) return;
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchDeleteCmsRows(CMS_TABLES.footages, footageIds, onProgress);
      } else {
        const ops: BatchWriteOp[] = footageIds.map((id) => ({
          type: 'delete',
          ref: doc(db, 'footages', id),
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        deletedItems: footageIds.map((id) => ({ id, col: 'footages' })),
        mutationType: 'footages:batch_delete',
      });
    },
    footageIds.map((id) => ({
      collection: 'footages',
      action: 'delete',
      entityId: id,
    }))
  );
}

export async function saveEpisode(
  episode: Episode,
  options?: VersionGuardSaveOptions
): Promise<VersionGuardCommitMeta | void> {
  const now = new Date().toISOString();
  const basePayload = sanitizeForFirestore({
    ...episode,
    updatedAt: now,
  }) as Record<string, unknown>;
  const expectedVersion =
    options?.expectedVersion !== undefined
      ? options.expectedVersion
      : typeof episode.version === 'number'
      ? episode.version
      : null;

  const skipOutboxOnError = Boolean(options?.failClosed || options?.requireNew);

  return executeWithOutboxFallback(
    async () => {
      let commitMeta: VersionGuardCommitMeta | undefined;
      if (isCmsSupabaseConfigured()) {
        commitMeta = await upsertCmsEntityWithVersionGuard(
          'episode',
          episode.id,
          episode,
          options
        );
      } else {
        if (options?.failClosed) {
          throw new Error(
            'ยังไม่ได้เชื่อมต่อฐานข้อมูลกลาง Supabase สำหรับตรวจสอบและบันทึกตอนแบบกันชนกัน กรุณาตรวจสอบการตั้งค่าแล้วลองใหม่'
          );
        }
        const docRef = doc(db, 'episodes', episode.id);
        await setDoc(
          docRef,
          sanitizeForFirestore({
            ...basePayload,
            serverUpdatedAt: serverTimestamp(),
          }),
          { merge: true }
        );
      }
      removeConflictItem('episode', episode.id);
      emitSyncPulse({
        upsertedCollections: ['episodes'],
        mutationType: 'episodes:upsert',
      });
      return commitMeta;
    },
    [
      {
        collection: 'episodes',
        action: 'upsert',
        entityId: episode.id,
        payload: basePayload,
        expectedVersion,
      },
    ],
    { skipOutboxOnError }
  );
}

export async function batchSaveEpisodes(
  episodes: Episode[],
  onProgress?: (progress: BatchChunkProgress) => void
) {
  if (!episodes.length) return;
  const now = new Date().toISOString();
  const prepared = episodes.map((ep) => ({
    id: ep.id,
    basePayload: sanitizeForFirestore({
      ...ep,
      updatedAt: now,
    }) as Record<string, unknown>,
  }));

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await batchUpsertCmsRows(
          CMS_TABLES.episodes,
          prepared.map((p) => ({ id: p.id, data: p.basePayload })),
          onProgress
        );
      } else {
        const ops: BatchWriteOp[] = prepared.map((item) => ({
          type: 'set',
          ref: doc(db, 'episodes', item.id),
          data: sanitizeForFirestore({
            ...item.basePayload,
            serverUpdatedAt: serverTimestamp(),
          }) as Record<string, unknown>,
        }));
        await commitOperationsInChunks(ops, onProgress);
      }
      emitSyncPulse({
        upsertedCollections: ['episodes'],
        mutationType: 'episodes:batch_upsert',
      });
    },
    prepared.map((item) => ({
      collection: 'episodes',
      action: 'upsert',
      entityId: item.id,
      payload: item.basePayload,
    }))
  );
}

export async function deleteEpisode(episodeId: string) {
  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await deleteCmsSingleRow(CMS_TABLES.episodes, episodeId);
      } else {
        const docRef = doc(db, 'episodes', episodeId);
        await deleteDoc(docRef);
      }
      emitSyncPulse({
        deletedItems: [{ id: episodeId, col: 'episodes' }],
        mutationType: 'episodes:delete',
      });
    },
    [{ collection: 'episodes', action: 'delete', entityId: episodeId }]
  );
}

export async function saveSettings(settings: Partial<SystemSettings>) {
  const payload = sanitizeForFirestore({
    ...settings,
    updatedAt: new Date().toISOString(),
  }) as Record<string, unknown>;

  await executeWithOutboxFallback(
    async () => {
      if (isCmsSupabaseConfigured()) {
        await upsertCmsSingleRow(
          CMS_TABLES.system_settings,
          'global_rules',
          payload,
          true
        );
      } else {
        const docRef = doc(db, 'system_settings', 'global_rules');
        await setDoc(docRef, payload, { merge: true });
      }
    },
    [{ collection: 'settings', action: 'upsert', entityId: 'global_rules', payload }]
  );
}
