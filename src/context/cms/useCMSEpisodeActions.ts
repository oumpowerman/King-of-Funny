import React, { useEffect, useRef } from 'react';
import { firestoreService } from '../../firebase/firestoreService';
import {
  Episode,
  EpisodeWorkflowStage,
  MasterVideoInfo,
} from '../../types/episode.types';
import {
  isCmsVersionConflictError,
  VersionGuardSaveOptions,
} from '../../types/concurrency.types';
import { emitSeasonalCelebration } from '../../utils/seasonalCelebrationBus';
import { allocateAtomicEpisodeId } from '../../services/episodeIdSequenceService';
import { getReferenceTodayDate } from '../../utils/cooldownCalculator';
import { generateMasterEpisodeFileName } from '../../utils/fileNameGenerator';

interface UseCMSEpisodeActionsParams {
  episodes: Episode[];
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
  defaultActorName?: string;
}

export function useCMSEpisodeActions({
  episodes,
  setEpisodes,
  defaultActorName,
}: UseCMSEpisodeActionsParams) {
  const episodesRef = useRef<Episode[]>(episodes);
  useEffect(() => {
    episodesRef.current = episodes;
  }, [episodes]);

  const stampCommittedEpisodeMeta = (
    episodeId: string,
    meta: {
      version: number;
      updatedAt: string;
      updatedByName?: string | null;
      updatedByEmail?: string | null;
    }
  ) => {
    setEpisodes((prev) => {
      const stamped = prev.map((ep) =>
        ep.id === episodeId
          ? {
              ...ep,
              version: meta.version,
              updatedAt: meta.updatedAt,
              updatedByName: meta.updatedByName ?? ep.updatedByName,
              updatedByEmail: meta.updatedByEmail ?? ep.updatedByEmail,
            }
          : ep
      );
      episodesRef.current = stamped;
      return stamped;
    });
  };

  const revertEpisodeToServerRecord = (episodeId: string, serverEp: Episode) => {
    setEpisodes((prev) => {
      const reverted = prev.map((ep) => (ep.id === episodeId ? serverEp : ep));
      episodesRef.current = reverted;
      return reverted;
    });
  };

  const upsertPeerEpisodeIntoState = (serverEp: Episode | null | undefined) => {
    if (!serverEp || !serverEp.id || !serverEp.title) return;
    setEpisodes((prev) => {
      const exists = prev.some((ep) => ep.id === serverEp.id);
      const next = exists
        ? prev.map((ep) => (ep.id === serverEp.id ? serverEp : ep))
        : [serverEp, ...prev];
      episodesRef.current = next;
      return next;
    });
  };

  const saveEpisode = async (
    episodePayload: Omit<Episode, 'id' | 'createdAt' | 'masterVideoInfo'> & {
      id?: string;
      masterVideoInfo?: Partial<MasterVideoInfo>;
    },
    options?: VersionGuardSaveOptions
  ): Promise<Episode> => {
    const currentEpisodes = episodesRef.current;
    const existing =
      episodePayload.id && !options?.requireNew
        ? currentEpisodes.find((e) => e.id === episodePayload.id)
        : undefined;

    if (existing) {
      const autoMasterFileName = generateMasterEpisodeFileName(
        existing.id,
        episodePayload.publishDate,
        episodePayload.publishSlot,
        episodePayload.title
      );

      const fullMasterInfo: MasterVideoInfo = {
        ...existing.masterVideoInfo,
        ...(episodePayload.masterVideoInfo || {}),
        masterFileName:
          episodePayload.masterVideoInfo?.masterFileName ||
          existing.masterVideoInfo?.masterFileName ||
          autoMasterFileName,
        masterDriveUrl:
          episodePayload.masterVideoInfo?.masterDriveUrl ||
          existing.masterVideoInfo?.masterDriveUrl ||
          `https://drive.google.com/file/d/MASTER-${existing.id}/view`,
        youtubeUrl:
          episodePayload.masterVideoInfo?.youtubeUrl ??
          existing.masterVideoInfo?.youtubeUrl ??
          '',
        facebookUrl:
          episodePayload.masterVideoInfo?.facebookUrl ??
          existing.masterVideoInfo?.facebookUrl ??
          '',
        tiktokUrl:
          episodePayload.masterVideoInfo?.tiktokUrl ??
          existing.masterVideoInfo?.tiktokUrl ??
          '',
        instagramUrl:
          episodePayload.masterVideoInfo?.instagramUrl ??
          existing.masterVideoInfo?.instagramUrl ??
          '',
        viewsCount:
          episodePayload.masterVideoInfo?.viewsCount ??
          existing.masterVideoInfo?.viewsCount ??
          0,
        performanceNote:
          episodePayload.masterVideoInfo?.performanceNote ??
          existing.masterVideoInfo?.performanceNote ??
          'รออัปเดตสถิติยอดวิวหลังเผยแพร่',
      };

      const updated: Episode = {
        ...existing,
        ...episodePayload,
        id: existing.id,
        masterVideoInfo: fullMasterInfo,
      };
      const expectedVersion =
        options?.expectedVersion !== undefined
          ? options.expectedVersion
          : typeof existing.version === 'number'
          ? existing.version
          : null;

      try {
        const commitMeta = await firestoreService.saveEpisode(updated, {
          expectedVersion,
          forceOverwrite: options?.forceOverwrite,
          failClosed: options?.failClosed,
        });

        const committed: Episode = commitMeta
          ? {
              ...updated,
              version: commitMeta.version,
              updatedAt: commitMeta.updatedAt,
              updatedByName: commitMeta.updatedByName ?? updated.updatedByName,
              updatedByEmail: commitMeta.updatedByEmail ?? updated.updatedByEmail,
            }
          : updated;

        setEpisodes((prev) => {
          const next = prev.map((e) => (e.id === existing.id ? committed : e));
          episodesRef.current = next;
          return next;
        });

        return committed;
      } catch (err) {
        if (isCmsVersionConflictError(err)) {
          const serverEp = err.conflict.serverRecord as Episode | undefined;
          if (err.conflict.reason === 'EPISODE_DUPLICATE_IDENTITY') {
            upsertPeerEpisodeIntoState(serverEp);
          } else if (serverEp && serverEp.id === existing.id) {
            revertEpisodeToServerRecord(existing.id, serverEp);
          }
        }
        throw err;
      }
    }

    // Create New Episode: strictly allocate atomic EP-xxxx ID from PostgreSQL (fail-closed)
    const nextEpId = episodePayload.id
      ? episodePayload.id.trim()
      : await allocateAtomicEpisodeId();

    const autoMasterFileName = generateMasterEpisodeFileName(
      nextEpId,
      episodePayload.publishDate,
      episodePayload.publishSlot,
      episodePayload.title
    );

    const fullMasterInfo: MasterVideoInfo = {
      ...(episodePayload.masterVideoInfo || {}),
      masterFileName: episodePayload.masterVideoInfo?.masterFileName || autoMasterFileName,
      masterDriveUrl:
        episodePayload.masterVideoInfo?.masterDriveUrl ||
        `https://drive.google.com/file/d/MASTER-${nextEpId}/view`,
      youtubeUrl: episodePayload.masterVideoInfo?.youtubeUrl || '',
      facebookUrl: episodePayload.masterVideoInfo?.facebookUrl || '',
      tiktokUrl: episodePayload.masterVideoInfo?.tiktokUrl || '',
      instagramUrl: episodePayload.masterVideoInfo?.instagramUrl || '',
      viewsCount: episodePayload.masterVideoInfo?.viewsCount || 0,
      performanceNote:
        episodePayload.masterVideoInfo?.performanceNote ||
        'รออัปเดตสถิติยอดวิวหลังเผยแพร่',
    };

    const scope = episodePayload.categoryEpisodeScope || 'MAIN_CATEGORY';
    const computedCategoryEpisodeNo =
      episodePayload.categoryEpisodeNo ||
      (scope === 'SUBCATEGORY' && episodePayload.targetSubcategoryId
        ? currentEpisodes.filter(
            (e) => e.targetSubcategoryId === episodePayload.targetSubcategoryId
          ).length + 1
        : currentEpisodes.filter(
            (e) => e.mainCategoryTagId === episodePayload.mainCategoryTagId
          ).length + 1);

    const seriesId =
      episodePayload.seriesId ||
      (scope === 'SUBCATEGORY' && episodePayload.targetSubcategoryId
        ? episodePayload.targetSubcategoryId
        : episodePayload.mainCategoryTagId);

    const newEpisode: Episode = {
      ...episodePayload,
      categoryEpisodeScope: scope,
      seriesId,
      categoryEpisodeNo: computedCategoryEpisodeNo,
      id: nextEpId,
      masterVideoInfo: fullMasterInfo,
      createdAt: getReferenceTodayDate(),
    };

    try {
      const commitMeta = await firestoreService.saveEpisode(newEpisode, {
        expectedVersion: null,
        requireNew: true,
        failClosed: true,
      });

      const committed: Episode = commitMeta
        ? {
            ...newEpisode,
            version: commitMeta.version,
            updatedAt: commitMeta.updatedAt,
            updatedByName: commitMeta.updatedByName ?? newEpisode.updatedByName,
            updatedByEmail: commitMeta.updatedByEmail ?? newEpisode.updatedByEmail,
          }
        : newEpisode;

      setEpisodes((prev) => {
        const filtered = prev.filter((ep) => ep.id !== committed.id);
        const next = [committed, ...filtered];
        episodesRef.current = next;
        return next;
      });

      emitSeasonalCelebration({
        episodeId: committed.id,
        title: committed.title,
      });

      return committed;
    } catch (err) {
      if (isCmsVersionConflictError(err)) {
        const serverEp = err.conflict.serverRecord as Episode | undefined;
        upsertPeerEpisodeIntoState(serverEp);
      }
      throw err;
    }
  };

  const updateEpisodeWorkflowStage = (
    episodeId: string,
    stage: EpisodeWorkflowStage,
    options?: VersionGuardSaveOptions
  ) => {
    const existing = episodesRef.current.find((ep) => ep.id === episodeId);
    if (!existing) return;

    const updated: Episode = { ...existing, workflowStage: stage };
    const expectedVersion =
      options?.expectedVersion !== undefined
        ? options.expectedVersion
        : typeof existing.version === 'number'
        ? existing.version
        : null;

    setEpisodes((prev) => {
      const next = prev.map((ep) => (ep.id === episodeId ? updated : ep));
      episodesRef.current = next;
      return next;
    });

    firestoreService
      .saveEpisode(updated, {
        expectedVersion,
        forceOverwrite: options?.forceOverwrite,
      })
      .then((commitMeta) => {
        if (commitMeta) {
          stampCommittedEpisodeMeta(episodeId, commitMeta);
        }
      })
      .catch((err) => {
        if (isCmsVersionConflictError(err)) {
          revertEpisodeToServerRecord(episodeId, err.conflict.serverRecord as Episode);
          return;
        }
        console.warn('Firestore updateEpisodeWorkflowStage error:', err);
      });
  };

  const updateEpisodeMasterInfo = (
    episodeId: string,
    updates: Partial<MasterVideoInfo>,
    options?: VersionGuardSaveOptions
  ) => {
    const existing = episodesRef.current.find((ep) => ep.id === episodeId);
    if (!existing) return;

    const updated: Episode = {
      ...existing,
      masterVideoInfo: {
        ...existing.masterVideoInfo,
        ...updates,
      },
    };
    const expectedVersion =
      options?.expectedVersion !== undefined
        ? options.expectedVersion
        : typeof existing.version === 'number'
        ? existing.version
        : null;

    setEpisodes((prev) => {
      const next = prev.map((ep) => (ep.id === episodeId ? updated : ep));
      episodesRef.current = next;
      return next;
    });

    firestoreService
      .saveEpisode(updated, {
        expectedVersion,
        forceOverwrite: options?.forceOverwrite,
      })
      .then((commitMeta) => {
        if (commitMeta) {
          stampCommittedEpisodeMeta(episodeId, commitMeta);
        }
      })
      .catch((err) => {
        if (isCmsVersionConflictError(err)) {
          revertEpisodeToServerRecord(episodeId, err.conflict.serverRecord as Episode);
          return;
        }
        console.warn('Firestore updateEpisodeMasterInfo error:', err);
      });
  };

  const toggleEpisodePublished = (
    episodeId: string,
    nextPublished?: boolean,
    options?: VersionGuardSaveOptions & { actorName?: string }
  ) => {
    const existing = episodesRef.current.find((ep) => ep.id === episodeId);
    if (!existing) return;

    const targetPublished =
      typeof nextPublished === 'boolean' ? nextPublished : !existing.isPublished;
    const actor = (options?.actorName || defaultActorName || '').trim();

    const updated: Episode = {
      ...existing,
      isPublished: targetPublished,
      publishedAt: targetPublished ? new Date().toISOString() : undefined,
      publishedByName: targetPublished ? actor || undefined : undefined,
    };
    const expectedVersion =
      options?.expectedVersion !== undefined
        ? options.expectedVersion
        : typeof existing.version === 'number'
        ? existing.version
        : null;

    setEpisodes((prev) => {
      const next = prev.map((ep) => (ep.id === episodeId ? updated : ep));
      episodesRef.current = next;
      return next;
    });

    firestoreService
      .saveEpisode(updated, {
        expectedVersion,
        forceOverwrite: options?.forceOverwrite,
      })
      .then((commitMeta) => {
        if (commitMeta) {
          stampCommittedEpisodeMeta(episodeId, commitMeta);
        }
      })
      .catch((err) => {
        if (isCmsVersionConflictError(err)) {
          revertEpisodeToServerRecord(episodeId, err.conflict.serverRecord as Episode);
          return;
        }
        console.warn('Firestore toggleEpisodePublished error:', err);
      });
  };

  const deleteEpisode = async (
    episodeId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      await firestoreService.deleteEpisode(episodeId);
      setEpisodes((prev) => {
        const next = prev.filter((ep) => ep.id !== episodeId);
        episodesRef.current = next;
        return next;
      });
      return { ok: true };
    } catch (err) {
      console.warn('Firestore deleteEpisode error:', err);
      const message =
        err instanceof Error
          ? err.message
          : 'ไม่สามารถลบคลิปหลักบน Cloud ได้ กรุณาลองใหม่อีกครั้ง';
      return { ok: false, error: message };
    }
  };

  const batchUpsertEpisodes = async (
    episodesToUpsert: Episode[],
    onChunkProgress?: (
      progress: import('../../firebase/firestoreService').BatchChunkProgress
    ) => void
  ): Promise<void> => {
    if (!episodesToUpsert || episodesToUpsert.length === 0) return;

    setEpisodes((prev) => {
      const upsertMap = new Map<string, Episode>();
      episodesToUpsert.forEach((ep) => upsertMap.set(ep.id, ep));

      const existingIds = new Set(prev.map((e) => e.id));
      const updatedExisting = prev.map((ep) =>
        upsertMap.has(ep.id) ? upsertMap.get(ep.id)! : ep
      );
      const brandNew = episodesToUpsert.filter((ep) => !existingIds.has(ep.id));

      const next = [...brandNew, ...updatedExisting];
      episodesRef.current = next;
      return next;
    });

    try {
      await firestoreService.batchSaveEpisodes(episodesToUpsert, onChunkProgress);
    } catch (err) {
      console.warn('Firestore batchUpsertEpisodes error:', err);
    }
  };

  return {
    saveEpisode,
    batchUpsertEpisodes,
    updateEpisodeWorkflowStage,
    updateEpisodeMasterInfo,
    toggleEpisodePublished,
    deleteEpisode,
  };
}
