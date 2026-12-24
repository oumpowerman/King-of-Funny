import { useMemo } from 'react';
import type { Episode, EpisodeRankingSlot } from '../../../../types/episode.types';
import type { ComputedFootage } from '../../../../types/footage.types';
import type { CategoryTag } from '../../../../types/tag.types';
import {
  analyzeEpisodeCollisions,
  buildFootageToEpisodeIndex,
  EpisodeValidationReport,
} from '../../../../utils/collisionDetector';
import type { DriveRankSlotDraft } from '../../../../utils/driveEpisodeImporterHelpers';
import {
  checkEpisodeIdentityDuplicate,
  EpisodeIdentityDuplicateResult,
  EpisodeSaveGuardEvaluation,
  evaluateEpisodeSaveGuard,
  findSimilarExistingSeries,
  SimilarSeriesSuggestion,
} from '../../../../utils/episodeGuardEngine';
import type {
  BuilderSeriesCatalogItem,
  RankNumber,
} from '../../builder/builder.types';
import { findExistingSeriesByName } from '../../builder/builderSeriesEngine';
import {
  buildSeriesLookbackBlocklist,
  findSeriesLookbackViolations,
  getSeriesOrderedEpisodes,
  SeriesLookbackBlockedInfo,
  SeriesLookbackSlotViolation,
} from '../../builder/seriesLookbackEngine';
import type { CategoryRankingItem } from './useMasterArchiveMetrics';

const EMPTY_VALIDATION_REPORT: EpisodeValidationReport = {
  cooldownViolations: [],
  velocityWarnings: [],
  pairwiseCollisions: [],
  topSimilarityMatch: null,
  similarityMatches: [],
  topScatteredOverlap: null,
  scatteredOverlaps: [],
  isClean: true,
};

interface UseDriveImporterGuardParams {
  isOpen: boolean;
  episodes: Episode[];
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
  categoryRanking: CategoryRankingItem[];
  rankSlots: DriveRankSlotDraft[];
  selectedSeriesKey: string;
  customSeriesName: string;
  episodeNo: number;
  title: string;
}

export interface MissingDriveVaultSlot {
  rank: RankNumber;
  footageId: string;
}

