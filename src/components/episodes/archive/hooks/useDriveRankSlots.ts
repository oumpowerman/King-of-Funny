import { useCallback, useMemo, useState } from 'react';
import type { ComputedFootage } from '../../../../types/footage.types';
import {
  buildAutoRankedSlotsFromCandidates,
  buildRankSlotDraftFromCandidate,
  buildRankSlotDraftFromVaultFootage,
  createEmptyDriveRankSlots,
  createEmptyRankSlotDraft,
  DriveCandidateClip,
  DriveRankSlotDraft,
  isRankSlotFilled,
  RANK_DISPLAY_ORDER_5_TO_1,
  sortVaultFootagesForPicker,
} from '../../../../utils/driveEpisodeImporterHelpers';
import { extractDefaultRankFields } from '../../../../utils/episodeScriptGenerator';
import type { RankNumber } from '../../builder/builder.types';

export type DriveCandidateFilterMode = 'ALL' | 'NEW_ONLY' | 'EXISTING_ONLY';
export type DrivePickerSourceTab = 'DRIVE_FOLDER' | 'SYSTEM_VAULT';
export type VaultReadinessFilterMode = 'ALL' | 'READY' | 'UNUSED';

interface UseDriveRankSlotsParams {
  candidates: DriveCandidateClip[];
  computedFootage: ComputedFootage[];
}

