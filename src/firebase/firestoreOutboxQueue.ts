import { doc, serverTimestamp } from 'firebase/firestore';
import { db } from './config';
import {
  BatchWriteOp,
  commitOperationsInChunks,
  sanitizeForFirestore,
} from './firestoreBatchUtils';
import {
  isQuotaExhaustedError,
  markFirestoreQuotaExhausted,
} from './firestoreErrorHandling';
import { emitSyncPulse, SyncCollectionKey } from './firestoreSyncPulse';
import {
  idbStorageService,
  OutboxCollectionKey,
  SyncOutboxRecord,
} from '../services/idbStorageService';
import { broadcastOutboxChanged } from '../services/multiTabSyncBus';
import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from './cmsSupabaseConfig';
import {
  batchDeleteCmsRows,
  batchUpsertCmsRows,
  CMS_TABLES,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';
import { upsertCmsEntityWithVersionGuard } from './cmsSupabaseVersionGuard';
import {
  GuardedEntityKind,
  GuardedEntityRecord,
  isCmsVersionConflictError,
} from '../types/concurrency.types';
import { enqueueConflictItem } from '../services/cmsConflictBus';

export interface OutboxEnqueueInput {
  collection: OutboxCollectionKey;
  action: 'upsert' | 'delete';
  entityId: string;
  payload?: Record<string, unknown>;
  expectedVersion?: number | null;
  errorMessage?: string;
}

export interface OutboxQueueSnapshot {
  items: SyncOutboxRecord[];
  count: number;
  isFlushing: boolean;
  lastFlushAt: string | null;
  lastFlushError: string | null;
  authBlocked: boolean;
  authBlockedReason: string | null;
}

export interface OutboxFlushResult {
  flushedCount: number;
  remainingCount: number;
  quotaBlocked: boolean;
  authBlocked: boolean;
  error?: string;
}

const BACKOFF_STEPS_MS = [2_000, 5_000, 15_000, 30_000];
const SESSION_REFRESH_BUFFER_SEC = 60;

const AUTH_BLOCKED_DEFAULT_THAI =
  'สิทธิ์การเชื่อมต่อหมดอายุหรือบัญชีนี้ยังไม่ได้รับอนุมัติในรายชื่อทีมงาน — หยุดการส่งซ้ำอัตโนมัติไว้ชั่วคราว (ข้อมูลในคิวยังปลอดภัย) กรุณากด "รีเฟรชสิทธิ์ & ส่งคิวใหม่" หรือเข้าสู่ระบบใหม่';

let cachedItems: SyncOutboxRecord[] = [];
let isFlushing = false;
let lastFlushAt: string | null = null;
let lastFlushError: string | null = null;
let authBlocked = false;
let authBlockedReason: string | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveFailures = 0;
let autoRetryInitialized = false;

const listeners = new Set<(snapshot: OutboxQueueSnapshot) => void>();

export function isSupabaseAuthOrRlsError(err: unknown): boolean {
  if (!err) return false;
  const rawObj =
    typeof err === 'object'
      ? (err as { code?: string; status?: number; message?: string; details?: string })
      : null;
  const code = String(rawObj?.code || '').toUpperCase();
  const status = Number(rawObj?.status || 0);
  const msg = (
    err instanceof Error
      ? err.message
      : `${rawObj?.message || ''} ${rawObj?.details || ''} ${String(err)}`
  ).toLowerCase();

  return (
    code === '42501' ||
    code === 'PGRST301' ||
    code === 'PGRST302' ||
    status === 401 ||
    status === 403 ||
    msg.includes('row-level security') ||
    msg.includes('violates row-level') ||
    msg.includes('permission denied') ||
    msg.includes('jwt expired') ||
    msg.includes('invalid jwt') ||
    msg.includes('not authenticated') ||
    msg.includes('auth session missing') ||
    msg.includes('session_not_found')
  );
}

function buildSnapshot(): OutboxQueueSnapshot {
  return {
    items: cachedItems,
    count: cachedItems.length,
    isFlushing,
    lastFlushAt,
    lastFlushError,
    authBlocked,
    authBlockedReason,
  };
}

function notifyListeners(): void {
  const snap = buildSnapshot();
  listeners.forEach((fn) => {
    try {
      fn(snap);
    } catch (err) {
      console.warn('[firestoreOutboxQueue] Listener warning:', err);
    }
  });
}

function formatOutboxErrorThai(err: unknown): string {
  if (isSupabaseAuthOrRlsError(err)) {
    return AUTH_BLOCKED_DEFAULT_THAI;
  }
  if (isQuotaExhaustedError(err)) {
    return 'ติดเพดานโควตา Firestore รายวัน — รายการถูกเก็บไว้ในคิวเครื่องอย่างปลอดภัย และจะส่งใหม่เมื่อโควตารีเซ็ต';
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'อุปกรณ์กำลังออฟไลน์ — ระบบจะส่งคิวที่ค้างให้อัตโนมัติเมื่ออินเทอร์เน็ตกลับมา';
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return msg
    ? `ส่งขึ้น Cloud ไม่สำเร็จ (${msg.slice(0, 180)})`
    : 'ส่งขึ้น Cloud ไม่สำเร็จ (รอส่งซ้ำอัตโนมัติ)';
}

function clearScheduledRetry(): void {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

function scheduleNextRetry(): void {
  clearScheduledRetry();
  if (cachedItems.length === 0) return;
  if (authBlocked) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const delayMs =
    BACKOFF_STEPS_MS[Math.min(consecutiveFailures, BACKOFF_STEPS_MS.length - 1)];
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void flushOutboxQueue(false);
  }, delayMs);
}

/**
 * Verifies an active Supabase Auth session before sending queued writes.
 * Attempts a single automatic `refreshSession()` when missing or close to expiry.
 */
async function ensureSupabaseSessionForOutbox(
  forceRefresh: boolean
): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (!isCmsSupabaseConfigured()) {
    return { ok: true };
  }
  const client = getCmsSupabaseClient();
  if (!client) {
    return { ok: false, reason: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล Supabase CMS' };
  }

  try {
    const { data: currentData, error: sessionErr } = await client.auth.getSession();
    const session = currentData.session;
    const nowSec = Math.floor(Date.now() / 1000);
    const isNearExpiry =
      Boolean(session?.expires_at) &&
      (session?.expires_at ?? 0) - nowSec <= SESSION_REFRESH_BUFFER_SEC;

    if (!forceRefresh && !sessionErr && session?.access_token && !isNearExpiry) {
      return { ok: true };
    }

    // Attempt a single session refresh if stale, near expiry, or explicitly requested
    const { data: refreshed, error: refreshErr } = await client.auth.refreshSession();
    if (!refreshErr && refreshed.session?.access_token) {
      return { ok: true };
    }

    // If current session was still valid on forceRefresh failure, allow attempt
    if (session?.access_token && !isNearExpiry) {
      return { ok: true };
    }

    return {
      ok: false,
      reason:
        'Session การเข้าสู่ระบบหมดอายุหรือไม่พบสิทธิ์ใช้งานบนเบราว์เซอร์นี้ — หยุดส่งคิวชั่วคราวไว้แล้ว (ข้อมูลยังอยู่ในเครื่องปลอดภัย) กรุณากด "รีเฟรชสิทธิ์ & ส่งคิวใหม่" หรือเปิดหน้าต่างบัญชีเพื่อเข้าสู่ระบบใหม่',
    };
  } catch {
    return {
      ok: false,
      reason: AUTH_BLOCKED_DEFAULT_THAI,
    };
  }
}

/**
 * Reloads outbox items from IndexedDB (used at startup and when sibling tabs broadcast outbox updates).
 */
export async function reloadOutboxFromStorage(): Promise<SyncOutboxRecord[]> {
  cachedItems = await idbStorageService.getAllOutboxRecords();
  if (cachedItems.length === 0) {
    authBlocked = false;
    authBlockedReason = null;
  }
  notifyListeners();
  return cachedItems;
}

/**
 * Enqueues one or more failed Cloud write/delete operations into IndexedDB.
 */
export async function enqueueOutboxOperations(
  inputs: OutboxEnqueueInput[]
): Promise<void> {
  if (!inputs.length) return;

  const nowIso = new Date().toISOString();
  const existingMap = new Map(cachedItems.map((item) => [item.opKey, item]));
  const toPersist: SyncOutboxRecord[] = [];

  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    if (!input.entityId) continue;
    const opKey = `${input.collection}::${input.entityId}`;
    const prev = existingMap.get(opKey);

    const record: SyncOutboxRecord = {
      opKey,
      collection: input.collection,
      action: input.action,
      entityId: input.entityId,
      payload:
        input.action === 'upsert' && input.payload
          ? (sanitizeForFirestore(input.payload) as Record<string, unknown>)
          : undefined,
      expectedVersion:
        prev?.expectedVersion !== undefined
          ? prev.expectedVersion
          : input.expectedVersion,
      createdAt: prev?.createdAt || nowIso,
      updatedAt: nowIso,
      retryCount: prev?.retryCount || 0,
      lastError: input.errorMessage,
    };

    existingMap.set(opKey, record);
    toPersist.push(record);
  }

  if (toPersist.length === 0) return;

  cachedItems = Array.from(existingMap.values()).sort((a, b) =>
    a.createdAt > b.createdAt ? 1 : a.createdAt < b.createdAt ? -1 : 0
  );
  await idbStorageService.upsertOutboxRecords(toPersist);
  notifyListeners();
  broadcastOutboxChanged();

  if (typeof navigator === 'undefined' || navigator.onLine) {
    scheduleNextRetry();
  }
}

