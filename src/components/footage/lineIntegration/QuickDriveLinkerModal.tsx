import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  CloudUpload,
  Copy,
  ExternalLink,
  FileCode,
  FileVideo,
  Film,
  FolderCheck,
  Link2,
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

      // Load fresh auto-upload config and hydrate from CMS settings if root folder is empty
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

  // Items in the current view that have a social URL and still need a Drive link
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

  /**
   * Executes automatic upload for a single footage item (from Social URL or dropped/selected MP4 File)
   */
  const handleSingleItemAutoUpload = useCallback(
    async (ft: Footage, localVideoFile?: File): Promise<boolean> => {
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      const liveStandardFileName = generateStandardFileName(ft.id, liveTitle);

      if (!driveAccessToken) {
        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: 'ยังไม่ได้เชื่อมต่อสิทธิ์ Google Drive',
          errorMessage:
            'กรุณากดปุ่ม "เชื่อมต่อ Google Drive ก่อนอัปโหลด" ด้านบนเพื่ออนุญาตสิทธิ์สร้างโฟลเดอร์รายวันและอัปโหลดคลิปครับ',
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

        // Immediately bind the uploaded Google Drive file URL & standardized fileName to CMS (Supabase / Firestore + IDB)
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
            : 'เกิดข้อผิดพลาดในการดึงและอัปโหลดไฟล์ขึ้น Google Drive';
        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: 'อัปโหลดขึ้น Drive ไม่สำเร็จ',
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

  /**
   * Runs sequential batch queue over all eligible social items
   */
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
      if (batchAbortRef.current) {
        break;
      }
      const item = queue[i];
      const liveTitle = getFieldValue(item.id, 'title', item.title);

      setBatchStatus((prev) => ({
        ...prev,
        currentFootageId: item.id,
        currentFootageTitle: liveTitle,
      }));

      const ok = await handleSingleItemAutoUpload(item);
      if (ok) {
        succeeded += 1;
      } else {
        failed += 1;
      }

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
      setTimeout(() => setCopiedId(null), 2000);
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

  const headerRight = (
    <div className="flex items-center gap-1.5 shrink-0">
      {completedInSessionCount > 0 && (
        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50/90 border border-emerald-200/85 text-emerald-900 text-xs font-bold font-mono tabular-nums shadow-2xs">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>ผูกแล้ว {completedInSessionCount}</span>
        </span>
      )}

      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs font-extrabold font-mono tabular-nums shadow-2xs">
        <Clock className="w-3.5 h-3.5 text-rose-500" />
        <span>ค้าง {remainingMissingCount}</span>
      </span>
    </div>
  );

  const headerContent = (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
      <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1 bg-indigo-50/70 border border-indigo-100/90 rounded-xl shrink-0">
        <button
          type="button"
          onClick={() => setScopeFilter('ALL_MISSING')}
          className={`py-1 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            scopeFilter === 'ALL_MISSING'
              ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
              : 'text-slate-600 hover:text-indigo-900 border border-transparent'
          }`}
        >
          ขาดลิงก์ Drive ทั้งหมด ({remainingMissingCount})
        </button>
        <button
          type="button"
          onClick={() => setScopeFilter('SOCIAL_ONLY')}
          className={`py-1 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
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
          className="w-full pl-8 pr-7 py-1.5 text-xs bg-white/80 border border-indigo-100/90 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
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
      title="คิววางลิงก์ & ดึงคลิป Social ขึ้น Google Drive ตามวันอัตโนมัติ"
      subtitle="ดึงคลิปจากลิงก์ Social หรือลากไฟล์ .MP4 วางที่การ์ด ➔ ระบบสร้างโฟลเดอร์ตามวัน (YYYY-MM-DD) ตั้งชื่อ CLP-XXXX และผูกลิงก์อัตโนมัติ"
      icon={<FolderCheck className="w-4 h-4 text-indigo-600" />}
      headerRight={headerRight}
      headerContent={headerContent}
      footer={footer}
      maxWidthClass="max-w-5xl"
      heightClass="h-[92dvh] max-h-[92dvh] sm:h-[88vh] sm:max-h-[88vh]"
      bodyClassName="p-3.5 sm:p-5 bg-white/45 space-y-3"
    >
      {/* Top Control Panel: Root Folder + Date Folder Mode + Batch Queue Runner */}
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
        <div className="h-full min-h-[220px] flex flex-col items-center justify-center text-center p-6 ios-glass-card border border-white/90 rounded-2xl">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50/90 border border-emerald-200/85 text-emerald-600 flex items-center justify-center mb-3 shadow-2xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            ไม่มีรายการค้างวางลิงก์ Google Drive
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md">
            ฟุตเทจทั้งหมดในหมวดนี้มีลิงก์ Google Drive ครบถ้วนพร้อมใช้งานแล้ว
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
              className={`rounded-2xl border p-3.5 transition-all space-y-2.5 shadow-2xs ${
                isDragOver
                  ? 'bg-sky-50/90 border-sky-400 ring-2 ring-sky-200/80'
                  : rowSyncStatus.state === 'ERROR'
                  ? 'bg-rose-50/85 border-rose-200/90'
                  : isDriveReady
                  ? 'bg-emerald-50/60 border-emerald-200/85'
                  : 'ios-glass-card border-white/90 hover:border-indigo-200/90'
              }`}
            >
              {/* Row 1: ID + Date + Target Date Folder Pill + Drive Status + Quick Upload Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-mono text-xs font-bold shrink-0 shadow-2xs">
                    <Film className="w-3 h-3 text-sky-100" />
                    <span>{ft.id}</span>
                  </span>

                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    สร้าง: {formatThaiDate(ft.createdAt)}
                  </span>

                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50/90 border border-indigo-200/80 text-indigo-800 font-mono text-[10px] font-bold tabular-nums"
                    title="ชื่อโฟลเดอร์รายวันปลายทางใน Google Drive"
                  >
                    <span>โฟลเดอร์: {targetDateFolderName}</span>
                  </span>

                  {isDriveReady ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50/90 border border-emerald-200/85 text-emerald-800 text-[11px] font-bold">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>ผูกลิงก์ Drive แล้ว</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50/90 border border-amber-200/85 text-amber-800 text-[11px] font-bold">
                      <Clock className="w-3 h-3 text-amber-600" />
                      <span>รอลิงก์ Drive</span>
                    </span>
                  )}

                  {/* Per-Row Live Cloud Save Status */}
                  <CloudSyncStatusBadge
                    status={rowSyncStatus}
                    onRetry={() => void retryItem(ft.id)}
                    showTimestamp
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Auto-Extract Social & Upload to Date Folder Button */}
                  {hasSocial && (
                    <button
                      type="button"
                      disabled={isRowUploading}
                      onClick={() => void handleSingleItemAutoUpload(ft)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 disabled:opacity-55 text-white text-[11px] font-extrabold transition-all cursor-pointer shadow-2xs"
                      title={`ดึงคลิปจาก ${socialPlatformLabel} เปลี่ยนชื่อเป็น ${liveStandardFileName} และอัปโหลดเข้าโฟลเดอร์ ${targetDateFolderName} บน Google Drive อัตโนมัติ`}
                    >
                      {isRowUploading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <CloudUpload className="w-3 h-3" />
                      )}
                      <span>ดึง {socialPlatformLabel} ขึ้น Drive</span>
                    </button>
                  )}

                  {/* Local MP4 File Picker / Drag-and-Drop Fallback Upload Button */}
                  <label
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors shadow-2xs ${
                      isRowUploading
                        ? 'opacity-50 pointer-events-none bg-slate-100 border-slate-200 text-slate-500'
                        : 'bg-emerald-50/95 hover:bg-emerald-100/90 border-emerald-200/90 text-emerald-900 cursor-pointer'
                    }`}
                    title={`เลือกไฟล์ .MP4 จากเครื่อง (หรือลากไฟล์มาวางบนการ์ดนี้) เพื่อตั้งชื่อ ${liveStandardFileName} และอัปโหลดเข้าโฟลเดอร์ ${targetDateFolderName} อัตโนมัติ`}
                  >
                    <FileVideo className="w-3 h-3 text-emerald-600" />
                    <span>อัปโหลดไฟล์ MP4</span>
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

                  {/* Copy Standard File Name Button */}
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyFileName(ft.id, liveStandardFileName)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/85 hover:bg-indigo-50/80 border border-indigo-100/90 text-[11px] font-bold text-slate-700 hover:text-indigo-900 transition-colors cursor-pointer shadow-2xs"
                    title={`คัดลอกชื่อไฟล์: ${liveStandardFileName}`}
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-800">คัดลอกชื่อแล้ว</span>
                      </>
                    ) : (
                      <>
                        <FileCode className="w-3 h-3 text-indigo-400" />
                        <span className="font-mono max-w-[125px] sm:max-w-[170px] truncate">
                          {liveStandardFileName}
                        </span>
                        <Copy className="w-3 h-3 text-indigo-400" />
                      </>
                    )}
                  </button>

                  {/* Open Social Link Button */}
                  {hasSocial && (
                    <a
                      href={ft.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-50/90 hover:bg-sky-100/90 border border-sky-200/85 text-sky-800 text-[11px] font-bold transition-colors shadow-2xs"
                      title="เปิดลิงก์ต้นฉบับในแท็บใหม่"
                    >
                      <ExternalLink className="w-3 h-3 text-sky-600" />
                      <span className="hidden sm:inline">เปิดลิงก์</span>
                    </a>
                  )}

                  {/* Open Full Edit & Tags Modal */}
                  {onSelectForTraceability && (
                    <button
                      type="button"
                      onClick={() => {
                        void flushAll();
                        onClose();
                        onSelectForTraceability(ft.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-50/85 hover:bg-violet-100/90 border border-violet-200/80 text-violet-800 text-[11px] font-bold transition-colors cursor-pointer shadow-2xs"
                      title="เปิดหน้าต่างติดแท็ก 3 ชั้นและแก้ไขละเอียด"
                    >
                      <SlidersHorizontal className="w-3 h-3 text-violet-600" />
                      <span className="hidden sm:inline">ติดแท็ก</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Inline Title (Debounced) + Google Drive URL Input (Debounced + Immediate Paste/Blur) */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                <div className="md:col-span-5">
                  <input
                    type="text"
                    value={liveTitle}
                    onChange={(e) =>
                      scheduleUpdate(ft.id, { title: e.target.value })
                    }
                    onBlur={() => void flushItem(ft.id)}
                    placeholder="ชื่อช็อตฟุตเทจ..."
                    className="w-full px-3 py-1.5 text-xs font-semibold bg-white/85 border border-indigo-100/90 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
                  />
                </div>

                <div className="md:col-span-7 relative">
                  <FolderCheck
                    className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                      isDriveReady ? 'text-emerald-600' : 'text-indigo-500'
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
                    placeholder="วางลิงก์ Google Drive ที่นี่ หรือกดปุ่มดึงขึ้น Drive อัตโนมัติด้านบน..."
                    className={`w-full pl-8 pr-3 py-1.5 text-xs font-mono rounded-xl border focus:outline-hidden transition-colors ${
                      isDriveReady
                        ? 'bg-white/95 border-emerald-300/90 text-emerald-950 focus:ring-2 focus:ring-emerald-200/50'
                        : 'bg-indigo-50/45 border-indigo-200/85 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400'
                    }`}
                  />
                </div>
              </div>

              {/* Per-Row Live Auto-Upload Progress / Error Feedback Banner */}
              {uploadProgress && uploadProgress.phase !== 'IDLE' && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-semibold ${
                    uploadProgress.phase === 'ERROR'
                      ? 'bg-rose-50/90 border-rose-200 text-rose-900'
                      : uploadProgress.phase === 'SUCCESS'
                      ? 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
                      : 'bg-sky-50/90 border-sky-200 text-sky-950'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isRowUploading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 shrink-0" />
                    ) : uploadProgress.phase === 'SUCCESS' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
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
                      <span>เปิดไฟล์บน Drive</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {/* Optional Social Link Preview + Drag-and-Drop Hint */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-0.5">
                {hasSocial ? (
                  <div className="flex items-center gap-1.5 truncate min-w-0">
                    <Link2 className="w-3 h-3 text-sky-600 shrink-0" />
                    <span className="font-mono truncate">{ft.originalUrl}</span>
                  </div>
                ) : (
                  <span className="text-slate-400">ไม่มีลิงก์ Social ต้นฉบับ</span>
                )}
                <span className="text-[10px] text-indigo-500 font-semibold shrink-0">
                  ลากไฟล์ .MP4 วางบนการ์ดนี้เพื่ออัปโหลดเข้าโฟลเดอร์ {targetDateFolderName} ได้ทันที
                </span>
              </div>
            </div>
          );
        })
      )}
    </BaseModal>
  );
};
