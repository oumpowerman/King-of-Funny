import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  ExternalLink,
  FileVideo,
  FolderCheck,
  Loader2,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import { useDebouncedCloudSync } from '../../../hooks/useDebouncedCloudSync';
import {
  DriveAutoUploadConfig,
  ItemAutoUploadProgress,
  detectSocialPlatform,
  executeAutoDriveUploadForFootage,
  getSocialPlatformLabel,
  loadDriveAutoUploadConfig,
  resolveTargetDateFolderName,
  saveDriveAutoUploadConfig,
} from '../../../services/socialDriveAutoUploadService';
import type { Footage } from '../../../types/footage.types';
import {
  formatThaiDate,
  generateStandardFileName,
  hasRealDriveLink,
} from '../../../utils/fileNameGenerator';
import { BaseModal } from '../../ui/BaseModal';
import { CloudSyncStatusBadge } from '../../ui/CloudSyncStatusBadge';
import { CloudSyncFooterBar } from '../../ui/CloudSyncFooterBar';
import {
  BatchQueueStatus,
  DriveAutoUploadControlPanel,
} from './DriveAutoUploadControlPanel';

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
  const { computedFootage, updateFootage, settings } = useCMS();
  const { driveAccessToken, isGoogleDriveConnected, signInWithGoogle } =
    useAuth();

  const [scopeFilter, setScopeFilter] = useState<'SOCIAL_ONLY' | 'ALL_MISSING'>(
    'ALL_MISSING'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Keep track of IDs that were missing Drive when the modal opened so rows don't abruptly disappear mid-typing
  const [sessionTargetIds, setSessionTargetIds] = useState<string[]>([]);

  // Auto-Uploader Configuration & State
  const [autoUploadConfig, setAutoUploadConfig] =
    useState<DriveAutoUploadConfig>(() => loadDriveAutoUploadConfig());
  const [itemUploadProgressMap, setItemUploadProgressMap] = useState<
    Record<string, ItemAutoUploadProgress>
  >({});
  const [dragOverFootageId, setDragOverFootageId] = useState<string | null>(
    null
  );
  const [isSigningInDrive, setIsSigningInDrive] = useState<boolean>(false);
  const [batchStatus, setBatchStatus] = useState<BatchQueueStatus>({
    isRunning: false,
    total: 0,
    processed: 0,
    succeeded: 0,
    failed: 0,
  });
  const batchAbortRef = useRef<boolean>(false);

  const {
    summary: syncSummary,
    getFieldValue,
    getItemStatus,
    scheduleUpdate,
    flushItem,
    flushAll,
    retryItem,
    retryAllFailed,
    resetSession,
  } = useDebouncedCloudSync<Footage>({
    delayMs: DEBOUNCE_DELAY_MS,
    onCommit: updateFootage,
  });

  useEffect(() => {
    if (isOpen) {
      resetSession();
      const missingIds = computedFootage
        .filter((ft) => !hasRealDriveLink(ft.driveFileUrl))
        .map((ft) => ft.id);
      setSessionTargetIds(missingIds);

      const loaded = loadDriveAutoUploadConfig();
      if (!loaded.rootParentFolderUrlOrId) {
        const cmsSavedFirst = settings.savedDriveFolders?.[0];
        if (cmsSavedFirst?.folderUrl) {
          loaded.rootParentFolderUrlOrId = cmsSavedFirst.folderUrl;
          loaded.rootParentFolderName = cmsSavedFirst.folderName;
        } else if (settings.driveRootFolderUrl) {
          loaded.rootParentFolderUrlOrId = settings.driveRootFolderUrl;
          loaded.rootParentFolderName = 'โฟลเดอร์หลัก CMS';
        }
      }
      setAutoUploadConfig(loaded);
      setItemUploadProgressMap({});
      setBatchStatus({
        isRunning: false,
        total: 0,
        processed: 0,
        succeeded: 0,
        failed: 0,
      });
      batchAbortRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleUpdateAutoUploadConfig = useCallback(
    (next: DriveAutoUploadConfig) => {
      const saved = saveDriveAutoUploadConfig(next);
      setAutoUploadConfig(saved);
    },
    []
  );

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

  const handleCloseModal = useCallback(() => {
    batchAbortRef.current = true;
    void flushAll();
    onClose();
  }, [flushAll, onClose]);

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
      if (!q) return true;
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      return (
        ft.id.toLowerCase().includes(q) ||
        liveTitle.toLowerCase().includes(q) ||
        (ft.originalUrl || '').toLowerCase().includes(q)
      );
    });
  }, [queueFootages, scopeFilter, searchQuery, getFieldValue]);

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

  const updateItemProgress = useCallback(
    (footageId: string, progress: ItemAutoUploadProgress) => {
      setItemUploadProgressMap((prev) => ({
        ...prev,
        [footageId]: progress,
      }));
    },
    []
  );

  const handleSingleItemAutoUpload = useCallback(
    async (ft: Footage, localVideoFile?: File): Promise<boolean> => {
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      const liveStandardFileName = generateStandardFileName(ft.id, liveTitle);

      if (!driveAccessToken) {
        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: 'ยังไม่เชื่อมต่อ Google Drive',
          errorMessage: 'กดปุ่ม "เชื่อม Drive" ด้านบนก่อนอัปโหลด',
        });
        return false;
      }

      try {
        const completed = await executeAutoDriveUploadForFootage({
          accessToken: driveAccessToken,
          config: autoUploadConfig,
          footageId: ft.id,
          footageTitle: liveTitle,
          footageCreatedAt: ft.createdAt,
          socialUrl: ft.originalUrl,
          standardFileName: liveStandardFileName,
          localVideoFile,
          onProgress: (prog) => updateItemProgress(ft.id, prog),
        });

        scheduleUpdate(
          ft.id,
          {
            driveFileUrl: completed.webViewLink,
            standardFileName: completed.fileName,
          },
          { immediate: true }
        );
        return true;
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'อัปโหลดขึ้น Google Drive ไม่สำเร็จ';
        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: 'อัปโหลดไม่สำเร็จ',
          errorMessage: msg,
        });
        return false;
      }
    },
    [
      autoUploadConfig,
      driveAccessToken,
      getFieldValue,
      scheduleUpdate,
      updateItemProgress,
    ]
  );

  const handleStartBatchQueue = useCallback(async () => {
    const queue = eligibleSocialQueueItems;
    if (queue.length === 0) return;

    if (!driveAccessToken) {
      await handleConnectGoogleDrive();
      return;
    }

    batchAbortRef.current = false;
    setBatchStatus({
      isRunning: true,
      total: queue.length,
      processed: 0,
      succeeded: 0,
      failed: 0,
      currentFootageId: queue[0]?.id,
      currentFootageTitle: queue[0]?.title,
    });

    let succeeded = 0;
    let failed = 0;

    for (let i = 0; i < queue.length; i++) {
      if (batchAbortRef.current) break;
      const item = queue[i];
      const liveTitle = getFieldValue(item.id, 'title', item.title);

      setBatchStatus((prev) => ({
        ...prev,
        currentFootageId: item.id,
        currentFootageTitle: liveTitle,
      }));

      const ok = await handleSingleItemAutoUpload(item);
      if (ok) succeeded += 1;
      else failed += 1;

      setBatchStatus((prev) => ({
        ...prev,
        processed: i + 1,
        succeeded,
        failed,
      }));
    }

    setBatchStatus((prev) => ({
      ...prev,
      isRunning: false,
      currentFootageId: undefined,
      currentFootageTitle: undefined,
    }));
  }, [
    driveAccessToken,
    eligibleSocialQueueItems,
    getFieldValue,
    handleConnectGoogleDrive,
    handleSingleItemAutoUpload,
  ]);

  const handleStopBatchQueue = useCallback(() => {
    batchAbortRef.current = true;
    setBatchStatus((prev) => ({
      ...prev,
      isRunning: false,
    }));
  }, []);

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

  // Clean unboxed header metrics (Zero-Pill discipline)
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
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
      <div className="grid grid-cols-2 sm:flex items-center gap-1 p-0.5 bg-indigo-50/75 border border-indigo-100 rounded-xl shrink-0">
        <button
          type="button"
          onClick={() => setScopeFilter('ALL_MISSING')}
          className={`py-1 px-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
            scopeFilter === 'ALL_MISSING'
              ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
              : 'text-slate-600 hover:text-indigo-900 border border-transparent'
          }`}
        >
          ทั้งหมด ({remainingMissingCount})
        </button>
        <button
          type="button"
          onClick={() => setScopeFilter('SOCIAL_ONLY')}
          className={`py-1 px-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
            scopeFilter === 'SOCIAL_ONLY'
              ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
              : 'text-slate-600 hover:text-indigo-900 border border-transparent'
          }`}
        >
          มีลิงก์ Social ({socialOnlyCount})
        </button>
      </div>

      <div className="relative flex-1 min-w-0">
        <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ค้นหารหัส หรือชื่อคลิป..."
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-white/85 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="ล้างคำค้นหา"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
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

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleCloseModal}
      title="คิวลิงก์ Google Drive"
      icon={<FolderCheck className="w-4 h-4 text-indigo-600" />}
      headerRight={headerRight}
      headerContent={headerContent}
      footer={footer}
      maxWidthClass="max-w-5xl"
      heightClass="h-[92dvh] max-h-[92dvh] sm:h-[88vh] sm:max-h-[88vh]"
      bodyClassName="p-3 sm:p-4 bg-white/45 space-y-2"
    >
      {/* Compact 1-Line Drive Auto-Upload Control Strip */}
      <DriveAutoUploadControlPanel
        config={autoUploadConfig}
        onUpdateConfig={handleUpdateAutoUploadConfig}
        savedFolders={settings.savedDriveFolders || []}
        isDriveConnected={isGoogleDriveConnected && Boolean(driveAccessToken)}
        isSigningInDrive={isSigningInDrive}
        onConnectGoogleDrive={handleConnectGoogleDrive}
        eligibleSocialQueueCount={eligibleSocialQueueItems.length}
        batchStatus={batchStatus}
        onStartBatchQueue={() => void handleStartBatchQueue()}
        onStopBatchQueue={handleStopBatchQueue}
      />

      {filteredItems.length === 0 ? (
        <div className="min-h-[220px] flex flex-col items-center justify-center text-center p-6 ios-glass-card border border-white/90 rounded-2xl">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mb-2.5">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            ไม่มีรายการค้างลิงก์ Google Drive
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ฟุตเทจทั้งหมดในหมวดนี้มีลิงก์ครบถ้วนแล้ว
          </p>
        </div>
      ) : (
        filteredItems.map((ft) => {
          const liveTitle = getFieldValue(ft.id, 'title', ft.title);
          const liveDriveUrl = getFieldValue(
            ft.id,
            'driveFileUrl',
            ft.driveFileUrl || ''
          );
          const liveStandardFileName = generateStandardFileName(
            ft.id,
            liveTitle
          );
          const isDriveReady = hasRealDriveLink(liveDriveUrl);
          const hasSocial = Boolean(ft.originalUrl?.trim());
          const socialPlatform = detectSocialPlatform(ft.originalUrl);
          const socialPlatformLabel = getSocialPlatformLabel(socialPlatform);
          const targetDateFolderName = resolveTargetDateFolderName(
            ft.createdAt,
            autoUploadConfig
          );
          const isCopied = copiedId === ft.id;
          const rowSyncStatus = getItemStatus(ft.id);
          const uploadProgress = itemUploadProgressMap[ft.id];
          const isRowUploading =
            uploadProgress?.phase === 'EXTRACTING_SOCIAL' ||
            uploadProgress?.phase === 'ENSURING_FOLDER' ||
            uploadProgress?.phase === 'UPLOADING_DRIVE';
          const isDragOver = dragOverFootageId === ft.id;

          return (
            <div
              key={ft.id}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dragOverFootageId !== ft.id) {
                  setDragOverFootageId(ft.id);
                }
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (dragOverFootageId === ft.id) {
                  setDragOverFootageId(null);
                }
              }}
              onDrop={(e) => handleCardFileDrop(ft, e)}
              className={`rounded-2xl border px-3 py-2.5 transition-colors space-y-2 ${
                isDragOver
                  ? 'bg-sky-50/90 border-sky-400 ring-2 ring-sky-200/80'
                  : rowSyncStatus.state === 'ERROR'
                  ? 'bg-rose-50/85 border-rose-200'
                  : isDriveReady
                  ? 'bg-emerald-50/55 border-emerald-200/90'
                  : 'ios-glass-card border-white/90 hover:border-indigo-200'
              }`}
            >
              {/* Row 1: Compact Metadata (Left) + Single Text CTA & Icon Toolbar (Right) */}
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                {/* Clean Unboxed Metadata */}
                <div className="flex items-center gap-1.5 flex-wrap min-w-0 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-mono text-[11px] font-bold shrink-0">
                    {ft.id}
                  </span>

                  <span className="font-mono tabular-nums text-slate-500">
                    {formatThaiDate(ft.createdAt)}
                  </span>

                  {hasSocial && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-semibold text-slate-700">
                        {socialPlatformLabel}
                      </span>
                    </>
                  )}

                  {autoUploadConfig.dateFolderMode === 'CREATED_DATE' && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className="font-mono tabular-nums text-indigo-600 font-semibold"
                        title="โฟลเดอร์วันที่ปลายทางของคลิปนี้"
                      >
                        /{targetDateFolderName}
                      </span>
                    </>
                  )}

                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {isDriveReady ? (
                    <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>ผูกแล้ว</span>
                    </span>
                  ) : (
                    <span className="font-semibold text-amber-700">
                      รอลิงก์
                    </span>
                  )}

                  {rowSyncStatus.state !== 'IDLE' && (
                    <CloudSyncStatusBadge
                      status={rowSyncStatus}
                      onRetry={() => void retryItem(ft.id)}
                    />
                  )}
                </div>

                {/* Right Controls: 1 Primary Text CTA + Secondary Icon-Only Buttons with Tooltips */}
                <div className="flex items-center gap-1 shrink-0">
                  {hasSocial && (
                    <button
                      type="button"
                      disabled={isRowUploading}
                      onClick={() => void handleSingleItemAutoUpload(ft)}
                      className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 disabled:opacity-55 text-white text-[11px] font-bold transition-opacity cursor-pointer whitespace-nowrap shadow-2xs"
                      title={`ดูดคลิปจาก ${socialPlatformLabel} ขึ้นโฟลเดอร์ ${targetDateFolderName} บน Google Drive อัตโนมัติ`}
                    >
                      {isRowUploading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <CloudUpload className="w-3 h-3" />
                      )}
                      <span>ดูด {socialPlatformLabel}</span>
                    </button>
                  )}

                  {/* Icon 1: Upload local .MP4 */}
                  <label
                    aria-label="อัปโหลดไฟล์ MP4 ขึ้น Google Drive"
                    title={`เลือกไฟล์ .MP4 อัปโหลดเข้าโฟลเดอร์ ${targetDateFolderName}`}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors ${
                      isRowUploading
                        ? 'opacity-45 pointer-events-none bg-slate-100 border-slate-200 text-slate-400'
                        : 'bg-white/90 hover:bg-emerald-50 border-slate-200/90 hover:border-emerald-300 text-emerald-700 cursor-pointer'
                    }`}
                  >
                    <FileVideo className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="video/mp4,video/*"
                      disabled={isRowUploading}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleSingleItemAutoUpload(ft, file);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>

                  {/* Icon 2: Copy Standard File Name */}
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyFileName(ft.id, liveStandardFileName)
                    }
                    aria-label={`คัดลอกชื่อไฟล์ ${liveStandardFileName}`}
                    title={
                      isCopied
                        ? 'คัดลอกชื่อไฟล์แล้ว!'
                        : `คัดลอกชื่อไฟล์: ${liveStandardFileName}`
                    }
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                      isCopied
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-white/90 hover:bg-indigo-50 border-slate-200/90 hover:border-indigo-300 text-slate-600 hover:text-indigo-700'
                    }`}
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>

                  {/* Icon 3: Open Original Social Link */}
                  {hasSocial && (
                    <a
                      href={ft.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="เปิดลิงก์ต้นฉบับ"
                      title={`เปิดลิงก์ต้นฉบับ: ${ft.originalUrl}`}
                      className="w-7 h-7 rounded-lg border bg-white/90 hover:bg-sky-50 border-slate-200/90 hover:border-sky-300 text-sky-700 flex items-center justify-center transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {/* Icon 4: Full Tagging & Edit */}
                  {onSelectForTraceability && (
                    <button
                      type="button"
                      onClick={() => {
                        void flushAll();
                        onClose();
                        onSelectForTraceability(ft.id);
                      }}
                      aria-label="ติดแท็กและแก้ไขละเอียด"
                      title="ติดแท็กและแก้ไขละเอียด"
                      className="w-7 h-7 rounded-lg border bg-white/90 hover:bg-violet-50 border-slate-200/90 hover:border-violet-300 text-violet-700 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Inline Title + Google Drive URL Input */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                <div className="md:col-span-5 min-w-0">
                  <input
                    type="text"
                    value={liveTitle}
                    onChange={(e) =>
                      scheduleUpdate(ft.id, { title: e.target.value })
                    }
                    onBlur={() => void flushItem(ft.id)}
                    placeholder="ชื่อช็อตฟุตเทจ..."
                    className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
                  />
                </div>

                <div className="md:col-span-7 relative min-w-0">
                  <FolderCheck
                    className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none ${
                      isDriveReady ? 'text-emerald-600' : 'text-indigo-400'
                    }`}
                  />
                  <input
                    type="url"
                    value={liveDriveUrl}
                    onChange={(e) =>
                      scheduleUpdate(ft.id, { driveFileUrl: e.target.value })
                    }
                    onPaste={(e) => handleDrivePaste(ft.id, e)}
                    onBlur={() => void flushItem(ft.id)}
                    placeholder="วางลิงก์ Drive หรือลากไฟล์ .MP4 วางที่นี่..."
                    className={`w-full pl-8 pr-2.5 py-1.5 text-xs font-mono rounded-xl border focus:outline-hidden transition-colors ${
                      isDriveReady
                        ? 'bg-white border-emerald-300/90 text-emerald-950 focus:ring-2 focus:ring-emerald-200/50'
                        : 'bg-indigo-50/40 border-indigo-200/80 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              {/* Contextual Drag-Over Prompt (Only visible while dragging a file over this card) */}
              {isDragOver && (
                <div className="px-2.5 py-1 rounded-lg bg-sky-100/90 border border-sky-300 text-sky-900 text-[11px] font-bold text-center">
                  ปล่อยไฟล์ .MP4 เพื่ออัปโหลดเข้าโฟลเดอร์ {targetDateFolderName}
                </div>
              )}

              {/* Contextual Upload Progress / Error Banner (Only visible when active/completed/error) */}
              {uploadProgress && uploadProgress.phase !== 'IDLE' && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                    uploadProgress.phase === 'ERROR'
                      ? 'bg-rose-50/90 border-rose-200 text-rose-900'
                      : uploadProgress.phase === 'SUCCESS'
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                      : 'bg-sky-50/90 border-sky-200 text-sky-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isRowUploading ? (
                      <Loader2 className="w-3 h-3 animate-spin text-sky-600 shrink-0" />
                    ) : uploadProgress.phase === 'SUCCESS' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                    )}
                    <span className="truncate">
                      {uploadProgress.statusText}
                      {uploadProgress.errorMessage
                        ? ` — ${uploadProgress.errorMessage}`
                        : ''}
                    </span>
                  </div>

                  {uploadProgress.driveFileUrl && (
                    <a
                      href={uploadProgress.driveFileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-emerald-800 hover:underline shrink-0"
                    >
                      <span>เปิดไฟล์</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </BaseModal>
  );
};
