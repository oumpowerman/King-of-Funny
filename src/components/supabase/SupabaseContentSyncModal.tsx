import React, { useState } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle2,
  Settings,
  Cloud,
  AlertCircle,
  ArrowRight,
  SearchX,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { useCMS } from '../../context/CMSContext';
import { Episode } from '../../types/episode.types';
import {
  SupabaseContentPayload,
  SupabaseSyncProgress,
  SupabaseSyncReport,
  SupabaseSyncRowState,
} from '../../types/supabaseSync.types';
import { batchSyncToSupabase } from '../../services/supabaseService';
import { mapEpisodeToSupabasePayload } from '../../utils/supabasePayloadMapper';
import { SupabaseSyncRowView } from './SupabaseSyncRowView';
import { SupabasePayloadPreviewModal } from './SupabasePayloadPreviewModal';
import { SupabaseRowEditModal } from './SupabaseRowEditModal';
import { SupabaseSyncProgressView } from './SupabaseSyncProgressView';
import { SupabaseSyncReportView } from './SupabaseSyncReportView';
import { SupabasePaginationBar } from './SupabasePaginationBar';
import { SupabaseSyncToolbar } from './SupabaseSyncToolbar';
import { SupabaseStatusIndicator } from './SupabaseStatusIndicator';
import { useSupabaseCloudSync } from './useSupabaseCloudSync';
import { useSupabaseSyncRows } from './useSupabaseSyncRows';
import { formatThaiSyncTimestamp } from './supabaseRowMatcher';

interface SupabaseContentSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenConfig: () => void;
}

export const SupabaseContentSyncModal: React.FC<
  SupabaseContentSyncModalProps
