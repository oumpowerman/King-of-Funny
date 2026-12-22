import React from 'react';
import { firestoreService } from '../../firebase/firestoreService';
import { normalizeFootageTags } from '../../services/seedData';
import { Footage } from '../../types/footage.types';
import { RawSource, SourcePlatform } from '../../types/source.types';
import {
  isCmsVersionConflictError,
  VersionGuardSaveOptions,
} from '../../types/concurrency.types';
import { getReferenceTodayDate } from '../../utils/cooldownCalculator';
import {
  generateNextId,
  generateStandardFileName,
} from '../../utils/fileNameGenerator';
import { SplitClipDraft } from './cms.types';
import { FootageActorSnapshot } from '../../types/transaction.types';
import { recordFootageTransactions } from '../../services/footageTransactionService';
import { buildCreatorFields } from './footageTransactionHelpers';
import { isAutoImportPlaceholderNote } from '../../components/footage/vault/vaultPunchlineFilter';

interface UseCMSSourceActionsParams {
  footageRef: React.MutableRefObject<Footage[]>;
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  sourcesRef: React.MutableRefObject<RawSource[]>;
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
  currentActor: FootageActorSnapshot | null;
}

export function useCMSSourceActions({
  footageRef,
  setFootage,
  sourcesRef,
  setSources,
  currentActor,
}: UseCMSSourceActionsParams) {
  const stampCommittedSourceMeta = (
    sourceId: string,
    meta: {
      version: number;
      updatedAt: string;
      updatedByName?: string | null;
      updatedByEmail?: string | null;
    }
  ) => {
    setSources((prev) => {
      const stamped = prev.map((src) =>
        src.id === sourceId
          ? {
              ...src,
              version: meta.version,
              updatedAt: meta.updatedAt,
              updatedByName: meta.updatedByName ?? src.updatedByName,
              updatedByEmail: meta.updatedByEmail ?? src.updatedByEmail,
            }
          : src
      );
      sourcesRef.current = stamped;
      return stamped;
    });
  };

  // Flow B: 1-to-Many Source Splitter (New Source + N Footages)
  const createSourceWithSplitFootage = (
    sourcePayload: {
      title: string;
      originalUrl: string;
      platform: SourcePlatform;
      channelOrCreator: string;
      totalDuration?: string;
      tags: string[];
      driveFolderUrl?: string;
      notes: string;
    },
    clips: SplitClipDraft[]
  ) => {
    const nextSourceId = generateNextId('SRC', sourcesRef.current.map((s) => s.id));
    const currentFootageIds = footageRef.current.map((f) => f.id);
    const createdFootage: Footage[] = [];

    for (const clip of clips) {
      if (!clip.title.trim()) continue;
      const nextFtId = generateNextId('FT', [
        ...currentFootageIds,
        ...createdFootage.map((c) => c.id),
      ]);
      const mergedTags = normalizeFootageTags([...sourcePayload.tags, ...clip.tags]);
      const ftItem: Footage = {
        id: nextFtId,
        title: clip.title.trim(),
        ingestionFlow: 'SPLIT_1_TO_N',
        sourceId: nextSourceId,
        originalUrl: sourcePayload.originalUrl.trim(),
        timestampRange: clip.timestampRange.trim() || '00:00 - 00:35',
        durationSec: 35,
        tags: mergedTags,
        driveFileUrl: clip.driveFileUrl?.trim() || '',
        standardFileName: generateStandardFileName(nextFtId, clip.title),
        punchlineNote: isAutoImportPlaceholderNote(clip.mascotNotes)
          ? ''
          : clip.mascotNotes.trim(),
        mascotNotes: clip.mascotNotes.trim(),
        createdAt: getReferenceTodayDate(),
        ...buildCreatorFields(currentActor),
      };
      createdFootage.push(ftItem);
    }

    const newSource: RawSource = {
      id: nextSourceId,
      title: sourcePayload.title.trim(),
      originalUrl: sourcePayload.originalUrl.trim(),
      platform: sourcePayload.platform,
      channelOrCreator: sourcePayload.channelOrCreator.trim() || 'ไม่ระบุช่องต้นทาง',
      totalDuration: sourcePayload.totalDuration?.trim() || '01:00:00',
      tags: sourcePayload.tags,
      driveFolderUrl: sourcePayload.driveFolderUrl?.trim() || '',
      notes: sourcePayload.notes.trim(),
      createdAt: getReferenceTodayDate(),
      splitFootageIds: createdFootage.map((f) => f.id),
    };

    const nextSources = [newSource, ...sourcesRef.current];
    sourcesRef.current = nextSources;
    setSources(nextSources);
    firestoreService
      .saveSource(newSource, { expectedVersion: null })
      .then((commitMeta) => {
        if (commitMeta) stampCommittedSourceMeta(newSource.id, commitMeta);
      })
      .catch((err) => console.warn('Firestore saveSource error:', err));

    if (createdFootage.length > 0) {
      const nextFootageList = [...createdFootage, ...footageRef.current];
      footageRef.current = nextFootageList;
      setFootage(nextFootageList);
      firestoreService
        .batchSaveFootages(createdFootage)
        .catch((err) => console.warn('Firestore split footage batch save error:', err));

      void recordFootageTransactions(
        createdFootage.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'CREATE',
          sourceFlow: 'SPLIT_1_TO_N',
          summary: `แตกคลิปย่อยจากต้นฉบับ ${newSource.id} (${ft.timestampRange || 'ไม่ระบุเวลา'})`,
          changes: { sourceId: newSource.id, tags: ft.tags },
        })),
        currentActor
      );
    }

    return { source: newSource, createdFootage };
  };

  // Flow B Continuation
  const appendSplitFootageToSource = (
    sourceId: string,
    clips: SplitClipDraft[],
    options?: VersionGuardSaveOptions
  ): Footage[] => {
    const targetSource = sourcesRef.current.find((s) => s.id === sourceId);
    if (!targetSource) return [];

    const currentFootageIds = footageRef.current.map((f) => f.id);
    const createdFootage: Footage[] = [];

    for (const clip of clips) {
      if (!clip.title.trim()) continue;
      const nextFtId = generateNextId('FT', [
        ...currentFootageIds,
        ...createdFootage.map((c) => c.id),
      ]);
      const mergedTags = normalizeFootageTags([...targetSource.tags, ...clip.tags]);
      const ftItem: Footage = {
        id: nextFtId,
        title: clip.title.trim(),
        ingestionFlow: 'SPLIT_1_TO_N',
        sourceId: targetSource.id,
        originalUrl: targetSource.originalUrl,
        timestampRange: clip.timestampRange.trim() || '00:00 - 00:35',
        durationSec: 35,
        tags: mergedTags,
        driveFileUrl: clip.driveFileUrl?.trim() || '',
        standardFileName: generateStandardFileName(nextFtId, clip.title),
        punchlineNote: isAutoImportPlaceholderNote(clip.mascotNotes)
          ? ''
          : clip.mascotNotes.trim(),
        mascotNotes: clip.mascotNotes.trim(),
        createdAt: getReferenceTodayDate(),
        ...buildCreatorFields(currentActor),
      };
      createdFootage.push(ftItem);
    }

    if (createdFootage.length > 0) {
      const nextFootageList = [...createdFootage, ...footageRef.current];
      footageRef.current = nextFootageList;
      setFootage(nextFootageList);
      firestoreService
        .batchSaveFootages(createdFootage)
        .catch((err) => console.warn('Firestore append footage batch save error:', err));

      void recordFootageTransactions(
        createdFootage.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'CREATE',
          sourceFlow: 'SPLIT_1_TO_N',
          summary: `เพิ่มคลิปแตกย่อยจากต้นฉบับ ${targetSource.id} (${ft.timestampRange || 'ไม่ระบุเวลา'})`,
          changes: { sourceId: targetSource.id, tags: ft.tags },
        })),
        currentActor
      );

      const updatedSource: RawSource = {
        ...targetSource,
        splitFootageIds: [
          ...targetSource.splitFootageIds,
          ...createdFootage.map((c) => c.id),
        ],
      };

      const expectedVersion =
        options?.expectedVersion !== undefined
          ? options.expectedVersion
          : typeof targetSource.version === 'number'
          ? targetSource.version
          : null;

      const nextSources = sourcesRef.current.map((src) =>
        src.id === sourceId ? updatedSource : src
      );
      sourcesRef.current = nextSources;
      setSources(nextSources);

      firestoreService
        .saveSource(updatedSource, {
          expectedVersion,
          forceOverwrite: options?.forceOverwrite,
        })
        .then((commitMeta) => {
          if (commitMeta) stampCommittedSourceMeta(sourceId, commitMeta);
        })
        .catch((err) => {
          if (isCmsVersionConflictError(err)) {
            const serverSrc = err.conflict.serverRecord as RawSource;
            setSources((prev) => {
              const reverted = prev.map((src) =>
                src.id === sourceId ? serverSrc : src
              );
              sourcesRef.current = reverted;
              return reverted;
            });
            return;
          }
          console.warn('Firestore update source splitFootageIds error:', err);
        });
    }

    return createdFootage;
  };

  const updateSource = async (
    id: string,
    updates: Partial<RawSource>,
    options?: VersionGuardSaveOptions
  ): Promise<{ ok: boolean; isConflict?: boolean; version?: number; error?: string }> => {
    const target = sourcesRef.current.find((src) => src.id === id);
    if (!target) {
      return { ok: false, error: 'ไม่พบข้อมูลต้นฉบับที่ต้องการบันทึก' };
    }

    const updatedSource: RawSource = {
      ...target,
      ...updates,
      id: target.id,
    };

    const expectedVersion =
      options?.expectedVersion !== undefined
        ? options.expectedVersion
        : typeof target.version === 'number'
        ? target.version
        : null;

    const nextSources = sourcesRef.current.map((src) =>
      src.id === id ? updatedSource : src
    );
    sourcesRef.current = nextSources;
    setSources(nextSources);

    try {
      const commitMeta = await firestoreService.saveSource(updatedSource, {
        expectedVersion,
        forceOverwrite: options?.forceOverwrite,
      });
      if (commitMeta) {
        stampCommittedSourceMeta(id, commitMeta);
      }
      return { ok: true, version: commitMeta?.version };
    } catch (err) {
      if (isCmsVersionConflictError(err)) {
        const serverSrc = err.conflict.serverRecord as RawSource;
        setSources((prev) => {
          const reverted = prev.map((src) => (src.id === id ? serverSrc : src));
          sourcesRef.current = reverted;
          return reverted;
        });
        return { ok: false, isConflict: true, error: err.message };
      }
      console.warn('Firestore updateSource error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'บันทึกต้นฉบับขึ้น Cloud ไม่สำเร็จ';
      return { ok: false, error: message };
    }
  };

  // Batch Create Multiple 1:N Sources + Split Footages at once (for Google Drive 1:N Importer)
  const batchCreateSourcesWithSplitFootage = (
    groups: Array<{
      sourcePayload: {
        title: string;
        originalUrl: string;
        platform: SourcePlatform;
        channelOrCreator: string;
        totalDuration?: string;
        tags: string[];
        driveFolderUrl?: string;
        notes: string;
      };
      clips: SplitClipDraft[];
    }>
  ): { createdSources: RawSource[]; createdFootage: Footage[] } => {
    if (!groups || groups.length === 0) {
      return { createdSources: [], createdFootage: [] };
    }

    const accumulatedSourceIds = sourcesRef.current.map((s) => s.id);
    const accumulatedFootageIds = footageRef.current.map((f) => f.id);
    const allNewSources: RawSource[] = [];
    const allNewFootage: Footage[] = [];

    for (const grp of groups) {
      const { sourcePayload, clips } = grp;
      const nextSourceId = generateNextId('SRC', accumulatedSourceIds);
      accumulatedSourceIds.push(nextSourceId);

      const groupFootage: Footage[] = [];
      for (const clip of clips) {
        if (!clip.title.trim()) continue;
        const nextFtId = generateNextId('FT', accumulatedFootageIds);
        accumulatedFootageIds.push(nextFtId);

        const mergedTags = normalizeFootageTags([...sourcePayload.tags, ...clip.tags]);
        const ftItem: Footage = {
          id: nextFtId,
          title: clip.title.trim(),
          ingestionFlow: 'SPLIT_1_TO_N',
          sourceId: nextSourceId,
          originalUrl: sourcePayload.originalUrl.trim(),
          timestampRange: clip.timestampRange.trim() || '00:00 - 00:35',
          durationSec: 35,
          tags: mergedTags,
          driveFileUrl: clip.driveFileUrl?.trim() || '',
          standardFileName: generateStandardFileName(nextFtId, clip.title),
          punchlineNote: isAutoImportPlaceholderNote(clip.mascotNotes)
            ? ''
            : clip.mascotNotes.trim(),
          mascotNotes: clip.mascotNotes.trim(),
          createdAt: getReferenceTodayDate(),
          ...buildCreatorFields(currentActor),
        };
        groupFootage.push(ftItem);
        allNewFootage.push(ftItem);
      }

      const newSource: RawSource = {
        id: nextSourceId,
        title: sourcePayload.title.trim(),
        originalUrl: sourcePayload.originalUrl.trim(),
        platform: sourcePayload.platform,
        channelOrCreator: sourcePayload.channelOrCreator.trim() || 'ไม่ระบุช่องต้นทาง',
        totalDuration: sourcePayload.totalDuration?.trim() || '01:00:00',
        tags: sourcePayload.tags,
        driveFolderUrl: sourcePayload.driveFolderUrl?.trim() || '',
        notes: sourcePayload.notes.trim(),
        createdAt: getReferenceTodayDate(),
        splitFootageIds: groupFootage.map((f) => f.id),
      };
      allNewSources.push(newSource);
    }

    if (allNewSources.length > 0) {
      const nextSources = [...allNewSources, ...sourcesRef.current];
      sourcesRef.current = nextSources;
      setSources(nextSources);
      firestoreService
        .batchSaveSources(allNewSources)
        .catch((err) => console.warn('Firestore batch 1:N sources save error:', err));
    }
    if (allNewFootage.length > 0) {
      const nextFootageList = [...allNewFootage, ...footageRef.current];
      footageRef.current = nextFootageList;
      setFootage(nextFootageList);
      firestoreService
        .batchSaveFootages(allNewFootage)
        .catch((err) => console.warn('Firestore batch 1:N footage save error:', err));

      void recordFootageTransactions(
        allNewFootage.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'CREATE',
          sourceFlow: 'SPLIT_1_TO_N',
          summary: `นำเข้าคลิปแตกย่อยแบบชุดจาก ${ft.sourceId || 'ต้นฉบับ'}`,
          changes: { sourceId: ft.sourceId, tags: ft.tags, batchSize: allNewFootage.length },
        })),
        currentActor
      );
    }

    return { createdSources: allNewSources, createdFootage: allNewFootage };
  };

  return {
    createSourceWithSplitFootage,
    appendSplitFootageToSource,
    updateSource,
    batchCreateSourcesWithSplitFootage,
  };
}
