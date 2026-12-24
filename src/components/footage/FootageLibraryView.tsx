import React from 'react';
import { useCMS } from '../../context/CMSContext';
import { SearchFilterBar } from '../ui/SearchFilterBar';
import { DateHierarchyFilterBar } from './DateHierarchyFilterBar';
import { DuplicateMergeModal } from './duplicates/DuplicateMergeModal';
import { VaultDuplicateBanner } from './duplicates/VaultDuplicateBanner';
import { LineOaIntegrationModal } from './lineIntegration/LineOaIntegrationModal';
import { MissingDriveQueueBanner } from './lineIntegration/MissingDriveQueueBanner';
import { QuickDriveLinkerModal } from './lineIntegration/QuickDriveLinkerModal';
import { FullscreenStagingStudioModal } from './stagingStudio/FullscreenStagingStudioModal';
import { useFootageVault } from './vault/useFootageVault';
import { MissingPunchlineBanner } from './vault/MissingPunchlineBanner';
import { UncategorizedStagingBanner } from './vault/UncategorizedStagingBanner';
import { VaultFootageResultsSection } from './vault/VaultFootageResultsSection';
import { VaultHeaderKpiSection } from './vault/VaultHeaderKpiSection';
import { VaultResultsHeaderBar } from './vault/VaultResultsHeaderBar';
import { VaultStagingQuickSortBar } from './vault/VaultStagingQuickSortBar';
import { VaultThreeTierExplorer } from './vault/VaultThreeTierExplorer';
import { VaultAngryNaggerPopup } from './nagger/VaultAngryNaggerPopup';
import { BrokenDriveLinksBanner } from './driveAudit/BrokenDriveLinksBanner';
import { DriveLinkAuditModal } from './driveAudit/DriveLinkAuditModal';
import { useDriveLinkAudit } from './driveAudit/useDriveLinkAudit';

