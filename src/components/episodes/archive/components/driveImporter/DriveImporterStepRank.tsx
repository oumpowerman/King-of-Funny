import React, { useState } from 'react';
import { AlertOctagon, Trash2, Wand2 } from 'lucide-react';
import type { ComputedFootage } from '../../../../../types/footage.types';
import type { CategoryTag } from '../../../../../types/tag.types';
import type { EpisodeValidationReport } from '../../../../../utils/collisionDetector';
import type {
  DriveCandidateClip,
  DriveRankSlotDraft,
} from '../../../../../utils/driveEpisodeImporterHelpers';
import { CollisionWarningBanner } from '../../../CollisionWarningBanner';
import type { RankNumber } from '../../../builder/builder.types';
import type {
  SeriesLookbackBlockedInfo,
  SeriesLookbackSlotViolation,
} from '../../../builder/seriesLookbackEngine';
import type { MissingDriveVaultSlot } from '../../hooks/useDriveImporterGuard';
import type {
  DriveCandidateFilterMode,
  DrivePickerSourceTab,
  VaultReadinessFilterMode,
} from '../../hooks/useDriveRankSlots';
import { DriveClipPickerColumn } from './DriveClipPickerColumn';
import type { DriveImporterDragPayload } from './driveImporterDragPayload';
import { DriveRankSlotsColumn } from './DriveRankSlotsColumn';

interface DriveImporterStepRankProps {
  scannedFolderName: string;
  vaultBreakdown: {
    total: number;
    newCount: number;
    existingCount: number;
    usedCount: number;
  };
  sourceMixSummary: {
    driveNewCount: number;
    driveExistingCount: number;
    vaultPickedCount: number;
  };
  rankSlots: DriveRankSlotDraft[];
  filledRanksCount: number;
  pickerTab: DrivePickerSourceTab;
  onChangePickerTab: (tab: DrivePickerSourceTab) => void;
  targetingSlotRank: RankNumber | null;
  onStartTargetedSwap: (
    rank: RankNumber,
    preferredTab?: DrivePickerSourceTab
  ) => void;
  onCancelTargetedSwap: () => void;
  // Drive pool
  filteredCandidates: DriveCandidateClip[];
  selectedDriveFileIdsSet: Set<string>;
  candidateSearch: string;
  onChangeCandidateSearch: (q: string) => void;
  candidateFilter: DriveCandidateFilterMode;
  onChangeCandidateFilter: (mode: DriveCandidateFilterMode) => void;
  onToggleCandidateSelection: (candidate: DriveCandidateClip) => void;
  onAssignCandidateToRank: (
    candidate: DriveCandidateClip,
    targetRank: RankNumber
  ) => void;
  // Vault pool
  vaultPoolTotal: number;
  filteredVaultFootages: ComputedFootage[];
  selectedVaultFootageIdsSet: Set<string>;
  tier1Tags: CategoryTag[];
  vaultSearch: string;
  onChangeVaultSearch: (q: string) => void;
  vaultTagFilter: string;
  onChangeVaultTagFilter: (tagId: string) => void;
  vaultReadinessFilter: VaultReadinessFilterMode;
  onChangeVaultReadinessFilter: (mode: VaultReadinessFilterMode) => void;
  onToggleVaultFootageSelection: (footage: ComputedFootage) => void;
  onAssignVaultFootageToRank: (
    footage: ComputedFootage,
    targetRank: RankNumber
  ) => void;
  onSwitchSlotToMatchedVault: (rank: RankNumber) => void;
  // Slot mutations
  onClearRankSlot: (rank: RankNumber) => void;
  onSwapRankSlots: (fromRank: RankNumber, toRank: RankNumber) => void;
  onMoveRankStep: (rank: RankNumber, direction: 'UP' | 'DOWN') => void;
  onAutoArrangeRanks: () => void;
  onUpdateRankSlotField: (
    rank: RankNumber,
    field: 'rankTitle' | 'punchlineNote',
    value: string
  ) => void;
  validationReport?: EpisodeValidationReport;
  lookbackViolations?: SeriesLookbackSlotViolation[];
  seriesBlockedEpisodeMap?: Record<string, SeriesLookbackBlockedInfo>;
  missingSelectedVaultSlots?: MissingDriveVaultSlot[];
  onClearMissingVaultSlots?: () => void;
}