/**
 * Clears queued outbox entries that were succeeded by a direct live write later.
 */
export async function removeOutboxOperations(
  keys: Array<{ collection: OutboxCollectionKey; entityId: string }>
): Promise<void> {
  if (!keys.length || cachedItems.length === 0) return;

  const keySet = new Set(keys.map((k) => `${k.collection}::${k.entityId}`));
  const matchedKeys: string[] = [];
  for (let i = 0; i < cachedItems.length; i++) {
    if (keySet.has(cachedItems[i].opKey)) {
      matchedKeys.push(cachedItems[i].opKey);
    }
  }
  if (matchedKeys.length === 0) return;

  cachedItems = cachedItems.filter((item) => !keySet.has(item.opKey));
  await idbStorageService.deleteOutboxRecords(matchedKeys);
  notifyListeners();
  broadcastOutboxChanged();
}

/**
 * Replays all pending operations from the IndexedDB Outbox to Supabase CMS (or Firestore fallback),
 * then emits a consolidated Write Pulse so all peer devices receive the recovered changes.
 */
export async function flushOutboxQueue(
  isManualTrigger = false,
  options?: { forceSessionRefresh?: boolean }
): Promise<OutboxFlushResult> {
  if (isFlushing) {
    return {
      flushedCount: 0,
      remainingCount: cachedItems.length,
      quotaBlocked: false,
      authBlocked,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    lastFlushError = 'อุปกรณ์กำลังออฟไลน์ — รอเชื่อมต่ออินเทอร์เน็ตเพื่อส่งคิวที่ค้าง';
    notifyListeners();
    return {
      flushedCount: 0,
      remainingCount: cachedItems.length,
      quotaBlocked: false,
      authBlocked: false,
      error: lastFlushError,
    };
  }

  const items = await idbStorageService.getAllOutboxRecords();
  cachedItems = items;

  if (items.length === 0) {
    lastFlushError = null;
    authBlocked = false;
    authBlockedReason = null;
    consecutiveFailures = 0;
    clearScheduledRetry();
    notifyListeners();
    return {
      flushedCount: 0,
      remainingCount: 0,
      quotaBlocked: false,
      authBlocked: false,
    };
  }

  // If paused due to RLS/Auth, do not silently auto-retry in the background until user triggers
  // a manual retry or Supabase Auth restores a valid session.
  if (authBlocked && !isManualTrigger && !options?.forceSessionRefresh) {
    clearScheduledRetry();
    return {
      flushedCount: 0,
      remainingCount: items.length,
      quotaBlocked: false,
      authBlocked: true,
      error: authBlockedReason || lastFlushError || AUTH_BLOCKED_DEFAULT_THAI,
    };
  }

  isFlushing = true;
  if (isManualTrigger || options?.forceSessionRefresh) {
    lastFlushError = null;
  }
  notifyListeners();

  try {
    // Pre-flush Supabase Auth check (with 1x automatic refreshSession when near expiry or forced)
    const sessionCheck = await ensureSupabaseSessionForOutbox(
      Boolean(options?.forceSessionRefresh)
    );
    if (!sessionCheck.ok) {
      authBlocked = true;
      authBlockedReason = sessionCheck.reason;
      lastFlushError = sessionCheck.reason;
      clearScheduledRetry();
      notifyListeners();
      broadcastOutboxChanged();
      return {
        flushedCount: 0,
        remainingCount: cachedItems.length,
        quotaBlocked: false,
        authBlocked: true,
        error: sessionCheck.reason,
      };
    }

    const nowIso = new Date().toISOString();
    const upsertedCols = new Set<SyncCollectionKey>();
    const deletedItems: Array<{ id: string; col: SyncCollectionKey }> = [];

    if (isCmsSupabaseConfigured()) {
      const upsertsByTable = new Map<
        string,
        Array<{ id: string; data: Record<string, unknown> }>
      >();
      const deletesByTable = new Map<string, string[]>();
      const guardedUpserts: Array<{
        kind: GuardedEntityKind;
        collection: SyncCollectionKey;
        entityId: string;
        payload: Record<string, unknown>;
        expectedVersion: number | null;
      }> = [];

      const resolveTable = (col: OutboxCollectionKey): string => {
        if (col === 'settings') return CMS_TABLES.system_settings;
        return CMS_TABLES[col];
      };

      const resolveGuardedKind = (
        col: OutboxCollectionKey
      ): GuardedEntityKind | null => {
        if (col === 'footages') return 'footage';
        if (col === 'episodes') return 'episode';
        if (col === 'sources') return 'source';
        return null;
      };

      for (let i = 0; i < items.length; i++) {
        const rec = items[i];
        const tableName = resolveTable(rec.collection);
        if (rec.collection === 'settings') {
          if (rec.action === 'upsert' && rec.payload) {
            await upsertCmsSingleRow(
              CMS_TABLES.system_settings,
              rec.entityId || 'global_rules',
              { ...rec.payload, updatedAt: nowIso },
              true
            );
          }
          continue;
        }

        if (rec.action === 'delete') {
          const arr = deletesByTable.get(tableName) || [];
          arr.push(rec.entityId);
          deletesByTable.set(tableName, arr);
          deletedItems.push({ id: rec.entityId, col: rec.collection });
        } else if (rec.payload) {
          const guardedKind = resolveGuardedKind(rec.collection);
          if (guardedKind && rec.expectedVersion !== undefined) {
            guardedUpserts.push({
              kind: guardedKind,
              collection: rec.collection,
              entityId: rec.entityId,
              payload: rec.payload,
              expectedVersion: rec.expectedVersion ?? null,
            });
          } else {
            const arr = upsertsByTable.get(tableName) || [];
            arr.push({
              id: rec.entityId,
              data: { ...rec.payload, updatedAt: nowIso },
            });
            upsertsByTable.set(tableName, arr);
            upsertedCols.add(rec.collection);
          }
        }
      }

      for (let i = 0; i < guardedUpserts.length; i++) {
        const item = guardedUpserts[i];
        try {
          await upsertCmsEntityWithVersionGuard(
            item.kind,
            item.entityId,
            item.payload as unknown as GuardedEntityRecord,
            { expectedVersion: item.expectedVersion }
          );
          upsertedCols.add(item.collection);
        } catch (err) {
          if (isCmsVersionConflictError(err)) {
            enqueueConflictItem({
              ...err.conflict,
              sourceLabel: 'คิวออฟไลน์ที่ส่งย้อนหลัง',
            });
            continue;
          }
          throw err;
        }
      }

      for (const [tableName, rows] of upsertsByTable.entries()) {
        await batchUpsertCmsRows(tableName, rows);
      }
      for (const [tableName, ids] of deletesByTable.entries()) {
        await batchDeleteCmsRows(tableName, ids);
      }
    } else {
      const ops: BatchWriteOp[] = [];
      for (let i = 0; i < items.length; i++) {
        const rec = items[i];
        if (rec.collection === 'settings') {
          if (rec.action === 'upsert' && rec.payload) {
            ops.push({
              type: 'set',
              ref: doc(db, 'system_settings', rec.entityId || 'global_rules'),
              data: sanitizeForFirestore({
                ...rec.payload,
                updatedAt: nowIso,
              }) as Record<string, unknown>,
            });
          }
          continue;
        }

        const ref = doc(db, rec.collection, rec.entityId);
        if (rec.action === 'delete') {
          ops.push({ type: 'delete', ref });
          deletedItems.push({ id: rec.entityId, col: rec.collection });
        } else if (rec.payload) {
          const needsServerTs =
            rec.collection === 'footages' ||
            rec.collection === 'episodes' ||
            rec.collection === 'sources';
          ops.push({
            type: 'set',
            ref,
            data: sanitizeForFirestore({
              ...rec.payload,
              updatedAt: nowIso,
              ...(needsServerTs ? { serverUpdatedAt: serverTimestamp() } : {}),
            }) as Record<string, unknown>,
          });
          upsertedCols.add(rec.collection);
        }
      }

      if (ops.length > 0) {
        await commitOperationsInChunks(ops);
      }
    }

    const flushedKeys = items.map((r) => r.opKey);
    await idbStorageService.deleteOutboxRecords(flushedKeys);
    cachedItems = await idbStorageService.getAllOutboxRecords();

    markFirestoreQuotaExhausted(false);

    if (upsertedCols.size > 0 || deletedItems.length > 0) {
      emitSyncPulse({
        upsertedCollections: Array.from(upsertedCols),
        deletedItems,
        mutationType: 'outbox:flush',
      });
    }

    consecutiveFailures = 0;
    lastFlushAt = nowIso;
    lastFlushError = null;
    authBlocked = false;
    authBlockedReason = null;
    clearScheduledRetry();
    notifyListeners();
    broadcastOutboxChanged();

    return {
      flushedCount: flushedKeys.length,
      remainingCount: cachedItems.length,
      quotaBlocked: false,
      authBlocked: false,
    };
  } catch (err) {
    const quotaHit = isQuotaExhaustedError(err);
    const authOrRlsHit = isSupabaseAuthOrRlsError(err);
    if (quotaHit) {
      markFirestoreQuotaExhausted(true);
    }

    const friendlyError = formatOutboxErrorThai(err);
    lastFlushError = friendlyError;

    if (authOrRlsHit) {
      authBlocked = true;
      authBlockedReason = friendlyError;
      clearScheduledRetry();
      // Do NOT keep incrementing retryCount endlessly on permission/RLS block
      const updatedRecords: SyncOutboxRecord[] = cachedItems.map((rec) => ({
        ...rec,
        lastError: friendlyError,
      }));
      cachedItems = updatedRecords;
      await idbStorageService.upsertOutboxRecords(updatedRecords);
    } else {
      consecutiveFailures += 1;
      const updatedRecords: SyncOutboxRecord[] = cachedItems.map((rec) => ({
        ...rec,
        retryCount: rec.retryCount + 1,
        lastError: friendlyError,
      }));
      cachedItems = updatedRecords;
      await idbStorageService.upsertOutboxRecords(updatedRecords);

      if (!quotaHit) {
        scheduleNextRetry();
      } else {
        clearScheduledRetry();
      }
    }

    notifyListeners();
    broadcastOutboxChanged();

    return {
      flushedCount: 0,
      remainingCount: cachedItems.length,
      quotaBlocked: quotaHit,
      authBlocked: authOrRlsHit,
      error: friendlyError,
    };
  } finally {
    isFlushing = false;
    notifyListeners();
  }
}

/**
 * Forces a single Supabase Auth session refresh and immediately retries flushing pending Outbox items.
 */
export async function refreshAuthAndFlushOutbox(): Promise<OutboxFlushResult> {
  authBlocked = false;
  authBlockedReason = null;
  consecutiveFailures = 0;
  return flushOutboxQueue(true, { forceSessionRefresh: true });
}

export async function clearOutboxQueue(): Promise<void> {
  clearScheduledRetry();
  consecutiveFailures = 0;
  lastFlushError = null;
  authBlocked = false;
  authBlockedReason = null;
  cachedItems = [];
  await idbStorageService.clearOutboxStore();
  notifyListeners();
  broadcastOutboxChanged();
}

export function subscribeOutboxState(
  listener: (snapshot: OutboxQueueSnapshot) => void
): () => void {
  listeners.add(listener);
  listener(buildSnapshot());
  return () => {
    listeners.delete(listener);
  };
}

export function initOutboxAutoRetry(): () => void {
  if (typeof window === 'undefined') return () => {};

  if (!autoRetryInitialized) {
    autoRetryInitialized = true;
    void reloadOutboxFromStorage().then((items) => {
      if (items.length > 0 && navigator.onLine && !authBlocked) {
        void flushOutboxQueue(false);
      }
    });
  }

  const handleOnline = () => {
    if (authBlocked) return;
    consecutiveFailures = 0;
    void reloadOutboxFromStorage().then((items) => {
      if (items.length > 0) {
        void flushOutboxQueue(false);
      }
    });
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible' && navigator.onLine && !authBlocked) {
      void reloadOutboxFromStorage().then((items) => {
        if (items.length > 0 && !isFlushing) {
          void flushOutboxQueue(false);
        }
      });
    }
  };

  // Auto-resume paused Outbox as soon as Supabase Auth restores or refreshes a valid session
  let authUnsubscribe: (() => void) | null = null;
  if (isCmsSupabaseConfigured()) {
    const client = getCmsSupabaseClient();
    if (client) {
      const { data } = client.auth.onAuthStateChange((event, session) => {
        if (
          (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') &&
          session?.access_token
        ) {
          authBlocked = false;
          authBlockedReason = null;
          consecutiveFailures = 0;
          void reloadOutboxFromStorage().then((items) => {
            if (items.length > 0 && navigator.onLine && !isFlushing) {
              void flushOutboxQueue(true);
            }
          });
        }
      });
      authUnsubscribe = () => data.subscription.unsubscribe();
    }
  }

  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    window.removeEventListener('online', handleOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    authUnsubscribe?.();
  };
}
