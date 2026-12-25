import React, { useMemo, useState } from 'react';
import { FolderDown } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { DiscoveredDriveVideo } from '../../services/driveScannerService';
import {
  buildFootageSimilarityIndex,
  searchSimilarFootages,
} from '../../utils/footageSimilarityIndex';
import { BaseModal } from '../ui/BaseModal';
import {
  FootageDuplicateCompareModal,
  IncomingCompareTarget,
} from './compare/FootageDuplicateCompareModal';
import {
  DriveDiscoveredVideosTable,
  DriveVideoSimilaritySummary,
} from './driveImport/DriveDiscoveredVideosTable';
import { DriveImportModalFooter } from './driveImport/DriveImportModalFooter';
import { DriveImportModeBar } from './driveImport/DriveImportModeBar';
import { DriveImportSuccessView } from './driveImport/DriveImportSuccessView';
import { DriveManualPastePanel } from './driveImport/DriveManualPastePanel';
import { DriveRecursiveConfigPanel } from './driveImport/DriveRecursiveConfigPanel';
import { DriveSubfolderMappingPanel } from './driveImport/DriveSubfolderMappingPanel';
import { DriveWorkspaceAuthBanner } from './driveImport/DriveWorkspaceAuthBanner';
import { useGoogleDriveBatchImport } from './driveImport/useGoogleDriveBatchImport';

export type { DriveCategoryStrategy } from './driveImport/driveImport.types';