export const FootageLibraryView: React.FC = () => {
  const driveAudit = useDriveLinkAudit();
  const vault = useFootageVault(driveAudit.activeIssuesById);
  const { activeViewModal, setActiveViewModal } = useCMS();

  const isLineOaModalOpen = activeViewModal === 'line-oa';
  const setIsLineOaModalOpen = (open: boolean) => {
    setActiveViewModal(
      open ? 'line-oa' : activeViewModal === 'line-oa' ? null : activeViewModal
    );
  };

  const isQuickDriveLinkerOpen = activeViewModal === 'quick-drive';
  const setIsQuickDriveLinkerOpen = (open: boolean) => {
    setActiveViewModal(
      open
        ? 'quick-drive'
        : activeViewModal === 'quick-drive'
        ? null
        : activeViewModal
    );
  };

  const isDuplicateMergeModalOpen = activeViewModal === 'duplicate-merge';
  const setIsDuplicateMergeModalOpen = (open: boolean) => {
    setActiveViewModal(
      open
        ? 'duplicate-merge'
        : activeViewModal === 'duplicate-merge'
        ? null
        : activeViewModal
    );
  };

  const isDriveLinkAuditOpen = activeViewModal === 'drive-link-audit';
  const setIsDriveLinkAuditOpen = (open: boolean) => {
    setActiveViewModal(
      open
        ? 'drive-link-audit'
        : activeViewModal === 'drive-link-audit'
        ? null
        : activeViewModal
    );
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {(driveAudit.brokenCount > 0 ||
        vault.actionFilter === 'BROKEN_DRIVE_ONLY' ||
        vault.duplicateScan.duplicateClusterCount > 0 ||
        vault.missingDriveFootages.length > 0 ||
        vault.untaggedFootages.length > 0 ||
        vault.isStagingFilterActive ||
        vault.punchlineCounts.missing > 0 ||
        vault.punchlineFilter === 'MISSING') && (
        <div className="relative space-y-2">
          {/* 0. Broken Google Drive Links Team Alert Banner */}
          <BrokenDriveLinksBanner
            brokenCount={driveAudit.brokenCount}
            countsByStatus={driveAudit.countsByStatus}
            auditReport={driveAudit.auditReport}
            actionFilter={vault.actionFilter}
            onActionFilterChange={vault.setActionFilter}
            onOpenAuditModal={() => setIsDriveLinkAuditOpen(true)}
          />

          {/* 0.25 Duplicate Footage Scanner Alert Banner */}
          <VaultDuplicateBanner
            duplicateScan={vault.duplicateScan}
            actionFilter={vault.actionFilter}
            onActionFilterChange={vault.setActionFilter}
            onOpenMergeModal={() => setIsDuplicateMergeModalOpen(true)}
          />

          {/* 0.5 Missing Google Drive / Social Link Queue Banner */}
          <MissingDriveQueueBanner
            missingDriveFootages={vault.missingDriveFootages}
            actionFilter={vault.actionFilter}
            onActionFilterChange={vault.setActionFilter}
            onOpenQuickDriveLinker={() => setIsQuickDriveLinkerOpen(true)}
          />

          {/* 0.75 Uncategorized Staging Clips Banner */}
          <UncategorizedStagingBanner
            stagingCount={vault.untaggedFootages.length}
            isStagingFilterActive={vault.isStagingFilterActive}
            onToggleStagingFilter={vault.handleToggleStagingFilter}
            onOpenFullscreenStudio={() => vault.setIsFullscreenStudioOpen(true)}
          />

          {/* 0.9 Missing Punchline Clips Banner */}
          <MissingPunchlineBanner
            missingPunchlineCount={vault.punchlineCounts.missing}
            punchlineFilter={vault.punchlineFilter}
            stagingCount={vault.untaggedFootages.length}
            onPunchlineFilterChange={vault.setPunchlineFilter}
            onOpenFullscreenStudio={() => vault.setIsFullscreenStudioOpen(true)}
          />

          {/* 0.95 Frameless 2.5D Angry Backlog Roamer over Banner Zone */}
          <VaultAngryNaggerPopup
            duplicateClusterCount={vault.duplicateScan.duplicateClusterCount}
            missingDriveCount={vault.missingDriveFootages.length}
            stagingCount={vault.untaggedFootages.length}
            missingPunchlineCount={vault.punchlineCounts.missing}
            isSuppressed={vault.isFullscreenStudioOpen}
          />
        </div>
      )}

      {/* 1. Header, Quick Actions & Contextual 4-Card KPI Summary */}
      <VaultHeaderKpiSection
        totalVaultCount={vault.totalVaultCount}
        missingDriveCount={vault.missingDriveFootages.length}
        brokenDriveCount={driveAudit.brokenCount}
        vaultMetrics={vault.vaultMetrics}
        activeScopeDescription={vault.activeScopeDescription}
        hasHierarchySelection={vault.hasHierarchySelection}
        statusFilter={vault.statusFilter}
        settings={vault.settings}
        onStatusFilterChange={vault.setStatusFilter}
        onClearHierarchySelection={vault.handleClearHierarchySelection}
        onOpenGoogleDriveBatchModal={() => vault.setIsGoogleDriveBatchModalOpen(true)}
        onOpenSheetTagImportModal={() => vault.setIsSheetTagImportModalOpen(true)}
        onOpenYouTubeDateSyncModal={() => vault.setIsYouTubeDateSyncModalOpen(true)}
        onOpenLineOaModal={() => setIsLineOaModalOpen(true)}
        onOpenQuickDriveLinker={() => setIsQuickDriveLinkerOpen(true)}
        onOpenDriveLinkAudit={() => setIsDriveLinkAuditOpen(true)}
      />

      {/* 2. 3-Tier Independent Faceted Tag Combiner (Tier 1 | Tier 2 | Tier 3 with Sub-categories & AND/OR Filter) */}
      <VaultThreeTierExplorer
        isExpanded={vault.isCategoryInventoryExpanded}
        onToggleExpand={() => vault.setIsCategoryInventoryExpanded((prev) => !prev)}
        tags={vault.tags}
        tierSubCategories={vault.tierSubCategories}
        tagMatchMode={vault.tagMatchMode}
        onChangeTagMatchMode={vault.setTagMatchMode}
        categoryGroupsOverview={vault.categoryGroupsOverview}
        mainCategoriesCount={vault.mainCategoriesOverview.length}
        selectedGroupId={vault.selectedGroupId}
        selectedTagFilter={vault.selectedTagFilter}
        activeGroupOverview={vault.activeGroupOverview}
        activeMainCategory={vault.activeMainCategory}
        computedFootage={vault.computedFootage}
        scopedFootageCount={vault.scopedTotalCount}
        scopedUsableCount={vault.vaultMetrics.usable}
        activeDragFootageIds={vault.activeDragFootageIds}
        onQuickAssignCategory={vault.handleQuickAssignCategory}
        onSelectGroup={vault.handleSelectGroup}
        onSelectMainCategory={vault.handleSelectMainCategory}
        onSelectSubcategory={vault.handleSelectSubcategory}
        onToggleFacetTag={vault.handleToggleFacetTag}
        onClearMainCategoryFilter={() => vault.setSelectedTagFilter([])}
        onSelectAllInMainCategory={(mainTagId) =>
          vault.setSelectedTagFilter([mainTagId])
        }
        onOpenThreeTierManager={() => vault.setIsThreeTierManagerOpen(true)}
        onLaunchEpisodeBuilder={vault.launchEpisodeBuilderForCategory}
        onLaunchEpisodeFromCurrentFilter={vault.handleLaunchEpisodeFromCurrentFilter}
      />

      {/* 2.5 4-Tier Date & Workflow Folder Hierarchy Filter Bar (Year -> Month -> Day -> 2 Workflow Subfolders) */}
      <DateHierarchyFilterBar
        items={vault.categoryScopedFootage}
        filter={vault.dateHierarchyFilter}
        onChange={vault.setDateHierarchyFilter}
      />

      {/* 3. Streamlined Search, Tag-Count & Action Filter Toolbar */}
      <SearchFilterBar
        searchQuery={vault.searchQuery}
        onSearchChange={vault.setSearchQuery}
        selectedTags={vault.selectedTagFilter}
        statusFilter={vault.statusFilter}
        flowFilter={vault.flowFilter}
        actionFilter={vault.actionFilter}
        onActionFilterChange={vault.setActionFilter}
        creatorFilter={vault.creatorFilter}
        onCreatorFilterChange={vault.setCreatorFilter}
        creatorOptions={vault.creatorOptions}
        punchlineFilter={vault.punchlineFilter}
        dataQualityFilter={vault.dataQualityFilter}
        onDataQualityFilterChange={vault.setDataQualityFilter}
        dataQualitySummary={vault.dataQualitySummary}
        tagCountFilter={vault.tagCountFilter}
        onTagCountFilterChange={vault.setTagCountFilter}
        tagCountSummary={vault.tagCountSummary}
        hasCustomFilter={vault.hasHierarchySelection}
        onResetFilters={vault.handleResetFilters}
      />

      {/* 3.5 Sticky Top Staging Quick-Sort Workspace & Undo Notification Dock */}
      <VaultStagingQuickSortBar
        isStagingFilterActive={vault.isStagingFilterActive}
        stagingCount={vault.untaggedFootages.length}
        selectedFootageIds={vault.selectedFootageIdsForBatch}
        activeDragFootageIds={vault.activeDragFootageIds}
        categoryGroupsOverview={vault.categoryGroupsOverview}
        mainCategoriesOverview={vault.mainCategoriesOverview}
        computedFootage={vault.computedFootage}
        lastUndoRecord={vault.lastQuickSortUndoRecord}
        onQuickAssignCategory={vault.handleQuickAssignCategory}
        onUndoLastQuickSort={vault.undoLastQuickSort}
        onDismissUndoRecord={vault.dismissQuickSortUndoRecord}
        onSelectAllInStaging={vault.handleSelectAllInStaging}
        isAllStagingSelected={vault.isAllStagingSelected}
        onClearSelection={vault.handleClearBatchSelection}
      />

      {/* 4. Animated Scope Results Summary, Multi-Select Toolbar & View Mode Switcher */}
      <VaultResultsHeaderBar
        activeScopeDescription={vault.activeScopeDescription}
        filteredCount={vault.filteredCount}
        scopedTotalCount={vault.scopedTotalCount}
        totalVaultCount={vault.totalVaultCount}
        paginatedCount={vault.paginatedFootage.length}
        stagingCount={vault.untaggedFootages.length}
        selectedBatchCount={vault.selectedFootageIdsForBatch.length}
        isAllPaginatedSelected={vault.isAllPaginatedSelected}
        isAllStagingSelected={vault.isAllStagingSelected}
        onToggleSelectAllInPage={vault.handleToggleSelectAllInPage}
        onSelectAllInStaging={vault.handleSelectAllInStaging}
        onClearBatchSelection={vault.handleClearBatchSelection}
        viewMode={vault.viewMode}
        onViewModeChange={vault.setViewMode}
        sortBy={vault.sortBy}
        onSortByChange={vault.setSortBy}
        isServerFetching={vault.isServerFetching}
      />

      {/* 5. Staggered Spring Footage Results (Grid / Table / Empty State / Pagination) */}
      <VaultFootageResultsSection
        resultsTransitionKey={vault.resultsTransitionKey}
        activeScopeDescription={vault.activeScopeDescription}
        viewMode={vault.viewMode}
        filteredCount={vault.filteredCount}
        paginatedFootage={vault.paginatedFootage}
        duplicateReasonsById={vault.duplicateScan.itemReasonsById}
        brokenDriveIssueById={driveAudit.activeIssuesById}
        tagMap={vault.tagMap}
        settings={vault.settings}
        currentPage={vault.currentPage}
        pageSize={vault.pageSize}
        onPageChange={vault.setCurrentPage}
        onPageSizeChange={vault.setPageSize}
        onSelectForTraceability={vault.setTraceabilityFootageId}
        onQuickTagClick={vault.handleToggleTag}
        onSelectWithRange={vault.handleSelectWithRange}
        onStartDragFootage={vault.handleStartDragFootage}
        onEndDragFootage={vault.handleEndDragFootage}
        onResetFilters={vault.handleResetFilters}
        onOpenDirectFootageModal={() => vault.setIsDirectFootageModalOpen(true)}
        sortBy={vault.sortBy}
        onSortByChange={vault.setSortBy}
        isServerFetching={vault.isServerFetching}
        isInitialServerLoading={vault.isInitialServerLoading}
        serverError={vault.serverError}
        onRetryServerQuery={vault.retryServerQuery}
      />

      {/* 6. Fullscreen Dual-Pane Staging Triage Studio Modal */}
      <FullscreenStagingStudioModal
        isOpen={vault.isFullscreenStudioOpen}
        onClose={() => vault.setIsFullscreenStudioOpen(false)}
        categoryGroupsOverview={vault.categoryGroupsOverview}
        mainCategoriesOverview={vault.mainCategoriesOverview}
        lastUndoRecord={vault.lastQuickSortUndoRecord}
        onQuickAssignCategory={vault.handleQuickAssignCategory}
        onUndoLastQuickSort={vault.undoLastQuickSort}
        onDismissUndoRecord={vault.dismissQuickSortUndoRecord}
        onStartDragFootage={vault.handleStartDragFootage}
        onEndDragFootage={vault.handleEndDragFootage}
        onSelectWithRange={vault.handleSelectWithRange}
      />

      {/* 7. LINE OA Webhook Apps Script Generator & Simulator Modal */}
      <LineOaIntegrationModal
        isOpen={isLineOaModalOpen}
        onClose={() => setIsLineOaModalOpen(false)}
        onOpenQuickDriveLinker={() => setIsQuickDriveLinkerOpen(true)}
      />

      {/* 8. Quick Drive Linker Queue Modal */}
      <QuickDriveLinkerModal
        isOpen={isQuickDriveLinkerOpen}
        onClose={() => setIsQuickDriveLinkerOpen(false)}
        onSelectForTraceability={vault.setTraceabilityFootageId}
      />

      {/* 9. Duplicate Footage Review, Survivor Selector & Auto-Merge Modal */}
      <DuplicateMergeModal
        isOpen={isDuplicateMergeModalOpen}
        onClose={() => setIsDuplicateMergeModalOpen(false)}
        duplicateScan={vault.duplicateScan}
      />

      {/* 10. Google Drive Broken-Link Scanner & Team Recovery Modal */}
      <DriveLinkAuditModal
        isOpen={isDriveLinkAuditOpen}
        onClose={() => setIsDriveLinkAuditOpen(false)}
        auditReport={driveAudit.auditReport}
        activeEntries={driveAudit.activeEntries}
        countsByStatus={driveAudit.countsByStatus}
        brokenCount={driveAudit.brokenCount}
        totalClipsWithDriveLink={driveAudit.totalClipsWithDriveLink}
        hasRootFolderConfigured={driveAudit.hasRootFolderConfigured}
        hasChangesCursor={driveAudit.hasChangesCursor}
        lastDeltaSummary={driveAudit.lastDeltaSummary}
        isGoogleDriveConnected={driveAudit.isGoogleDriveConnected}
        connectedDriveEmail={driveAudit.connectedDriveEmail}
        isAdmin={driveAudit.isAdmin}
        isScanning={driveAudit.isScanning}
        progress={driveAudit.progress}
        scanError={driveAudit.scanError}
        busyById={driveAudit.busyById}
        feedbackById={driveAudit.feedbackById}
        onSmartScan={driveAudit.runSmartScan}
        onStartScan={driveAudit.startScan}
        onCancelScan={driveAudit.cancelScan}
        onRecheckSingle={driveAudit.recheckSingleClip}
        onUntrash={driveAudit.untrashClip}
        onRelink={driveAudit.relinkClip}
        onDelete={driveAudit.deleteBrokenClip}
        onConnectDrive={driveAudit.connectGoogleDrive}
        onOpenTraceability={vault.setTraceabilityFootageId}
        onFilterInVault={() => vault.setActionFilter('BROKEN_DRIVE_ONLY')}
      />
    </div>
  );
};

