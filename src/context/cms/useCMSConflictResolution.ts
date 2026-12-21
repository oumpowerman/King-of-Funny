import React, { useCallback, useEffect, useState } from 'react';
import { firestoreService } from '../../firebase/firestoreService';
import { cmsRepository } from '../../services/cmsRepository';
import {
  getConflictQueueSnapshot,
  removeConflictItem,
  subscribeConflictQueue,
} from '../../services/cmsConflictBus';
import {
  CmsConflictQueueItem,
  GuardedEntityKind,
  isCmsVersionConflictError,
} from '../../types/concurrency.types';
import type { Episode } from '../../types/episode.types';
import type { Footage } from '../../types/footage.types';
import type { RawSource } from '../../types/source.types';

interface UseCMSConflictResolutionParams {
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
}

export function useCMSConflictResolution({
  setFootage,
  setEpisodes,
  setSources,
}: UseCMSConflictResolutionParams) {
  const [conflictQueue, setConflictQueue] = useState<CmsConflictQueueItem[]>(() =>
    getConflictQueueSnapshot()
  );

  useEffect(() => {
    return subscribeConflictQueue(setConflictQueue);
  }, []);

  const applyRecordToLocalState = useCallback(
    (kind: GuardedEntityKind, record: Footage | Episode | RawSource) => {
      if (kind === 'footage') {
        const ft = record as Footage;
        setFootage((prev) => {
          const exists = prev.some((item) => item.id === ft.id);
          const next = exists
            ? prev.map((item) => (item.id === ft.id ? ft : item))
            : [ft, ...prev];
          cmsRepository.saveFootage(next);
          return next;
        });
      } else if (kind === 'episode') {
        const ep = record as Episode;
        setEpisodes((prev) => {
          const exists = prev.some((item) => item.id === ep.id);
          const next = exists
            ? prev.map((item) => (item.id === ep.id ? ep : item))
            : [ep, ...prev];
          cmsRepository.saveEpisodes(next);
          return next;
        });
      } else {
        const src = record as RawSource;
        setSources((prev) => {
          const exists = prev.some((item) => item.id === src.id);
          const next = exists
            ? prev.map((item) => (item.id === src.id ? src : item))
            : [src, ...prev];
          cmsRepository.saveSources(next);
          return next;
        });
      }
    },
    [setEpisodes, setFootage, setSources]
  );

  /**
   * Choice 1: Discard local conflicting draft and hydrate the latest Cloud record.
   */
  const resolveConflictLoadCloud = useCallback(
    async (conflict: CmsConflictQueueItem): Promise<void> => {
      applyRecordToLocalState(conflict.entityKind, conflict.serverRecord);
      removeConflictItem(conflict.entityKind, conflict.entityId);
    },
    [applyRecordToLocalState]
  );

  /**
   * Choice 2: Confirm overwrite with the user's draft against the latest Cloud version.
   * Uses `expectedVersion = conflict.serverVersion` so if a 3rd teammate commits yet another
   * newer version while this dialog is open, the database safely re-detects the new conflict.
   */
  const resolveConflictOverwriteWithMine = useCallback(
    async (
      conflict: CmsConflictQueueItem
    ): Promise<{ ok: boolean; reconflicted?: boolean; error?: string }> => {
      try {
        const saveOptions = {
          expectedVersion: conflict.serverVersion,
          forceOverwrite: false,
        };

        if (conflict.entityKind === 'footage') {
          const localFt = conflict.localRecord as Footage;
          const commitMeta = await firestoreService.saveFootage(localFt, saveOptions);
          const committed: Footage = {
            ...localFt,
            ...(commitMeta
              ? {
                  version: commitMeta.version,
                  updatedAt: commitMeta.updatedAt,
                  updatedByName: commitMeta.updatedByName ?? undefined,
                  updatedByEmail: commitMeta.updatedByEmail ?? undefined,
                }
              : {}),
          };
          applyRecordToLocalState('footage', committed);
        } else if (conflict.entityKind === 'episode') {
          const localEp = conflict.localRecord as Episode;
          const commitMeta = await firestoreService.saveEpisode(localEp, saveOptions);
          const committed: Episode = {
            ...localEp,
            ...(commitMeta
              ? {
                  version: commitMeta.version,
                  updatedAt: commitMeta.updatedAt,
                  updatedByName: commitMeta.updatedByName ?? undefined,
                  updatedByEmail: commitMeta.updatedByEmail ?? undefined,
                }
              : {}),
          };
          applyRecordToLocalState('episode', committed);
        } else {
          const localSrc = conflict.localRecord as RawSource;
          const commitMeta = await firestoreService.saveSource(localSrc, saveOptions);
          const committed: RawSource = {
            ...localSrc,
            ...(commitMeta
              ? {
                  version: commitMeta.version,
                  updatedAt: commitMeta.updatedAt,
                  updatedByName: commitMeta.updatedByName ?? undefined,
                  updatedByEmail: commitMeta.updatedByEmail ?? undefined,
                }
              : {}),
          };
          applyRecordToLocalState('source', committed);
        }

        removeConflictItem(conflict.entityKind, conflict.entityId);
        return { ok: true };
      } catch (err) {
        if (isCmsVersionConflictError(err)) {
          // A 3rd save happened while the dialog was open; cmsConflictBus already updated the queue item.
          return {
            ok: false,
            reconflicted: true,
            error: err.message,
          };
        }
        return {
          ok: false,
          error:
            err instanceof Error && err.message
              ? err.message
              : 'บันทึกทับไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
        };
      }
    },
    [applyRecordToLocalState]
  );

  const dismissConflict = useCallback(
    (entityKind: GuardedEntityKind, entityId: string) => {
      removeConflictItem(entityKind, entityId);
    },
    []
  );

  return {
    conflictQueue,
    resolveConflictLoadCloud,
    resolveConflictOverwriteWithMine,
    dismissConflict,
  };
}
