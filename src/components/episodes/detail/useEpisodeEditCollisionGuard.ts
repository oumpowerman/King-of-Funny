import { useMemo, useState } from 'react';
import { Episode, EpisodeRankingSlot } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  analyzeEpisodeCollisions,
  buildFootageToEpisodeIndex,
  EpisodeValidationReport,
} from '../../../utils/collisionDetector';
import {
  checkEpisodeIdentityDuplicate,
  EpisodeIdentityDuplicateResult,
  EpisodeSaveGuardEvaluation,
  evaluateEpisodeSaveGuard,
  parseEpisodeNoFromTitleText,
} from '../../../utils/episodeGuardEngine';
import { extractEpisodeSeriesInfo } from '../../../utils/seriesExtractor';
import { EMPTY_SERIES_SEQUENCE_AUDIT } from '../../../utils/seriesSequenceAudit';
import {
  buildCanonicalSeriesKeyFromName,
  cleanSeriesDisplayName,
} from '../builder/builderSeriesEngine';
import {
  buildSeriesLookbackBlocklist,
  findSeriesLookbackViolations,
  getSeriesOrderedEpisodes,
  SeriesLookbackSlotViolation,
} from '../builder/seriesLookbackEngine';

interface UseEpisodeEditCollisionGuardParams {
  isEditMode: boolean;
  episodeId: string | null;
  episode: Episode | null;
  episodes: Episode[];
  draftTitle: string;
  draftSeriesTitle: string;
  draftRankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
}

const EMPTY_REPORT: EpisodeValidationReport = {
  cooldownViolations: [],
  velocityWarnings: [],
  pairwiseCollisions: [],
  topSimilarityMatch: null,
  similarityMatches: [],
  topScatteredOverlap: null,
  scatteredOverlaps: [],
  isClean: true,
};

const EMPTY_IDENTITY_DUPLICATE: EpisodeIdentityDuplicateResult = {
  targetSeriesKey: null,
  seriesEpisodeCount: 0,
  audit: EMPTY_SERIES_SEQUENCE_AUDIT,
  hasDuplicate: false,
  isNumberDuplicate: false,
  isTitleDuplicate: false,
  isTitleEpNumberDuplicate: false,
  isExactTitleDuplicate: false,
  titleParsedEpNo: null,
  conflictingEpisodes: [],
  isSkippingNumber: false,
  isFillingMissing: false,
  duplicateMessage: null,
};

