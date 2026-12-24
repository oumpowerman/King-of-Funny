import { isStagingTagId, normalizeFootageTags, STAGING_TAG_ID } from '../../services/seedData';
import { Footage } from '../../types/footage.types';
import { FootageActorSnapshot } from '../../types/transaction.types';
import { getReferenceTodayDate } from '../../utils/cooldownCalculator';
import {
  cleanFootageTitle,
  generateNextId,
  generateStandardFileName,
} from '../../utils/fileNameGenerator';
import { isAutoImportPlaceholderNote } from '../../components/footage/vault/vaultPunchlineFilter';
import { buildCreatorFields } from './footageTransactionHelpers';

export interface DirectFootageDraftPayload {
  title: string;
  originalUrl: string;
  tags: string[];
  driveFileUrl: string;
  thumbnailUrl?: string;
  punchlineNote?: string;
  mascotNotes: string;
  durationSec?: number;
}

export interface BatchDirectFootageDraftItem {
  title: string;
  driveFileUrl?: string;
  originalUrl?: string;
  thumbnailUrl?: string;
  rankTitle?: string;
  punchlineNote?: string;
  mascotNotes?: string;
  tags?: string[];
  durationSec?: number;
}

export interface FootageCreatorOverridePatch {
  version: number;
  updatedAt: string;
  updatedByName?: string | null;
  updatedByEmail?: string | null;
  createdByUserId?: string | null;
  createdByName: string;
  createdByEmail: string;
  createdByAvatarUrl?: string | null;
}

export function buildDirectFootageEntity(
  nextId: string,
  payload: DirectFootageDraftPayload,
  currentActor: FootageActorSnapshot | null
): Footage {
  const cleanedTitle = cleanFootageTitle(payload.title);
  const rawPunchline = (payload.punchlineNote || '').trim();
  const cleanedPunchline = isAutoImportPlaceholderNote(rawPunchline) ? '' : rawPunchline;

  return {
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
    standardFileName: generateStandardFileName(nextId, cleanedTitle),
    mascotNotes: payload.mascotNotes.trim(),
    createdAt: getReferenceTodayDate(),
    ...buildCreatorFields(currentActor),
  };
}

export function buildBatchDirectFootageEntities(
  prepared: Array<{ item: BatchDirectFootageDraftItem; cleanedTitle: string }>,
  idPrefix: 'CLP' | 'FT',
  allocatedFtIds: string[] | null,
  existingIds: string[],
  currentActor: FootageActorSnapshot | null
): Footage[] {
  const accumulatedIds = allocatedFtIds ? [] : [...existingIds];
  const createdAt = getReferenceTodayDate();
  const creatorFields = buildCreatorFields(currentActor);
  const newItems: Footage[] = [];

  for (let i = 0; i < prepared.length; i++) {
    const { item, cleanedTitle } = prepared[i];
    const nextId = allocatedFtIds
      ? allocatedFtIds[i]
      : generateNextId(idPrefix, accumulatedIds);
    if (!allocatedFtIds) accumulatedIds.push(nextId);

    const rawPunch = (item.punchlineNote || '').trim();
    const safePunchline = isAutoImportPlaceholderNote(rawPunch) ? '' : rawPunch;
    const cleanRank = (item.rankTitle || '').trim();
    const resolvedTags =
      item.tags && item.tags.length > 0 ? item.tags : [STAGING_TAG_ID];

    newItems.push({
      id: nextId,
      title: cleanedTitle,
      ingestionFlow: 'DIRECT_1_TO_1',
      sourceId: null,
      originalUrl: (item.originalUrl || item.driveFileUrl || '').trim(),
      timestampRange: null,
      durationSec: item.durationSec || 25,
      tags: normalizeFootageTags(resolvedTags),
      driveFileUrl: (item.driveFileUrl || '').trim(),
      ...(item.thumbnailUrl ? { thumbnailUrl: item.thumbnailUrl.trim() } : {}),
      ...(cleanRank ? { rankTitle: cleanRank } : {}),
      punchlineNote: safePunchline,
      standardFileName: generateStandardFileName(nextId, cleanedTitle),
      mascotNotes: (item.mascotNotes || '').trim(),
      createdAt,
      ...creatorFields,
    });
  }

  return newItems;
}

export function applyTagModeToFootageList(
  footageList: Footage[],
  targetSet: Set<string>,
  newTags: string[],
  mode: 'REPLACE' | 'APPEND'
): { nextList: Footage[]; updatedFootages: Footage[] } {
  const updatedFootages: Footage[] = [];
  const nextList = footageList.map((ft) => {
    if (!targetSet.has(ft.id)) return ft;
    const mergedTags =
      mode === 'REPLACE'
        ? normalizeFootageTags(newTags)
        : normalizeFootageTags([
            ...ft.tags.filter((t) => !isStagingTagId(t)),
            ...newTags,
          ]);
    const updatedFt: Footage = { ...ft, tags: mergedTags };
    updatedFootages.push(updatedFt);
    return updatedFt;
  });
  return { nextList, updatedFootages };
}

export function applyCreatorOverrideToList(
  footageList: Footage[],
  footageId: string,
  patch: FootageCreatorOverridePatch
): Footage[] {
  return footageList.map((ft) =>
    ft.id === footageId
      ? {
          ...ft,
          version: patch.version,
          updatedAt: patch.updatedAt,
          updatedByName: patch.updatedByName ?? ft.updatedByName,
          updatedByEmail: patch.updatedByEmail ?? ft.updatedByEmail,
          createdByUserId: patch.createdByUserId ?? undefined,
          createdByName: patch.createdByName,
          createdByEmail: patch.createdByEmail,
          createdByAvatarUrl: patch.createdByAvatarUrl ?? undefined,
        }
      : ft
  );
}