export function useDriveImporterGuard({
  isOpen,
  episodes,
  computedFootageMap,
  tagMap,
  categoryRanking,
  rankSlots,
  selectedSeriesKey,
  customSeriesName,
  episodeNo,
  title,
}: UseDriveImporterGuardParams) {
  const seriesCatalogForFuzzy = useMemo<BuilderSeriesCatalogItem[]>(
    () =>
      categoryRanking.map((item) => ({
        seriesKey: item.seriesKey,
        seriesName: item.seriesName,
        fullSeriesTitle: item.fullSeriesTitle,
        episodeCount: item.episodeCount,
        maxEpisodeNo: item.sequenceAudit?.maxEpisodeNo || item.episodeCount,
        nextEpisodeNo:
          item.sequenceAudit?.recommendedNextEpisodeNo || item.episodeCount + 1,
        existingEpisodeNos: new Set<number>(),
        matchedTagIds: item.matchedTagIds,
        matchedTagNames: item.matchedTagNames,
        isCustomTagBound: item.isCustomTagBound,
        latestPublishDate: '',
        latestEpisodeId: '',
      })),
    [categoryRanking]
  );

  const matchingExistingSeriesForNewName = useMemo<BuilderSeriesCatalogItem | null>(
    () => {
      if (selectedSeriesKey !== '__NEW__' || !customSeriesName.trim()) {
        return null;
      }
      return findExistingSeriesByName(customSeriesName, seriesCatalogForFuzzy);
    },
    [selectedSeriesKey, customSeriesName, seriesCatalogForFuzzy]
  );

  const similarExistingSeriesForNewName = useMemo<SimilarSeriesSuggestion[]>(() => {
    if (
      selectedSeriesKey !== '__NEW__' ||
      !customSeriesName.trim() ||
      matchingExistingSeriesForNewName
    ) {
      return [];
    }
    return findSimilarExistingSeries({
      typedName: customSeriesName,
      catalog: seriesCatalogForFuzzy,
      minSimilarityPercent: 78,
      limit: 3,
    });
  }, [
    selectedSeriesKey,
    customSeriesName,
    matchingExistingSeriesForNewName,
    seriesCatalogForFuzzy,
  ]);

  const duplicateCheck = useMemo<EpisodeIdentityDuplicateResult>(
    () =>
      checkEpisodeIdentityDuplicate({
        episodes,
        selectedSeriesKey,
        customSeriesName,
        episodeNo,
        title,
        tagMap,
      }),
    [episodes, selectedSeriesKey, customSeriesName, episodeNo, title, tagMap]
  );

  const effectiveTargetSeriesKey = useMemo<string | null>(() => {
    if (selectedSeriesKey && selectedSeriesKey !== '__NEW__') {
      return selectedSeriesKey;
    }
    return duplicateCheck.targetSeriesKey;
  }, [selectedSeriesKey, duplicateCheck.targetSeriesKey]);

  const seriesLookbackResult = useMemo(() => {
    if (!isOpen || !effectiveTargetSeriesKey) {
      return {
        blockedEpisodeMap: {} as Record<string, SeriesLookbackBlockedInfo>,
        checkedEpisodesCount: 0,
      };
    }
    const orderedSeriesEpisodes = getSeriesOrderedEpisodes(
      episodes,
      effectiveTargetSeriesKey,
      tagMap
    );
    const result = buildSeriesLookbackBlocklist(orderedSeriesEpisodes, 5);
    return {
      blockedEpisodeMap: result.blockedEpisodeMap,
      checkedEpisodesCount: result.checkedEpisodesCount,
    };
  }, [isOpen, effectiveTargetSeriesKey, episodes, tagMap]);

  const { pseudoRankings, missingSelectedVaultSlots, hasKnownVaultFootage } =
    useMemo(() => {
      const missing: MissingDriveVaultSlot[] = [];
      let knownCount = 0;

      const slots: EpisodeRankingSlot[] = rankSlots.map((slot) => {
        let resolvedId: string | null = null;
        if (slot.sourceType === 'VAULT' && slot.vaultFootage) {
          if (computedFootageMap[slot.vaultFootage.id]) {
            resolvedId = slot.vaultFootage.id;
            knownCount++;
          } else {
            missing.push({ rank: slot.rank, footageId: slot.vaultFootage.id });
          }
        } else if (slot.sourceType === 'DRIVE' && slot.candidate?.matchedFootage) {
          const matchedId = slot.candidate.matchedFootage.id;
          if (computedFootageMap[matchedId]) {
            resolvedId = matchedId;
            knownCount++;
          } else {
            missing.push({ rank: slot.rank, footageId: matchedId });
          }
        }

        return {
          rank: slot.rank,
          footageId: resolvedId,
          rankTitle: slot.rankTitle,
          punchlineNote: slot.punchlineNote,
          mascotScript: '',
          snapshotNote: '',
        };
      });

      return {
        pseudoRankings: slots,
        missingSelectedVaultSlots: missing,
        hasKnownVaultFootage: knownCount > 0,
      };
    }, [rankSlots, computedFootageMap]);

  const footageToEpisodeIndex = useMemo(() => {
    if (!isOpen) return null;
    return buildFootageToEpisodeIndex(episodes);
  }, [isOpen, episodes]);

  const validationReport = useMemo<EpisodeValidationReport>(() => {
    if (!isOpen || !hasKnownVaultFootage || !footageToEpisodeIndex) {
      return EMPTY_VALIDATION_REPORT;
    }
    return analyzeEpisodeCollisions(
      pseudoRankings,
      computedFootageMap,
      episodes,
      undefined,
      footageToEpisodeIndex
    );
  }, [
    isOpen,
    hasKnownVaultFootage,
    footageToEpisodeIndex,
    pseudoRankings,
    computedFootageMap,
    episodes,
  ]);

  const lookbackViolations = useMemo<SeriesLookbackSlotViolation[]>(() => {
    if (!isOpen || !hasKnownVaultFootage) return [];
    return findSeriesLookbackViolations(
      pseudoRankings,
      seriesLookbackResult.blockedEpisodeMap,
      computedFootageMap
    );
  }, [
    isOpen,
    hasKnownVaultFootage,
    pseudoRankings,
    seriesLookbackResult.blockedEpisodeMap,
    computedFootageMap,
  ]);

  const saveGuard = useMemo<EpisodeSaveGuardEvaluation>(
    () =>
      evaluateEpisodeSaveGuard({
        identityDuplicate: duplicateCheck,
        validationReport,
        lookbackViolations,
      }),
    [duplicateCheck, validationReport, lookbackViolations]
  );

  return {
    duplicateCheck,
    matchingExistingSeriesForNewName,
    similarExistingSeriesForNewName,
    seriesBlockedEpisodeMap: seriesLookbackResult.blockedEpisodeMap,
    checkedLookbackEpisodesCount: seriesLookbackResult.checkedEpisodesCount,
    validationReport,
    lookbackViolations,
    missingSelectedVaultSlots,
    saveGuard,
  };
}