export function useEpisodeEditCollisionGuard({
  isEditMode,
  episodeId,
  episode,
  episodes,
  draftTitle,
  draftSeriesTitle,
  draftRankings,
  computedFootageMap,
  tagMap,
}: UseEpisodeEditCollisionGuardParams) {
  const [isDuplicateConfirmOpen, setIsDuplicateConfirmOpen] = useState(false);

  const footageToEpisodeIndex = useMemo(() => {
    if (!isEditMode || !episodeId) return null;
    return buildFootageToEpisodeIndex(episodes, episodeId);
  }, [isEditMode, episodeId, episodes]);

  const filledDraftCount = useMemo(
    () => draftRankings.filter((slot) => Boolean(slot.footageId)).length,
    [draftRankings]
  );

  const resolvedTargetSeriesKey = useMemo(() => {
    if (!isEditMode || !episodeId) return '';
    const cleanedDraftSeries = cleanSeriesDisplayName(draftSeriesTitle);
    if (cleanedDraftSeries) {
      return buildCanonicalSeriesKeyFromName(cleanedDraftSeries);
    }
    if (episode) {
      return extractEpisodeSeriesInfo(episode, tagMap).seriesKey;
    }
    return '';
  }, [isEditMode, episodeId, draftSeriesTitle, episode, tagMap]);

  const editIdentityDuplicate = useMemo<EpisodeIdentityDuplicateResult>(() => {
    if (!isEditMode || !episodeId) {
      return EMPTY_IDENTITY_DUPLICATE;
    }

    const titleEpNo = parseEpisodeNoFromTitleText(draftTitle);
    const fallbackEpNo = episode
      ? extractEpisodeSeriesInfo(episode, tagMap).parsedEpisodeNo
      : 0;
    const effectiveEpNo = titleEpNo ?? fallbackEpNo;

    return checkEpisodeIdentityDuplicate({
      episodes,
      selectedSeriesKey: resolvedTargetSeriesKey,
      customSeriesName: draftSeriesTitle,
      episodeNo: effectiveEpNo,
      title: draftTitle,
      tagMap,
      excludeEpisodeId: episodeId,
    });
  }, [
    isEditMode,
    episodeId,
    episodes,
    resolvedTargetSeriesKey,
    draftSeriesTitle,
    draftTitle,
    episode,
    tagMap,
  ]);

  const editLookbackViolations = useMemo<SeriesLookbackSlotViolation[]>(() => {
    if (!isEditMode || !episodeId || !resolvedTargetSeriesKey) {
      return [];
    }
    const orderedSeriesEpisodes = getSeriesOrderedEpisodes(
      episodes,
      resolvedTargetSeriesKey,
      tagMap,
      episodeId
    );
    const { blockedEpisodeMap } = buildSeriesLookbackBlocklist(
      orderedSeriesEpisodes,
      5
    );
    return findSeriesLookbackViolations(
      draftRankings,
      blockedEpisodeMap,
      computedFootageMap
    );
  }, [
    isEditMode,
    episodeId,
    resolvedTargetSeriesKey,
    episodes,
    tagMap,
    draftRankings,
    computedFootageMap,
  ]);

  const editValidationReport = useMemo<EpisodeValidationReport>(() => {
    if (!isEditMode || !episodeId || !footageToEpisodeIndex) {
      return EMPTY_REPORT;
    }

    const fullReport = analyzeEpisodeCollisions(
      draftRankings,
      computedFootageMap,
      episodes,
      episodeId,
      footageToEpisodeIndex
    );

    const hasCriticalSimilarity = Boolean(
      fullReport.topSimilarityMatch &&
        fullReport.topSimilarityMatch.similarityPercentage >= 60
    );
    const hasScatteredOverlap = fullReport.scatteredOverlaps.length > 0;

    // Focus edit mode on >= 3 footage collisions (>= 60%) and 2-episode scattered >= 4/5 overlap
    // so older episodes do not emit false cooldown/pair noise from newer episodes in the archive.
    return {
      cooldownViolations: [],
      velocityWarnings: [],
      pairwiseCollisions: [],
      topSimilarityMatch: fullReport.topSimilarityMatch,
      similarityMatches: fullReport.similarityMatches,
      topScatteredOverlap: fullReport.topScatteredOverlap,
      scatteredOverlaps: fullReport.scatteredOverlaps,
      isClean: !hasCriticalSimilarity && !hasScatteredOverlap,
    };
  }, [
    isEditMode,
    episodeId,
    footageToEpisodeIndex,
    draftRankings,
    computedFootageMap,
    episodes,
  ]);

  const editSaveGuard = useMemo<EpisodeSaveGuardEvaluation>(
    () =>
      evaluateEpisodeSaveGuard({
        identityDuplicate: editIdentityDuplicate,
        validationReport: editValidationReport,
        lookbackViolations: editLookbackViolations,
      }),
    [editIdentityDuplicate, editValidationReport, editLookbackViolations]
  );

  const hasCriticalSimilarityCollision = editSaveGuard.hasSingleEpisodeCollision;

  return {
    editValidationReport,
    filledDraftCount,
    hasCriticalSimilarityCollision,
    editIdentityDuplicate,
    editLookbackViolations,
    editSaveGuard,
    isDuplicateConfirmOpen,
    setIsDuplicateConfirmOpen,
  };
}
