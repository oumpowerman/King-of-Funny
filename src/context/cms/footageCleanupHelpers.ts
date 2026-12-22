import { Footage } from '../../types/footage.types';
import { FootageTransactionInput } from '../../types/transaction.types';
import {
  cleanFootageTitle,
  generateStandardFileName,
} from '../../utils/fileNameGenerator';
import { hasSystemPlaceholderPunchlineToClear } from '../../components/footage/vault/vaultPunchlineFilter';

export interface FootageCleanupBatchResult {
  nextList: Footage[];
  updatedFootages: Footage[];
  transactions: FootageTransactionInput[];
}

export function buildCleanedFootageTitlesBatch(
  currentList: readonly Footage[]
): FootageCleanupBatchResult {
  const updatedFootages: Footage[] = [];
  const nextList = currentList.map((ft) => {
    const cleaned = cleanFootageTitle(ft.title);
    if (!cleaned || cleaned === ft.title.trim()) return ft;
    const updatedFt: Footage = {
      ...ft,
      title: cleaned,
      standardFileName: generateStandardFileName(ft.id, cleaned),
    };
    updatedFootages.push(updatedFt);
    return updatedFt;
  });

  const transactions: FootageTransactionInput[] = updatedFootages.map((ft) => ({
    footageId: ft.id,
    footageTitle: ft.title,
    actionType: 'UPDATE',
    sourceFlow: 'TITLE_CLEANUP',
    summary: 'ทำความสะอาดชื่อคลิปอัตโนมัติ',
    changes: { title: ft.title },
  }));

  return { nextList, updatedFootages, transactions };
}

export function buildClearedSystemPunchlinesBatch(
  currentList: readonly Footage[],
  footageIds: readonly string[]
): FootageCleanupBatchResult {
  if (!footageIds.length) {
    return { nextList: [...currentList], updatedFootages: [], transactions: [] };
  }
  const targetSet = new Set(footageIds);
  const updatedFootages: Footage[] = [];
  const nextList = currentList.map((ft) => {
    if (!targetSet.has(ft.id) || !hasSystemPlaceholderPunchlineToClear(ft)) {
      return ft;
    }
    const updatedFt: Footage = { ...ft, punchlineNote: '' };
    updatedFootages.push(updatedFt);
    return updatedFt;
  });

  const transactions: FootageTransactionInput[] = updatedFootages.map((ft) => ({
    footageId: ft.id,
    footageTitle: ft.title,
    actionType: 'UPDATE',
    sourceFlow: 'PUNCHLINE_CLEANUP',
    summary: 'ล้างคำสร้อยระบบ (คงหมายเหตุเดิมไว้ดูประวัติ)',
    changes: { punchlineNote: '' },
  }));

  return { nextList, updatedFootages, transactions };
}