export const DriveImporterStepRank: React.FC<DriveImporterStepRankProps> = ({
  scannedFolderName,
  vaultBreakdown,
  sourceMixSummary,
  rankSlots,
  filledRanksCount,
  pickerTab,
  onChangePickerTab,
  targetingSlotRank,
  onStartTargetedSwap,
  onCancelTargetedSwap,
  filteredCandidates,
  selectedDriveFileIdsSet,
  candidateSearch,
  onChangeCandidateSearch,
  candidateFilter,
  onChangeCandidateFilter,
  onToggleCandidateSelection,
  onAssignCandidateToRank,
  vaultPoolTotal,
  filteredVaultFootages,
  selectedVaultFootageIdsSet,
  tier1Tags,
  vaultSearch,
  onChangeVaultSearch,
  vaultTagFilter,
  onChangeVaultTagFilter,
  vaultReadinessFilter,
  onChangeVaultReadinessFilter,
  onToggleVaultFootageSelection,
  onAssignVaultFootageToRank,
  onSwitchSlotToMatchedVault,
  onClearRankSlot,
  onSwapRankSlots,
  onMoveRankStep,
  onAutoArrangeRanks,
  onUpdateRankSlotField,
  validationReport,
  lookbackViolations = [],
  seriesBlockedEpisodeMap = {},
  missingSelectedVaultSlots = [],
  onClearMissingVaultSlots,
}) => {
  const [activeDragPayload, setActiveDragPayload] =
    useState<DriveImporterDragPayload | null>(null);

  return (
    <div className="space-y-4">
      {/* Compact Folder & Source Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100/80">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs min-w-0">
          <span className="font-extrabold text-slate-900 truncate max-w-[260px]">
            {scannedFolderName || 'จัด EP จาก Drive & คลังฟุตในระบบ'}
          </span>

          {vaultBreakdown.total > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-600">
                พบใน Drive {vaultBreakdown.total} วิดีโอ
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                ใหม่ {vaultBreakdown.newCount}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-amber-700 font-semibold">
                ซ้ำคลัง {vaultBreakdown.existingCount}
              </span>
            </>
          )}

          {sourceMixSummary.vaultPickedCount > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-indigo-700 font-semibold">
                หยิบจากคลังระบบ {sourceMixSummary.vaultPickedCount} ช่อง
              </span>
            </>
          )}
        </div>

        {vaultBreakdown.total > 0 && (
          <button
            type="button"
            onClick={onAutoArrangeRanks}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer shrink-0"
            title="จัดเรียง 5 อันดับอัตโนมัติตามเลขในชื่อไฟล์ Drive"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>เรียงจาก Drive 5→1</span>
          </button>
        )}
      </div>

      {/* Real-time Collision & 5-EP Lookback Guard Banner */}
      {validationReport && (
        <CollisionWarningBanner
          report={validationReport}
          selectedCount={filledRanksCount}
          lookbackViolations={lookbackViolations}
          defaultComparisonExpanded={false}
        />
      )}

      {/* Ghost / Deleted Vault Footage Alert */}
      {missingSelectedVaultSlots.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold tabular-nums">
              พบฟุตเทจที่ถูกลบออกจากคลังแล้วใน{' '}
              {missingSelectedVaultSlots
                .map((s) => `อันดับ #${s.rank} (${s.footageId})`)
                .join(', ')}
            </span>
          </div>
          {onClearMissingVaultSlots && (
            <button
              type="button"
              onClick={onClearMissingVaultSlots}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              <span>ล้างช่องที่ถูกลบ</span>
            </button>
          )}
        </div>
      )}

      {/* 2-Column Workspace: Left = Flexible 1-5 Rank Slots | Right = Dual Source Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <DriveRankSlotsColumn
          rankSlots={rankSlots}
          filledRanksCount={filledRanksCount}
          hasDriveCandidates={vaultBreakdown.total > 0}
          targetingSlotRank={targetingSlotRank}
          activeDragPayload={activeDragPayload}
          onDragStartPayload={setActiveDragPayload}
          onDragEndPayload={() => setActiveDragPayload(null)}
          onAssignCandidateToRank={onAssignCandidateToRank}
          onAssignVaultFootageToRank={onAssignVaultFootageToRank}
          onSwitchSlotToMatchedVault={onSwitchSlotToMatchedVault}
          onStartTargetedSwap={onStartTargetedSwap}
          onClearRankSlot={onClearRankSlot}
          onSwapRankSlots={onSwapRankSlots}
          onMoveRankStep={onMoveRankStep}
          onUpdateRankSlotField={onUpdateRankSlotField}
          seriesBlockedEpisodeMap={seriesBlockedEpisodeMap}
        />

        <DriveClipPickerColumn
          pickerTab={pickerTab}
          onChangePickerTab={onChangePickerTab}
          targetingSlotRank={targetingSlotRank}
          onCancelTargetedSwap={onCancelTargetedSwap}
          rankSlots={rankSlots}
          filledRanksCount={filledRanksCount}
          onDragStartPayload={setActiveDragPayload}
          onDragEndPayload={() => setActiveDragPayload(null)}
          onAssignCandidateToRank={onAssignCandidateToRank}
          onAssignVaultFootageToRank={onAssignVaultFootageToRank}
          driveTotalCount={vaultBreakdown.total}
          filteredCandidates={filteredCandidates}
          selectedDriveFileIdsSet={selectedDriveFileIdsSet}
          candidateSearch={candidateSearch}
          onChangeCandidateSearch={onChangeCandidateSearch}
          candidateFilter={candidateFilter}
          onChangeCandidateFilter={onChangeCandidateFilter}
          onToggleCandidateSelection={onToggleCandidateSelection}
          vaultPoolTotal={vaultPoolTotal}
          filteredVaultFootages={filteredVaultFootages}
          selectedVaultFootageIdsSet={selectedVaultFootageIdsSet}
          tier1Tags={tier1Tags}
          vaultSearch={vaultSearch}
          onChangeVaultSearch={onChangeVaultSearch}
          vaultTagFilter={vaultTagFilter}
          onChangeVaultTagFilter={onChangeVaultTagFilter}
          vaultReadinessFilter={vaultReadinessFilter}
          onChangeVaultReadinessFilter={onChangeVaultReadinessFilter}
          onToggleVaultFootageSelection={onToggleVaultFootageSelection}
          seriesBlockedEpisodeMap={seriesBlockedEpisodeMap}
        />
      </div>
    </div>
  );
};