export const GoogleDriveBatchImportModal: React.FC = () => {
  const driveImport = useGoogleDriveBatchImport();
  const { computedFootage, tags, setTraceabilityFootageId } = useCMS();
  const [compareVideoId, setCompareVideoId] = useState<string | null>(null);

  const similarityIndex = useMemo(
    () => buildFootageSimilarityIndex(computedFootage),
    [computedFootage]
  );

  // Precompute lightweight similarity hints only for the visible slice (<= 150 rows)
  const similarSummaryByVideoId = useMemo(() => {
    const map = new Map<string, DriveVideoSimilaritySummary>();
    if (!driveImport.isGoogleDriveBatchModalOpen || !driveImport.scanResult) {
      return map;
    }

    for (const video of driveImport.displayedVideos.slice(0, 150)) {
      const result = searchSimilarFootages(
        similarityIndex,
        {
          title: video.cleanTitle,
          driveFileUrl: video.webViewLink,
          durationSec: video.durationSec,
        },
        { limit: 5 }
      );
      const top = result.candidates[0];
      if (top) {
        map.set(video.id, {
          score: top.score,
          level: top.level,
          count: result.candidates.length,
        });
      }
    }
    return map;
  }, [
    driveImport.isGoogleDriveBatchModalOpen,
    driveImport.scanResult,
    driveImport.displayedVideos,
    similarityIndex,
  ]);

  const compareVideo: DiscoveredDriveVideo | null = useMemo(() => {
    if (!compareVideoId || !driveImport.scanResult) return null;
    return (
      driveImport.scanResult.videos.find((v) => v.id === compareVideoId) ?? null
    );
  }, [compareVideoId, driveImport.scanResult]);

  const incomingCompareTarget = useMemo<IncomingCompareTarget | null>(() => {
    if (!compareVideo) return null;
    const folderName =
      compareVideo.parentFolderName || driveImport.scanResult?.rootFolderName || '';
    const reconciled = driveImport.folderCategoryMap.get(folderName);
    const targetTags =
      reconciled && !reconciled.isNew && reconciled.tagId
        ? [reconciled.tagId]
        : [];
    return {
      title: compareVideo.cleanTitle,
      driveFileUrl: compareVideo.webViewLink,
      durationSec: compareVideo.durationSec,
      tags: targetTags,
      sourceLabel: `Google Drive · ${folderName || 'โฟลเดอร์หลัก'}`,
      isSelectedForImport: driveImport.selectedVideoIds.has(compareVideo.id),
    };
  }, [
    compareVideo,
    driveImport.scanResult?.rootFolderName,
    driveImport.folderCategoryMap,
    driveImport.selectedVideoIds,
  ]);

  const handleCloseModal = () => {
    setCompareVideoId(null);
    driveImport.handleClose();
  };

  return (
    <BaseModal
      isOpen={driveImport.isGoogleDriveBatchModalOpen}
      onClose={handleCloseModal}
      closeOnBackdropClick={!driveImport.isImporting}
      closeOnEsc={!driveImport.isImporting}
      maxWidthClass="max-w-[96vw] xl:max-w-[1580px]"
      heightClass="h-[94dvh] sm:h-[92vh]"
      icon={<FolderDown className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600" />}
      title="นำเข้าฟุตเทจจาก Google Drive"
      bodyClassName="p-3.5 sm:p-5 bg-gradient-to-b from-sky-50/35 via-white/45 to-pink-50/25 overflow-y-auto scrollbar-thin space-y-3.5"
      footer={
        driveImport.importSuccessData === null ? (
          <DriveImportModalFooter
            activeImportMode={driveImport.activeImportMode}
            scanResult={driveImport.scanResult}
            selectedRoutingSummary={driveImport.selectedRoutingSummary}
            selectedCount={driveImport.selectedVideoIds.size}
            activeNewTagsCount={driveImport.activeNewTagsToCreate.length}
            categoryStrategy={driveImport.categoryStrategy}
            parsedPastedCount={driveImport.parsedPastedItems.length}
            isImporting={driveImport.isImporting}
            importProgress={driveImport.importProgress}
            importStatusLabel={driveImport.importStatusLabel}
            onClose={driveImport.handleClose}
            onExecuteImport={driveImport.handleExecuteImport}
          />
        ) : undefined
      }
    >
      {driveImport.importSuccessData ? (
        <DriveImportSuccessView
          importSuccessData={driveImport.importSuccessData}
          onGoToLibrary={driveImport.handleGoToLibrary}
          onClose={driveImport.handleClose}
        />
      ) : (
        <>
          {/* 1. Google Workspace Connection & Backup API Key */}
          <DriveWorkspaceAuthBanner
            currentUser={driveImport.currentUser}
            isGoogleDriveConnected={driveImport.isGoogleDriveConnected}
            onSignInWithGoogle={driveImport.signInWithGoogle}
            apiKey={driveImport.apiKey}
            onSaveApiKey={driveImport.handleSaveApiKey}
            isApiKeyExpanded={driveImport.isApiKeyExpanded}
            onToggleApiKeyExpanded={() =>
              driveImport.setIsApiKeyExpanded((prev) => !prev)
            }
          />

          {/* 2. Mode Switcher & Collapsible Secondary Settings */}
          <DriveImportModeBar
            activeImportMode={driveImport.activeImportMode}
            onModeChange={driveImport.setActiveImportMode}
            idPrefix={driveImport.idPrefix}
            onIdPrefixChange={driveImport.setIdPrefix}
            maxDepth={driveImport.maxDepth}
            onMaxDepthChange={driveImport.setMaxDepth}
          />

          {/* 3A. Mode 1: RECURSIVE SCANNER */}
          {driveImport.activeImportMode === 'RECURSIVE' && (
            <div className="space-y-4">
              <DriveRecursiveConfigPanel
                folderUrl={driveImport.folderUrl}
                onFolderUrlChange={driveImport.setFolderUrl}
                activeFolderId={driveImport.activeFolderId}
                savedFolders={driveImport.savedFolders}
                onSelectSavedFolder={driveImport.handleSelectSavedFolder}
                onSaveCurrentFolderPreset={
                  driveImport.handleSaveCurrentFolderPreset
                }
                onRemoveSavedFolder={driveImport.handleRemoveSavedFolder}
                isScanning={driveImport.isScanning}
                onStartScan={driveImport.handleStartScan}
                onCancelScan={driveImport.handleCancelScan}
                syncMode={driveImport.syncMode}
                onSyncModeChange={driveImport.setSyncMode}
                folderSyncRecord={driveImport.folderSyncRecord}
                isLoadingSyncRecord={driveImport.isLoadingSyncRecord}
                onResetFolderSyncHistory={
                  driveImport.handleResetFolderSyncHistory
                }
                onAdjustSyncLookbackDays={
                  driveImport.handleAdjustSyncLookbackDays
                }
                onSetCustomSyncTimestamp={
                  driveImport.handleSetCustomSyncTimestamp
                }
                categoryStrategy={driveImport.categoryStrategy}
                onSelectSubfolderStrategy={
                  driveImport.handleSelectSubfolderStrategy
                }
                onSelectAllToStagingStrategy={
                  driveImport.handleSelectAllToStagingStrategy
                }
                nonStagingGroups={driveImport.nonStagingGroups}
                targetGroupIdForNewTags={driveImport.targetGroupIdForNewTags}
                onTargetGroupIdChange={driveImport.setTargetGroupIdForNewTags}
                scanError={driveImport.scanError}
                scanProgress={driveImport.scanProgress}
              />

              {/* Discovered Results Table & Subfolder Mapping */}
              {driveImport.scanResult && (
                <div className="space-y-3 pt-1">
                  <DriveSubfolderMappingPanel
                    categoryStrategy={driveImport.categoryStrategy}
                    folderCategoryMap={driveImport.folderCategoryMap}
                    activeNewTagsToCreate={driveImport.activeNewTagsToCreate}
                    isFolderRoutedToStaging={
                      driveImport.isFolderRoutedToStaging
                    }
                    onToggleSubfolderStaging={
                      driveImport.handleToggleSubfolderStaging
                    }
                    onStageOnlyUnmatchedFolders={
                      driveImport.handleStageOnlyUnmatchedFolders
                    }
                  />

                  <DriveDiscoveredVideosTable
                    scanResult={driveImport.scanResult}
                    displayedVideos={driveImport.displayedVideos}
                    selectedVideoIds={driveImport.selectedVideoIds}
                    onToggleSelectAll={driveImport.handleToggleSelectAll}
                    onToggleOne={driveImport.handleToggleOne}
                    selectedFolderFilter={driveImport.selectedFolderFilter}
                    onSelectedFolderFilterChange={
                      driveImport.setSelectedFolderFilter
                    }
                    previewSearch={driveImport.previewSearch}
                    onPreviewSearchChange={driveImport.setPreviewSearch}
                    folderCategoryMap={driveImport.folderCategoryMap}
                    isFolderRoutedToStaging={
                      driveImport.isFolderRoutedToStaging
                    }
                    idPrefix={driveImport.idPrefix}
                    computedFootageCount={driveImport.computedFootageCount}
                    hideDuplicates={driveImport.hideDuplicates}
                    onToggleHideDuplicates={
                      driveImport.handleToggleHideDuplicates
                    }
                    onSelectOnlyNew={driveImport.handleSelectOnlyNew}
                    similarSummaryByVideoId={similarSummaryByVideoId}
                    onCompareVideo={(video) => setCompareVideoId(video.id)}
                  />
                </div>
              )}
            </div>
          )}

          {/* 3B. Mode 2: MANUAL PASTE FALLBACK */}
          {driveImport.activeImportMode === 'PASTE' && (
            <DriveManualPastePanel
              pasteTargetTagId={driveImport.pasteTargetTagId}
              onPasteTargetTagIdChange={driveImport.setPasteTargetTagId}
              selectableMainCategories={driveImport.selectableMainCategories}
              pastedText={driveImport.pastedText}
              onPastedTextChange={driveImport.setPastedText}
              parsedPastedItems={driveImport.parsedPastedItems}
            />
          )}
        </>
      )}

      <FootageDuplicateCompareModal
        isOpen={Boolean(compareVideo)}
        onClose={() => setCompareVideoId(null)}
        incoming={incomingCompareTarget}
        similarityIndex={similarityIndex}
        allFootage={computedFootage}
        tags={tags}
        onViewFootage={setTraceabilityFootageId}
        onToggleBatchSelection={
          compareVideo
            ? () => driveImport.handleToggleOne(compareVideo.id)
            : undefined
        }
      />
    </BaseModal>
  );
};