> = ({ isOpen, onClose, onOpenConfig }) => {
  const {
    episodes,
    batchUpsertEpisodes,
    tagMap,
    computedFootageMap,
    settings,
    supabaseSyncPresetFilter,
    clearSupabaseSyncPresetFilter,
  } = useCMS();

  const {
    config,
    updateConfigAndSync,
    rowDrafts,
    isCloudDraftsCompacted,
    persistRowsToDrafts,
    handleResetAllRowDrafts,
  } = useSupabaseCloudSync(isOpen);

  const {
    rows,
    filteredRows,
    paginatedRows,
    episodeMetaMap,
    isLoadingExisting,
    hasCheckedThisSession,
    lastCheckSummary,
    dedupProgressLabel,
    runSmartDeltaCheck,
    runFullVerifyCheck,
    activeTab,
    setActiveTab,
    seriesFilter,
    setSeriesFilter,
    archiveCategoryFilter,
    setArchiveCategoryFilter,
    readinessFilter,
    setReadinessFilter,
    searchQuery,
    setSearchQuery,
    onlySelectedFilter,
    setOnlySelectedFilter,
    seriesFilterOptions,
    archiveCategoryOptions,
    readinessCounts,
    hasActiveFilters,
    resetAllFilters,
    currentPage,
    totalPages,
    pageSize,
    setCurrentPage,
    setPageSize,
    stats,
    applyRowsUpdate,
    setRowsSelection,
    handleSelectOnlyFiltered,
    handleSelectAllFiltered,
    handleClearSelectionsOutsideFilter,
    handleDeselectSkippedDuplicates,
    handleSetSelectedDuplicatesToUpdate,
    handleSelectAllNew,
    handleDeselectAll,
    handleResetRowsToDefaults,
    handleUpdateRow,
    handleToggleSelectRow,
    handleBatchSetStatus,
    handleBatchSetChannel,
    handleBatchTogglePlatform,
    handleBatchToggleAssets,
    handleBatchSetPillar,
    handleBatchSetCategory,
    handleMarkAsSent,
    handleUnmarkSent,
    handleBatchMarkAsSent,
  } = useSupabaseSyncRows({
    isOpen,
    episodes,
    tagMap,
    computedFootageMap,
    settings,
    config,
    rowDrafts,
    presetFilter: supabaseSyncPresetFilter,
    onConsumePresetFilter: clearSupabaseSyncPresetFilter,
    persistRowsToDrafts,
    handleResetAllRowDrafts,
    onUpdateConfig: updateConfigAndSync,
    onPersistEpisodeSyncUpdates: batchUpsertEpisodes,
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<SupabaseSyncProgress | null>(null);
  const [report, setReport] = useState<SupabaseSyncReport | null>(null);
  const [syncErrorMessage, setSyncErrorMessage] = useState<string | null>(null);

  const [previewPayload, setPreviewPayload] =
    useState<SupabaseContentPayload | null>(null);
  const [previewTitle, setPreviewTitle] = useState('');
  const [editingRowState, setEditingRowState] = useState<{
    row: SupabaseSyncRowState;
    displayCategory: string | null;
  } | null>(null);

  const isConfigured = Boolean(config.url && config.anonKey);

  const isAllCurrentPageSelected =
    paginatedRows.length > 0 && paginatedRows.every((r) => r.isSelected);
  const isAllFilteredSelected =
    filteredRows.length > 0 && filteredRows.every((r) => r.isSelected);

  const handleToggleAutoCheckOnOpen = () => {
    const nextValue = !Boolean(config.autoCheckOnModalOpen);
    updateConfigAndSync({ autoCheckOnModalOpen: nextValue });
    if (
      nextValue &&
      !hasCheckedThisSession &&
      !isLoadingExisting &&
      isConfigured
    ) {
      void runSmartDeltaCheck();
    }
  };

  const handlePreviewPayload = (row: SupabaseSyncRowState) => {
    const payload = mapEpisodeToSupabasePayload(row, config, {
      tagMap,
      computedFootageMap,
    });
    setPreviewPayload(payload);
    setPreviewTitle(row.episode.title);
  };

  const handleExecuteSync = async () => {
    if (stats.selectedSendableCount === 0) return;
    setIsProcessing(true);
    setSyncErrorMessage(null);
    setReport(null);
    try {
      const res = await batchSyncToSupabase(
        config,
        rows,
        (p) => {
          setProgress(p);
        },
        { tagMap, computedFootageMap }
      );

      const syncedAtIso = new Date().toISOString();
      const episodeById = new Map<string, Episode>();
      episodes.forEach((ep) => episodeById.set(ep.id, ep));

      const stampedEpisodes: Episode[] = [];
      const stampedByEpisodeId = new Map<string, Episode>();
      res.items.forEach((item) => {
        if (
          (item.action === 'INSERTED' || item.action === 'UPDATED') &&
          item.episodeId &&
          item.id
        ) {
          const targetEp = episodeById.get(item.episodeId);
          if (targetEp) {
            const stamped: Episode = {
              ...targetEp,
              supabaseSyncInfo: {
                recordId: item.id,
                syncedAt: syncedAtIso,
                channelId: item.channelId || '',
                status: item.status || '',
              },
            };
            stampedEpisodes.push(stamped);
            stampedByEpisodeId.set(stamped.id, stamped);
          }
        }
      });

      if (stampedEpisodes.length > 0) {
        applyRowsUpdate((prev) =>
          prev.map((r) => {
            const stamped = stampedByEpisodeId.get(r.episode.id);
            if (!stamped || !stamped.supabaseSyncInfo) return r;
            return {
              ...r,
              episode: stamped,
              matchStatus: 'SENT',
              existingRecordId: stamped.supabaseSyncInfo.recordId,
              existingCreatedAt: stamped.supabaseSyncInfo.syncedAt,
              existingStatus: stamped.supabaseSyncInfo.status,
              isSelected: false,
              upsertMode: 'SKIP',
            };
          })
        );
        await batchUpsertEpisodes(stampedEpisodes);
      }

      if (res.insertedCount + res.updatedCount > 0) {
        updateConfigAndSync({
          lastExportSyncedAt: syncedAtIso,
        });
      }

      setReport(res);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      setSyncErrorMessage(`เกิดข้อผิดพลาดในการซิงก์: ${errorMessage}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const currentChannelName =
    config.channels.find((c) => c.id === config.targetChannelId)?.name ||
    'ช่องเริ่มต้น';

  const savedDraftOverridesCount = Object.keys(rowDrafts).length;
  const sendableCount = stats.selectedSendableCount;
  const skippedSelectedCount = stats.selectedSkippedCount;

  return (
    <>
      <BaseModal
        isOpen={isOpen}
        onClose={onClose}
        closeOnEsc={!previewPayload && !editingRowState}
        maxWidthClass="max-w-[96vw] xl:max-w-[1480px]"
        heightClass="h-[94dvh] sm:h-[92dvh]"
        icon={<Database className="w-4 h-4 text-indigo-600" />}
        title="ส่งออกคลิปหลักสู่ Kontent OS"
        subtitle={
          isConfigured ? (
            <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500 tabular-nums">
              <span className="font-medium text-indigo-700">
                {currentChannelName}
              </span>
              <span className="text-indigo-200" aria-hidden="true">
                ·
              </span>
              <span>
                เช็คซ้ำ {formatThaiSyncTimestamp(config.lastDedupCheckedAt)}
              </span>
              <span className="text-indigo-200" aria-hidden="true">
                ·
              </span>
              <span>
                ส่งออก {formatThaiSyncTimestamp(config.lastExportSyncedAt)}
              </span>
            </span>
          ) : undefined
        }
        headerRight={
          <div className="flex items-center gap-2">
            <SupabaseStatusIndicator variant="modal" />
            <button
              type="button"
              onClick={onOpenConfig}
              title="ตั้งค่าเชื่อมต่อ Kontent OS"
              aria-label="ตั้งค่าเชื่อมต่อ Kontent OS"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/90 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">ตั้งค่าเชื่อมต่อ</span>
            </button>
          </div>
        }
        footer={
          !isProcessing && !report && isConfigured ? (
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              {/* Concise Summary */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 min-w-0">
                {stats.selectedCount > 0 ? (
                  <>
                    <span className="truncate">
                      {sendableCount > 0 ? (
                        <>
                          พร้อมส่งจริง{' '}
                          <strong className="font-mono tabular-nums text-slate-800">
                            {sendableCount.toLocaleString()}
                          </strong>
                          {' ('}
                          {stats.selectedNewCount > 0 && (
                            <strong className="text-emerald-700">
                              ใหม่{' '}
                              <span className="font-mono tabular-nums">
                                {stats.selectedNewCount.toLocaleString()}
                              </span>
                            </strong>
                          )}
                          {stats.selectedNewCount > 0 &&
                            stats.selectedDupUpdateCount > 0 && (
                              <span className="text-slate-300"> + </span>
                            )}
                          {stats.selectedDupUpdateCount > 0 && (
                            <strong className="text-amber-700">
                              อัปเดตทับ{' '}
                              <span className="font-mono tabular-nums">
                                {stats.selectedDupUpdateCount.toLocaleString()}
                              </span>
                            </strong>
                          )}
                          {')'}
                        </>
                      ) : (
                        <strong className="text-amber-800">
                          ยังไม่มีรายการที่จะส่งจริง
                        </strong>
                      )}
                      <span className="text-slate-400">
                        {' '}
                        · ช่อง {currentChannelName}
                      </span>
                    </span>

                    {skippedSelectedCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-900">
                        <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                        <span>
                          ข้ามซ้ำ{' '}
                          <strong className="font-mono tabular-nums">
                            {skippedSelectedCount.toLocaleString()}
                          </strong>
                        </span>
                        <span className="text-amber-300" aria-hidden="true">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={handleDeselectSkippedDuplicates}
                          className="underline font-bold text-amber-900 hover:text-rose-700 cursor-pointer"
                          title="ยกเลิกติ๊กเฉพาะรายการที่ส่งแล้ว/ซ้ำซึ่งตั้งค่าเป็นข้าม"
                        >
                          ไม่เลือกซ้ำ
                        </button>
                        <span className="text-amber-300" aria-hidden="true">
                          /
                        </span>
                        <button
                          type="button"
                          onClick={handleSetSelectedDuplicatesToUpdate}
                          className="underline font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer"
                          title="เปลี่ยนรายการที่ติ๊กไว้ทั้งหมดเป็นโหมดอัปเดตทับใน Kontent OS"
                        >
                          อัปเดตทับ
                        </button>
                      </span>
                    )}
                  </>
                ) : (
                  <span>
                    ทั้งหมด{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-700">
                      {stats.total.toLocaleString()}
                    </span>{' '}
                    เรื่อง · เลือกรายการเพื่อส่งออก
                  </span>
                )}

                {hasActiveFilters && stats.selectedOutsideFilterCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-700">
                    <AlertCircle className="w-3 h-3 text-slate-500 shrink-0" />
                    <span>
                      อยู่นอกตัวกรอง{' '}
                      <strong className="font-mono tabular-nums">
                        {stats.selectedOutsideFilterCount.toLocaleString()}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleClearSelectionsOutsideFilter}
                      className="underline font-bold text-slate-800 hover:text-rose-700 cursor-pointer"
                    >
                      ตัดออก
                    </button>
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleExecuteSync}
                  disabled={sendableCount === 0 || isLoadingExisting}
                  title={
                    stats.selectedCount > 0 && sendableCount === 0
                      ? 'รายการที่ติ๊กไว้ทั้งหมดส่งแล้วและตั้งเป็นข้าม กด "อัปเดตทับ" หากต้องการส่งทับ หรือเลือกคลิปใหม่'
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                    sendableCount > 0 && !isLoadingExisting
                      ? 'bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white shadow-xs cursor-pointer'
                      : 'bg-slate-100 text-slate-400 border border-slate-200/80 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="font-mono tabular-nums">
                    {sendableCount > 0
                      ? `ส่งเข้า Kontent OS (${sendableCount.toLocaleString()})`
                      : stats.selectedCount > 0
                      ? `ข้ามซ้ำทั้งหมด (${skippedSelectedCount.toLocaleString()})`
                      : 'เลือกคลิปที่จะส่ง'}
                  </span>
                  {sendableCount > 0 && (
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          ) : undefined
        }
        bodyClassName="p-0 bg-slate-50/40 flex flex-col overflow-hidden"
      >
        {/* Unconfigured State */}
        {!isConfigured ? (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <div className="max-w-sm space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50 to-pink-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600">
                <Database className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-800">
                  ยังไม่ได้ตั้งค่าเชื่อมต่อ Kontent OS
                </h3>
                <p className="text-xs text-slate-500">
                  ระบุ Project URL และ API Key เพื่อเชื่อมต่อและซิงก์ให้ทีมทุกเครื่อง
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenConfig}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white shadow-xs transition-colors cursor-pointer"
              >
                ตั้งค่าเชื่อมต่อ
              </button>
            </div>
          </div>
        ) : isProcessing && progress ? (
          <div className="flex-1 flex items-center justify-center overflow-y-auto scrollbar-thin">
            <SupabaseSyncProgressView progress={progress} />
          </div>
        ) : report ? (
          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <SupabaseSyncReportView
              report={report}
              onClose={() => {
                setReport(null);
                onClose();
              }}
            />
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Inline Error Banner */}
            {syncErrorMessage && (
              <div className="px-4 py-2 bg-rose-50 border-b border-rose-200/80 text-xs text-rose-700 font-medium flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span className="truncate">{syncErrorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSyncErrorMessage(null)}
                  className="text-rose-600 hover:text-rose-800 underline text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  ปิด
                </button>
              </div>
            )}

            {/* Cloud 1 MB Protection Notice */}
            {isCloudDraftsCompacted && (
              <div className="px-4 py-1.5 bg-sky-50/80 border-b border-sky-200/80 text-[11px] text-sky-800 flex items-center gap-2 shrink-0">
                <Cloud className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>
                  รายการปรับแต่งมีจำนวนมาก ระบบคัดเฉพาะการแก้ไขสำคัญขึ้น Cloud เพื่อประหยัดพื้นที่
                </span>
              </div>
            )}

            {/* Pastel Toolbar + Unified Selection Bar */}
            <SupabaseSyncToolbar
              activeTab={activeTab}
              onTabChange={setActiveTab}
              seriesFilter={seriesFilter}
              onSeriesFilterChange={setSeriesFilter}
              archiveCategoryFilter={archiveCategoryFilter}
              onArchiveCategoryFilterChange={setArchiveCategoryFilter}
              readinessFilter={readinessFilter}
              onReadinessFilterChange={setReadinessFilter}
              seriesFilterOptions={seriesFilterOptions}
              archiveCategoryOptions={archiveCategoryOptions}
              readinessCounts={readinessCounts}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={resetAllFilters}
              autoCheckOnModalOpen={Boolean(config.autoCheckOnModalOpen)}
              onToggleAutoCheckOnOpen={handleToggleAutoCheckOnOpen}
              onRunSmartDeltaCheck={() => void runSmartDeltaCheck()}
              onRunFullVerifyCheck={() => void runFullVerifyCheck()}
              isLoadingExisting={isLoadingExisting}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onlySelectedFilter={onlySelectedFilter}
              onToggleOnlySelectedFilter={() =>
                setOnlySelectedFilter((prev) => !prev)
              }
              stats={stats}
              config={config}
              savedDraftOverridesCount={savedDraftOverridesCount}
              onSelectOnlyFiltered={handleSelectOnlyFiltered}
              onSelectAllNew={handleSelectAllNew}
              onDeselectAll={handleDeselectAll}
              onResetAllRowDrafts={handleResetRowsToDefaults}
              onBatchSetStatus={handleBatchSetStatus}
              onBatchSetChannel={handleBatchSetChannel}
              onBatchTogglePlatform={handleBatchTogglePlatform}
              onBatchToggleAssets={handleBatchToggleAssets}
              onBatchSetPillar={handleBatchSetPillar}
              onBatchSetCategory={handleBatchSetCategory}
              onBatchMarkAsSent={handleBatchMarkAsSent}
            />

            {/* Subtle Check Result Strip */}
            {!isLoadingExisting && lastCheckSummary && (
              <div className="px-4 sm:px-5 py-1.5 bg-sky-50/70 border-b border-sky-100 text-[11px] text-sky-800 flex items-center gap-2 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">{lastCheckSummary}</span>
              </div>
            )}

            {/* Table Area */}
            <div className="flex-1 min-h-0 overflow-auto scrollbar-thin bg-white">
              {isLoadingExisting ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center mx-auto">
                    <RefreshCw className="w-5 h-5 animate-spin text-indigo-500" />
                  </div>
                  <div className="text-xs font-bold text-slate-700">
                    {dedupProgressLabel}
                  </div>
                </div>
              ) : filteredRows.length === 0 ? (
                <div className="p-12 text-center space-y-3 text-xs text-slate-500">
                  <div className="w-11 h-11 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-center mx-auto text-slate-400">
                    <SearchX className="w-5 h-5" />
                  </div>
                  <div>ไม่พบรายการคลิปที่ตรงกับเงื่อนไข</div>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 hover:bg-indigo-100/70 transition-colors cursor-pointer"
                    >
                      ล้างตัวกรองทั้งหมด
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full min-w-[680px] text-left border-collapse">
                  <thead className="bg-slate-50/90 text-[11px] font-semibold text-slate-500 border-b border-indigo-100/80 sticky top-0 z-10 select-none backdrop-blur-xs">
                    <tr>
                      <th className="px-3 py-2 text-center w-10">
                        <input
                          type="checkbox"
                          checked={isAllCurrentPageSelected}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setRowsSelection((prev) => {
                              const idsToToggle = new Set(
                                paginatedRows.map((pr) => pr.episode.id)
                              );
                              return prev.map((r) =>
                                idsToToggle.has(r.episode.id)
                                  ? { ...r, isSelected: checked }
                                  : r
                              );
                            });
                          }}
                          title="เลือกหรือยกเลิกทั้งหมดเฉพาะหน้านี้"
                          aria-label="เลือกทั้งหมดในหน้านี้"
                          className="w-4 h-4 rounded accent-indigo-600 border-indigo-200 focus:ring-indigo-300 cursor-pointer"
                        />
                      </th>
                      <th className="px-3 py-2">คลิปหลัก &amp; สถานะ</th>
                      <th className="px-3 py-2 text-right">
                        ค่าส่งออก (คลิกแถวเพื่อแก้ไข)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRows.map((row) => {
                      const meta = episodeMetaMap.get(row.episode.id);
                      return (
                        <SupabaseSyncRowView
                          key={row.episode.id}
                          row={row}
                          config={config}
                          tagMap={tagMap}
                          seriesName={meta?.seriesName}
                          completeness={meta?.completeness}
                          onToggleSelect={handleToggleSelectRow}
                          onUpdateRow={handleUpdateRow}
                          onOpenRowEdit={(targetRow, displayCategory) =>
                            setEditingRowState({
                              row: targetRow,
                              displayCategory,
                            })
                          }
                          onPreviewPayload={handlePreviewPayload}
                          onMarkAsSent={handleMarkAsSent}
                          onUnmarkSent={handleUnmarkSent}
                        />
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Bar */}
            {!isLoadingExisting && filteredRows.length > 0 && (
              <SupabasePaginationBar
                currentPage={currentPage}
                totalPages={totalPages}
                pageSize={pageSize}
                totalFilteredCount={filteredRows.length}
                currentPageItemCount={paginatedRows.length}
                isAllCurrentPageSelected={isAllCurrentPageSelected}
                isAllFilteredSelected={isAllFilteredSelected}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                onSelectAllFiltered={handleSelectAllFiltered}
              />
            )}
          </div>
        )}
      </BaseModal>

      {/* Per-Row Description & Pillar/Category Modal */}
      <SupabaseRowEditModal
        row={editingRowState?.row || null}
        displayCategory={editingRowState?.displayCategory || null}
        onClose={() => setEditingRowState(null)}
        onSave={handleUpdateRow}
      />

      {/* JSON Payload Preview Modal */}
      <SupabasePayloadPreviewModal
        isOpen={Boolean(previewPayload)}
        onClose={() => setPreviewPayload(null)}
        payload={previewPayload}
        title={previewTitle}
      />
    </>
  );
};
