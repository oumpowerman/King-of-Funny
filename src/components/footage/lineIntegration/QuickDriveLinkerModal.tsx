import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FolderCheck,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import { useDebouncedCloudSync } from '../../../hooks/useDebouncedCloudSync';
import type { ComputedFootage, Footage } from '../../../types/footage.types';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import {
  BatchLocalVideoDraft,
  matchLocalVideoFilesToQueue,
} from '../../../utils/batchLocalMp4Matcher';
import {
  buildFootageCatchphraseUpdate,
  extractDefaultRankFields,
} from '../../../utils/episodeScriptGenerator';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import {
  DEFAULT_DATE_HIERARCHY_FILTER,
  DateHierarchyFilterState,
  isDateHierarchyFilterActive,
  matchesDateHierarchyFilter,
} from '../../../utils/thaiDateHierarchy';
import { BaseModal } from '../../ui/BaseModal';
import { CloudSyncFooterBar } from '../../ui/CloudSyncFooterBar';
import { DriveAutoUploadControlPanel } from './DriveAutoUploadControlPanel';
import { DriveSettingsAndHealthPanel } from './DriveSettingsAndHealthPanel';
import { MultiLocalMp4BatchPanel } from './MultiLocalMp4BatchPanel';
import { QuickDriveDeleteConfirmModal } from './QuickDriveDeleteConfirmModal';
import { QuickDriveFilterBar } from './QuickDriveFilterBar';
import { QuickDriveLinkerRowCard } from './QuickDriveLinkerRowCard';
import {
  QuickDriveModalTab,
  QuickDriveModalTabBar,
} from './QuickDriveModalTabBar';
import { useCloudDriveAutoUploadConfig } from './useCloudDriveAutoUploadConfig';
import { useProviderHealthMonitor } from './useProviderHealthMonitor';
import { useQuickDriveBatchUpload } from './useQuickDriveBatchUpload';

interface QuickDriveLinkerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectForTraceability?: (footageId: string) => void;
}

const DEBOUNCE_DELAY_MS = 550;

