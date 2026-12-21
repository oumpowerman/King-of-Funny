import { useMemo } from 'react';
import { ComputedFootage } from '../../../types/footage.types';

interface UseVaultBatchSelectionParams {
  visibleListForRange: ComputedFootage[];
  paginatedFootage: ComputedFootage[];
  untaggedFootages: ComputedFootage[];
  selectedFootageIdsForBatch: string[];
  setSelectedFootageIdsForBatch: React.Dispatch<React.SetStateAction<string[]>>;
  activeDragFootageIds: string[];
  setActiveDragFootageIds: React.Dispatch<React.SetStateAction<string[]>>;
  lastSelectedFootageId: string | null;
  setLastSelectedFootageId: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useVaultBatchSelection({
  visibleListForRange,
  paginatedFootage,
  untaggedFootages,
  selectedFootageIdsForBatch,
  setSelectedFootageIdsForBatch,
  activeDragFootageIds,
  setActiveDragFootageIds,
  lastSelectedFootageId,
  setLastSelectedFootageId,
}: UseVaultBatchSelectionParams) {
  const isDraggingClips = activeDragFootageIds.length > 0;

  const handleStartDragFootage = (footageId: string): string[] => {
    const batchIds = selectedFootageIdsForBatch.includes(footageId)
      ? selectedFootageIdsForBatch
      : [footageId];
    setActiveDragFootageIds(batchIds);
    return batchIds;
  };

  const handleEndDragFootage = () => {
    setActiveDragFootageIds([]);
  };

  const handleSelectWithRange = (footageId: string, shiftKey = false) => {
    if (shiftKey && lastSelectedFootageId && lastSelectedFootageId !== footageId) {
      const startIndex = visibleListForRange.findIndex(
        (ft) => ft.id === lastSelectedFootageId
      );
      const endIndex = visibleListForRange.findIndex((ft) => ft.id === footageId);

      if (startIndex !== -1 && endIndex !== -1) {
        const minIdx = Math.min(startIndex, endIndex);
        const maxIdx = Math.max(startIndex, endIndex);
        const rangeIds = visibleListForRange
          .slice(minIdx, maxIdx + 1)
          .map((ft) => ft.id);

        setSelectedFootageIdsForBatch((prev) =>
          Array.from(new Set([...prev, ...rangeIds]))
        );
        setLastSelectedFootageId(footageId);
        return;
      }
    }

    setSelectedFootageIdsForBatch((prev) =>
      prev.includes(footageId)
        ? prev.filter((id) => id !== footageId)
        : [...prev, footageId]
    );
    setLastSelectedFootageId(footageId);
  };

  const isAllPaginatedSelected = useMemo(() => {
    return (
      paginatedFootage.length > 0 &&
      paginatedFootage.every((ft) => selectedFootageIdsForBatch.includes(ft.id))
    );
  }, [paginatedFootage, selectedFootageIdsForBatch]);

  const handleToggleSelectAllInPage = () => {
    if (paginatedFootage.length === 0) return;
    const pageIds = paginatedFootage.map((f) => f.id);
    if (isAllPaginatedSelected) {
      const pageIdSet = new Set(pageIds);
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      setSelectedFootageIdsForBatch((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const isAllStagingSelected = useMemo(() => {
    return (
      untaggedFootages.length > 0 &&
      untaggedFootages.every((ft) => selectedFootageIdsForBatch.includes(ft.id))
    );
  }, [untaggedFootages, selectedFootageIdsForBatch]);

  const handleSelectAllInStaging = () => {
    if (untaggedFootages.length === 0) return;
    const stagingIds = untaggedFootages.map((f) => f.id);
    if (isAllStagingSelected) {
      const stagingSet = new Set(stagingIds);
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !stagingSet.has(id)));
    } else {
      setSelectedFootageIdsForBatch((prev) =>
        Array.from(new Set([...prev, ...stagingIds]))
      );
    }
  };

  const handleClearBatchSelection = () => {
    setSelectedFootageIdsForBatch([]);
    setLastSelectedFootageId(null);
  };

  return {
    isDraggingClips,
    isAllPaginatedSelected,
    isAllStagingSelected,
    handleStartDragFootage,
    handleEndDragFootage,
    handleSelectWithRange,
    handleToggleSelectAllInPage,
    handleSelectAllInStaging,
    handleClearBatchSelection,
  };
}
