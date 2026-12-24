import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FolderPlus,
  Loader2,
  Save,
} from 'lucide-react';
import { BaseModal } from '../../../../ui/BaseModal';
import { DuplicateEpisodeConfirmModal } from '../../../builder/DuplicateEpisodeConfirmModal';
import {
  DriveImporterStep,
  useDriveEpisodeImporter,
} from '../../hooks/useDriveEpisodeImporter';
import type { CategoryRankingItem } from '../../hooks/useMasterArchiveMetrics';
import { DriveImporterStepScan } from './DriveImporterStepScan';
import { DriveImporterStepRank } from './DriveImporterStepRank';
import { DriveImporterStepMetadata } from './DriveImporterStepMetadata';
import { DriveImporterStepDone } from './DriveImporterStepDone';

interface DriveEpisodeImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSeriesKey?: string | null;
  categoryRanking: CategoryRankingItem[];
}

const STEP_LABELS: Array<{ key: DriveImporterStep; num: number; label: string }> = [
  { key: 'SCAN', num: 1, label: 'สแกนโฟลเดอร์ Drive' },
  { key: 'RANK', num: 2, label: 'เลือก & เรียงอันดับ (1–5)' },
  { key: 'METADATA', num: 3, label: 'ตั้งค่า EP & Master' },
  { key: 'DONE', num: 4, label: 'เสร็จสิ้น' },
];

export const DriveEpisodeImporterModal: React.FC<
  DriveEpisodeImporterModalProps
