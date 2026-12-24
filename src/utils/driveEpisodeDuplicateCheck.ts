import type { Episode } from '../types/episode.types';
import type { CategoryTag } from '../types/tag.types';
import {
  checkEpisodeIdentityDuplicate,
  ConflictingEpisodeRef,
  EpisodeIdentityDuplicateResult,
  parseEpisodeNoFromTitleText,
} from './episodeGuardEngine';

export type { ConflictingEpisodeRef };
export type DriveEpisodeDuplicateCheckResult = EpisodeIdentityDuplicateResult;
export { parseEpisodeNoFromTitleText };

/**
 * Thin compatibility wrapper delegating to the Unified Episode Guard Engine.
 */
export function checkDriveEpisodeDuplicate(params: {
  episodes: Episode[];
  selectedSeriesKey: string;
  customSeriesName: string;
  episodeNo: number;
  title: string;
  tagMap: Record<string, CategoryTag>;
  excludeEpisodeId?: string | null;
}): DriveEpisodeDuplicateCheckResult {
  return checkEpisodeIdentityDuplicate(params);
}
