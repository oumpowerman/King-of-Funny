import { useMemo } from 'react';
import type { ComputedFootage, Footage } from '../../../types/footage.types';
import { extractDefaultRankFields } from '../../../utils/episodeScriptGenerator';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import {
  DateHierarchyFilterState,
  matchesDateHierarchyFilter,
} from '../../../utils/thaiDateHierarchy';

interface UseQuickDriveQueueFilteringParams {
  computedFootage: ComputedFootage[];
  sessionTargetIds: string[];
  scopeFilter: 'SOCIAL_ONLY' | 'ALL_MISSING';
  searchQuery: string;
  dateHierarchyFilter: DateHierarchyFilterState;
  getFieldValue: <K extends keyof Footage>(
    id: string,
    field: K,
    fallback: Footage[K]
  ) => Footage[K];
}

export function useQuickDriveQueueFiltering({
  computedFootage,
  sessionTargetIds,
  scopeFilter,
  searchQuery,
  dateHierarchyFilter,
  getFieldValue,
}: UseQuickDriveQueueFilteringParams) {
  const queueFootages = useMemo(() => {
    const sessionSet = new Set(sessionTargetIds);
    return computedFootage.filter(
      (ft) => sessionSet.has(ft.id) || !hasRealDriveLink(ft.driveFileUrl)
    );
  }, [computedFootage, sessionTargetIds]);

  const socialOnlyCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(ft.id, 'driveFileUrl', ft.driveFileUrl || '');
        return Boolean(ft.originalUrl?.trim()) && !hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const remainingMissingCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(ft.id, 'driveFileUrl', ft.driveFileUrl || '');
        return !hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const completedInSessionCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(ft.id, 'driveFileUrl', ft.driveFileUrl || '');
        return hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queueFootages.filter((ft) => {
      if (scopeFilter === 'SOCIAL_ONLY' && !ft.originalUrl?.trim()) return false;
      if (!matchesDateHierarchyFilter(ft, dateHierarchyFilter)) return false;
      if (!q) return true;
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      const basePunchline =
        typeof ft.punchlineNote === 'string'
          ? ft.punchlineNote
          : extractDefaultRankFields(ft).punchlineNote;
      const livePunchline = getFieldValue(ft.id, 'punchlineNote', basePunchline) ?? '';
      return (
        ft.id.toLowerCase().includes(q) ||
        liveTitle.toLowerCase().includes(q) ||
        livePunchline.toLowerCase().includes(q) ||
        (ft.originalUrl || '').toLowerCase().includes(q)
      );
    });
  }, [queueFootages, scopeFilter, dateHierarchyFilter, searchQuery, getFieldValue]);

  const eligibleSocialQueueItems = useMemo(
    () =>
      filteredItems.filter((ft) => {
        const liveDrive = getFieldValue(ft.id, 'driveFileUrl', ft.driveFileUrl || '');
        return Boolean(ft.originalUrl?.trim()) && !hasRealDriveLink(liveDrive);
      }),
    [filteredItems, getFieldValue]
  );

  return {
    queueFootages,
    socialOnlyCount,
    remainingMissingCount,
    completedInSessionCount,
    filteredItems,
    eligibleSocialQueueItems,
  };
}
