import React, { useEffect, useRef, useState } from 'react';
import { BatchChunkProgress, firestoreService } from '../../firebase/firestoreService';
import { isStagingTagId, normalizeFootageTags, STAGING_TAG_ID } from '../../services/seedData';
import { Footage } from '../../types/footage.types';
import { RawSource } from '../../types/source.types';
import { CategoryTag } from '../../types/tag.types';
import { getReferenceTodayDate } from '../../utils/cooldownCalculator';
import {
  cleanFootageTitle,
  generateNextId,
  generateStandardFileName,
} from '../../utils/fileNameGenerator';
import {
  BatchDeleteFootageResult,
  QuickSortUndoRecord,
} from './cms.types';
import {
  isCmsVersionConflictError,
  VersionGuardSaveOptions,
} from '../../types/concurrency.types';
import { useCMSSourceActions } from './useCMSSourceActions';
import { FootageActorSnapshot } from '../../types/transaction.types';
import { recordFootageTransactions } from '../../services/footageTransactionService';
import {
  buildCreatorFields,
  buildFootageUpdateTransaction,
  formatTagNameList,
} from './footageTransactionHelpers';
import {
  buildCleanedFootageTitlesBatch,
  buildClearedSystemPunchlinesBatch,
} from './footageCleanupHelpers';
import { isAutoImportPlaceholderNote } from '../../components/footage/vault/vaultPunchlineFilter';