export function useDriveRankSlots({
  candidates,
  computedFootage,
}: UseDriveRankSlotsParams) {
  const [pickerTab, setPickerTab] =
    useState<DrivePickerSourceTab>('DRIVE_FOLDER');
  const [targetingSlotRank, setTargetingSlotRank] =
    useState<RankNumber | null>(null);

  // Drive folder picker filters
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateFilter, setCandidateFilter] =
    useState<DriveCandidateFilterMode>('ALL');

  // System vault picker filters
  const [vaultSearch, setVaultSearch] = useState('');
  const [vaultTagFilter, setVaultTagFilter] = useState<string>('ALL');
  const [vaultReadinessFilter, setVaultReadinessFilter] =
    useState<VaultReadinessFilterMode>('ALL');

  const [rankSlots, setRankSlots] = useState<DriveRankSlotDraft[]>(
    createEmptyDriveRankSlots
  );

  const resetRankSlotsState = useCallback(() => {
    setPickerTab('DRIVE_FOLDER');
    setTargetingSlotRank(null);
    setCandidateSearch('');
    setCandidateFilter('ALL');
    setVaultSearch('');
    setVaultTagFilter('ALL');
    setVaultReadinessFilter('ALL');
    setRankSlots(createEmptyDriveRankSlots());
  }, []);

  const selectedDriveFileIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const s of rankSlots) {
      if (s.sourceType === 'DRIVE' && s.candidate) {
        ids.add(s.candidate.driveFileId);
      }
    }
    return ids;
  }, [rankSlots]);

  const selectedVaultFootageIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const s of rankSlots) {
      if (s.sourceType === 'VAULT' && s.vaultFootage) {
        ids.add(s.vaultFootage.id);
      } else if (s.sourceType === 'DRIVE' && s.candidate?.matchedFootage) {
        ids.add(s.candidate.matchedFootage.id);
      }
    }
    return ids;
  }, [rankSlots]);

  const filledRanksCount = useMemo(
    () => rankSlots.filter((s) => isRankSlotFilled(s)).length,
    [rankSlots]
  );

  const sourceMixSummary = useMemo(() => {
    let driveNewCount = 0;
    let driveExistingCount = 0;
    let vaultPickedCount = 0;
    for (const s of rankSlots) {
      if (s.sourceType === 'VAULT' && s.vaultFootage) {
        vaultPickedCount++;
      } else if (s.sourceType === 'DRIVE' && s.candidate) {
        if (s.candidate.matchedFootage) {
          driveExistingCount++;
        } else {
          driveNewCount++;
        }
      }
    }
    return { driveNewCount, driveExistingCount, vaultPickedCount };
  }, [rankSlots]);

  const assignCandidateToRank = useCallback(
    (candidate: DriveCandidateClip, targetRank: RankNumber) => {
      const matchedId = candidate.matchedFootage?.id || null;
      setRankSlots((prev) =>
        prev.map((slot) => {
          const isSameDriveFile =
            slot.sourceType === 'DRIVE' &&
            slot.candidate?.driveFileId === candidate.driveFileId;
          const isSameMatchedVault =
            Boolean(matchedId) &&
            ((slot.sourceType === 'VAULT' &&
              slot.vaultFootage?.id === matchedId) ||
              (slot.sourceType === 'DRIVE' &&
                slot.candidate?.matchedFootage?.id === matchedId));

          if ((isSameDriveFile || isSameMatchedVault) && slot.rank !== targetRank) {
            return createEmptyRankSlotDraft(slot.rank);
          }
          if (slot.rank !== targetRank) return slot;
          return buildRankSlotDraftFromCandidate(targetRank, candidate);
        })
      );
    },
    []
  );

  const assignVaultFootageToRank = useCallback(
    (footage: ComputedFootage, targetRank: RankNumber) => {
      setRankSlots((prev) =>
        prev.map((slot) => {
          const isSameVault =
            slot.sourceType === 'VAULT' && slot.vaultFootage?.id === footage.id;
          const isSameMatchedDrive =
            slot.sourceType === 'DRIVE' &&
            slot.candidate?.matchedFootage?.id === footage.id;

          if ((isSameVault || isSameMatchedDrive) && slot.rank !== targetRank) {
            return createEmptyRankSlotDraft(slot.rank);
          }
          if (slot.rank !== targetRank) return slot;
          return buildRankSlotDraftFromVaultFootage(targetRank, footage);
        })
      );
    },
    []
  );

  const toggleCandidateSelection = useCallback(
    (candidate: DriveCandidateClip) => {
      if (targetingSlotRank !== null) {
        assignCandidateToRank(candidate, targetingSlotRank);
        setTargetingSlotRank(null);
        return;
      }

      const existingSlot = rankSlots.find(
        (s) =>
          (s.sourceType === 'DRIVE' &&
            s.candidate?.driveFileId === candidate.driveFileId) ||
          (Boolean(candidate.matchedFootage) &&
            s.sourceType === 'VAULT' &&
            s.vaultFootage?.id === candidate.matchedFootage?.id)
      );
      if (existingSlot) {
        setRankSlots((prev) =>
          prev.map((s) =>
            s.rank === existingSlot.rank ? createEmptyRankSlotDraft(s.rank) : s
          )
        );
        return;
      }

      const firstEmpty = rankSlots.find((s) => !isRankSlotFilled(s));
      if (firstEmpty) {
        assignCandidateToRank(candidate, firstEmpty.rank);
      }
    },
    [assignCandidateToRank, rankSlots, targetingSlotRank]
  );

  const toggleVaultFootageSelection = useCallback(
    (footage: ComputedFootage) => {
      if (targetingSlotRank !== null) {
        assignVaultFootageToRank(footage, targetingSlotRank);
        setTargetingSlotRank(null);
        return;
      }

      const existingSlot = rankSlots.find(
        (s) =>
          (s.sourceType === 'VAULT' && s.vaultFootage?.id === footage.id) ||
          (s.sourceType === 'DRIVE' &&
            s.candidate?.matchedFootage?.id === footage.id)
      );
      if (existingSlot) {
        setRankSlots((prev) =>
          prev.map((s) =>
            s.rank === existingSlot.rank ? createEmptyRankSlotDraft(s.rank) : s
          )
        );
        return;
      }

      const firstEmpty = rankSlots.find((s) => !isRankSlotFilled(s));
      if (firstEmpty) {
        assignVaultFootageToRank(footage, firstEmpty.rank);
      }
    },
    [assignVaultFootageToRank, rankSlots, targetingSlotRank]
  );

  const clearRankSlot = useCallback((rank: RankNumber) => {
    setRankSlots((prev) =>
      prev.map((s) => (s.rank === rank ? createEmptyRankSlotDraft(rank) : s))
    );
  }, []);

  const swapRankSlots = useCallback(
    (fromRank: RankNumber, toRank: RankNumber) => {
      if (fromRank === toRank) return;
      setRankSlots((prev) => {
        const fromSlot = prev.find((s) => s.rank === fromRank);
        const toSlot = prev.find((s) => s.rank === toRank);
        if (!fromSlot || !toSlot) return prev;

        return prev.map((s) => {
          if (s.rank === fromRank) {
            return { ...toSlot, rank: fromRank };
          }
          if (s.rank === toRank) {
            return { ...fromSlot, rank: toRank };
          }
          return s;
        });
      });
    },
    []
  );

  const moveRankStep = useCallback(
    (rank: RankNumber, direction: 'UP' | 'DOWN') => {
      const idx = RANK_DISPLAY_ORDER_5_TO_1.indexOf(rank);
      if (idx === -1) return;
      const neighborIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (neighborIdx < 0 || neighborIdx >= RANK_DISPLAY_ORDER_5_TO_1.length) {
        return;
      }
      swapRankSlots(rank, RANK_DISPLAY_ORDER_5_TO_1[neighborIdx]);
    },
    [swapRankSlots]
  );

  const autoArrangeRankSlots = useCallback(() => {
    setTargetingSlotRank(null);
    setRankSlots(buildAutoRankedSlotsFromCandidates(candidates));
  }, [candidates]);

  const updateRankSlotField = useCallback(
    (
      rank: RankNumber,
      field: 'rankTitle' | 'punchlineNote',
      value: string
    ) => {
      setRankSlots((prev) =>
        prev.map((s) => (s.rank === rank ? { ...s, [field]: value } : s))
      );
    },
    []
  );

  const startTargetedSwap = useCallback(
    (rank: RankNumber, tab: DrivePickerSourceTab = 'SYSTEM_VAULT') => {
      setTargetingSlotRank(rank);
      setPickerTab(tab);
    },
    []
  );

  const cancelTargetedSwap = useCallback(() => {
    setTargetingSlotRank(null);
  }, []);

  const switchDriveSlotToMatchedVault = useCallback(
    (rank: RankNumber) => {
      const targetSlot = rankSlots.find((s) => s.rank === rank);
      const matchedVault =
        targetSlot?.sourceType === 'DRIVE'
          ? targetSlot.candidate?.titleMatchedFootage
          : null;
      if (!matchedVault) return;
      assignVaultFootageToRank(matchedVault, rank);
      if (targetingSlotRank === rank) {
        setTargetingSlotRank(null);
      }
    },
    [assignVaultFootageToRank, rankSlots, targetingSlotRank]
  );

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    return candidates.filter((c) => {
      if (candidateFilter === 'NEW_ONLY' && c.isDuplicateInVault) return false;
      if (candidateFilter === 'EXISTING_ONLY' && !c.isDuplicateInVault) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.cleanTitle.toLowerCase().includes(q) ||
        (c.matchedFootage?.id || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, candidateFilter, candidateSearch]);

  const sortedVaultPool = useMemo(
    () => sortVaultFootagesForPicker(computedFootage),
    [computedFootage]
  );

  const filteredVaultFootages = useMemo(() => {
    const q = vaultSearch.trim().toLowerCase();
    return sortedVaultPool.filter((ft) => {
      if (vaultTagFilter !== 'ALL' && !ft.tags.includes(vaultTagFilter)) {
        return false;
      }
      if (
        vaultReadinessFilter === 'READY' &&
        ft.cooldownStatus !== 'NEW_UNTOUCHED' &&
        ft.cooldownStatus !== 'READY_FRESH'
      ) {
        return false;
      }
      if (vaultReadinessFilter === 'UNUSED' && ft.totalUsageCount > 0) {
        return false;
      }
      if (!q) return true;
      const extracted = extractDefaultRankFields(ft);
      return (
        ft.id.toLowerCase().includes(q) ||
        ft.title.toLowerCase().includes(q) ||
        (ft.punchlineNote || '').toLowerCase().includes(q) ||
        extracted.punchlineNote.toLowerCase().includes(q) ||
        (ft.mascotNotes || '').toLowerCase().includes(q)
      );
    });
  }, [sortedVaultPool, vaultReadinessFilter, vaultSearch, vaultTagFilter]);

  const vaultBreakdown = useMemo(() => {
    let newCount = 0;
    let existingCount = 0;
    let usedCount = 0;
    for (const c of candidates) {
      if (c.isDuplicateInVault) {
        existingCount++;
        if (c.usageCount > 0) usedCount++;
      } else {
        newCount++;
      }
    }
    return { total: candidates.length, newCount, existingCount, usedCount };
  }, [candidates]);

  return {
    pickerTab,
    setPickerTab,
    targetingSlotRank,
    startTargetedSwap,
    cancelTargetedSwap,
    candidateSearch,
    setCandidateSearch,
    candidateFilter,
    setCandidateFilter,
    filteredCandidates,
    vaultSearch,
    setVaultSearch,
    vaultTagFilter,
    setVaultTagFilter,
    vaultReadinessFilter,
    setVaultReadinessFilter,
    filteredVaultFootages,
    vaultPoolTotal: sortedVaultPool.length,
    vaultBreakdown,
    rankSlots,
    setRankSlots,
    selectedDriveFileIdsSet,
    selectedVaultFootageIdsSet,
    filledRanksCount,
    sourceMixSummary,
    assignCandidateToRank,
    assignVaultFootageToRank,
    toggleCandidateSelection,
    toggleVaultFootageSelection,
    switchDriveSlotToMatchedVault,
    clearRankSlot,
    swapRankSlots,
    moveRankStep,
    autoArrangeRankSlots,
    updateRankSlotField,
    resetRankSlotsState,
  };
}
