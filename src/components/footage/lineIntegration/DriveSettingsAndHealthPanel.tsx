import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FolderOpen,
  Link2,
  Loader2,
  RefreshCw,
  Server,
} from 'lucide-react';
import {
  DriveFolderResolutionStatus,
  buildCanonicalDriveFolderUrl,
} from '../../../services/driveAutoUploadConfigCloudService';
import {
  DriveAutoUploadConfig,
  resolveTargetDateFolderName,
} from '../../../services/socialDriveAutoUploadService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';
import { ProviderHealthMonitorPanel } from './ProviderHealthMonitorPanel';
import { SavedDriveFoldersPopover } from './SavedDriveFoldersPopover';
import type { CloudDriveConfigSyncState } from './useCloudDriveAutoUploadConfig';
import type { ProviderHealthMonitorController } from './useProviderHealthMonitor';

interface DriveSettingsAndHealthPanelProps {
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
  healthMonitor: ProviderHealthMonitorController;
}

export const DriveSettingsAndHealthPanel: React.FC<
  DriveSettingsAndHealthPanelProps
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
  healthMonitor,
}) => {
  const [showServerSetupGuide, setShowServerSetupGuide] = useState(false);

  const resolvedRootFolderId = extractGoogleDriveFolderId(
    config.rootParentFolderUrlOrId
  );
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

  const {
    serverStatus,
    healthSnapshot,
    cloudSyncMeta,
    isCheckingServer,
    isProbingHealth,
    refreshServerStatus,
    runZeroQuotaProbe,
    syncFromSupabase,
    resetHealthStats,
  } = healthMonitor;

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
    <div className="space-y-3">
      {/* Section 1: Google Drive Destination & Date-Splitting Settings */}
      <div className="ios-glass-card border border-indigo-200/80 rounded-2xl p-3.5 space-y-3 bg-white/85">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100/80">
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-slate-900">
              โฟลเดอร์ปลายทางและการจัดโครงสร้างรายวัน
            </h3>
            <p className="text-[11px] font-mono tabular-nums text-indigo-700 truncate mt-0.5">
              {displayFolderName} / {sampleDateFolderName} / (ฟุตเทจสั้น 1:1 | ต้นฉบับ 1:N)
            </p>
          </div>

          <button
            type="button"
            onClick={() => void onConnectGoogleDrive()}
            disabled={isSigningInDrive}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDriveConnected
                ? 'bg-emerald-50 hover:bg-emerald-100/80 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
            }`}
          >
            {isSigningInDrive ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
            ) : (
              <CheckCircle2
                className={`w-3.5 h-3.5 ${
                  isDriveConnected ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
            )}
            <span>{isDriveConnected ? 'เชื่อมต่อ Drive แล้ว' : 'เชื่อม Google Drive'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Root Folder Picker + URL + Supabase Sync */}
          <div className="lg:col-span-6 space-y-1.5 min-w-0">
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
                    handleFieldChange('rootParentFolderUrlOrId', e.target.value)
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

          {/* Date Mode Segmented Toggle + Optional Prefix */}
          <div className="lg:col-span-6 space-y-1.5 min-w-0">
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
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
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
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap truncate ${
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
      </div>

      {/* Section 2: Provider Health & RapidAPI Quota Monitor */}
      <div className="ios-glass-card border border-indigo-200/80 rounded-2xl p-3.5 space-y-2.5 bg-white/85">
        <ProviderHealthMonitorPanel
          serverStatus={serverStatus}
          healthSnapshot={healthSnapshot}
          cloudSyncMeta={cloudSyncMeta}
          hasCustomCobaltUrl={Boolean(config.cobaltApiUrl.trim())}
          isProbing={isProbingHealth}
          onRunZeroQuotaProbe={() =>
            void runZeroQuotaProbe(config.cobaltApiUrl)
          }
          onSyncFromSupabase={() => void syncFromSupabase()}
          onResetHealthStats={resetHealthStats}
        />

        {/* Compact Server Status & Setup Guide Footer Line */}
        <div className="pt-2 border-t border-indigo-100/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <Server
              className={`w-3.5 h-3.5 shrink-0 ${
                isAllSocialServerReady ? 'text-emerald-600' : 'text-slate-400'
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
                ? 'Vercel RapidAPI พร้อม (YT/TT/FB/IG/X/Threads)'
                : 'TikTok อัตโนมัติพร้อม · YT/FB/IG/X/Threads ใช้ผ่าน Vercel'}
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
                className={`w-3 h-3 ${isCheckingServer ? 'animate-spin' : ''}`}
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
              {showServerSetupGuide ? 'ซ่อนวิธีตั้งค่า' : 'ตั้งค่า RapidAPI'}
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
                    (Social Download All In One) ใน Vercel Environment Variables แล้ว Redeploy
                  </li>
                  <li>
                    เพิ่มโดเมน Vercel ใน Google Cloud Console → OAuth 2.0 Client ID → Authorized JavaScript origins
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
    </div>
  );
};
