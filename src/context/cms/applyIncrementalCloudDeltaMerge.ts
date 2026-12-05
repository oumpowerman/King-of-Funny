import React from 'react';
import {
  ArchiveSummaryStats,
  extractDeletedIdsSince,
  firestoreService,
  subtractClockSkewBuffer,
  SyncCollectionKey,
} from '../../firebase/firestoreService';
import { cmsRepository } from '../../services/cmsRepository';
import { Episode } from '../../types/episode.types';
import { Footage } from '../../types/footage.types';
import { RawSource } from '../../types/source.types';
import { CategoryGroup, CategoryTag } from '../../types/tag.types';

function shouldFetchCollection(
  col: SyncCollectionKey,
  cloudSummary: ArchiveSummaryStats,
  bufferedSinceIso: string
): boolean {
  const versions = cloudSummary.collectionVersions;
  if (!versions || Object.keys(versions).length === 0) {
    return true;
  }
  const colVersion = versions[col];
  return Boolean(colVersion && colVersion > bufferedSinceIso);
}

export async function applyIncrementalCloudDeltaMerge(params: {
  cloudSummary: ArchiveSummaryStats;
  effectiveSinceTs: string;
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
  setTags: React.Dispatch<React.SetStateAction<CategoryTag[]>>;
  setCategoryGroups: React.Dispatch<React.SetStateAction<CategoryGroup[]>>;
  footageCountRef: React.MutableRefObject<number>;
  episodesCountRef: React.MutableRefObject<number>;
  sourcesCountRef: React.MutableRefObject<number>;
  tagsCountRef: React.MutableRefObject<number>;
}): Promise<void> {
  const {
    cloudSummary,
    effectiveSinceTs,
    setFootage,
    setEpisodes,
    setSources,
    setTags,
    setCategoryGroups,
    footageCountRef,
    episodesCountRef,
    sourcesCountRef,
    tagsCountRef,
  } = params;

  const bufferedSince = subtractClockSkewBuffer(effectiveSinceTs);

  // 4a. Handle full remote wipes
  if (cloudSummary.clipsWipedAt && cloudSummary.clipsWipedAt > bufferedSince) {
    cmsRepository.clearAllClips();
    setFootage([]);
    setEpisodes([]);
    setSources([]);
  }
  if (
    cloudSummary.categoriesWipedAt &&
    cloudSummary.categoriesWipedAt > bufferedSince
  ) {
    setTags([]);
    setCategoryGroups([]);
    cmsRepository.saveTags([]);
    cmsRepository.saveCategoryGroups([]);
  }

  // 4b. Extract tombstone deletions since bufferedSince
  const deletedByCol = extractDeletedIdsSince(
    cloudSummary.recentDeletes,
    bufferedSince
  );
  const deleteTimestamps = new Map<string, string>();
  (cloudSummary.recentDeletes || []).forEach((rec) => {
    if (rec?.id && rec?.col && rec?.deletedAt) {
      deleteTimestamps.set(`${rec.col}::${rec.id}`, rec.deletedAt);
    }
  });

  // 4c. Query ONLY collections whose version advanced past bufferedSince
  const fetchFootages = shouldFetchCollection('footages', cloudSummary, bufferedSince);
  const fetchEpisodes = shouldFetchCollection('episodes', cloudSummary, bufferedSince);
  const fetchSources = shouldFetchCollection('sources', cloudSummary, bufferedSince);
  const fetchCategories = shouldFetchCollection('categories', cloudSummary, bufferedSince);
  const fetchGroups = shouldFetchCollection('category_groups', cloudSummary, bufferedSince);

  const [
    deltaFootages,
    deltaEpisodes,
    deltaSources,
    deltaCategories,
    deltaGroups,
  ] = await Promise.all([
    fetchFootages
      ? firestoreService.fetchFootagesDelta(bufferedSince)
      : Promise.resolve([]),
    fetchEpisodes
      ? firestoreService.fetchEpisodesDelta(bufferedSince)
      : Promise.resolve([]),
    fetchSources
      ? firestoreService.fetchSourcesDelta(bufferedSince)
      : Promise.resolve([]),
    fetchCategories
      ? firestoreService.fetchCategoriesDelta(bufferedSince)
      : Promise.resolve([]),
    fetchGroups
      ? firestoreService.fetchCategoryGroupsDelta(bufferedSince)
      : Promise.resolve([]),
  ]);

  const isStaleTombstone = (
    col: SyncCollectionKey,
    id: string,
    freshDoc?: { updatedAt?: string }
  ): boolean => {
    const delTs = deleteTimestamps.get(`${col}::${id}`);
    if (!delTs || !freshDoc?.updatedAt) return false;
    return freshDoc.updatedAt > delTs;
  };

  if (deltaFootages.length > 0 || deletedByCol.footages.size > 0) {
    const freshById = new Map(deltaFootages.map((f) => [f.id, f]));
    setFootage((prev) => {
      const map = new Map(prev.map((f) => [f.id, f]));
      deltaFootages.forEach((f) => map.set(f.id, f));
      deletedByCol.footages.forEach((id) => {
        const fresh = freshById.get(id) as
          | (Footage & { updatedAt?: string })
          | undefined;
        if (!isStaleTombstone('footages', id, fresh)) {
          map.delete(id);
        }
      });
      const merged = Array.from(map.values());
      footageCountRef.current = merged.length;
      cmsRepository.saveFootage(merged);
      return merged;
    });
  }

  if (deltaEpisodes.length > 0 || deletedByCol.episodes.size > 0) {
    const freshById = new Map(deltaEpisodes.map((e) => [e.id, e]));
    setEpisodes((prev) => {
      const map = new Map(prev.map((e) => [e.id, e]));
      deltaEpisodes.forEach((e) => map.set(e.id, e));
      deletedByCol.episodes.forEach((id) => {
        const fresh = freshById.get(id) as
          | (Episode & { updatedAt?: string })
          | undefined;
        if (!isStaleTombstone('episodes', id, fresh)) {
          map.delete(id);
        }
      });
      const merged = Array.from(map.values());
      episodesCountRef.current = merged.length;
      cmsRepository.saveEpisodes(merged);
      return merged;
    });
  }

  if (deltaSources.length > 0 || deletedByCol.sources.size > 0) {
    const freshById = new Map(deltaSources.map((s) => [s.id, s]));
    setSources((prev) => {
      const map = new Map(prev.map((s) => [s.id, s]));
      deltaSources.forEach((s) => map.set(s.id, s));
      deletedByCol.sources.forEach((id) => {
        const fresh = freshById.get(id) as
          | (RawSource & { updatedAt?: string })
          | undefined;
        if (!isStaleTombstone('sources', id, fresh)) {
          map.delete(id);
        }
      });
      const merged = Array.from(map.values());
      sourcesCountRef.current = merged.length;
      cmsRepository.saveSources(merged);
      return merged;
    });
  }

  if (deltaCategories.length > 0 || deletedByCol.categories.size > 0) {
    const freshById = new Map(deltaCategories.map((c) => [c.id, c]));
    setTags((prev) => {
      const map = new Map(prev.map((c) => [c.id, c]));
      deltaCategories.forEach((c) => map.set(c.id, c));
      deletedByCol.categories.forEach((id) => {
        const fresh = freshById.get(id) as
          | (CategoryTag & { updatedAt?: string })
          | undefined;
        if (!isStaleTombstone('categories', id, fresh)) {
          map.delete(id);
        }
      });
      const rawMerged = Array.from(map.values());
      const normalized = cmsRepository.normalizeAndRepairTags(
        rawMerged,
        rawMerged.length <= 1
      );
      tagsCountRef.current = normalized.length;
      cmsRepository.saveTags(normalized);
      return normalized;
    });
  }

  if (deltaGroups.length > 0 || deletedByCol.category_groups.size > 0) {
    const freshById = new Map(deltaGroups.map((g) => [g.id, g]));
    setCategoryGroups((prev) => {
      const map = new Map(prev.map((g) => [g.id, g]));
      deltaGroups.forEach((g) => map.set(g.id, g));
      deletedByCol.category_groups.forEach((id) => {
        const fresh = freshById.get(id) as
          | (CategoryGroup & { updatedAt?: string })
          | undefined;
        if (!isStaleTombstone('category_groups', id, fresh)) {
          map.delete(id);
        }
      });
      const merged = Array.from(map.values()).sort(
        (a, b) => (a.order ?? 99) - (b.order ?? 99)
      );
      cmsRepository.saveCategoryGroups(merged);
      return merged;
    });
  }
}