> = ({ isOpen, onClose, initialSeriesKey, categoryRanking }) => {
  const vm = useDriveEpisodeImporter({
    isOpen,
    initialSeriesKey,
    categoryRanking,
    onClose,
  });

  const activeStepIdx = STEP_LABELS.findIndex((s) => s.key === vm.step);

  const headerContent = (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] font-bold">
      {STEP_LABELS.map((item, idx) => {
        const isActive = item.key === vm.step;
        const isCompleted = activeStepIdx > idx;
        const canJumpToStep =
          vm.step !== 'DONE' &&
          item.key !== 'DONE' &&
          !vm.isSaving &&
          !vm.isScanning &&
          (item.key === 'SCAN' ||
            item.key === 'RANK' ||
            (item.key === 'METADATA' && vm.filledRanksCount >= 1));

        return (
          <React.Fragment key={item.key}>
            <button
              type="button"
              disabled={!canJumpToStep && !isActive}
              onClick={() => canJumpToStep && vm.setStep(item.key)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : isCompleted
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-white/80 text-slate-500 border border-slate-200/80'
              }`}
            >
              <span className="font-mono tabular-nums">
                {isCompleted ? <Check className="w-3 h-3" /> : `${item.num}.`}
              </span>
              <span>{item.label}</span>
            </button>
            {idx < STEP_LABELS.length - 1 && (
              <span aria-hidden="true" className="text-slate-300 shrink-0">
                ·
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  const footer = (() => {
    if (vm.step === 'SCAN') {
      return (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
          >
            ปิด
          </button>
          {(vm.candidates.length > 0 || vm.filledRanksCount > 0) && (
            <button
              type="button"
              onClick={() => vm.setStep('RANK')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <span>กลับไปจัดอันดับ ({vm.filledRanksCount}/5)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    if (vm.step === 'RANK') {
      return (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => vm.setStep('SCAN')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>สแกน/เปลี่ยนโฟลเดอร์</span>
          </button>

          <button
            type="button"
            disabled={vm.filledRanksCount < 1}
            onClick={() => vm.setStep('METADATA')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
          >
            <span className="font-mono tabular-nums">
              ถัดไป: ตั้งค่า EP ({vm.filledRanksCount}/5)
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    if (vm.step === 'METADATA') {
      const hasMissingVault = vm.missingSelectedVaultSlots.length > 0;
      const canSave =
        !vm.isSaving &&
        vm.filledRanksCount >= 1 &&
        vm.title.trim().length > 0 &&
        !vm.duplicateCheck.hasDuplicate &&
        !hasMissingVault &&
        (vm.masterMode !== 'UPLOAD_FILE' || Boolean(vm.masterLocalFile));

      return (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={vm.isSaving}
            onClick={() => vm.setStep('RANK')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>ย้อนกลับ</span>
          </button>

          <button
            type="button"
            disabled={!canSave}
            onClick={() => vm.handleSaveEpisodeFromDrive()}
            title={
              vm.duplicateCheck.hasDuplicate
                ? 'พบ EP หรือชื่อตอนซ้ำ กรุณาแก้ไขก่อนบันทึก'
                : hasMissingVault
                ? 'พบฟุตเทจในสล็อตที่ถูกลบออกจากคลังแล้ว'
                : undefined
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer shadow-2xs"
          >
            {vm.isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {vm.isSaving
                ? 'กำลังบันทึก...'
                : vm.duplicateCheck.hasDuplicate
                ? 'EP ซ้ำ · แก้ไขก่อนบันทึก'
                : hasMissingVault
                ? 'มีฟุตที่ถูกลบ · แก้ไขก่อนบันทึก'
                : `สร้าง EP (${vm.filledRanksCount} อันดับ)`}
            </span>
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
        >
          เสร็จสิ้น
        </button>
      </div>
    );
  })();

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={vm.isSaving ? () => undefined : onClose}
        closeOnBackdropClick={!vm.isSaving && !vm.isSoftConfirmModalOpen}
        closeOnEsc={!vm.isSaving && !vm.isSoftConfirmModalOpen}
        maxWidthClass="max-w-5xl"
        heightClass="h-[92dvh] max-h-[92dvh] sm:h-[86dvh] sm:max-h-[86dvh]"
        icon={<FolderPlus className="w-4 h-4" />}
        title="สร้างคลิปจาก Google Drive & คลังระบบ"
        subtitle="ดึงฟุตจากโฟลเดอร์ Drive คละและสลับใช้ฟุตที่มีในคลังระบบได้ยืดหยุ่น 1–5 อันดับ"
        headerContent={headerContent}
        footer={footer}
      >
      {vm.step === 'SCAN' && (
        <DriveImporterStepScan
          isGoogleDriveConnected={vm.isGoogleDriveConnected}
          onSignInWithGoogle={vm.signInWithGoogle}
          folderUrlInput={vm.folderUrlInput}
          onChangeFolderUrlInput={vm.setFolderUrlInput}
          isScanning={vm.isScanning}
          scanProgress={vm.scanProgress}
          scanError={vm.scanError}
          onScanFolder={() => void vm.handleScanFolder()}
          onCancelScan={vm.cancelScan}
          onOpenVaultRankMode={vm.handleEnterVaultOnlyRankMode}
        />
      )}

      {vm.step === 'RANK' && (
        <DriveImporterStepRank
          scannedFolderName={vm.scannedFolderName}
          vaultBreakdown={vm.vaultBreakdown}
          sourceMixSummary={vm.sourceMixSummary}
          rankSlots={vm.rankSlots}
          filledRanksCount={vm.filledRanksCount}
          pickerTab={vm.pickerTab}
          onChangePickerTab={vm.setPickerTab}
          targetingSlotRank={vm.targetingSlotRank}
          onStartTargetedSwap={vm.startTargetedSwap}
          onCancelTargetedSwap={vm.cancelTargetedSwap}
          filteredCandidates={vm.filteredCandidates}
          selectedDriveFileIdsSet={vm.selectedDriveFileIdsSet}
          candidateSearch={vm.candidateSearch}
          onChangeCandidateSearch={vm.setCandidateSearch}
          candidateFilter={vm.candidateFilter}
          onChangeCandidateFilter={vm.setCandidateFilter}
          onToggleCandidateSelection={vm.toggleCandidateSelection}
          onAssignCandidateToRank={vm.assignCandidateToRank}
          vaultPoolTotal={vm.vaultPoolTotal}
          filteredVaultFootages={vm.filteredVaultFootages}
          selectedVaultFootageIdsSet={vm.selectedVaultFootageIdsSet}
          tier1Tags={vm.tier1Tags}
          vaultSearch={vm.vaultSearch}
          onChangeVaultSearch={vm.setVaultSearch}
          vaultTagFilter={vm.vaultTagFilter}
          onChangeVaultTagFilter={vm.setVaultTagFilter}
          vaultReadinessFilter={vm.vaultReadinessFilter}
          onChangeVaultReadinessFilter={vm.setVaultReadinessFilter}
          onToggleVaultFootageSelection={vm.toggleVaultFootageSelection}
          onAssignVaultFootageToRank={vm.assignVaultFootageToRank}
          onSwitchSlotToMatchedVault={vm.switchDriveSlotToMatchedVault}
          onClearRankSlot={vm.clearRankSlot}
          onSwapRankSlots={vm.swapRankSlots}
          onMoveRankStep={vm.moveRankStep}
          onAutoArrangeRanks={vm.autoArrangeRankSlots}
          onUpdateRankSlotField={vm.updateRankSlotField}
          validationReport={vm.validationReport}
          lookbackViolations={vm.lookbackViolations}
          seriesBlockedEpisodeMap={vm.seriesBlockedEpisodeMap}
          missingSelectedVaultSlots={vm.missingSelectedVaultSlots}
          onClearMissingVaultSlots={vm.clearMissingVaultSlots}
        />
      )}

      {vm.step === 'METADATA' && (
        <DriveImporterStepMetadata
          filledRanksCount={vm.filledRanksCount}
          categoryRanking={vm.categoryRanking}
          tier1Tags={vm.tier1Tags}
          selectedSeriesKey={vm.selectedSeriesKey}
          onSelectSeriesKey={vm.handleSelectSeriesKey}
          customSeriesName={vm.customSeriesName}
          onChangeCustomSeriesName={vm.handleChangeCustomSeriesName}
          mainCategoryTagId={vm.mainCategoryTagId}
          onChangeMainCategoryTagId={vm.setMainCategoryTagId}
          episodeNo={vm.episodeNo}
          onChangeEpisodeNo={vm.handleChangeEpisodeNo}
          onPickSuggestedEpisodeNo={vm.handlePickSuggestedEpisodeNo}
          duplicateCheck={vm.duplicateCheck}
          title={vm.title}
          onChangeTitle={vm.setTitle}
          publishDate={vm.publishDate}
          onChangePublishDate={vm.setPublishDate}
          publishSlot={vm.publishSlot}
          onChangePublishSlot={vm.setPublishSlot}
          workflowStage={vm.workflowStage}
          onChangeWorkflowStage={vm.setWorkflowStage}
          masterMode={vm.masterMode}
          onChangeMasterMode={vm.setMasterMode}
          masterLocalFile={vm.masterLocalFile}
          onChangeMasterLocalFile={vm.setMasterLocalFile}
          masterDriveLinkInput={vm.masterDriveLinkInput}
          onChangeMasterDriveLinkInput={vm.setMasterDriveLinkInput}
          channelOptions={vm.channelOptions}
          selectedChannelId={vm.selectedChannelId}
          onChangeSelectedChannelId={vm.setSelectedChannelId}
          isSaving={vm.isSaving}
          savePhaseLabel={vm.savePhaseLabel}
          uploadProgress={vm.uploadProgress}
          saveFeedback={vm.saveFeedback}
          onDismissSaveFeedback={vm.clearSaveFeedback}
          onCancelUpload={vm.cancelUpload}
          validationReport={vm.validationReport}
          lookbackViolations={vm.lookbackViolations}
          matchingExistingSeriesForNewName={vm.matchingExistingSeriesForNewName}
          similarExistingSeriesForNewName={vm.similarExistingSeriesForNewName}
          missingSelectedVaultSlots={vm.missingSelectedVaultSlots}
          onClearMissingVaultSlots={vm.clearMissingVaultSlots}
        />
      )}

      {vm.step === 'DONE' && vm.createdEpisode && (
        <DriveImporterStepDone
          createdEpisode={vm.createdEpisode}
          createdNewFootages={vm.createdNewFootages}
          reusedCountOnSave={vm.reusedCountOnSave}
          savedRanksCount={vm.savedRanksCountOnSave || vm.filledRanksCount}
          isDownloadingMaster={vm.isDownloadingMaster}
          masterDownloadPercent={vm.masterDownloadPercent}
          isExportingZip={vm.isExportingZip}
          zipProgress={vm.zipProgress}
          zipResult={vm.zipResult}
          downloadError={vm.downloadError}
          onDownloadMasterVideo={() => void vm.handleDownloadMasterVideo()}
          onExportZipPackage={() => void vm.handleExportZipPackage()}
          onOpenEpisodeDetail={vm.handleOpenCreatedEpisodeDetail}
          onCreateAnother={vm.resetWorkflow}
        />
      )}
      </BaseModal>

      <DuplicateEpisodeConfirmModal
        isOpen={vm.isSoftConfirmModalOpen}
        topSimilarityMatch={vm.validationReport.topSimilarityMatch}
        similarityMatches={vm.validationReport.similarityMatches}
        scatteredOverlaps={vm.validationReport.scatteredOverlaps}
        lookbackViolations={vm.lookbackViolations}
        zIndexClass="z-[60]"
        confirmLabel="ยืนยันสร้าง EP ต่อ"
        actionHint="คุณต้องการยืนยันสร้าง EP นี้ต่อ หรือย้อนกลับไปเปลี่ยนฟุตเทจในขั้นจัดอันดับ?"
        onClose={() => vm.setIsSoftConfirmModalOpen(false)}
        onConfirmSave={() => {
          vm.setIsSoftConfirmModalOpen(false);
          void vm.executeSaveEpisodeFromDrive();
        }}
      />
    </>
  );
};
