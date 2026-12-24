import { useMemo, useState } from 'react';
import { Episode, EpisodeRankingSlot } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import {
  analyzeEpisodeCollisions,
  buildFootageToEpisodeIndex,
  EpisodeValidationReport,
} from '../../../utils/collisionDetector';

interface UseEpisodeEditCollisionGuardParams {
  isEditMode: boolean;
  episodeId: string | null;
  episodes: Episode[];
  draftRankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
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

export function useEpisodeEditCollisionGuard({
  isEditMode,
  episodeId,
  episodes,
  draftRankings,
  computedFootageMap,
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

  const hasCriticalSimilarityCollision = Boolean(
    editValidationReport.topSimilarityMatch &&
      editValidationReport.topSimilarityMatch.similarityPercentage >= 60
  );

  return {
    editValidationReport,
    filledDraftCount,
    hasCriticalSimilarityCollision,
    isDuplicateConfirmOpen,
    setIsDuplicateConfirmOpen,
  };
}
