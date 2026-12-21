import React from 'react';
import { CmsRealtimeRowEvent } from '../../firebase/cmsSupabaseBackend';
import { cmsRepository } from '../../services/cmsRepository';
import { Episode } from '../../types/episode.types';
import { Footage } from '../../types/footage.types';
import { RawSource } from '../../types/source.types';
import { CategoryGroup, CategoryTag } from '../../types/tag.types';

export interface ApplyCmsRealtimeRowEventDeps {
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
  setTags: React.Dispatch<React.SetStateAction<CategoryTag[]>>;
  setCategoryGroups: React.Dispatch<React.SetStateAction<CategoryGroup[]>>;
  footageCountRef: React.MutableRefObject<number>;
  episodesCountRef: React.MutableRefObject<number>;
  sourcesCountRef: React.MutableRefObject<number>;
  tagsCountRef: React.MutableRefObject<number>;
  setLastSyncedAt: React.Dispatch<React.SetStateAction<string | null>>;
  setIsCloudConnected: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCloudSynced: React.Dispatch<React.SetStateAction<boolean>>;
}

function applyRecordMutation<
  T extends { id: string; version?: number; updatedAt?: string }
>(
  prev: T[],
  eventType: CmsRealtimeRowEvent['eventType'],
  eventId: string,
  incomingData: T | null,
  onCommitted: (next: T[]) => void
): T[] {
  if (eventType === 'DELETE') {
    const exists = prev.some((item) => item.id === eventId);
    if (!exists) return prev;
    const next = prev.filter((item) => item.id !== eventId);
    onCommitted(next);
    return next;
  }

  if (!incomingData) return prev;
  const idx = prev.findIndex((item) => item.id === eventId);
  if (idx >= 0) {
    const existing = prev[idx];
    if (
      typeof existing.version === 'number' &&
      typeof incomingData.version === 'number' &&
      incomingData.version < existing.version
    ) {
      return prev;
    }
    if (
      (typeof existing.version !== 'number' ||
        typeof incomingData.version !== 'number' ||
        incomingData.version === existing.version) &&
      existing.updatedAt &&
      incomingData.updatedAt &&
      existing.updatedAt > incomingData.updatedAt
    ) {
      return prev;
    }
    if (JSON.stringify(existing) === JSON.stringify(incomingData)) {
      return prev;
    }
    const next = [...prev];
    next[idx] = incomingData;
    onCommitted(next);
    return next;
  }

  const next = [incomingData, ...prev];
  onCommitted(next);
  return next;
}

/**
 * Applies a single direct Supabase Realtime postgres_changes row event
 * into React state and local storage with zero extra HTTP reads.
 */
export function applyCmsRealtimeRowEvent(
  event: CmsRealtimeRowEvent,
  deps: ApplyCmsRealtimeRowEventDeps
): void {
  const eventTs = event.updatedAt || new Date().toISOString();

  if (event.collection === 'footages') {
    const incoming =
      event.eventType === 'DELETE' ? null : (event.data as unknown as Footage);
    deps.setFootage((prev) =>
      applyRecordMutation(prev, event.eventType, event.id, incoming, (next) => {
        deps.footageCountRef.current = next.length;
        cmsRepository.saveFootage(next);
      })
    );
  } else if (event.collection === 'episodes') {
    const incoming =
      event.eventType === 'DELETE' ? null : (event.data as unknown as Episode);
    deps.setEpisodes((prev) =>
      applyRecordMutation(prev, event.eventType, event.id, incoming, (next) => {
        deps.episodesCountRef.current = next.length;
        cmsRepository.saveEpisodes(next);
      })
    );
  } else if (event.collection === 'sources') {
    const incoming =
      event.eventType === 'DELETE' ? null : (event.data as unknown as RawSource);
    deps.setSources((prev) =>
      applyRecordMutation(prev, event.eventType, event.id, incoming, (next) => {
        deps.sourcesCountRef.current = next.length;
        cmsRepository.saveSources(next);
      })
    );
  } else if (event.collection === 'categories') {
    const incoming =
      event.eventType === 'DELETE' ? null : (event.data as unknown as CategoryTag);
    deps.setTags((prev) => {
      const updated = applyRecordMutation(
        prev,
        event.eventType,
        event.id,
        incoming,
        () => {}
      );
      if (updated === prev) return prev;
      const normalized = cmsRepository.normalizeAndRepairTags(
        updated,
        updated.length <= 1
      );
      deps.tagsCountRef.current = normalized.length;
      cmsRepository.saveTags(normalized);
      return normalized;
    });
  } else if (event.collection === 'category_groups') {
    const incoming =
      event.eventType === 'DELETE' ? null : (event.data as unknown as CategoryGroup);
    deps.setCategoryGroups((prev) => {
      const updated = applyRecordMutation(
        prev,
        event.eventType,
        event.id,
        incoming,
        () => {}
      );
      if (updated === prev) return prev;
      const sorted = [...updated].sort(
        (a, b) => (a.order ?? 99) - (b.order ?? 99)
      );
      cmsRepository.saveCategoryGroups(sorted);
      return sorted;
    });
  }

  cmsRepository.setLastCloudSyncTimestamp(eventTs);
  deps.setLastSyncedAt(eventTs);
  deps.setIsCloudConnected(true);
  deps.setIsCloudSynced(true);
}
