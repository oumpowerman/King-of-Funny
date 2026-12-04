import {
  collection,
  getCountFromServer,
  getDocs,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import { app, db, firestoreDatabaseId } from '../firebase/config';
import { isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import {
  CMS_TABLES,
  fetchCmsServerCounts,
  fetchCmsTableDelta,
} from '../firebase/cmsSupabaseBackend';
import { safeMergeDatabaseToCloud } from '../firebase/firestoreAdminOps';
import { Episode } from '../types/episode.types';
import { Footage } from '../types/footage.types';
import { RawSource } from '../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../types/tag.types';

export interface RecoveryCollectionCounts {
  footages: number;
  episodes: number;
  sources: number;
  categories: number;
}

export interface RecoverySourceStatus {
  available: boolean;
  counts: RecoveryCollectionCounts | null;
  error?: string;
}

export interface DualCloudInspectionResult {
  checkedAt: string;
  firestore: RecoverySourceStatus;
  supabase: RecoverySourceStatus;
}

export interface FullCmsDataSnapshot {
  exportedAt: string;
  source: 'local' | 'firestore' | 'supabase' | 'merged';
  footages: Footage[];
  episodes: Episode[];
  sources: RawSource[];
  categories: CategoryTag[];
  categoryGroups: CategoryGroup[];
}

export interface SafeMergeSummary {
  merged: FullCmsDataSnapshot;
  addedFootages: number;
  addedEpisodes: number;
  addedSources: number;
  addedCategories: number;
  addedGroups: number;
}

function resolveFirestoreInstance(customDatabaseId?: string): Firestore {
  const trimmed = (customDatabaseId || '').trim();
  if (!trimmed || trimmed === firestoreDatabaseId) {
    return db;
  }
  return trimmed === '(default)' ? getFirestore(app) : getFirestore(app, trimmed);
}

/**
 * 100% READ-ONLY side-by-side count inspection of Cloud Firestore and Supabase CMS.
 * Never mutates local state, Firestore, or Supabase.
 */
export async function inspectDualCloudSources(
  customFirestoreDbId?: string
): Promise<DualCloudInspectionResult> {
  const checkedAt = new Date().toISOString();

  const inspectFirestore = async (): Promise<RecoverySourceStatus> => {
    try {
      const targetDb = resolveFirestoreInstance(customFirestoreDbId);
      const [ftSnap, epSnap, srcSnap, catSnap] = await Promise.all([
        getCountFromServer(collection(targetDb, 'footages')),
        getCountFromServer(collection(targetDb, 'episodes')),
        getCountFromServer(collection(targetDb, 'sources')),
        getCountFromServer(collection(targetDb, 'categories')),
      ]);
      return {
        available: true,
        counts: {
          footages: ftSnap.data().count,
          episodes: epSnap.data().count,
          sources: srcSnap.data().count,
          categories: catSnap.data().count,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      return {
        available: false,
        counts: null,
        error: msg || 'ไม่สามารถอ่านยอดจาก Cloud Firestore ได้',
      };
    }
  };

  const inspectSupabase = async (): Promise<RecoverySourceStatus> => {
    if (!isCmsSupabaseConfigured()) {
      return {
        available: false,
        counts: null,
        error: 'ยังไม่ได้ตั้งค่าเชื่อมต่อ Supabase CMS ในเบราว์เซอร์นี้',
      };
    }
    try {
      const counts = await fetchCmsServerCounts();
      if (!counts) {
        return {
          available: false,
          counts: null,
          error: 'ไม่สามารถอ่านยอดจาก Supabase CMS ได้',
        };
      }
      return {
        available: true,
        counts: {
          footages: counts.totalFootage,
          episodes: counts.totalEpisodes,
          sources: counts.totalSources,
          categories: counts.totalCategories,
        },
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      return {
        available: false,
        counts: null,
        error: msg || 'ไม่สามารถอ่านยอดจาก Supabase CMS ได้',
      };
    }
  };

  const [firestore, supabase] = await Promise.all([
    inspectFirestore(),
    inspectSupabase(),
  ]);

  return { checkedAt, firestore, supabase };
}

/**
 * 100% READ-ONLY full snapshot fetch directly from Cloud Firestore (ignores active Supabase toggle).
 */
export async function fetchFullFirestoreSnapshot(
  customFirestoreDbId?: string
): Promise<FullCmsDataSnapshot> {
  const targetDb = resolveFirestoreInstance(customFirestoreDbId);
  const [ftSnap, epSnap, srcSnap, catSnap, grpSnap] = await Promise.all([
    getDocs(collection(targetDb, 'footages')),
    getDocs(collection(targetDb, 'episodes')),
    getDocs(collection(targetDb, 'sources')),
    getDocs(collection(targetDb, 'categories')),
    getDocs(collection(targetDb, 'category_groups')),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    source: 'firestore',
    footages: ftSnap.docs.map((d) => d.data() as Footage),
    episodes: epSnap.docs.map((d) => d.data() as Episode),
    sources: srcSnap.docs.map((d) => d.data() as RawSource),
    categories: catSnap.docs.map((d) => d.data() as CategoryTag),
    categoryGroups: grpSnap.docs.map((d) => d.data() as CategoryGroup),
  };
}

/**
 * 100% READ-ONLY full snapshot fetch directly from Supabase CMS tables.
 */
export async function fetchFullSupabaseSnapshot(): Promise<FullCmsDataSnapshot> {
  if (!isCmsSupabaseConfigured()) {
    throw new Error('ยังไม่ได้เชื่อมต่อ Supabase CMS');
  }
  const [footages, episodes, sources, categories, categoryGroups] =
    await Promise.all([
      fetchCmsTableDelta<Footage>(CMS_TABLES.footages),
      fetchCmsTableDelta<Episode>(CMS_TABLES.episodes),
      fetchCmsTableDelta<RawSource>(CMS_TABLES.sources),
      fetchCmsTableDelta<CategoryTag>(CMS_TABLES.categories),
      fetchCmsTableDelta<CategoryGroup>(CMS_TABLES.category_groups),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    source: 'supabase',
    footages,
    episodes,
    sources,
    categories,
    categoryGroups,
  };
}

function getRecordTimestamp(rec: unknown): string {
  if (!rec || typeof rec !== 'object') return '';
  const obj = rec as { updatedAt?: string; createdAt?: string };
  return (
    (typeof obj.updatedAt === 'string' && obj.updatedAt) ||
    (typeof obj.createdAt === 'string' && obj.createdAt) ||
    ''
  );
}

function mergeFootageItems(existing: Footage, incoming: Footage): Footage {
  const existingTs = getRecordTimestamp(existing);
  const incomingTs = getRecordTimestamp(incoming);
  const newer = incomingTs > existingTs ? incoming : existing;
  const older = incomingTs > existingTs ? existing : incoming;

  return {
    ...older,
    ...newer,
    driveFileUrl: newer.driveFileUrl || older.driveFileUrl,
    originalUrl: newer.originalUrl || older.originalUrl,
    thumbnailUrl: newer.thumbnailUrl || older.thumbnailUrl,
    tags:
      newer.tags && newer.tags.length > 0
        ? Array.from(new Set([...(older.tags || []), ...newer.tags]))
        : older.tags || [],
    punchlineNote: newer.punchlineNote || older.punchlineNote,
  };
}

function mergeById<T extends { id: string }>(
  base: T[],
  incoming: T[],
  customMerge?: (existing: T, next: T) => T
): { items: T[]; addedCount: number } {
  const map = new Map<string, T>();
  base.forEach((item) => {
    if (item && item.id) {
      map.set(item.id, item);
    }
  });

  let addedCount = 0;
  incoming.forEach((item) => {
    if (!item || !item.id) return;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
      addedCount++;
    } else if (customMerge) {
      map.set(item.id, customMerge(prev, item));
    } else {
      const prevTs = getRecordTimestamp(prev);
      const nextTs = getRecordTimestamp(item);
      if (nextTs > prevTs) {
        map.set(item.id, { ...prev, ...item });
      }
    }
  });

  return {
    items: Array.from(map.values()),
    addedCount,
  };
}

/**
 * Pure non-destructive union merge: NEVER removes existing items, restores all missing IDs,
 * and preserves Drive links / tags when an ID exists in both snapshots.
 */
export function mergeSnapshotsNonDestructively(
  base: FullCmsDataSnapshot,
  incoming: FullCmsDataSnapshot
): SafeMergeSummary {
  const footagesRes = mergeById(
    base.footages,
    incoming.footages,
    mergeFootageItems
  );
  const episodesRes = mergeById(base.episodes, incoming.episodes);
  const sourcesRes = mergeById(base.sources, incoming.sources);
  const categoriesRes = mergeById(base.categories, incoming.categories);
  const groupsRes = mergeById(base.categoryGroups, incoming.categoryGroups);

  return {
    merged: {
      exportedAt: new Date().toISOString(),
      source: 'merged',
      footages: footagesRes.items,
      episodes: episodesRes.items,
      sources: sourcesRes.items,
      categories: categoriesRes.items,
      categoryGroups: groupsRes.items,
    },
    addedFootages: footagesRes.addedCount,
    addedEpisodes: episodesRes.addedCount,
    addedSources: sourcesRes.addedCount,
    addedCategories: categoriesRes.addedCount,
    addedGroups: groupsRes.addedCount,
  };
}

/**
 * Downloads a JSON backup snapshot file directly to the user's computer (works offline for local snapshots).
 */
export function downloadSnapshotAsJson(snapshot: FullCmsDataSnapshot): string {
  const dateStamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const filename = `cms-backup-${snapshot.source}-${dateStamp}.json`;
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

/**
 * Parses an uploaded JSON backup file safely into a FullCmsDataSnapshot.
 */
export function parseBackupJsonText(rawText: string): FullCmsDataSnapshot {
  const parsed = JSON.parse(rawText) as Partial<FullCmsDataSnapshot> & {
    footage?: Footage[];
    tags?: CategoryTag[];
  };

  const footages = Array.isArray(parsed.footages)
    ? parsed.footages
    : Array.isArray(parsed.footage)
    ? parsed.footage
    : [];
  const episodes = Array.isArray(parsed.episodes) ? parsed.episodes : [];
  const sources = Array.isArray(parsed.sources) ? parsed.sources : [];
  const categories = Array.isArray(parsed.categories)
    ? parsed.categories
    : Array.isArray(parsed.tags)
    ? parsed.tags
    : [];
  const categoryGroups = Array.isArray(parsed.categoryGroups)
    ? parsed.categoryGroups
    : [];

  if (
    footages.length === 0 &&
    episodes.length === 0 &&
    sources.length === 0 &&
    categories.length === 0
  ) {
    throw new Error('ไม่พบข้อมูลฟุตเทจหรือ EP ในไฟล์ JSON นี้');
  }

  return {
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    source: 'local',
    footages,
    episodes,
    sources,
    categories,
    categoryGroups,
  };
}

/**
 * Commits a merged recovery snapshot to the active Cloud backend using UPSERT ONLY (zero deletes).
 */
export async function commitSafeMergedRecovery(
  merged: FullCmsDataSnapshot,
  settings: SystemSettings
): Promise<void> {
  await safeMergeDatabaseToCloud(
    merged.categories,
    merged.footages,
    merged.episodes,
    settings,
    merged.categoryGroups,
    merged.sources
  );
}
