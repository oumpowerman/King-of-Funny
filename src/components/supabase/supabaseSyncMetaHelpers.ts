import { Episode } from '../../types/episode.types';
import { ComputedFootage } from '../../types/footage.types';
import { ArchiveSeriesCategory, CategoryTag } from '../../types/tag.types';
import {
  SupabaseArchiveCategoryOption,
  SupabaseSeriesFilterOption,
  SupabaseSyncRowState,
} from '../../types/supabaseSync.types';
import {
  EpisodeCompletenessResult,
  evaluateEpisodeCompleteness,
  THAI_COLLATOR,
} from '../../utils/episodeValidator';
import {
  extractEpisodeSeriesInfo,
  resolveSeriesArchiveCategoryId,
} from '../../utils/seriesExtractor';
import { getEpisodeSmartSearchIndex } from '../../utils/smartSearchEngine';
import { isStagingTagId } from '../../services/seedData';

export interface EpisodeSyncMetadata {
  seriesKey: string;
  seriesName: string;
  fullSeriesTitle: string;
  archiveCategoryId: string;
  completeness: EpisodeCompletenessResult;
  searchIndex: string;
}

export function buildEpisodeSyncMetaMap(params: {
  episodes: Episode[];
  tagMap: Record<string, CategoryTag>;
  computedFootageMap: Record<string, ComputedFootage>;
  seriesToArchiveCategoryMap?: Record<string, string>;
  archiveCategories: ArchiveSeriesCategory[];
}): Map<string, EpisodeSyncMetadata> {
  const {
    episodes,
    tagMap,
    computedFootageMap,
    seriesToArchiveCategoryMap,
    archiveCategories,
  } = params;
  const map = new Map<string, EpisodeSyncMetadata>();

  for (let i = 0; i < episodes.length; i++) {
    const ep = episodes[i];
    const seriesInfo = extractEpisodeSeriesInfo(ep, tagMap);
    const epFootageTagIds = new Set<string>();
    const epTagNames: string[] = [];

    if (ep.mainCategoryTagId && !isStagingTagId(ep.mainCategoryTagId)) {
      epFootageTagIds.add(ep.mainCategoryTagId);
      const mainName = tagMap[ep.mainCategoryTagId]?.name;
      if (mainName) epTagNames.push(mainName);
    }
    if (ep.targetSubcategoryId && !isStagingTagId(ep.targetSubcategoryId)) {
      epFootageTagIds.add(ep.targetSubcategoryId);
      const subName = tagMap[ep.targetSubcategoryId]?.name;
      if (subName) epTagNames.push(subName);
    }

    if (Array.isArray(ep.rankings)) {
      for (let rIdx = 0; rIdx < ep.rankings.length; rIdx++) {
        const ftId = ep.rankings[rIdx].footageId;
        if (!ftId) continue;
        const ft = computedFootageMap[ftId];
        if (!ft || !Array.isArray(ft.tags)) continue;
        for (let tIdx = 0; tIdx < ft.tags.length; tIdx++) {
          const tid = ft.tags[tIdx];
          if (!tid || isStagingTagId(tid)) continue;
          if (!epFootageTagIds.has(tid)) {
            epFootageTagIds.add(tid);
            const tName = tagMap[tid]?.name;
            if (tName) epTagNames.push(tName);
          }
        }
      }
    }

    const archiveCategoryId = resolveSeriesArchiveCategoryId(
      seriesInfo.seriesKey,
      seriesInfo.seriesName,
      epTagNames,
      seriesToArchiveCategoryMap,
      archiveCategories
    );
    const completeness = evaluateEpisodeCompleteness(ep);
    const searchIndex = getEpisodeSmartSearchIndex(
      ep,
      tagMap,
      epFootageTagIds
    );

    map.set(ep.id, {
      seriesKey: seriesInfo.seriesKey,
      seriesName: seriesInfo.seriesName,
      fullSeriesTitle: seriesInfo.fullSeriesTitle,
      archiveCategoryId,
      completeness,
      searchIndex,
    });
  }

  return map;
}

