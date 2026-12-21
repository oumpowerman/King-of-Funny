/**
 * Session-only, bounded in-memory query cache with TTL and in-flight request
 * deduplication for Footage Activity, Finder Summary, Single-Footage History,
 * and Admin Seat Handover Audit queries.
 *
 * Strictly memory-only (never persisted to localStorage) so multi-user team
 * data remains authoritative on Supabase while preventing redundant refetches
 * across tab switches and panel toggles.
 */

const DEFAULT_TTL_MS = 45_000;
const MAX_CACHE_ENTRIES = 60;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class BoundedTtlCache<T> {
  private readonly entries = new Map<string, CacheEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(
    private readonly ttlMs: number = DEFAULT_TTL_MS,
    private readonly maxEntries: number = MAX_CACHE_ENTRIES
  ) {}

  get(key: string): T | undefined {
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expiresAt) {
      this.entries.delete(key);
      return undefined;
    }
    // Refresh insertion order for lightweight LRU behavior
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit.value;
  }

  set(key: string, value: T): void {
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }
    this.entries.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  async getOrFetch(
    key: string,
    fetcher: () => Promise<T>,
    options?: {
      forceRefresh?: boolean;
      shouldCache?: (result: T) => boolean;
    }
  ): Promise<T> {
    if (!options?.forceRefresh) {
      const cached = this.get(key);
      if (cached !== undefined) {
        return cached;
      }

      const pending = this.inFlight.get(key);
      if (pending) {
        return pending;
      }
    }

    const promise = fetcher()
      .then((result) => {
        const allowCache = options?.shouldCache ? options.shouldCache(result) : true;
        if (allowCache) {
          this.set(key, result);
        }
        return result;
      })
      .finally(() => {
        if (this.inFlight.get(key) === promise) {
          this.inFlight.delete(key);
        }
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  clear(): void {
    this.entries.clear();
    this.inFlight.clear();
  }
}

export const finderSummaryCache = new BoundedTtlCache<unknown>(DEFAULT_TTL_MS, 20);
export const transactionLedgerCache = new BoundedTtlCache<unknown>(DEFAULT_TTL_MS, MAX_CACHE_ENTRIES);
export const seatHandoverCache = new BoundedTtlCache<unknown>(DEFAULT_TTL_MS, 25);

export function invalidateFootageTransactionCaches(): void {
  finderSummaryCache.clear();
  transactionLedgerCache.clear();
}

export function invalidateSeatHandoverCache(): void {
  seatHandoverCache.clear();
}

export function invalidateAllActivityCaches(): void {
  finderSummaryCache.clear();
  transactionLedgerCache.clear();
  seatHandoverCache.clear();
}
