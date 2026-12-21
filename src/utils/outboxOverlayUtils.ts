import type {
  OutboxCollectionKey,
  SyncOutboxRecord,
} from '../services/idbStorageService';

/**
 * Overlays unsent local Outbox operations onto a freshly fetched Cloud snapshot.
 * - Pending `upsert` payloads are merged on top of Cloud rows (or appended if new),
 *   guaranteeing unsynced local additions/edits are never wiped by a Full Pull or version upgrade.
 * - Pending `delete` operations hide rows awaiting deletion until Cloud confirms.
 * - Untouched Cloud records pass through completely unchanged.
 */
export function applyOutboxOverlayToCollection<T extends { id: string }>(
  cloudItems: T[],
  outboxItems: SyncOutboxRecord[],
  collection: OutboxCollectionKey
): T[] {
  const relevant = outboxItems.filter((rec) => rec.collection === collection);
  if (relevant.length === 0) {
    return cloudItems;
  }

  const byId = new Map<string, T>();
  for (let i = 0; i < cloudItems.length; i++) {
    const item = cloudItems[i];
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }

  for (let i = 0; i < relevant.length; i++) {
    const rec = relevant[i];
    if (!rec.entityId) continue;

    if (rec.action === 'delete') {
      byId.delete(rec.entityId);
      continue;
    }

    if (rec.action === 'upsert' && rec.payload) {
      const existing = byId.get(rec.entityId);
      const merged = existing
        ? ({ ...existing, ...rec.payload, id: rec.entityId } as T)
        : ({ ...rec.payload, id: rec.entityId } as T);
      byId.set(rec.entityId, merged);
    }
  }

  return Array.from(byId.values());
}

/**
 * Exports all pending Outbox records as a downloadable JSON backup file on the client.
 * Returns the number of exported records.
 */
export function downloadOutboxBackupJson(items: SyncOutboxRecord[]): number {
  if (typeof window === 'undefined' || items.length === 0) return 0;

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(
    now.getDate()
  )}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;

  const summaryByCollection: Record<string, number> = {};
  for (let i = 0; i < items.length; i++) {
    const col = items[i].collection;
    summaryByCollection[col] = (summaryByCollection[col] || 0) + 1;
  }

  const exportPayload = {
    schema: 'rrl_cms_outbox_backup_v1',
    exportedAt: now.toISOString(),
    totalItems: items.length,
    summaryByCollection,
    items,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `rrl-unsynced-queue-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1_500);

  return items.length;
}
