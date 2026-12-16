import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudUpload,
  ExternalLink,
  FileVideo,
  FolderOpen,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Settings2,
  ShieldAlert,
  Square,
} from 'lucide-react';
import {
  DriveFolderResolutionStatus,
  buildCanonicalDriveFolderUrl,
} from '../../../services/driveAutoUploadConfigCloudService';
import {
  DriveAutoUploadConfig,
  ItemUploadPhase,
  SocialDriveServerProxyStatus,
  checkSocialDriveServerProxyStatus,
  resolveTargetDateFolderName,
  runZeroQuotaProviderHealthProbe,
} from '../../../services/socialDriveAutoUploadService';
import {
  ProviderCloudSyncMeta,
  SocialExtractErrorCode,
  SocialProviderHealthSnapshot,
  getProviderCloudSyncMeta,
  hydrateSocialProviderHealthFromCloud,
  loadSocialProviderHealth,
  resetSocialProviderHealth,
  subscribeProviderCloudSyncMeta,
  subscribeSocialProviderHealth,
} from '../../../services/socialProviderHealthService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';
import { ProviderHealthMonitorPanel } from './ProviderHealthMonitorPanel';
import { BatchQueueProgressBar } from './BatchQueueProgressBar';
import { SavedDriveFoldersPopover } from './SavedDriveFoldersPopover';
import type { CloudDriveConfigSyncState } from './useCloudDriveAutoUploadConfig';

export interface BatchHaltAlert {
  code: SocialExtractErrorCode;
  title: string;
  detail: string;
  rapidApiOnly: boolean;
}

export interface BatchQueueStatus {
  isRunning: boolean;
  total: number;
  processed: number;
  succeeded: number;
  skipped: number;
  failed: number;
  currentFootageId?: string;
  currentFootageTitle?: string;
  currentPhase?: ItemUploadPhase;
  startedAtMs?: number;
  finishedAtMs?: number;
  completedDurationsMs: number[];
  haltAlert?: BatchHaltAlert | null;
}

interface DriveAutoUploadControlPanelProps {
  config: DriveAutoUploadConfig;
  onUpdateConfig: (next: DriveAutoUploadConfig) => void;
  savedFolders: SavedDriveFolderPreset[];
  cloudSyncState: CloudDriveConfigSyncState;
  cloudSyncError: string | null;
  folderResolutionStatus: DriveFolderResolutionStatus;
  folderResolutionMessage: string | null;
  deletingFolderId: string | null;
  onSelectSavedFolder: (preset: SavedDriveFolderPreset) => void;
  onDeleteSavedFolder: (folderId: string) => void;
  onRetryCloudSync: () => void;
  isDriveConnected: boolean;
  isSigningInDrive: boolean;
  onConnectGoogleDrive: () => Promise<void>;
  eligibleSocialQueueCount: number;
  batchStatus: BatchQueueStatus;
  autoFollowActive: boolean;
  onToggleAutoFollow: () => void;
  onStartBatchQueue: () => void;
  onStopBatchQueue: () => void;
  isMultiMp4Open: boolean;
  multiMp4Count: number;
  isLocalBatchUploading: boolean;
  onToggleMultiMp4: () => void;
}

export const DriveAutoUploadControlPanel: React.FC<
  DriveAutoUploadControlPanelProps
