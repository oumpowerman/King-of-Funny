import type {
  CmsConflictPayload,
  CmsConflictQueueItem,
  GuardedEntityKind,
  GuardedEntityRecord,
} from '../types/concurrency.types';

const listeners = new Set<(queue: CmsConflictQueueItem[]) => void>();
let conflictQueue: CmsConflictQueueItem[] = [];

function resolveEntityTitle(
  kind: GuardedEntityKind,
  serverRecord: GuardedEntityRecord,
  localRecord: GuardedEntityRecord
): string {
  const localTitle = typeof localRecord.title === 'string' ? localRecord.title.trim() : '';
  const serverTitle = typeof serverRecord.title === 'string' ? serverRecord.title.trim() : '';
  if (localTitle) return localTitle;
  if (serverTitle) return serverTitle;
  if (kind === 'episode') return 'ตอน 5 อันดับ';
  if (kind === 'source') return 'ต้นฉบับไลฟ์';
  return 'ฟุตเทจ';
}

function notify(): void {
  const snapshot = [...conflictQueue];
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch (err) {
      console.warn('[cmsConflictBus] Listener error:', err);
    }
  });
}

export function getConflictQueueSnapshot(): CmsConflictQueueItem[] {
  return [...conflictQueue];
}

export function subscribeConflictQueue(
  listener: (queue: CmsConflictQueueItem[]) => void
): () => void {
  listeners.add(listener);
  listener([...conflictQueue]);
  return () => {
    listeners.delete(listener);
  };
}

export function enqueueConflictItem(
  payload: CmsConflictPayload
): CmsConflictQueueItem {
  const id = `${payload.entityKind}::${payload.entityId}`;
  const item: CmsConflictQueueItem = {
    id,
    entityKind: payload.entityKind,
    entityId: payload.entityId,
    entityTitle: resolveEntityTitle(
      payload.entityKind,
      payload.serverRecord,
      payload.localRecord
    ),
    expectedVersion: payload.expectedVersion,
    serverVersion: payload.serverVersion,
    serverUpdatedAt: payload.serverUpdatedAt,
    serverUpdatedByName: payload.serverUpdatedByName,
    serverUpdatedByEmail: payload.serverUpdatedByEmail,
    serverRecord: payload.serverRecord,
    localRecord: payload.localRecord,
    detectedAt: new Date().toISOString(),
    sourceLabel: payload.sourceLabel,
  };

  const existingIdx = conflictQueue.findIndex((entry) => entry.id === id);
  if (existingIdx >= 0) {
    conflictQueue = [
      ...conflictQueue.slice(0, existingIdx),
      item,
      ...conflictQueue.slice(existingIdx + 1),
    ];
  } else {
    conflictQueue = [...conflictQueue, item];
  }
  notify();
  return item;
}

export function removeConflictItem(
  entityKind: GuardedEntityKind,
  entityId: string
): void {
  const targetId = `${entityKind}::${entityId}`;
  const next = conflictQueue.filter((entry) => entry.id !== targetId);
  if (next.length === conflictQueue.length) return;
  conflictQueue = next;
  notify();
}

export function clearConflictQueue(): void {
  if (conflictQueue.length === 0) return;
  conflictQueue = [];
  notify();
}