export const QuickDriveLinkerModal: React.FC<QuickDriveLinkerModalProps> = ({
  isOpen,
  onClose,
  onSelectForTraceability,
}) => {
  const {
    computedFootage,
    computedFootageMap,
    updateFootage,
    batchDeleteFootage,
    settings,
    updateSettings,
    traceabilityFootageId,
    selectedEpisodeDetailId,
    isSourceSplitterModalOpen,
    previewFootageId,
  } = useCMS();
  const {
    currentUser,
    userProfile,
    driveAccessToken,
    isGoogleDriveConnected,
    signInWithGoogle,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<QuickDriveModalTab>('QUEUE');
  const [scopeFilter, setScopeFilter] = useState<'SOCIAL_ONLY' | 'ALL_MISSING'>(
    'ALL_MISSING'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [dateHierarchyFilter, setDateHierarchyFilter] =
    useState<DateHierarchyFilterState>(DEFAULT_DATE_HIERARCHY_FILTER);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Keep track of IDs that were missing Drive when the modal opened so rows don't abruptly disappear mid-typing
  const [sessionTargetIds, setSessionTargetIds] = useState<string[]>([]);

  // Shared Supabase Drive Auto-Uploader Configuration & State
  const {
    autoUploadConfig,
    savedFolders,
    cloudSyncState,
    cloudSyncError,
    folderResolutionStatus,
    folderResolutionMessage,
    deletingFolderId,
    handleUpdateConfig: handleUpdateAutoUploadConfig,
    handleSelectSavedFolderPreset,
    handleDeleteSavedFolderPreset,
    handleRetryCloudSync,
  } = useCloudDriveAutoUploadConfig({
    isOpen,
    settings,
    updateSettings,
    driveAccessToken,
    userEmail: currentUser?.email || userProfile?.displayName,
  });

  const healthMonitor = useProviderHealthMonitor(isOpen);

  const [dragOverFootageId, setDragOverFootageId] = useState<string | null>(
    null
  );
  const [isSigningInDrive, setIsSigningInDrive] = useState<boolean>(false);
  const [autoFollowActive, setAutoFollowActive] = useState<boolean>(true);
  const [localVideoDrafts, setLocalVideoDrafts] = useState<
    BatchLocalVideoDraft[]
  >([]);
  const [skipAlreadyLinkedLocalTargets, setSkipAlreadyLinkedLocalTargets] =
    useState<boolean>(true);
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<{
    footage: ComputedFootage;
    liveTitle: string;
  } | null>(null);
  const [isDeletingFootage, setIsDeletingFootage] = useState<boolean>(false);
  const [deleteCloudError, setDeleteCloudError] = useState<string | null>(null);
  const cardRefsMap = useRef<Map<string, HTMLDivElement>>(new Map());

  const {
    summary: syncSummary,
    getFieldValue,
    getItemStatus,
    scheduleUpdate,
    flushItem,
    flushAll,
    retryItem,
    retryAllFailed,
    discardItem,
    resetSession,
  } = useDebouncedCloudSync<Footage>({
    delayMs: DEBOUNCE_DELAY_MS,
    onCommit: updateFootage,
  });

  const handleConnectGoogleDrive = useCallback(async () => {
    setIsSigningInDrive(true);
    try {
      await signInWithGoogle();
    } catch {
      // handled in AuthContext
    } finally {
      setIsSigningInDrive(false);
    }
  }, [signInWithGoogle]);

  // Also include any newly arrived footage from LINE OA while the modal is open
  const queueFootages = useMemo(() => {
    const sessionSet = new Set(sessionTargetIds);
    return computedFootage.filter(
      (ft) => sessionSet.has(ft.id) || !hasRealDriveLink(ft.driveFileUrl)
    );
  }, [computedFootage, sessionTargetIds]);

  const socialOnlyCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(
          ft.id,
          'driveFileUrl',
          ft.driveFileUrl || ''
        );
        return Boolean(ft.originalUrl?.trim()) && !hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const remainingMissingCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(
          ft.id,
          'driveFileUrl',
          ft.driveFileUrl || ''
        );
        return !hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const completedInSessionCount = useMemo(
    () =>
      queueFootages.filter((ft) => {
        const liveDrive = getFieldValue(
          ft.id,
          'driveFileUrl',
          ft.driveFileUrl || ''
        );
        return hasRealDriveLink(liveDrive);
      }).length,
    [queueFootages, getFieldValue]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return queueFootages.filter((ft) => {
      if (scopeFilter === 'SOCIAL_ONLY' && !ft.originalUrl?.trim()) {
        return false;
      }
      if (!matchesDateHierarchyFilter(ft, dateHierarchyFilter)) {
        return false;
      }
      if (!q) return true;
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      const basePunchline =
        typeof ft.punchlineNote === 'string'
          ? ft.punchlineNote
          : extractDefaultRankFields(ft).punchlineNote;
      const livePunchline =
        getFieldValue(ft.id, 'punchlineNote', basePunchline) ?? '';
      return (
        ft.id.toLowerCase().includes(q) ||
        liveTitle.toLowerCase().includes(q) ||
        livePunchline.toLowerCase().includes(q) ||
        (ft.originalUrl || '').toLowerCase().includes(q)
      );
    });
  }, [
    queueFootages,
    scopeFilter,
    dateHierarchyFilter,
    searchQuery,
    getFieldValue,
  ]);

  const eligibleSocialQueueItems = useMemo(
    () =>
      filteredItems.filter((ft) => {
        const liveDrive = getFieldValue(
          ft.id,
          'driveFileUrl',
          ft.driveFileUrl || ''
        );
        return Boolean(ft.originalUrl?.trim()) && !hasRealDriveLink(liveDrive);
      }),
    [filteredItems, getFieldValue]
  );

  const {
    itemUploadProgressMap,
    batchStatus,
    localBatchUploadStatus,
    resetBatchState,
    abortBatch,
    handleSingleItemAutoUpload,
    handleStartBatchQueue,
    handleStopBatchQueue,
    handleStartLocalFilesBatchUpload,
    handleStopLocalFilesBatchUpload,
  } = useQuickDriveBatchUpload({
    driveAccessToken,
    autoUploadConfig,
    eligibleSocialQueueItems,
    getFieldValue,
    scheduleUpdate,
    onConnectGoogleDrive: handleConnectGoogleDrive,
  });

  useEffect(() => {
    if (isOpen) {
      resetSession();
      const missingIds = computedFootage
        .filter((ft) => !hasRealDriveLink(ft.driveFileUrl))
        .map((ft) => ft.id);
      setSessionTargetIds(missingIds);
      resetBatchState();
      setLocalVideoDrafts([]);
      setSkipAlreadyLinkedLocalTargets(true);
      setPendingDeleteTarget(null);
      setIsDeletingFootage(false);
      setDeleteCloudError(null);
      setActiveTab('QUEUE');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const activeBatchFootageId = batchStatus.isRunning
    ? batchStatus.currentFootageId
    : localBatchUploadStatus.isRunning
    ? localBatchUploadStatus.currentFootageId
    : undefined;

  // Smoothly auto-scroll to the active card during batch execution when Auto-Follow is enabled
  useEffect(() => {
    if (!autoFollowActive || !activeBatchFootageId || activeTab !== 'QUEUE') {
      return;
    }
    const el = cardRefsMap.current.get(activeBatchFootageId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [autoFollowActive, activeBatchFootageId, activeTab]);

  const handleCloseModal = useCallback(() => {
    abortBatch();
    void flushAll();
    onClose();
  }, [abortBatch, flushAll, onClose]);

  const handleRequestDeleteFootage = useCallback(
    (ft: Footage) => {
      if (isDeletingFootage) return;
      const computed = computedFootageMap[ft.id] || {
        ...ft,
        usageHistory: [],
        lastUsedDate: null,
        totalUsageCount: 0,
        cooldownStatus: 'READY_FRESH' as const,
        daysRemaining: 0,
      };
      setDeleteCloudError(null);
      setPendingDeleteTarget({
        footage: computed,
        liveTitle: getFieldValue(ft.id, 'title', ft.title),
      });
    },
    [computedFootageMap, getFieldValue, isDeletingFootage]
  );

  const handleConfirmDeleteFootage = useCallback(
    async (footageId: string) => {
      if (isDeletingFootage) return;
      setIsDeletingFootage(true);
      setDeleteCloudError(null);
      discardItem(footageId);
      try {
        const result = await batchDeleteFootage([footageId]);
        setSessionTargetIds((prev) => prev.filter((id) => id !== footageId));
        setLocalVideoDrafts((prev) =>
          prev.map((d) =>
            d.matchedFootageId === footageId
              ? {
                  ...d,
                  matchedFootageId: null,
                  matchSource: 'UNMATCHED',
                  status: d.status === 'SKIPPED' ? 'PENDING' : d.status,
                  errorMessage: undefined,
                }
              : d
          )
        );
        if (result.cloudSynced) {
          setPendingDeleteTarget(null);
        } else {
          setDeleteCloudError(
            result.cloudError || 'ไม่สามารถซิงก์คำสั่งลบบน Cloud ได้'
          );
        }
      } finally {
        setIsDeletingFootage(false);
      }
    },
    [batchDeleteFootage, discardItem, isDeletingFootage]
  );

  const handleCopyFileName = async (id: string, fileName: string) => {
    try {
      await navigator.clipboard.writeText(fileName);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleDrivePaste = (
    id: string,
    e: React.ClipboardEvent<HTMLInputElement>
  ) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (/^https?:\/\/\S+/i.test(pasted)) {
      e.preventDefault();
      scheduleUpdate(id, { driveFileUrl: pasted }, { immediate: true });
    }
  };

  const handleCardFileDrop = (
    ft: Footage,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFootageId(null);

    const droppedFile = e.dataTransfer?.files?.[0];
    if (!droppedFile) return;
    void handleSingleItemAutoUpload(ft, droppedFile);
  };

  const handleAddLocalVideoFiles = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      setLocalVideoDrafts((prev) => {
        const added = matchLocalVideoFilesToQueue({
          files,
          queueFootages,
          getLiveTitle: (ft) => getFieldValue(ft.id, 'title', ft.title),
          existingDrafts: prev,
        });
        return added.length > 0 ? [...prev, ...added] : prev;
      });
    },
    [queueFootages, getFieldValue]
  );

  const handleChangeLocalDraftTarget = useCallback(
    (draftId: string, nextFootageId: string | null) => {
      setLocalVideoDrafts((prev) =>
        prev.map((d) =>
          d.draftId === draftId
            ? {
                ...d,
                matchedFootageId: nextFootageId,
                matchSource: nextFootageId ? 'MANUAL' : 'UNMATCHED',
                status:
                  d.status === 'SKIPPED' || d.status === 'ERROR'
                    ? 'PENDING'
                    : d.status,
                errorMessage: undefined,
              }
            : d
        )
      );
    },
    []
  );

  const handleUpdateLocalDraftStatus = useCallback(
    (
      draftId: string,
      patch: Partial<Pick<BatchLocalVideoDraft, 'status' | 'errorMessage'>>
    ) => {
      setLocalVideoDrafts((prev) =>
        prev.map((d) => (d.draftId === draftId ? { ...d, ...patch } : d))
      );
    },
    []
  );

  const handleRemoveLocalDraft = useCallback((draftId: string) => {
    setLocalVideoDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
  }, []);

  const handleClearLocalDrafts = useCallback(() => {
    setLocalVideoDrafts([]);
  }, []);

  const handleToggleSkipAlreadyLinked = useCallback((nextSkip: boolean) => {
    setSkipAlreadyLinkedLocalTargets(nextSkip);
    if (!nextSkip) {
      setLocalVideoDrafts((prev) =>
        prev.map((d) =>
          d.status === 'SKIPPED'
            ? { ...d, status: 'PENDING', errorMessage: undefined }
            : d
        )
      );
    }
  }, []);

  const getLiveFootageTitle = useCallback(
    (ft: Footage) => getFieldValue(ft.id, 'title', ft.title),
    [getFieldValue]
  );

  const getLiveFootageDriveUrl = useCallback(
    (ft: Footage) => getFieldValue(ft.id, 'driveFileUrl', ft.driveFileUrl || ''),
    [getFieldValue]
  );

  const hasResolvedRootFolder = Boolean(
    extractGoogleDriveFolderId(autoUploadConfig.rootParentFolderUrlOrId)
  );
  const hasSettingsAttention =
    !hasResolvedRootFolder ||
    healthMonitor.healthSnapshot.rapidApiQuota?.status === 'EXHAUSTED' ||
    healthMonitor.healthSnapshot.rapidApiQuota?.status === 'AUTH_ERROR';

  const headerRight = (
    <div className="flex items-center gap-2 text-xs font-mono tabular-nums shrink-0 pr-1">
      {completedInSessionCount > 0 && (
        <>
          <span className="hidden sm:inline font-bold text-emerald-700">
            ผูกแล้ว {completedInSessionCount}
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            ·
          </span>
        </>
      )}
      <span className="font-extrabold text-rose-600">
        ค้าง {remainingMissingCount}
      </span>
    </div>
  );

  const headerContent = (
    <QuickDriveModalTabBar
      activeTab={activeTab}
      onTabChange={setActiveTab}
      remainingMissingCount={remainingMissingCount}
      localDraftCount={localVideoDrafts.length}
      isLocalBatchUploading={localBatchUploadStatus.isRunning}
      hasSettingsAttention={hasSettingsAttention}
    />
  );

  const footer = (
    <CloudSyncFooterBar
      summary={syncSummary}
      idleMessage="บันทึกอัตโนมัติขึ้น Cloud"
      debounceMs={DEBOUNCE_DELAY_MS}
      onFlushAll={() => void flushAll()}
      onRetryAll={() => void retryAllFailed()}
      onClose={handleCloseModal}
    />
  );

  const isStackedModalOpen = Boolean(
    pendingDeleteTarget ||
      traceabilityFootageId ||
      selectedEpisodeDetailId ||
      isSourceSplitterModalOpen ||
      previewFootageId
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleCloseModal}
      closeOnEsc={!isStackedModalOpen}
      closeOnBackdropClick={!isStackedModalOpen}
      title="คิวลิงก์ Google Drive"
      icon={<FolderCheck className="w-4 h-4 text-indigo-600" />}
      headerRight={headerRight}
      headerContent={headerContent}
      footer={footer}
      maxWidthClass="max-w-5xl"
      heightClass="h-[92dvh] max-h-[92dvh] sm:h-[88vh] sm:max-h-[88vh]"
      bodyClassName="p-3 sm:p-4 bg-white/45 space-y-2.5"
    >
      {activeTab === 'QUEUE' && (
        <>
          {/* Slim 1-Line Drive Control & Run Queue Strip */}
          <DriveAutoUploadControlPanel
            config={autoUploadConfig}
            savedFolders={savedFolders}
            isDriveConnected={isGoogleDriveConnected && Boolean(driveAccessToken)}
            isSigningInDrive={isSigningInDrive}
            onConnectGoogleDrive={handleConnectGoogleDrive}
            eligibleSocialQueueCount={eligibleSocialQueueItems.length}
            batchStatus={batchStatus}
            autoFollowActive={autoFollowActive}
            onToggleAutoFollow={() => setAutoFollowActive((prev) => !prev)}
            onStartBatchQueue={() => void handleStartBatchQueue()}
            onStopBatchQueue={handleStopBatchQueue}
            isLocalBatchUploading={localBatchUploadStatus.isRunning}
            healthMonitor={healthMonitor}
            onOpenSettingsTab={() => setActiveTab('SETTINGS')}
          />

          {/* Single-Row Search + Scope + Type + On-Demand Date Filter */}
          <QuickDriveFilterBar
            items={queueFootages}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            scopeFilter={scopeFilter}
            onScopeChange={setScopeFilter}
            allMissingCount={remainingMissingCount}
            socialOnlyCount={socialOnlyCount}
            dateFilter={dateHierarchyFilter}
            onDateFilterChange={setDateHierarchyFilter}
          />

          {filteredItems.length === 0 ? (
            <div className="min-h-[220px] flex flex-col items-center justify-center text-center p-6 ios-glass-card border border-white/90 rounded-2xl">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-2.5">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">
                ไม่พบรายการที่ตรงกับตัวกรอง
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isDateHierarchyFilterActive(dateHierarchyFilter) || searchQuery
                  ? 'ลองเปลี่ยนเงื่อนไขวันที่ ประเภท หรือคำค้นหา หรือกดล้างตัวกรองเพื่อดูรายการทั้งหมด'
                  : 'ฟุตเทจทั้งหมดในหมวดนี้มีลิงก์ครบถ้วนแล้ว'}
              </p>
              {(isDateHierarchyFilterActive(dateHierarchyFilter) ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateHierarchyFilter(DEFAULT_DATE_HIERARCHY_FILTER);
                    setSearchQuery('');
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>ล้างตัวกรองทั้งหมด</span>
                </button>
              )}
            </div>
          ) : (
            filteredItems.map((ft) => {
              const basePunchline =
                typeof ft.punchlineNote === 'string'
                  ? ft.punchlineNote
                  : extractDefaultRankFields(ft).punchlineNote;

              return (
                <QuickDriveLinkerRowCard
                  key={ft.id}
                  footage={ft}
                  liveTitle={getFieldValue(ft.id, 'title', ft.title)}
                  livePunchline={
                    getFieldValue(ft.id, 'punchlineNote', basePunchline) ?? ''
                  }
                  liveDriveUrl={getFieldValue(
                    ft.id,
                    'driveFileUrl',
                    ft.driveFileUrl || ''
                  )}
                  autoUploadConfig={autoUploadConfig}
                  isCopied={copiedId === ft.id}
                  rowSyncStatus={getItemStatus(ft.id)}
                  uploadProgress={itemUploadProgressMap[ft.id]}
                  isBatchActive={
                    (batchStatus.isRunning &&
                      batchStatus.currentFootageId === ft.id) ||
                    (localBatchUploadStatus.isRunning &&
                      localBatchUploadStatus.currentFootageId === ft.id)
                  }
                  cardRef={(el) => {
                    if (el) {
                      cardRefsMap.current.set(ft.id, el);
                    } else {
                      cardRefsMap.current.delete(ft.id);
                    }
                  }}
                  isDragOver={dragOverFootageId === ft.id}
                  onDragOverCard={(id, e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragOverFootageId !== id) {
                      setDragOverFootageId(id);
                    }
                  }}
                  onDragLeaveCard={(id, e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (dragOverFootageId === id) {
                      setDragOverFootageId(null);
                    }
                  }}
                  onDropFileOnCard={handleCardFileDrop}
                  onAutoUploadItem={(item, file) => {
                    void handleSingleItemAutoUpload(item, file);
                  }}
                  onCopyFileName={(id, name) => {
                    void handleCopyFileName(id, name);
                  }}
                  onTitleChange={(id, nextTitle) => {
                    scheduleUpdate(id, { title: nextTitle });
                  }}
                  onPunchlineChange={(id, nextPunchline) => {
                    const synced = buildFootageCatchphraseUpdate(ft, {
                      punchlineNote: nextPunchline,
                    });
                    scheduleUpdate(id, synced);
                  }}
                  onDriveUrlChange={(id, nextUrl) => {
                    scheduleUpdate(id, { driveFileUrl: nextUrl });
                  }}
                  onDrivePaste={handleDrivePaste}
                  onFlushItem={(id) => {
                    void flushItem(id);
                  }}
                  onRetrySyncItem={(id) => {
                    void retryItem(id);
                  }}
                  onOpenFullEdit={
                    onSelectForTraceability
                      ? (id) => {
                          void flushAll();
                          onSelectForTraceability(id);
                        }
                      : undefined
                  }
                  onRequestDelete={handleRequestDeleteFootage}
                />
              );
            })
          )}
        </>
      )}

      {activeTab === 'MULTI_MP4' && (
        <div className="space-y-2.5">
          {!hasResolvedRootFolder && (
            <div className="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200 flex items-center justify-between gap-2 text-xs text-amber-950">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>ยังไม่ได้เลือกโฟลเดอร์ Google Drive หลักสำหรับเก็บไฟล์</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('SETTINGS')}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-[11px] font-bold cursor-pointer shrink-0"
              >
                ไปตั้งค่าโฟลเดอร์
              </button>
            </div>
          )}

          <MultiLocalMp4BatchPanel
            isOpen
            standalone
            drafts={localVideoDrafts}
            queueFootages={queueFootages}
            getLiveTitle={getLiveFootageTitle}
            getLiveDriveUrl={getLiveFootageDriveUrl}
            hasRootFolder={hasResolvedRootFolder}
            isDriveConnected={isGoogleDriveConnected && Boolean(driveAccessToken)}
            skipAlreadyLinked={skipAlreadyLinkedLocalTargets}
            uploadStatus={localBatchUploadStatus}
            onToggleSkipAlreadyLinked={handleToggleSkipAlreadyLinked}
            onAddFiles={handleAddLocalVideoFiles}
            onChangeTarget={handleChangeLocalDraftTarget}
            onRemoveDraft={handleRemoveLocalDraft}
            onClearDrafts={handleClearLocalDrafts}
            onStartUpload={() =>
              void handleStartLocalFilesBatchUpload({
                drafts: localVideoDrafts,
                queueFootages,
                skipAlreadyLinked: skipAlreadyLinkedLocalTargets,
                onUpdateDraftStatus: handleUpdateLocalDraftStatus,
              })
            }
            onStopUpload={handleStopLocalFilesBatchUpload}
            onReconnectDrive={() => void handleConnectGoogleDrive()}
          />
        </div>
      )}

      {activeTab === 'SETTINGS' && (
        <DriveSettingsAndHealthPanel
          config={autoUploadConfig}
          onUpdateConfig={handleUpdateAutoUploadConfig}
          savedFolders={savedFolders}
          cloudSyncState={cloudSyncState}
          cloudSyncError={cloudSyncError}
          folderResolutionStatus={folderResolutionStatus}
          folderResolutionMessage={folderResolutionMessage}
          deletingFolderId={deletingFolderId}
          onSelectSavedFolder={(preset) =>
            void handleSelectSavedFolderPreset(preset)
          }
          onDeleteSavedFolder={(folderId) =>
            void handleDeleteSavedFolderPreset(folderId)
          }
          onRetryCloudSync={handleRetryCloudSync}
          isDriveConnected={isGoogleDriveConnected && Boolean(driveAccessToken)}
          isSigningInDrive={isSigningInDrive}
          onConnectGoogleDrive={handleConnectGoogleDrive}
          healthMonitor={healthMonitor}
        />
      )}

      <QuickDriveDeleteConfirmModal
        isOpen={Boolean(pendingDeleteTarget)}
        footage={pendingDeleteTarget?.footage || null}
        liveTitle={pendingDeleteTarget?.liveTitle || ''}
        isDeleting={isDeletingFootage}
        cloudError={deleteCloudError}
        onClose={() => {
          if (isDeletingFootage) return;
          setPendingDeleteTarget(null);
          setDeleteCloudError(null);
        }}
        onConfirmDelete={(id) => void handleConfirmDeleteFootage(id)}
      />
    </BaseModal>
  );
};
