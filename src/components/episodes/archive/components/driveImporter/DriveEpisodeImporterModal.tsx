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
  { key: 'RANK', num: 2, label: 'เลือก & เรียง 5 อันดับ' },
  { key: 'METADATA', num: 3, label: 'ตั้งค่า EP & Master' },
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

  const headerContent =
    vm.step === 'DONE' ? null : (
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px] font-bold">
        {STEP_LABELS.map((item, idx) => {
          const isActive = item.key === vm.step;
          const isCompleted = activeStepIdx > idx;
          const canJumpBack =
            !vm.isSaving &&
            !vm.isScanning &&
            ((item.key === 'SCAN' && vm.candidates.length > 0) ||
              (item.key === 'RANK' && vm.candidates.length > 0) ||
              (item.key === 'METADATA' && vm.filledRanksCount === 5));

          return (
            <React.Fragment key={item.key}>
              <button
                type="button"
                disabled={!canJumpBack && !isActive}
                onClick={() => canJumpBack && vm.setStep(item.key)}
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
          {vm.candidates.length > 0 && (
            <button
              type="button"
              onClick={() => vm.setStep('RANK')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <span>กลับไปจัด 5 อันดับ</span>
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
            <span>เปลี่ยนโฟลเดอร์</span>
          </button>

          <button
            type="button"
            disabled={vm.filledRanksCount < 5}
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
      const canSave =
        !vm.isSaving &&
        vm.filledRanksCount === 5 &&
        vm.title.trim().length > 0 &&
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
            onClick={() => void vm.handleSaveEpisodeFromDrive()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer shadow-2xs"
          >
            {vm.isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {vm.isSaving ? 'กำลังบันทึก...' : 'สร้าง EP เข้าคลังหลัก'}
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
    <BaseModal
      isOpen={isOpen}
      onClose={vm.isSaving ? () => undefined : onClose}
      closeOnBackdropClick={!vm.isSaving}
      closeOnEsc={!vm.isSaving}
      maxWidthClass="max-w-4xl"
      icon={<FolderPlus className="w-4 h-4" />}
      title="สร้างคลิปจากโฟลเดอร์ Google Drive"
      subtitle="ดึง 5 ฟุตจากโฟลเดอร์ Drive มาจัดอันดับ ผูกเข้าคลังอัตโนมัติ (รองรับฟุตซ้ำที่เคยลงแล้ว)"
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
        />
      )}

      {vm.step === 'RANK' && (
        <DriveImporterStepRank
          scannedFolderName={vm.scannedFolderName}
          vaultBreakdown={vm.vaultBreakdown}
          rankSlots={vm.rankSlots}
          filledRanksCount={vm.filledRanksCount}
          filteredCandidates={vm.filteredCandidates}
          selectedCandidateIdsSet={vm.selectedCandidateIdsSet}
          candidateSearch={vm.candidateSearch}
          onChangeCandidateSearch={vm.setCandidateSearch}
          candidateFilter={vm.candidateFilter}
          onChangeCandidateFilter={vm.setCandidateFilter}
          onToggleCandidateSelection={vm.toggleCandidateSelection}
          onClearRankSlot={vm.clearRankSlot}
          onMoveRankStep={vm.moveRankStep}
          onAutoArrangeRanks={vm.autoArrangeRankSlots}
          onUpdateRankSlotField={vm.updateRankSlotField}
        />
      )}

      {vm.step === 'METADATA' && (
        <DriveImporterStepMetadata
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
          saveError={vm.saveError}
          onCancelUpload={vm.cancelUpload}
        />
      )}

      {vm.step === 'DONE' && vm.createdEpisode && (
        <DriveImporterStepDone
          createdEpisode={vm.createdEpisode}
          createdNewFootages={vm.createdNewFootages}
          reusedCountOnSave={vm.reusedCountOnSave}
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
  );
};