> = ({
  config,
  onUpdateConfig,
  savedFolders,
  cloudSyncState,
  cloudSyncError,
  folderResolutionStatus,
  folderResolutionMessage,
  deletingFolderId,
  onSelectSavedFolder,
  onDeleteSavedFolder,
  onRetryCloudSync,
  isDriveConnected,
  isSigningInDrive,
  onConnectGoogleDrive,
  eligibleSocialQueueCount,
  batchStatus,
  autoFollowActive,
  onToggleAutoFollow,
  onStartBatchQueue,
  onStopBatchQueue,
  isMultiMp4Open,
  multiMp4Count,
  isLocalBatchUploading,
  onToggleMultiMp4,
}) => {
  const resolvedRootFolderId = extractGoogleDriveFolderId(
    config.rootParentFolderUrlOrId
  );

  // Collapsed to a single compact strip by default; auto-expand only if no root folder is set yet
  const [isExpanded, setIsExpanded] = useState<boolean>(
    () => !resolvedRootFolderId
  );
  const [showServerSetupGuide, setShowServerSetupGuide] =
    useState<boolean>(false);
  const [isCheckingServer, setIsCheckingServer] = useState<boolean>(false);
  const [isProbingHealth, setIsProbingHealth] = useState<boolean>(false);
  const [healthSnapshot, setHealthSnapshot] =
    useState<SocialProviderHealthSnapshot>(() => loadSocialProviderHealth());
  const [cloudSyncMeta, setCloudSyncMeta] = useState<ProviderCloudSyncMeta>(() =>
    getProviderCloudSyncMeta()
  );
  const [serverStatus, setServerStatus] =
    useState<SocialDriveServerProxyStatus>({
      checked: false,
      proxyReady: false,
      rapidApiConfigured: false,
      cobaltConfigured: false,
    });

  useEffect(() => {
    setHealthSnapshot(loadSocialProviderHealth());
    setCloudSyncMeta(getProviderCloudSyncMeta());
    const unsubHealth = subscribeSocialProviderHealth(setHealthSnapshot);
    const unsubMeta = subscribeProviderCloudSyncMeta(setCloudSyncMeta);
    // Hydrate latest team-shared quota & provider stability from Supabase whenever modal opens
    void hydrateSocialProviderHealthFromCloud();
    return () => {
      unsubHealth();
      unsubMeta();
    };
  }, []);

  const refreshServerStatus = useCallback(async () => {
    setIsCheckingServer(true);
    try {
      const st = await checkSocialDriveServerProxyStatus();
      setServerStatus(st);
    } finally {
      setIsCheckingServer(false);
    }
  }, []);

  const handleRunZeroQuotaProbe = useCallback(async () => {
    setIsProbingHealth(true);
    try {
      const result = await runZeroQuotaProviderHealthProbe(config.cobaltApiUrl);
      setServerStatus(result.serverStatus);
      setHealthSnapshot(loadSocialProviderHealth());
    } finally {
      setIsProbingHealth(false);
    }
  }, [config.cobaltApiUrl]);

  const handleResetHealthStats = useCallback(() => {
    setHealthSnapshot(resetSocialProviderHealth());
  }, []);

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  const sampleDateFolderName = resolveTargetDateFolderName(undefined, config, {
    includeWorkflowSubfolder: false,
  });
  const matchedSavedFolder = savedFolders.find(
    (f) => f.folderId === resolvedRootFolderId
  );
  const displayFolderName =
    config.rootParentFolderName ||
    matchedSavedFolder?.folderName ||
    (folderResolutionStatus === 'resolving'
      ? 'กำลังดึงชื่อโฟลเดอร์...'
      : resolvedRootFolderId
      ? 'โฟลเดอร์ปลายทาง'
      : 'ยังไม่เลือกโฟลเดอร์หลัก');
  const canonicalDriveUrl = resolvedRootFolderId
    ? buildCanonicalDriveFolderUrl(resolvedRootFolderId)
    : '';

  const isAllSocialServerReady =
    serverStatus.proxyReady &&
    (serverStatus.rapidApiConfigured ||
      serverStatus.cobaltConfigured ||
      Boolean(config.cobaltApiUrl.trim()));

  const handleFieldChange = <K extends keyof DriveAutoUploadConfig>(
    key: K,
    val: DriveAutoUploadConfig[K]
  ) => {
    onUpdateConfig({
      ...config,
      [key]: val,
    });
  };

  return (
    <div className="ios-glass-card border border-indigo-200/80 rounded-2xl overflow-hidden shadow-2xs">
      {/* Compact 1-Line Summary Strip */}
      <div className="px-3 py-2 bg-gradient-to-r from-sky-50/75 via-white/85 to-indigo-50/70 flex flex-wrap items-center justify-between gap-2 min-w-0">
        {/* Left: Target Folder Path (Clean Unboxed Metadata) */}
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left group cursor-pointer"
          title="คลิกเพื่อตั้งค่าโฟลเดอร์ Google Drive และรูปแบบวันที่ (ปี / เดือน / วัน / แยก 2 โฟลเดอร์ย่อย 1:1 และ 1:N)"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <CloudUpload className="w-3.5 h-3.5" />
          </div>

          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span
              className={`font-bold truncate max-w-[130px] sm:max-w-[200px] ${
                resolvedRootFolderId ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {displayFolderName}
            </span>
            <span className="text-slate-300 shrink-0" aria-hidden="true">
              /
            </span>
            <span className="font-mono tabular-nums font-bold text-indigo-700 truncate">
              {sampleDateFolderName} / (ฟุตเทจสั้น 1:1 | ต้นฉบับ 1:N)
            </span>
            <span
              className="hidden md:inline text-[11px] text-slate-400 shrink-0"
              aria-hidden="true"
            >
              ·
            </span>
            <span className="hidden md:inline text-[11px] text-slate-500 whitespace-nowrap shrink-0">
              {config.dateFolderMode === 'UPLOAD_DATE'
                ? 'วันอัปโหลด'
                : 'วันสร้างฟุต'}
            </span>
            {healthSnapshot.rapidApiQuota && (
              <>
                <span
                  className="hidden lg:inline text-[11px] text-slate-300 shrink-0"
                  aria-hidden="true"
                >
                  ·
                </span>
                <span
                  className={`hidden lg:inline text-[11px] font-mono tabular-nums font-bold whitespace-nowrap shrink-0 ${
                    healthSnapshot.rapidApiQuota.status === 'EXHAUSTED' ||
                    healthSnapshot.rapidApiQuota.status === 'AUTH_ERROR'
                      ? 'text-rose-600'
                      : healthSnapshot.rapidApiQuota.status === 'LOW'
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  {healthSnapshot.rapidApiQuota.status === 'AUTH_ERROR'
                    ? 'RapidAPI Key มีปัญหา'
                    : healthSnapshot.rapidApiQuota.status === 'EXHAUSTED'
                    ? 'RapidAPI หมดโควตา'
                    : healthSnapshot.rapidApiQuota.remaining !== null
                    ? `RapidAPI ${healthSnapshot.rapidApiQuota.remaining.toLocaleString()}${
                        healthSnapshot.rapidApiQuota.limit !== null
                          ? `/${healthSnapshot.rapidApiQuota.limit.toLocaleString()}`
                          : ''
                      }`
                    : 'RapidAPI พร้อม'}
                </span>
              </>
            )}
          </div>
        </button>

        {/* Right: Drive Connect + Primary Batch CTA + Compact Settings Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void onConnectGoogleDrive()}
            disabled={
              isSigningInDrive || batchStatus.isRunning || isLocalBatchUploading
            }
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              isDriveConnected
                ? 'bg-emerald-50/90 hover:bg-emerald-100/80 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
            }`}
            title={
              isDriveConnected
                ? 'เชื่อมต่อ Google Drive แล้ว (คลิกเพื่อรีเฟรชสิทธิ์หรือสลับบัญชี)'
                : 'เชื่อมต่อบัญชี Google Drive เพื่อสร้างโฟลเดอร์รายวันและอัปโหลดคลิป'
            }
          >
            {isSigningInDrive ? (
              <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
            ) : (
              <CheckCircle2
                className={`w-3 h-3 ${
                  isDriveConnected ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
            )}
            <span>{isDriveConnected ? 'Drive พร้อม' : 'เชื่อม Drive'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMultiMp4}
            aria-expanded={isMultiMp4Open}
            title="เปิดกล่องลากวางไฟล์ .mp4 หลายไฟล์เพื่อจับคู่รหัส FT-xxxx และอัปโหลดขึ้น Drive รวดเดียว"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isMultiMp4Open || isLocalBatchUploading
                ? 'bg-emerald-100/90 border-emerald-300 text-emerald-900'
                : 'bg-white/95 hover:bg-emerald-50/80 border-emerald-200 text-emerald-800'
            }`}
          >
            {isLocalBatchUploading ? (
              <Loader2 className="w-3 h-3 animate-spin text-emerald-700 shrink-0" />
            ) : (
              <FileVideo className="w-3 h-3 text-emerald-600 shrink-0" />
            )}
            <span className="tabular-nums">
              อัปโหลดหลาย MP4{multiMp4Count > 0 ? ` (${multiMp4Count})` : ''}
            </span>
          </button>

          {batchStatus.isRunning ? (
            <button
              type="button"
              onClick={onStopBatchQueue}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <Square className="w-3 h-3 fill-current" />
              <span className="font-mono tabular-nums">
                หยุด ({batchStatus.processed}/{batchStatus.total})
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={
                eligibleSocialQueueCount === 0 ||
                !resolvedRootFolderId ||
                isLocalBatchUploading
              }
              onClick={onStartBatchQueue}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-45 text-white text-[11px] font-extrabold transition-opacity cursor-pointer whitespace-nowrap shadow-2xs"
              title="รันคิวดึงคลิปจากลิงก์ Social ขึ้นโฟลเดอร์รายวัน Google Drive อัตโนมัติทั้งหมด"
            >
              <Play className="w-3 h-3 fill-current shrink-0" />
              <span className="tabular-nums">
                รันคิว ({eligibleSocialQueueCount})
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-label={isExpanded ? 'ซ่อนตั้งค่าโฟลเดอร์' : 'ตั้งค่าโฟลเดอร์และวันที่'}
            title={isExpanded ? 'ซ่อนตั้งค่าโฟลเดอร์' : 'ตั้งค่าโฟลเดอร์และวันที่'}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
              isExpanded
                ? 'bg-indigo-100/90 border-indigo-300 text-indigo-900'
                : 'bg-white/90 hover:bg-indigo-50/80 border-indigo-100 text-slate-600 hover:text-indigo-800'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <ChevronDown
              className={`w-3 h-3 transition-transform duration-150 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {/* Live Batch Progress Strip with 3-Step Stage, Rolling ETA & Auto-Follow */}
      {(batchStatus.isRunning || batchStatus.processed > 0) && (
        <BatchQueueProgressBar
          batchStatus={batchStatus}
          autoFollowActive={autoFollowActive}
          onToggleAutoFollow={onToggleAutoFollow}
        />
      )}

      {/* Smart Batch Halt / Quota Alert Banner */}
      {batchStatus.haltAlert && (
        <div
          className={`px-3 py-2 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] ${
            batchStatus.haltAlert.code === 'DRIVE_AUTH_EXPIRED' ||
            batchStatus.haltAlert.code === 'RAPIDAPI_AUTH_INVALID'
              ? 'bg-rose-50/90 border-rose-200 text-rose-900'
              : 'bg-amber-50/95 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {batchStatus.haltAlert.code === 'DRIVE_AUTH_EXPIRED' ||
            batchStatus.haltAlert.code === 'RAPIDAPI_AUTH_INVALID' ? (
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <div className="font-bold">{batchStatus.haltAlert.title}</div>
              <div className="text-[11px] opacity-90">
                {batchStatus.haltAlert.detail}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {batchStatus.haltAlert.code === 'DRIVE_AUTH_EXPIRED' ? (
              <button
                type="button"
                onClick={() => void onConnectGoogleDrive()}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                เชื่อม Google Drive ใหม่
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsExpanded(true)}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/70 text-amber-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                ดูโควตา & สุขภาพ API
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Settings Drawer */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            key="drive-auto-upload-settings"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden border-t border-indigo-100/80 bg-white/75"
          >
            <div className="p-3 space-y-2.5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                {/* Left: Root Folder Picker + URL + Supabase Sync */}
                <div className="lg:col-span-6 space-y-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700 min-w-0">
                    <span className="inline-flex items-center gap-1 truncate min-w-0">
                      <FolderOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">โฟลเดอร์ Google Drive หลัก</span>
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!resolvedRootFolderId ? (
                        <span className="text-[10px] text-rose-600 font-bold">
                          * ต้องเลือกก่อน
                        </span>
                      ) : folderResolutionStatus === 'resolving' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-indigo-600 font-semibold">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>ดึงชื่อโฟลเดอร์...</span>
                        </span>
                      ) : cloudSyncState === 'saving' ||
                        cloudSyncState === 'loading' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-indigo-600 font-semibold">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>ซิงก์ Supabase...</span>
                        </span>
                      ) : cloudSyncState === 'error' ? (
                        <button
                          type="button"
                          onClick={onRetryCloudSync}
                          className="inline-flex items-center gap-1 text-[10px] text-rose-600 hover:text-rose-700 font-bold cursor-pointer"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>ซิงก์พลาด · ลองใหม่</span>
                        </button>
                      ) : folderResolutionStatus === 'needs_auth' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-semibold">
                          <Cloud className="w-3 h-3 text-emerald-600" />
                          <span>ซิงก์ทีมแล้ว · เชื่อม Drive เพื่ออ่านชื่อ</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-semibold">
                          <Cloud className="w-3 h-3 text-emerald-600" />
                          <span>ซิงก์ Supabase ตรงกันทั้งทีม</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="relative flex-1 min-w-0 flex items-center">
                      <input
                        type="text"
                        value={config.rootParentFolderUrlOrId}
                        onChange={(e) =>
                          handleFieldChange(
                            'rootParentFolderUrlOrId',
                            e.target.value
                          )
                        }
                        placeholder="วางลิงก์โฟลเดอร์ Google Drive..."
                        className={`w-full min-w-0 pl-2.5 ${
                          canonicalDriveUrl ? 'pr-8' : 'pr-2.5'
                        } py-1.5 text-xs font-mono bg-white border rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 ${
                          folderResolutionStatus === 'invalid' ||
                          folderResolutionStatus === 'error'
                            ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/50'
                            : 'border-indigo-100 focus:border-indigo-400 focus:ring-indigo-200/50'
                        }`}
                      />
                      {canonicalDriveUrl && (
                        <a
                          href={canonicalDriveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="เปิดโฟลเดอร์หลักนี้ใน Google Drive"
                          title={`เปิดดู "${displayFolderName}" บน Google Drive`}
                          className="absolute right-1.5 p-1 rounded-lg text-slate-400 hover:text-indigo-700 hover:bg-indigo-50/80 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    <SavedDriveFoldersPopover
                      savedFolders={savedFolders}
                      activeFolderId={resolvedRootFolderId}
                      deletingFolderId={deletingFolderId}
                      onSelectFolder={onSelectSavedFolder}
                      onDeleteFolder={onDeleteSavedFolder}
                    />
                  </div>

                  {(folderResolutionMessage || cloudSyncError) && (
                    <div
                      className={`text-[10px] font-medium truncate ${
                        folderResolutionStatus === 'needs_auth' && !cloudSyncError
                          ? 'text-amber-700'
                          : 'text-rose-600'
                      }`}
                      title={cloudSyncError || folderResolutionMessage || undefined}
                    >
                      {cloudSyncError || folderResolutionMessage}
                    </div>
                  )}
                </div>

                {/* Right: Date Mode Segmented Toggle + Optional Prefix (Zero Overflow) */}
                <div className="lg:col-span-6 space-y-1 min-w-0">
                  <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1 truncate">
                      <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>แยกโฟลเดอร์ตามวัน</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-indigo-700 font-bold shrink-0">
                      {sampleDateFolderName}
                    </span>
                  </label>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-indigo-50/80 border border-indigo-100 rounded-xl flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleFieldChange('dateFolderMode', 'UPLOAD_DATE')
                        }
                        className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          config.dateFolderMode === 'UPLOAD_DATE'
                            ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
                            : 'text-slate-600 hover:text-indigo-900 border border-transparent'
                        }`}
                      >
                        วันอัปโหลด
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleFieldChange('dateFolderMode', 'CREATED_DATE')
                        }
                        className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
                          config.dateFolderMode === 'CREATED_DATE'
                            ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
                            : 'text-slate-600 hover:text-indigo-900 border border-transparent'
                        }`}
                      >
                        วันสร้างฟุต
                      </button>
                    </div>

                    <input
                      type="text"
                      value={config.folderNamePrefix}
                      onChange={(e) =>
                        handleFieldChange('folderNamePrefix', e.target.value)
                      }
                      placeholder="คำนำหน้า..."
                      className="w-28 sm:w-32 px-2.5 py-1.5 text-xs font-mono bg-white border border-indigo-100 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400 shrink-0"
                      title="คำนำหน้าชื่อโฟลเดอร์รายวัน (เว้นว่างได้ เช่น ฟุต_)"
                    />
                  </div>
                </div>
              </div>

              {/* Provider Health & RapidAPI Quota Monitor Panel */}
              <ProviderHealthMonitorPanel
                serverStatus={serverStatus}
                healthSnapshot={healthSnapshot}
                cloudSyncMeta={cloudSyncMeta}
                hasCustomCobaltUrl={Boolean(config.cobaltApiUrl.trim())}
                isProbing={isProbingHealth}
                onRunZeroQuotaProbe={() => void handleRunZeroQuotaProbe()}
                onSyncFromSupabase={() =>
                  void hydrateSocialProviderHealthFromCloud()
                }
                onResetHealthStats={handleResetHealthStats}
              />

              {/* Compact Server Status & Setup Guide Footer Line */}
              <div className="pt-2 border-t border-indigo-100/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <Server
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isAllSocialServerReady
                        ? 'text-emerald-600'
                        : 'text-slate-400'
                    }`}
                  />
                  <span
                    className={
                      isAllSocialServerReady
                        ? 'font-bold text-emerald-700'
                        : 'font-semibold text-slate-600'
                    }
                  >
                    {isAllSocialServerReady
                      ? 'Vercel RapidAPI พร้อม (YT/TT/FB/IG)'
                      : 'TikTok อัตโนมัติพร้อม · YT/FB/IG ใช้ผ่าน Vercel'}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void refreshServerStatus()}
                    disabled={isCheckingServer}
                    aria-label="ตรวจสอบสถานะ Vercel Server"
                    title="ตรวจสอบสถานะ Vercel Server"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-indigo-700 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        isCheckingServer ? 'animate-spin' : ''
                      }`}
                    />
                    <span>เช็คสถานะ</span>
                  </button>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowServerSetupGuide((prev) => !prev)}
                    className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    {showServerSetupGuide ? 'ซ่อนวิธีตั้งค่า' : 'ตั้งค่า YT/FB/IG'}
                  </button>
                </div>
              </div>

              {/* Optional Collapsible RapidAPI / Cobalt Setup Details */}
              <AnimatePresence initial={false}>
                {showServerSetupGuide && (
                  <motion.div
                    key="server-setup-guide"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.14 }}
                    className="overflow-hidden"
                  >
                    <div className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200/80 space-y-2 text-[11px] text-slate-700">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span
                          className={
                            serverStatus.proxyReady
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          Vercel API:{' '}
                          {serverStatus.proxyReady ? 'ออนไลน์' : 'โหมด Preview'}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={
                            serverStatus.rapidApiConfigured
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                          }
                        >
                          RAPIDAPI_KEY:{' '}
                          {serverStatus.rapidApiConfigured
                            ? 'พร้อมใช้งาน'
                            : 'ยังไม่ตั้งค่า'}
                        </span>
                      </div>

                      <ol className="space-y-0.5 list-decimal list-inside text-[11px] text-slate-600 leading-relaxed">
                        <li>
                          เพิ่มตัวแปร{' '}
                          <code className="px-1 py-0.5 rounded bg-white border border-sky-200 font-mono text-[10px] font-bold text-indigo-800">
                            RAPIDAPI_KEY
                          </code>{' '}
                          (Social Download All In One) ใน Vercel Environment
                          Variables แล้ว Redeploy
                        </li>
                        <li>
                          เพิ่มโดเมน Vercel ใน Google Cloud Console → OAuth 2.0
                          Client ID → Authorized JavaScript origins
                        </li>
                      </ol>

                      <div className="flex items-center gap-1.5">
                        <Link2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <input
                          type="url"
                          value={config.cobaltApiUrl}
                          onChange={(e) =>
                            handleFieldChange('cobaltApiUrl', e.target.value)
                          }
                          placeholder="Cobalt API URL สำรอง (ถ้ามี)..."
                          className="flex-1 min-w-0 px-2.5 py-1 text-xs font-mono bg-white border border-sky-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-sky-400"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
