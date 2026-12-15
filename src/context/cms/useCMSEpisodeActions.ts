import React from 'react';
import { firestoreService } from '../../firebase/firestoreService';
import {
  Episode,
  EpisodeWorkflowStage,
  MasterVideoInfo,
} from '../../types/episode.types';
import { getReferenceTodayDate } from '../../utils/cooldownCalculator';
import {
  generateMasterEpisodeFileName,
  generateNextId,
} from '../../utils/fileNameGenerator';

interface UseCMSEpisodeActionsParams {
  episodes: Episode[];
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
}

export function useCMSEpisodeActions({
  episodes,
  setEpisodes,
}: UseCMSEpisodeActionsParams) {
  const saveEpisode = (
    episodePayload: Omit<Episode, 'id' | 'createdAt' | 'masterVideoInfo'> & {
      id?: string;
      masterVideoInfo?: Partial<MasterVideoInfo>;
    }
  ): Episode => {
    const nextEpId =
      episodePayload.id ||
      generateNextId(
        'EP',
        episodes.map((e) => e.id)
      );

    const autoMasterFileName = generateMasterEpisodeFileName(
      nextEpId,
      episodePayload.publishDate,
      episodePayload.publishSlot,
      episodePayload.title
    );

    const fullMasterInfo: MasterVideoInfo = {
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
      ...(episodePayload.masterVideoInfo?.coverImageUrl !== undefined
        ? { coverImageUrl: episodePayload.masterVideoInfo.coverImageUrl }
        : {}),
      ...(episodePayload.masterVideoInfo?.coverDriveFileId !== undefined
        ? { coverDriveFileId: episodePayload.masterVideoInfo.coverDriveFileId }
        : {}),
      ...(episodePayload.masterVideoInfo?.coverFileName !== undefined
        ? { coverFileName: episodePayload.masterVideoInfo.coverFileName }
        : {}),
      ...(episodePayload.masterVideoInfo?.coverChannelId !== undefined
        ? { coverChannelId: episodePayload.masterVideoInfo.coverChannelId }
        : {}),
      ...(episodePayload.masterVideoInfo?.coverChannelName !== undefined
        ? { coverChannelName: episodePayload.masterVideoInfo.coverChannelName }
        : {}),
      ...(episodePayload.masterVideoInfo?.coverUpdatedAt !== undefined
        ? { coverUpdatedAt: episodePayload.masterVideoInfo.coverUpdatedAt }
        : {}),
    };

    if (episodePayload.id) {
      const existing = episodes.find((e) => e.id === episodePayload.id);
      if (existing) {
        const updated: Episode = {
          ...existing,
          ...episodePayload,
          id: existing.id,
          masterVideoInfo: {
            ...existing.masterVideoInfo,
            ...fullMasterInfo,
          },
        };
        setEpisodes((prev) => prev.map((e) => (e.id === existing.id ? updated : e)));
        firestoreService.saveEpisode(updated).catch((err) => console.warn('Firestore saveEpisode error:', err));
        return updated;
      }
    }

    const scope = episodePayload.categoryEpisodeScope || 'MAIN_CATEGORY';
    const computedCategoryEpisodeNo =
      episodePayload.categoryEpisodeNo ||
      (scope === 'SUBCATEGORY' && episodePayload.targetSubcategoryId
        ? episodes.filter((e) => e.targetSubcategoryId === episodePayload.targetSubcategoryId).length + 1
        : episodes.filter((e) => e.mainCategoryTagId === episodePayload.mainCategoryTagId).length + 1);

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
    setEpisodes((prev) => [newEpisode, ...prev]);
    firestoreService.saveEpisode(newEpisode).catch((err) => console.warn('Firestore saveEpisode error:', err));
    return newEpisode;
  };

  const updateEpisodeWorkflowStage = (episodeId: string, stage: EpisodeWorkflowStage) => {
    setEpisodes((prev) =>
      prev.map((ep) => {
        if (ep.id === episodeId) {
          const updated = { ...ep, workflowStage: stage };
          firestoreService.saveEpisode(updated).catch((err) => console.warn('Firestore updateEpisodeWorkflowStage error:', err));
          return updated;
        }
        return ep;
      })
    );
  };

  const updateEpisodeMasterInfo = (
    episodeId: string,
    updates: Partial<MasterVideoInfo>
  ) => {
    setEpisodes((prev) =>
      prev.map((ep) => {
        if (ep.id === episodeId) {
          const updated = {
            ...ep,
            masterVideoInfo: {
              ...ep.masterVideoInfo,
              ...updates,
            },
          };
          firestoreService.saveEpisode(updated).catch((err) => console.warn('Firestore updateEpisodeMasterInfo error:', err));
          return updated;
        }
        return ep;
      })
    );
  };

  const deleteEpisode = async (
    episodeId: string
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      await firestoreService.deleteEpisode(episodeId);
      setEpisodes((prev) => prev.filter((ep) => ep.id !== episodeId));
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
    onChunkProgress?: (progress: import('../../firebase/firestoreService').BatchChunkProgress) => void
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

      return [...brandNew, ...updatedExisting];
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
    deleteEpisode,
  };
}
