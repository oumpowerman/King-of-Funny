import { useCallback, useEffect, useRef } from 'react';
import { useEntitySoftPresence } from '../../../hooks/useEntitySoftPresence';
import type { Episode } from '../../../types/episode.types';

interface UseEpisodeDetailConcurrencyOptions {
  episode: Episode | null | undefined;
  isEditMode: boolean;
  hasUnsavedMasterLinks: boolean;
}

/**
 * Manages Soft Presence and base-version drift tracking for EpisodeDetailModal.
 *
 * - While read-only (no active edit mode and no unsaved master links), automatically
 *   advances baseVersionRef to match live Cloud updates so viewers stay seamlessly fresh.
 * - While editing (isEditMode or unsaved master links), locks baseVersionRef so a
 *   teammate's newer Cloud commit triggers a gentle drift banner and is caught by the
 *   version guard on Save.
 */
export function useEpisodeDetailConcurrency({
  episode,
  isEditMode,
  hasUnsavedMasterLinks,
}: UseEpisodeDetailConcurrencyOptions) {
  const episodeId = episode?.id ?? null;
  const episodeVersion =
    typeof episode?.version === 'number' ? episode.version : null;
  const isEditing = isEditMode || hasUnsavedMasterLinks;

  const { peers: presencePeers } = useEntitySoftPresence({
    entityKind: 'episode',
    entityId: episodeId,
    mode: isEditing ? 'EDITING' : 'VIEWING',
    enabled: Boolean(episodeId),
  });

  const baseVersionRef = useRef<number | null>(episodeVersion);
  const trackedEpisodeIdRef = useRef<string | null>(episodeId);

  useEffect(() => {
    if (trackedEpisodeIdRef.current !== episodeId) {
      trackedEpisodeIdRef.current = episodeId;
      baseVersionRef.current = episodeVersion;
      return;
    }

    if (!isEditing && episodeVersion !== null) {
      baseVersionRef.current = episodeVersion;
    }
  }, [episodeId, episodeVersion, isEditing]);

  const markBaseVersion = useCallback((nextVersion: number | null) => {
    baseVersionRef.current = nextVersion;
  }, []);

  const getExpectedVersion = useCallback((): number | null => {
    if (typeof baseVersionRef.current === 'number') {
      return baseVersionRef.current;
    }
    return episodeVersion;
  }, [episodeVersion]);

  const hasCloudDrift =
    isEditing &&
    episodeVersion !== null &&
    baseVersionRef.current !== null &&
    episodeVersion > baseVersionRef.current;

  return {
    presencePeers,
    hasCloudDrift,
    markBaseVersion,
    getExpectedVersion,
  };
}
