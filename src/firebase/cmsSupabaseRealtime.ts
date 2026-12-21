import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from './cmsSupabaseConfig';
import {
  CMS_TABLES,
  fetchCmsSingleRow,
  fetchCmsTableDelta,
} from './cmsSupabaseBackend';

interface SqlJsonRow<T = Record<string, unknown>> {
  id: string;
  updated_at: string;
  data: T;
}

export type CmsRealtimeConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'polling_fallback';

let cmsRealtimeState: CmsRealtimeConnectionState = 'idle';
const realtimeStateListeners = new Set<
  (state: CmsRealtimeConnectionState) => void
>();

function setCmsRealtimeState(next: CmsRealtimeConnectionState): void {
  if (cmsRealtimeState === next) return;
  cmsRealtimeState = next;
  realtimeStateListeners.forEach((fn) => {
    try {
      fn(next);
    } catch {
      // ignore listener errors
    }
  });
}

export function getCmsRealtimeStatus(): CmsRealtimeConnectionState {
  return cmsRealtimeState;
}

export function subscribeCmsRealtimeStatus(
  listener: (state: CmsRealtimeConnectionState) => void
): () => void {
  realtimeStateListeners.add(listener);
  listener(cmsRealtimeState);
  return () => {
    realtimeStateListeners.delete(listener);
  };
}

export type CmsLiveEntityCollection =
  | 'footages'
  | 'episodes'
  | 'sources'
  | 'categories'
  | 'category_groups';

export interface CmsRealtimeRowEvent {
  collection: CmsLiveEntityCollection;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  id: string;
  updatedAt?: string;
  data?: Record<string, unknown>;
}

/**
 * Subscribes to a specific row in `cms_system_settings` (or any table) using:
 * 1. Immediate initial fetch
 * 2. Supabase Realtime postgres_changes subscription with live connection status tracking
 * 3. Adaptive fallback poll (4s when Realtime isn't SUBSCRIBED, 25s gentle heartbeat when SUBSCRIBED)
 *    plus immediate refresh on tab focus, visibilitychange, and network reconnect.
 */