export function buildSupabaseFilterOptionsAndCounts(params: {
  rows: SupabaseSyncRowState[];
  episodeMetaMap: Map<string, EpisodeSyncMetadata>;
  archiveCategories: ArchiveSeriesCategory[];
}): {
  seriesFilterOptions: SupabaseSeriesFilterOption[];
  archiveCategoryOptions: SupabaseArchiveCategoryOption[];
  readinessCounts: {
    readyCount: number;
    missingDriveCount: number;
    incompleteSlotsCount: number;
  };
} {
  const { rows, episodeMetaMap, archiveCategories } = params;
  const seriesCountMap = new Map<string, SupabaseSeriesFilterOption>();
  const catCountMap = new Map<string, number>();
  let readyCount = 0;
  let missingDriveCount = 0;
  let incompleteSlotsCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const meta = episodeMetaMap.get(rows[i].episode.id);
    if (!meta) continue;

    const existingSeries = seriesCountMap.get(meta.seriesKey);
    if (existingSeries) {
      existingSeries.count += 1;
    } else {
      seriesCountMap.set(meta.seriesKey, {
        seriesKey: meta.seriesKey,
        seriesName: meta.seriesName,
        fullSeriesTitle: meta.fullSeriesTitle,
        count: 1,
      });
    }

    catCountMap.set(
      meta.archiveCategoryId,
      (catCountMap.get(meta.archiveCategoryId) || 0) + 1
    );

    if (
      meta.completeness.hasFullFiveSlots &&
      meta.completeness.hasRealMasterDrive
    ) {
      readyCount++;
    }
    if (!meta.completeness.hasRealMasterDrive) {
      missingDriveCount++;
    }
    if (!meta.completeness.hasFullFiveSlots) {
      incompleteSlotsCount++;
    }
  }

  const sortedSeries = Array.from(seriesCountMap.values()).sort((a, b) =>
    THAI_COLLATOR.compare(a.seriesName, b.seriesName)
  );

  const categoryOptions: SupabaseArchiveCategoryOption[] =
    archiveCategories.map((cat) => ({
      id: cat.id,
      name: cat.name,
      count: catCountMap.get(cat.id) || 0,
    }));

  return {
    seriesFilterOptions: sortedSeries,
    archiveCategoryOptions: categoryOptions,
    readinessCounts: {
      readyCount,
      missingDriveCount,
      incompleteSlotsCount,
    },
  };
}

export function computeSupabaseSyncRowStats(
  rows: SupabaseSyncRowState[],
  filteredRows: SupabaseSyncRowState[]
) {
  const filteredIdSet = new Set(filteredRows.map((r) => r.episode.id));
  let newCount = 0;
  let sentCount = 0;
  let duplicateCount = 0;
  let unstampedCount = 0;
  let selectedCount = 0;
  let selectedNewCount = 0;
  let selectedDupUpdateCount = 0;
  let selectedInFilteredCount = 0;
  let selectedOutsideFilterCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.episode.supabaseSyncInfo?.recordId) unstampedCount++;

    if (r.matchStatus === 'NEW') newCount++;
    else if (r.matchStatus === 'SENT') sentCount++;
    else duplicateCount++;

    if (r.isSelected) {
      selectedCount++;
      if (r.matchStatus === 'NEW') selectedNewCount++;
      else if (r.upsertMode === 'UPDATE') selectedDupUpdateCount++;

      if (filteredIdSet.has(r.episode.id)) {
        selectedInFilteredCount++;
      } else {
        selectedOutsideFilterCount++;
      }
    }
  }

  const selectedSendableCount = selectedNewCount + selectedDupUpdateCount;
  const selectedSkippedCount = Math.max(0, selectedCount - selectedSendableCount);

  return {
    total: rows.length,
    filteredCount: filteredRows.length,
    newCount,
    sentCount,
    duplicateCount,
    unstampedCount,
    selectedCount,
    selectedNewCount,
    selectedDupUpdateCount,
    selectedSendableCount,
    selectedSkippedCount,
    selectedInFilteredCount,
    selectedOutsideFilterCount,
  };
}
