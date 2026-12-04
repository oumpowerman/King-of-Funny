import { collection, doc, getDocs } from 'firebase/firestore';
import { db } from './config';
import { Footage } from '../types/footage.types';
import { RawSource } from '../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../types/tag.types';
import { Episode } from '../types/episode.types';
import { INITIAL_CATEGORY_GROUPS } from '../services/seedData';
import {
  BatchWriteOp,
  commitOperationsInChunks,
  normalizeCategoryTag,
  sanitizeForFirestore,
} from './firestoreBatchUtils';
import { CLIENT_INSTANCE_ID, emitSyncPulse } from './firestoreSyncPulse';
import { evaluateEpisodeCompleteness } from '../utils/episodeValidator';
import { isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  batchUpsertCmsRows,
  clearEntireCmsTable,
  CMS_TABLES,
  purgeOrphanedCmsRows,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';

export interface SeedResult {
  upsertedCount: number;
  deletedCount: number;
}

export async function safeMergeDatabaseToCloud(
  categories: CategoryTag[],
  footages: Footage[],
  episodes: Episode[],
  settings: SystemSettings,
  categoryGroups: CategoryGroup[] = INITIAL_CATEGORY_GROUPS,
  sources: RawSource[] = []
): Promise<SeedResult> {
  return seedInitialDatabase(
    categories,
    footages,
    episodes,
    settings,
    categoryGroups,
    sources,
    false
  );
}

export async function seedInitialDatabase(
  categories: CategoryTag[],
  footages: Footage[],
  episodes: Episode[],
  settings: SystemSettings,
  categoryGroups: CategoryGroup[] = INITIAL_CATEGORY_GROUPS,
  sources: RawSource[] = [],
  purgeOrphans = true
): Promise<SeedResult> {
  const now = new Date().toISOString();

  let completeEpisodesCount = 0;
  let incompleteEpisodesCount = 0;
  let incompleteFootageEpisodesCount = 0;
  for (const ep of episodes) {
    const comp = evaluateEpisodeCompleteness(ep);
    if (comp.isComplete) completeEpisodesCount++;
    else incompleteEpisodesCount++;
    if (!comp.hasFullFiveSlots) incompleteFootageEpisodesCount++;
  }

  let untaggedFootageCount = 0;
  let missingDriveCount = 0;
  for (const ft of footages) {
    if (!ft.tags || ft.tags.length === 0) untaggedFootageCount++;
    if (!ft.driveFileUrl) missingDriveCount++;
  }

  const archiveSummaryData = {
    totalEpisodes: episodes.length,
    completeEpisodesCount,
    incompleteEpisodesCount,
    incompleteFootageEpisodesCount,
    distinctSeriesCount: 0,
    totalFootage: footages.length,
    usedFootageCount: 0,
    readyFootageCount: footages.length,
    newFootageCount: footages.length,
    coolingFootageCount: 0,
    untaggedFootageCount,
    missingDriveCount,
    totalSources: sources.length,
    totalCategories: categories.length,
    updatedAt: now,
    lastMutationAt: now,
    lastMutationBy: CLIENT_INSTANCE_ID,
    lastMutationType: purgeOrphans ? 'admin:seed' : 'admin:safe_merge',
    collectionVersions: {
      categories: now,
      category_groups: now,
      sources: now,
      footages: now,
      episodes: now,
    },
    recentDeletes: [],
  };

  if (isCmsSupabaseConfigured()) {
    let deletedCount = 0;
    if (purgeOrphans) {
      try {
        const [delCats, delGroups, delSources, delFootages, delEpisodes] =
          await Promise.all([
            purgeOrphanedCmsRows(
              CMS_TABLES.categories,
              new Set(categories.map((c) => c.id))
            ),
          purgeOrphanedCmsRows(
            CMS_TABLES.category_groups,
            new Set(categoryGroups.map((g) => g.id))
          ),
          purgeOrphanedCmsRows(
            CMS_TABLES.sources,
            new Set(sources.map((s) => s.id))
          ),
          purgeOrphanedCmsRows(
            CMS_TABLES.footages,
            new Set(footages.map((f) => f.id))
          ),
          purgeOrphanedCmsRows(
            CMS_TABLES.episodes,
            new Set(episodes.map((e) => e.id))
          ),
        ]);
      deletedCount =
        delCats + delGroups + delSources + delFootages + delEpisodes;
      } catch (purgeErr) {
        console.warn('Supabase seedInitialDatabase purge orphans warning:', purgeErr);
      }
    }

    await upsertCmsSingleRow(
      CMS_TABLES.system_settings,
      'global_rules',
      sanitizeForFirestore({ ...settings, updatedAt: now }) as Record<
        string,
        unknown
      >
    );

    await batchUpsertCmsRows(
      CMS_TABLES.category_groups,
      categoryGroups.map((grp) => ({
        id: grp.id,
        data: sanitizeForFirestore({ ...grp, updatedAt: now }) as Record<
          string,
          unknown
        >,
      }))
    );

    await batchUpsertCmsRows(
      CMS_TABLES.categories,
      categories.map((cat) => {
        const normalized = normalizeCategoryTag(cat);
        return {
          id: cat.id,
          data: sanitizeForFirestore({
            ...normalized,
            updatedAt: now,
          }) as Record<string, unknown>,
        };
      })
    );

    await batchUpsertCmsRows(
      CMS_TABLES.sources,
      sources.map((src) => ({
        id: src.id,
        data: sanitizeForFirestore({ ...src, updatedAt: now }) as Record<
          string,
          unknown
        >,
      }))
    );

    await batchUpsertCmsRows(
      CMS_TABLES.footages,
      footages.map((ft) => ({
        id: ft.id,
        data: sanitizeForFirestore({ ...ft, updatedAt: now }) as Record<
          string,
          unknown
        >,
      }))
    );

    await batchUpsertCmsRows(
      CMS_TABLES.episodes,
      episodes.map((ep) => ({
        id: ep.id,
        data: sanitizeForFirestore({ ...ep, updatedAt: now }) as Record<
          string,
          unknown
        >,
      }))
    );

    await upsertCmsSingleRow(
      CMS_TABLES.system_settings,
      'archive_summary_stats',
      sanitizeForFirestore(archiveSummaryData) as Record<string, unknown>,
      false
    );

    emitSyncPulse({
      upsertedCollections: [
        'footages',
        'episodes',
        'sources',
        'categories',
        'category_groups',
      ],
      mutationType: 'admin:seed',
    });

    const upsertedCount =
      1 +
      categoryGroups.length +
      categories.length +
      sources.length +
      footages.length +
      episodes.length +
      1;

    return { upsertedCount, deletedCount };
  }

  const ops: BatchWriteOp[] = [];
  let deletedCount = 0;

  // 1. Scan Cloud to identify and purge orphaned documents ONLY when purgeOrphans is explicitly true
  if (purgeOrphans) {
    try {
      const [
        categoriesSnap,
        groupsSnap,
        sourcesSnap,
        footagesSnap,
        episodesSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'categories')),
        getDocs(collection(db, 'category_groups')),
        getDocs(collection(db, 'sources')),
        getDocs(collection(db, 'footages')),
        getDocs(collection(db, 'episodes')),
      ]);

      const incomingCatIds = new Set(categories.map((c) => c.id));
      const incomingGroupIds = new Set(categoryGroups.map((g) => g.id));
      const incomingSourceIds = new Set(sources.map((s) => s.id));
      const incomingFootageIds = new Set(footages.map((f) => f.id));
      const incomingEpisodeIds = new Set(episodes.map((e) => e.id));

      categoriesSnap.forEach((docSnap) => {
        if (!incomingCatIds.has(docSnap.id)) {
          ops.push({ type: 'delete', ref: docSnap.ref });
          deletedCount++;
        }
      });

      groupsSnap.forEach((docSnap) => {
        if (!incomingGroupIds.has(docSnap.id)) {
          ops.push({ type: 'delete', ref: docSnap.ref });
          deletedCount++;
        }
      });

      sourcesSnap.forEach((docSnap) => {
        if (!incomingSourceIds.has(docSnap.id)) {
          ops.push({ type: 'delete', ref: docSnap.ref });
          deletedCount++;
        }
      });

      footagesSnap.forEach((docSnap) => {
        if (!incomingFootageIds.has(docSnap.id)) {
          ops.push({ type: 'delete', ref: docSnap.ref });
          deletedCount++;
        }
      });

      episodesSnap.forEach((docSnap) => {
        if (!incomingEpisodeIds.has(docSnap.id)) {
          ops.push({ type: 'delete', ref: docSnap.ref });
          deletedCount++;
        }
      });
    } catch (scanErr) {
      console.warn('seedInitialDatabase: scan for orphans warning:', scanErr);
    }
  }

  // 2. Save settings
  ops.push({
    type: 'set',
    ref: doc(db, 'system_settings', 'global_rules'),
    data: sanitizeForFirestore({ ...settings, updatedAt: now }) as unknown as Record<
      string,
      unknown
    >,
  });

  // 3. Seed Category Groups
  for (const grp of categoryGroups) {
    ops.push({
      type: 'set',
      ref: doc(db, 'category_groups', grp.id),
      data: sanitizeForFirestore({ ...grp, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  // 4. Seed Categories
  for (const cat of categories) {
    const normalized = normalizeCategoryTag(cat);
    ops.push({
      type: 'set',
      ref: doc(db, 'categories', cat.id),
      data: sanitizeForFirestore({ ...normalized, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  // 5. Seed Sources
  for (const src of sources) {
    ops.push({
      type: 'set',
      ref: doc(db, 'sources', src.id),
      data: sanitizeForFirestore({ ...src, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  // 6. Seed Footages
  for (const ft of footages) {
    ops.push({
      type: 'set',
      ref: doc(db, 'footages', ft.id),
      data: sanitizeForFirestore({ ...ft, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  // 7. Seed Episodes
  for (const ep of episodes) {
    ops.push({
      type: 'set',
      ref: doc(db, 'episodes', ep.id),
      data: sanitizeForFirestore({ ...ep, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  ops.push({
    type: 'set',
    ref: doc(db, 'system_settings', 'archive_summary_stats'),
    data: sanitizeForFirestore(archiveSummaryData) as unknown as Record<string, unknown>,
    merge: false,
  });

  await commitOperationsInChunks(ops);
  emitSyncPulse({
    upsertedCollections: [
      'footages',
      'episodes',
      'sources',
      'categories',
      'category_groups',
    ],
    mutationType: 'admin:seed',
  });

  const upsertedCount =
    1 +
    categoryGroups.length +
    categories.length +
    sources.length +
    footages.length +
    episodes.length +
    1;

  return { upsertedCount, deletedCount };
}

export async function clearAllClipsFromCloud(): Promise<void> {
  if (isCmsSupabaseConfigured()) {
    try {
      await Promise.all([
        clearEntireCmsTable(CMS_TABLES.sources),
        clearEntireCmsTable(CMS_TABLES.footages),
        clearEntireCmsTable(CMS_TABLES.episodes),
        clearEntireCmsTable(CMS_TABLES.drive_sync_records),
      ]);
      emitSyncPulse({
        clipsWiped: true,
        mutationType: 'admin:clear_clips',
      });
    } catch (err) {
      console.warn('Supabase clearAllClipsFromCloud error:', err);
    }
    return;
  }

  try {
    const [sourcesSnap, footagesSnap, episodesSnap, driveSyncSnap] =
      await Promise.all([
        getDocs(collection(db, 'sources')),
        getDocs(collection(db, 'footages')),
        getDocs(collection(db, 'episodes')),
        getDocs(collection(db, 'drive_sync_records')),
      ]);

    if (
      sourcesSnap.empty &&
      footagesSnap.empty &&
      episodesSnap.empty &&
      driveSyncSnap.empty
    ) {
      return;
    }

    const ops: BatchWriteOp[] = [];
    sourcesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });
    footagesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });
    episodesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });
    driveSyncSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });

    await commitOperationsInChunks(ops);
    emitSyncPulse({
      clipsWiped: true,
      mutationType: 'admin:clear_clips',
    });
  } catch (err) {
    console.warn('clearAllClipsFromCloud error:', err);
  }
}

export async function clearAllCategoriesFromCloud(): Promise<void> {
  if (isCmsSupabaseConfigured()) {
    try {
      await Promise.all([
        clearEntireCmsTable(CMS_TABLES.category_groups),
        clearEntireCmsTable(CMS_TABLES.categories),
      ]);
      emitSyncPulse({
        categoriesWiped: true,
        mutationType: 'admin:clear_categories',
      });
    } catch (err) {
      console.warn('Supabase clearAllCategoriesFromCloud error:', err);
    }
    return;
  }

  try {
    const [groupsSnap, categoriesSnap] = await Promise.all([
      getDocs(collection(db, 'category_groups')),
      getDocs(collection(db, 'categories')),
    ]);

    if (groupsSnap.empty && categoriesSnap.empty) {
      return;
    }

    const ops: BatchWriteOp[] = [];
    groupsSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });
    categoriesSnap.forEach((docSnap) => {
      ops.push({ type: 'delete', ref: docSnap.ref });
    });

    await commitOperationsInChunks(ops);
    emitSyncPulse({
      categoriesWiped: true,
      mutationType: 'admin:clear_categories',
    });
  } catch (err) {
    console.warn('clearAllCategoriesFromCloud error:', err);
  }
}

export async function restoreCategoriesToCloud(
  categoryGroups: CategoryGroup[],
  categories: CategoryTag[]
): Promise<void> {
  const now = new Date().toISOString();

  if (isCmsSupabaseConfigured()) {
    await batchUpsertCmsRows(
      CMS_TABLES.category_groups,
      categoryGroups.map((grp) => ({
        id: grp.id,
        data: sanitizeForFirestore({ ...grp, updatedAt: now }) as Record<
          string,
          unknown
        >,
      }))
    );
    await batchUpsertCmsRows(
      CMS_TABLES.categories,
      categories.map((cat) => {
        const normalized = normalizeCategoryTag(cat);
        return {
          id: cat.id,
          data: sanitizeForFirestore({
            ...normalized,
            updatedAt: now,
          }) as Record<string, unknown>,
        };
      })
    );
    emitSyncPulse({
      upsertedCollections: ['categories', 'category_groups'],
      mutationType: 'admin:restore_categories',
    });
    return;
  }

  const ops: BatchWriteOp[] = [];

  for (const grp of categoryGroups) {
    ops.push({
      type: 'set',
      ref: doc(db, 'category_groups', grp.id),
      data: sanitizeForFirestore({ ...grp, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  for (const cat of categories) {
    const normalized = normalizeCategoryTag(cat);
    ops.push({
      type: 'set',
      ref: doc(db, 'categories', cat.id),
      data: sanitizeForFirestore({ ...normalized, updatedAt: now }) as unknown as Record<
        string,
        unknown
      >,
    });
  }

  await commitOperationsInChunks(ops);
  emitSyncPulse({
    upsertedCollections: ['categories', 'category_groups'],
    mutationType: 'admin:restore_categories',
  });
}