export function subscribeCmsSingleRow<T>(
  tableName: string,
  rowId: string,
  onUpdate: (data: T | null) => void,
  onError?: (err: Error) => void,
  pollIntervalMs = 4_000
): () => void {
  let cancelled = false;
  let lastJson = '';
  let isRealtimeSubscribed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const isPrimarySignalRow =
    tableName === CMS_TABLES.system_settings && rowId === 'archive_summary_stats';

  const emitIfChanged = (val: T | null) => {
    if (cancelled) return;
    const serialized = JSON.stringify(val);
    if (serialized === lastJson) return;
    lastJson = serialized;
    onUpdate(val);
  };

  const fetchLatest = async () => {
    if (cancelled || !isCmsSupabaseConfigured()) return;
    try {
      const data = await fetchCmsSingleRow<T>(tableName, rowId);
      emitIfChanged(data);
    } catch (err) {
      if (!cancelled && onError && err instanceof Error) {
        onError(err);
      }
    }
  };

  const scheduleNextPoll = () => {
    if (cancelled) return;
    if (timer) clearTimeout(timer);
    const nextDelay = isRealtimeSubscribed
      ? Math.max(25_000, pollIntervalMs)
      : Math.min(pollIntervalMs, 4_500);
    timer = setTimeout(() => {
      if (cancelled) return;
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void fetchLatest().finally(() => scheduleNextPoll());
      } else {
        scheduleNextPoll();
      }
    }, nextDelay);
  };

  void fetchLatest();
  scheduleNextPoll();

  if (isPrimarySignalRow) {
    setCmsRealtimeState('connecting');
  }

  const client = getCmsSupabaseClient();
  const channel = client
    ? client
        .channel(`cms_watch_${tableName}_${rowId}_${Math.random().toString(36).slice(2, 8)}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: tableName,
            filter: `id=eq.${rowId}`,
          },
          (payload) => {
            if (cancelled) return;
            if (payload.eventType === 'DELETE') {
              emitIfChanged(null);
            } else {
              const newRow = payload.new as SqlJsonRow<T> | undefined;
              if (newRow && newRow.data !== undefined) {
                emitIfChanged(newRow.data);
              } else {
                void fetchLatest();
              }
            }
          }
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === 'SUBSCRIBED') {
            isRealtimeSubscribed = true;
            if (isPrimarySignalRow) setCmsRealtimeState('connected');
            void fetchLatest();
            scheduleNextPoll();
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            isRealtimeSubscribed = false;
            if (isPrimarySignalRow) setCmsRealtimeState('polling_fallback');
            scheduleNextPoll();
          }
        })
    : null;

  const handleWake = () => {
    if (
      !cancelled &&
      (typeof document === 'undefined' || document.visibilityState === 'visible')
    ) {
      void fetchLatest();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleWake);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', handleWake);
    window.addEventListener('online', handleWake);
  }

  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    if (isPrimarySignalRow) {
      setCmsRealtimeState('idle');
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleWake);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', handleWake);
      window.removeEventListener('online', handleWake);
    }
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}

/**
 * Single multiplexed Supabase Realtime channel listening directly to INSERT/UPDATE/DELETE
 * events across all 5 core CMS tables.
 */
export function subscribeCmsRealtimeTableEvents(
  onRowEvent: (event: CmsRealtimeRowEvent) => void
): () => void {
  const client = getCmsSupabaseClient();
  if (!client) return () => {};

  let cancelled = false;
  const tableToCollection: Array<{
    table: string;
    collection: CmsLiveEntityCollection;
  }> = [
    { table: CMS_TABLES.footages, collection: 'footages' },
    { table: CMS_TABLES.episodes, collection: 'episodes' },
    { table: CMS_TABLES.sources, collection: 'sources' },
    { table: CMS_TABLES.categories, collection: 'categories' },
    { table: CMS_TABLES.category_groups, collection: 'category_groups' },
  ];

  let channel = client.channel(
    `cms_live_entities_${Math.random().toString(36).slice(2, 8)}`
  );

  tableToCollection.forEach(({ table, collection }) => {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
      },
      (payload) => {
        if (cancelled) return;
        const eventType = payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE';
        if (eventType === 'DELETE') {
          const oldRow = payload.old as Partial<SqlJsonRow> | undefined;
          const deletedId = typeof oldRow?.id === 'string' ? oldRow.id : '';
          if (deletedId) {
            onRowEvent({
              collection,
              eventType: 'DELETE',
              id: deletedId,
            });
          }
          return;
        }

        const newRow = payload.new as
          | (Partial<SqlJsonRow> & {
              version?: number;
              updated_by_name?: string | null;
              updated_by_email?: string | null;
            })
          | undefined;
        const rowId =
          typeof newRow?.id === 'string'
            ? newRow.id
            : typeof (newRow?.data as { id?: unknown } | undefined)?.id === 'string'
            ? String((newRow?.data as { id: string }).id)
            : '';

        if (rowId && newRow?.data && typeof newRow.data === 'object') {
          const mergedData: Record<string, unknown> = {
            ...(newRow.data as Record<string, unknown>),
            ...(typeof newRow.version === 'number' ? { version: newRow.version } : {}),
            ...(typeof newRow.updated_at === 'string'
              ? { updatedAt: newRow.updated_at }
              : {}),
            ...(newRow.updated_by_name ? { updatedByName: newRow.updated_by_name } : {}),
            ...(newRow.updated_by_email
              ? { updatedByEmail: newRow.updated_by_email }
              : {}),
          };
          onRowEvent({
            collection,
            eventType,
            id: rowId,
            updatedAt:
              typeof newRow.updated_at === 'string' ? newRow.updated_at : undefined,
            data: mergedData,
          });
        }
      }
    );
  });

  channel.subscribe();

  return () => {
    cancelled = true;
    void client.removeChannel(channel);
  };
}

/**
 * Subscribes to an entire CMS table (`categories`, `category_groups`, `footages`, `episodes`, `sources`).
 */
export function subscribeCmsTable<T>(
  tableName: string,
  onUpdate: (items: T[]) => void,
  onError?: (err: Error) => void,
  transformItem?: (item: T) => T,
  sortItems?: (a: T, b: T) => number
): () => void {
  let cancelled = false;

  const fetchAll = async () => {
    if (cancelled || !isCmsSupabaseConfigured()) return;
    try {
      const rawList = await fetchCmsTableDelta<T>(tableName);
      if (cancelled) return;
      const mapped = transformItem ? rawList.map(transformItem) : rawList;
      if (sortItems) {
        mapped.sort(sortItems);
      }
      onUpdate(mapped);
    } catch (err) {
      if (!cancelled && onError && err instanceof Error) {
        onError(err);
      }
    }
  };

  void fetchAll();

  const client = getCmsSupabaseClient();
  const channel = client
    ? client
        .channel(`cms_table_${tableName}_${Math.random().toString(36).slice(2, 8)}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: tableName,
          },
          () => {
            if (!cancelled) {
              void fetchAll();
            }
          }
        )
        .subscribe()
    : null;

  return () => {
    cancelled = true;
    if (client && channel) {
      void client.removeChannel(channel);
    }
  };
}