interface UseCMSFootageActionsParams {
  footage: Footage[];
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  sources: RawSource[];
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
  tagMap: Record<string, CategoryTag>;
  currentActor: FootageActorSnapshot | null;
  setSelectedFootageIdsForBatch: React.Dispatch<React.SetStateAction<string[]>>;
  setActiveDragFootageIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export function useCMSFootageActions({
  footage,
  setFootage,
  sources,
  setSources,
  tagMap,
  currentActor,
  setSelectedFootageIdsForBatch,
  setActiveDragFootageIds,
}: UseCMSFootageActionsParams) {
  const [lastQuickSortUndoRecord, setLastQuickSortUndoRecord] =
    useState<QuickSortUndoRecord | null>(null);

  // Keep synchronous refs so multi-step async workflows (e.g. Sheet Sync creating missing footages then updating tags)
  // always read the latest list without waiting for a React re-render.
  const footageRef = useRef<Footage[]>(footage);
  useEffect(() => {
    footageRef.current = footage;
  }, [footage]);

  const sourcesRef = useRef<RawSource[]>(sources);
  useEffect(() => {
    sourcesRef.current = sources;
  }, [sources]);

  // Flow A: 1-to-1 Direct Footage
  const addDirectFootage = (payload: {
    title: string;
    originalUrl: string;
    tags: string[];
    driveFileUrl: string;
    thumbnailUrl?: string;
    punchlineNote?: string;
    mascotNotes: string;
    durationSec?: number;
  }): Footage => {
    const nextId = generateNextId('FT', footageRef.current.map((f) => f.id));
    const cleanedTitle = cleanFootageTitle(payload.title);
    const rawPunchline = (payload.punchlineNote || '').trim();
    const cleanedPunchline = isAutoImportPlaceholderNote(rawPunchline) ? '' : rawPunchline;
    const standardFileName = generateStandardFileName(nextId, cleanedTitle);
    const newFootage: Footage = {
      id: nextId,
      title: cleanedTitle,
      ingestionFlow: 'DIRECT_1_TO_1',
      sourceId: null,
      originalUrl: payload.originalUrl.trim(),
      timestampRange: null,
      durationSec: payload.durationSec || 25,
      tags: normalizeFootageTags(payload.tags),
      driveFileUrl: payload.driveFileUrl.trim(),
      ...(payload.thumbnailUrl ? { thumbnailUrl: payload.thumbnailUrl.trim() } : {}),
      punchlineNote: cleanedPunchline,
      standardFileName,
      mascotNotes: payload.mascotNotes.trim(),
      createdAt: getReferenceTodayDate(),
      ...buildCreatorFields(currentActor),
    };
    const nextFootageList = [newFootage, ...footageRef.current];
    footageRef.current = nextFootageList;
    setFootage(nextFootageList);
    firestoreService
      .saveFootage(newFootage)
      .catch((err) => console.warn('Firestore addDirectFootage error:', err));
    void recordFootageTransactions(
      [
        {
          footageId: newFootage.id,
          footageTitle: newFootage.title,
          actionType: 'CREATE',
          sourceFlow: 'DIRECT_1_TO_1',
          summary: `เพิ่มฟุตใหม่ (1:1) · ${formatTagNameList(newFootage.tags, tagMap)}`,
          changes: { tags: newFootage.tags },
        },
      ],
      currentActor
    );
    return newFootage;
  };

  // Flow B: 1-to-Many Source Actions (delegated to modular hook)
  const sourceActions = useCMSSourceActions({
    footageRef,
    setFootage,
    sourcesRef,
    setSources,
    currentActor,
  });

  const updateFootage = async (
    id: string,
    updates: Partial<Footage>,
    options?: VersionGuardSaveOptions
  ): Promise<{ ok: boolean; isConflict?: boolean; version?: number; error?: string }> => {
    const target = footageRef.current.find((ft) => ft.id === id);
    if (!target) {
      return { ok: false, error: 'ไม่พบข้อมูลฟุตเทจที่ต้องการบันทึก' };
    }

    const nextTitle = updates.title !== undefined ? updates.title : target.title;
    const nextTags =
      updates.tags !== undefined ? normalizeFootageTags(updates.tags) : target.tags;
    const updatedFt: Footage = {
      ...target,
      ...updates,
      tags: nextTags,
      standardFileName: generateStandardFileName(target.id, nextTitle),
      // Preserve immutable original creator attribution
      createdByUserId: target.createdByUserId,
      createdByName: target.createdByName,
      createdByEmail: target.createdByEmail,
      createdByAvatarUrl: target.createdByAvatarUrl,
    };

    const expectedVersion =
      options?.expectedVersion !== undefined
        ? options.expectedVersion
        : typeof target.version === 'number'
        ? target.version
        : null;

    const nextFootageList = footageRef.current.map((ft) => (ft.id === id ? updatedFt : ft));
    footageRef.current = nextFootageList;
    setFootage(nextFootageList);

    try {
      const commitMeta = await firestoreService.saveFootage(updatedFt, {
        expectedVersion,
        forceOverwrite: options?.forceOverwrite,
      });
      if (commitMeta) {
        setFootage((prev) => {
          const stamped = prev.map((ft) =>
            ft.id === id
              ? {
                  ...ft,
                  version: commitMeta.version,
                  updatedAt: commitMeta.updatedAt,
                  updatedByName: commitMeta.updatedByName ?? ft.updatedByName,
                  updatedByEmail: commitMeta.updatedByEmail ?? ft.updatedByEmail,
                }
              : ft
          );
          footageRef.current = stamped;
          return stamped;
        });
      }
      const txEntry = buildFootageUpdateTransaction(target, updatedFt, tagMap);
      if (txEntry) {
        void recordFootageTransactions([txEntry], currentActor);
      }
      return { ok: true, version: commitMeta?.version };
    } catch (err) {
      if (isCmsVersionConflictError(err)) {
        const serverFt = err.conflict.serverRecord as Footage;
        setFootage((prev) => {
          const reverted = prev.map((ft) => (ft.id === id ? serverFt : ft));
          footageRef.current = reverted;
          return reverted;
        });
        return { ok: false, isConflict: true, error: err.message };
      }
      console.warn('Firestore updateFootage error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'บันทึกขึ้น Cloud ไม่สำเร็จ';
      return { ok: false, error: message };
    }
  };

  const deleteFootage = (id: string) => {
    const deletedTarget = footageRef.current.find((ft) => ft.id === id);
    const nextFootageList = footageRef.current.filter((ft) => ft.id !== id);
    footageRef.current = nextFootageList;
    setFootage(nextFootageList);
    firestoreService
      .deleteFootage(id)
      .catch((err) => console.warn('Firestore deleteFootage error:', err));
    if (deletedTarget) {
      void recordFootageTransactions(
        [
          {
            footageId: deletedTarget.id,
            footageTitle: deletedTarget.title,
            actionType: 'DELETE',
            sourceFlow: 'SINGLE_DELETE',
            summary: `ลบฟุตออกจากคลัง`,
            changes: {
              createdByName: deletedTarget.createdByName || null,
              tags: deletedTarget.tags,
            },
          },
        ],
        currentActor
      );
    }

    const affectedSources = sourcesRef.current.filter((src) =>
      src.splitFootageIds.includes(id)
    );
    if (affectedSources.length > 0) {
      const updatedSources = affectedSources.map((src) => ({
        ...src,
        splitFootageIds: src.splitFootageIds.filter((fid) => fid !== id),
      }));
      const nextSources = sourcesRef.current.map((src) => {
        const found = updatedSources.find((u) => u.id === src.id);
        return found || src;
      });
      sourcesRef.current = nextSources;
      setSources(nextSources);
      firestoreService
        .batchSaveSources(updatedSources)
        .catch((err) => console.warn('Firestore update source on deleteFootage error:', err));
    }
  };

  // Flow C: Batch Direct Footage Ingestion (300–5,000+ items from Google Drive / Sheet / Batch Paste)
  // Awaits all 400-item Firestore chunks before resolving so 100% of items commit to Cloud.
  const batchAddDirectFootage = async (
    items: Array<{
      title: string;
      driveFileUrl?: string;
      originalUrl?: string;
      thumbnailUrl?: string;
      rankTitle?: string;
      punchlineNote?: string;
      mascotNotes?: string;
      tags?: string[];
      durationSec?: number;
    }>,
    idPrefix: 'CLP' | 'FT' = 'CLP',
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<Footage[]> => {
    if (!items || items.length === 0) return [];
    const currentFootageIds = footageRef.current.map((f) => f.id);
    const newItems: Footage[] = [];
    const accumulatedIds = [...currentFootageIds];

    for (const item of items) {
      const cleanedTitle = cleanFootageTitle(item.title);
      if (!cleanedTitle) continue;
      const nextId = generateNextId(idPrefix, accumulatedIds);
      accumulatedIds.push(nextId);
      const standardFileName = generateStandardFileName(nextId, cleanedTitle);
      const rawPunch = (item.punchlineNote || '').trim();
      const safePunchline = isAutoImportPlaceholderNote(rawPunch) ? '' : rawPunch;
      const cleanRank = (item.rankTitle || '').trim();
      const newFootage: Footage = {
        id: nextId,
        title: cleanedTitle,
        ingestionFlow: 'DIRECT_1_TO_1',
        sourceId: null,
        originalUrl: (item.originalUrl || item.driveFileUrl || '').trim(),
        timestampRange: null,
        durationSec: item.durationSec || 25,
        tags: normalizeFootageTags(
          item.tags && item.tags.length > 0 ? item.tags : [STAGING_TAG_ID]
        ),
        driveFileUrl: (item.driveFileUrl || '').trim(),
        ...(item.thumbnailUrl ? { thumbnailUrl: item.thumbnailUrl.trim() } : {}),
        ...(cleanRank ? { rankTitle: cleanRank } : {}),
        punchlineNote: safePunchline,
        standardFileName,
        mascotNotes: (item.mascotNotes || '').trim(),
        createdAt: getReferenceTodayDate(),
        ...buildCreatorFields(currentActor),
      };
      newItems.push(newFootage);
    }

    if (newItems.length > 0) {
      const nextFootageList = [...newItems, ...footageRef.current];
      footageRef.current = nextFootageList;
      setFootage(nextFootageList);

      try {
        await firestoreService.batchSaveFootages(newItems, onChunkProgress);
      } catch (err) {
        console.warn('Firestore batchSaveFootages error:', err);
      }

      void recordFootageTransactions(
        newItems.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'CREATE',
          sourceFlow: 'BATCH_IMPORT',
          summary: `นำเข้าฟุตแบบชุด (${newItems.length} คลิป) · ${formatTagNameList(ft.tags, tagMap)}`,
          changes: { tags: ft.tags, batchSize: newItems.length },
        })),
        currentActor
      );
    }

    return newItems;
  };

  // Batch Categorization: Assign or append tags to multiple footages at once
  const batchUpdateFootageTags = async (
    footageIds: string[],
    newTags: string[],
    mode: 'REPLACE' | 'APPEND' = 'REPLACE',
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<void> => {
    if (!footageIds.length) return;
    const targetSet = new Set(footageIds);
    const updatedFootages: Footage[] = [];

    const nextList = footageRef.current.map((ft) => {
      if (!targetSet.has(ft.id)) return ft;
      let mergedTags: string[];
      if (mode === 'REPLACE') {
        mergedTags = normalizeFootageTags(newTags);
      } else {
        const existingReal = ft.tags.filter((t) => !isStagingTagId(t));
        mergedTags = normalizeFootageTags([...existingReal, ...newTags]);
      }
      const updatedFt: Footage = {
        ...ft,
        tags: mergedTags,
      };
      updatedFootages.push(updatedFt);
      return updatedFt;
    });

    footageRef.current = nextList;
    setFootage(nextList);

    if (updatedFootages.length > 0) {
      try {
        await firestoreService.batchSaveFootages(updatedFootages, onChunkProgress);
      } catch (err) {
        console.warn('Firestore batch update tags error:', err);
      }

      const targetLabel = formatTagNameList(newTags, tagMap);
      void recordFootageTransactions(
        updatedFootages.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'TAG_MOVE',
          sourceFlow: 'BATCH_TAG',
          summary:
            mode === 'REPLACE'
              ? `เปลี่ยนหมวดหมู่แบบชุดเป็น ${targetLabel}`
              : `เพิ่มหมวดหมู่แบบชุด ${targetLabel}`,
          changes: { mode, tags: ft.tags },
        })),
        currentActor
      );
    }
  };

  // Batch Delete: Remove multiple footages at once and await all chunks
  const batchDeleteFootage = async (
    footageIds: string[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<BatchDeleteFootageResult> => {
    if (!footageIds.length) {
      return { deletedCount: 0, cloudSynced: true };
    }
    const targetSet = new Set(footageIds);
    const deletedSnapshots = footageRef.current.filter((ft) => targetSet.has(ft.id));
    const nextFootageList = footageRef.current.filter((ft) => !targetSet.has(ft.id));
    footageRef.current = nextFootageList;
    setFootage(nextFootageList);

    const modifiedSources: RawSource[] = [];
    const nextSources = sourcesRef.current.map((src) => {
      const hasDeletedChild = src.splitFootageIds.some((fid) => targetSet.has(fid));
      if (!hasDeletedChild) return src;
      const updatedSrc: RawSource = {
        ...src,
        splitFootageIds: src.splitFootageIds.filter((fid) => !targetSet.has(fid)),
      };
      modifiedSources.push(updatedSrc);
      return updatedSrc;
    });

    sourcesRef.current = nextSources;
    setSources(nextSources);

    try {
      await firestoreService.withBatchWriteLock(async () => {
        await firestoreService.batchDeleteFootages(footageIds, onChunkProgress);
        if (modifiedSources.length > 0) {
          await firestoreService.batchSaveSources(modifiedSources);
        }
      });
      if (deletedSnapshots.length > 0) {
        void recordFootageTransactions(
          deletedSnapshots.map((ft) => ({
            footageId: ft.id,
            footageTitle: ft.title,
            actionType: 'DELETE',
            sourceFlow: 'BATCH_DELETE',
            summary: `ลบฟุตแบบชุด (${deletedSnapshots.length} คลิป)`,
            changes: {
              createdByName: ft.createdByName || null,
              batchSize: deletedSnapshots.length,
            },
          })),
          currentActor
        );
      }
      return {
        deletedCount: footageIds.length,
        cloudSynced: true,
      };
    } catch (err) {
      console.warn('Firestore batch delete error:', err);
      const rawMessage = err instanceof Error ? err.message : String(err || '');
      const isQuotaError =
        rawMessage.toLowerCase().includes('resource-exhausted') ||
        rawMessage.toLowerCase().includes('quota');
      const friendlyError = isQuotaError
        ? 'โควตาการใช้งาน Firestore รายวันเต็มชั่วคราว ระบบจึงลบออกจากเครื่องนี้แล้ว แต่ยังไม่สามารถอัปเดตลบขึ้น Cloud ได้ในขณะนี้'
        : rawMessage
        ? `ไม่สามารถส่งคำสั่งลบบน Cloud ได้ (${rawMessage})`
        : 'ไม่สามารถเชื่อมต่อ Cloud เพื่อยืนยันการลบได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง';
      return {
        deletedCount: footageIds.length,
        cloudSynced: false,
        cloudError: friendlyError,
      };
    }
  };

  // Quick-Sort Assign Category (REPLACE mode + Auto-exit Staging + Snapshot for 1-Click Undo)
  const quickAssignCategoryToFootage = (footageIds: string[], targetTagId: string) => {
    if (!footageIds.length) return;
    const targetTag = tagMap[targetTagId];
    if (!targetTag || isStagingTagId(targetTagId)) return;

    const assignedTags = targetTag.parentId
      ? normalizeFootageTags([targetTag.parentId, targetTag.id])
      : normalizeFootageTags([targetTag.id]);

    const targetSet = new Set(footageIds);
    const previousTagsByFootageId: Record<string, string[]> = {};
    const updatedFootages: Footage[] = [];

    footageRef.current.forEach((ft) => {
      if (targetSet.has(ft.id)) {
        previousTagsByFootageId[ft.id] = [...ft.tags];
      }
    });

    const movedCount = Object.keys(previousTagsByFootageId).length;
    if (movedCount === 0) return;

    const nextList = footageRef.current.map((ft) => {
      if (!targetSet.has(ft.id)) return ft;
      const updatedFt: Footage = {
        ...ft,
        tags: assignedTags,
      };
      updatedFootages.push(updatedFt);
      return updatedFt;
    });

    footageRef.current = nextList;
    setFootage(nextList);

    const parentTag = targetTag.parentId ? tagMap[targetTag.parentId] : null;
    const displayTagName = parentTag
      ? `#${parentTag.name} ➔ ${targetTag.name}`
      : `#${targetTag.name}`;

    if (updatedFootages.length > 0) {
      firestoreService
        .batchSaveFootages(updatedFootages)
        .catch((err) => console.warn('Firestore quickAssignCategoryToFootage error:', err));

      void recordFootageTransactions(
        updatedFootages.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'TAG_MOVE',
          sourceFlow: 'QUICK_SORT',
          summary: `จัดหมวดด่วนไปที่ ${displayTagName}`,
          changes: {
            fromTags: previousTagsByFootageId[ft.id] || [],
            toTags: assignedTags,
            targetTagName: displayTagName,
          },
        })),
        currentActor
      );
    }

    setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !targetSet.has(id)));
    setActiveDragFootageIds([]);

    setLastQuickSortUndoRecord({
      id: `UNDO-${Date.now()}`,
      targetTagId,
      targetTagName: displayTagName,
      movedCount,
      previousTagsByFootageId,
      timestamp: Date.now(),
    });
  };

  // Undo the last Quick-Sort / Drag-and-Drop category assignment
  const undoLastQuickSort = () => {
    if (!lastQuickSortUndoRecord) return;
    const { previousTagsByFootageId } = lastQuickSortUndoRecord;
    const targetIds = Object.keys(previousTagsByFootageId);
    if (targetIds.length === 0) {
      setLastQuickSortUndoRecord(null);
      return;
    }

    const restoredFootages: Footage[] = [];
    const nextList = footageRef.current.map((ft) => {
      const prevTags = previousTagsByFootageId[ft.id];
      if (!prevTags) return ft;
      const restoredFt: Footage = {
        ...ft,
        tags: normalizeFootageTags(prevTags),
      };
      restoredFootages.push(restoredFt);
      return restoredFt;
    });

    footageRef.current = nextList;
    setFootage(nextList);

    if (restoredFootages.length > 0) {
      firestoreService
        .batchSaveFootages(restoredFootages)
        .catch((err) => console.warn('Firestore undoLastQuickSort error:', err));

      void recordFootageTransactions(
        restoredFootages.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'TAG_MOVE',
          sourceFlow: 'UNDO_QUICK_SORT',
          summary: `ย้อนกลับการจัดหมวดหมู่ (${formatTagNameList(ft.tags, tagMap)})`,
          changes: { toTags: ft.tags },
        })),
        currentActor
      );
    }

    setSelectedFootageIdsForBatch(targetIds);
    setLastQuickSortUndoRecord(null);
  };

  const dismissQuickSortUndoRecord = () => {
    setLastQuickSortUndoRecord(null);
  };

  // Batch Sync Individual Footage Tags & Mascot Notes Map in a single atomic state + Firestore batch
  const batchSyncFootageTagsByMap = async (
    tagsByFootageId: Record<string, string[]>,
    mode: 'REPLACE' | 'APPEND' = 'APPEND',
    onChunkProgress?: (progress: BatchChunkProgress) => void,
    mascotNotesByFootageId?: Record<string, string>
  ): Promise<void> => {
    const targetIds = new Set([
      ...Object.keys(tagsByFootageId),
      ...Object.keys(mascotNotesByFootageId || {}),
    ]);
    if (targetIds.size === 0) return;

    const updatedFootages: Footage[] = [];
    const nextList = footageRef.current.map((ft) => {
      if (!targetIds.has(ft.id)) return ft;

      const incomingTags = tagsByFootageId[ft.id];
      let mergedTags = ft.tags;
      if (incomingTags) {
        if (mode === 'REPLACE') {
          mergedTags = normalizeFootageTags(incomingTags);
        } else {
          const existingReal = ft.tags.filter((t) => !isStagingTagId(t));
          mergedTags = normalizeFootageTags([...existingReal, ...incomingTags]);
        }
      }

      const incomingNote = mascotNotesByFootageId?.[ft.id];
      const nextMascotNotes =
        incomingNote !== undefined && incomingNote.trim().length > 0
          ? incomingNote.trim()
          : ft.mascotNotes;

      const updatedFt: Footage = {
        ...ft,
        tags: mergedTags,
        mascotNotes: nextMascotNotes,
      };
      updatedFootages.push(updatedFt);
      return updatedFt;
    });

    footageRef.current = nextList;
    setFootage(nextList);

    if (updatedFootages.length > 0) {
      try {
        await firestoreService.batchSaveFootages(updatedFootages, onChunkProgress);
      } catch (err) {
        console.warn('Firestore batchSyncFootageTagsByMap error:', err);
      }

      void recordFootageTransactions(
        updatedFootages.map((ft) => ({
          footageId: ft.id,
          footageTitle: ft.title,
          actionType: 'TAG_MOVE',
          sourceFlow: 'SHEET_TAG_SYNC',
          summary: `ซิงก์หมวดหมู่ (${formatTagNameList(ft.tags, tagMap)})`,
          changes: { tags: ft.tags },
        })),
        currentActor
      );
    }
  };

  // Batch Sync Footage createdAt dates (e.g. when aligning with real historical Episode publishDate)
  const batchSyncFootageCreatedAtByMap = async (
    createdAtByFootageId: Record<string, string>,
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<number> => {
    const targetIds = Object.keys(createdAtByFootageId);
    if (targetIds.length === 0) return 0;

    const updatedFootages: Footage[] = [];
    const nextList = footageRef.current.map((ft) => {
      const targetDate = createdAtByFootageId[ft.id];
      if (!targetDate || ft.createdAt === targetDate) return ft;

      const updatedFt: Footage = {
        ...ft,
        createdAt: targetDate,
      };
      updatedFootages.push(updatedFt);
      return updatedFt;
    });

    if (updatedFootages.length === 0) return 0;

    footageRef.current = nextList;
    setFootage(nextList);

    try {
      await firestoreService.batchSaveFootages(updatedFootages, onChunkProgress);
    } catch (err) {
      console.warn('Firestore batchSyncFootageCreatedAtByMap error:', err);
    }

    void recordFootageTransactions(
      updatedFootages.map((ft) => ({
        footageId: ft.id,
        footageTitle: ft.title,
        actionType: 'UPDATE',
        sourceFlow: 'DATE_SYNC',
        summary: `ปรับวันที่สร้างเป็น ${ft.createdAt}`,
        changes: { createdAt: ft.createdAt },
      })),
      currentActor
    );

    return updatedFootages.length;
  };

  const batchCleanExistingFootageTitles = async (
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<number> => {
    const { nextList, updatedFootages, transactions } =
      buildCleanedFootageTitlesBatch(footageRef.current);
    if (updatedFootages.length === 0) return 0;
    footageRef.current = nextList;
    setFootage(nextList);
    try {
      await firestoreService.batchSaveFootages(updatedFootages, onChunkProgress);
    } catch (err) {
      console.warn('Firestore batchCleanExistingFootageTitles error:', err);
    }
    void recordFootageTransactions(transactions, currentActor);
    return updatedFootages.length;
  };

  // Non-destructive batch clear of system-placeholder punchlines (sets punchlineNote: '' while preserving mascotNotes history)
  const batchClearSystemPunchlines = async (
    footageIds: string[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ): Promise<number> => {
    const { nextList, updatedFootages, transactions } =
      buildClearedSystemPunchlinesBatch(footageRef.current, footageIds);
    if (updatedFootages.length === 0) return 0;
    footageRef.current = nextList;
    setFootage(nextList);
    try {
      await firestoreService.batchSaveFootages(updatedFootages, onChunkProgress);
    } catch (err) {
      console.warn('Firestore batchClearSystemPunchlines error:', err);
    }
    void recordFootageTransactions(transactions, currentActor);
    return updatedFootages.length;
  };

  return {
    addDirectFootage,
    ...sourceActions,
    updateFootage,
    deleteFootage,
    batchAddDirectFootage,
    batchUpdateFootageTags,
    batchSyncFootageTagsByMap,
    batchSyncFootageCreatedAtByMap,
    batchCleanExistingFootageTitles,
    batchClearSystemPunchlines,
    batchDeleteFootage,
    lastQuickSortUndoRecord,
    quickAssignCategoryToFootage,
    undoLastQuickSort,
    dismissQuickSortUndoRecord,
  };
}
