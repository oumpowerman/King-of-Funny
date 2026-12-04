import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  FolderOpen,
  Link2,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Settings2,
  Square,
} from 'lucide-react';
import {
  DriveAutoUploadConfig,
  SocialDriveServerProxyStatus,
  checkSocialDriveServerProxyStatus,
  resolveTargetDateFolderName,
} from '../../../services/socialDriveAutoUploadService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';

export interface BatchQueueStatus {
  isRunning: boolean;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  currentFootageId?: string;
  currentFootageTitle?: string;
}

interface DriveAutoUploadControlPanelProps {
  config: DriveAutoUploadConfig;
  onUpdateConfig: (next: DriveAutoUploadConfig) => void;
  savedFolders: SavedDriveFolderPreset[];
  isDriveConnected: boolean;
  isSigningInDrive: boolean;
  onConnectGoogleDrive: () => Promise<void>;
  eligibleSocialQueueCount: number;
  batchStatus: BatchQueueStatus;
  onStartBatchQueue: () => void;
  onStopBatchQueue: () => void;
}

export const DriveAutoUploadControlPanel: React.FC<
  DriveAutoUploadControlPanelProps
> = ({
  config,
  onUpdateConfig,
  savedFolders,
  isDriveConnected,
  isSigningInDrive,
  onConnectGoogleDrive,
  eligibleSocialQueueCount,
  batchStatus,
  onStartBatchQueue,
  onStopBatchQueue,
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
  const [serverStatus, setServerStatus] =
    useState<SocialDriveServerProxyStatus>({
      checked: false,
      proxyReady: false,
      rapidApiConfigured: false,
      cobaltConfigured: false,
    });

  const refreshServerStatus = useCallback(async () => {
    setIsCheckingServer(true);
    try {
      const st = await checkSocialDriveServerProxyStatus();
      setServerStatus(st);
    } finally {
      setIsCheckingServer(false);
    }
  }, []);

  useEffect(() => {
    void refreshServerStatus();
  }, [refreshServerStatus]);

  const sampleDateFolderName = resolveTargetDateFolderName(undefined, config);
  const matchedSavedFolder = savedFolders.find(
    (f) => f.folderId === resolvedRootFolderId
  );
  const displayFolderName =
    matchedSavedFolder?.folderName ||
    config.rootParentFolderName ||
    (resolvedRootFolderId ? 'โฟลเดอร์ปลายทาง' : 'ยังไม่เลือกโฟลเดอร์หลัก');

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
          title="คลิกเพื่อตั้งค่าโฟลเดอร์ Google Drive และรูปแบบวันที่"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <CloudUpload className="w-3.5 h-3.5" />
          </div>

          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span
              className={`font-bold truncate max-w-[140px] sm:max-w-[230px] ${
                resolvedRootFolderId ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {displayFolderName}
            </span>
            <span className="text-slate-300 shrink-0" aria-hidden="true">
              /
            </span>
            <span className="font-mono tabular-nums font-bold text-indigo-700 shrink-0">
              {sampleDateFolderName}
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
          </div>
        </button>

        {/* Right: Drive Connect + Primary Batch CTA + Compact Settings Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void onConnectGoogleDrive()}
            disabled={isSigningInDrive || batchStatus.isRunning}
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
              disabled={eligibleSocialQueueCount === 0 || !resolvedRootFolderId}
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

      {/* Live Batch Progress Strip (Visible even while settings are collapsed) */}
      {(batchStatus.isRunning || batchStatus.processed > 0) && (
        <div className="px-3 py-1.5 bg-indigo-50/75 border-t border-indigo-100/80 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="font-bold text-indigo-950 flex items-center gap-1.5 min-w-0">
              {batchStatus.isRunning ? (
                <Loader2 className="w-3 h-3 animate-spin text-indigo-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              )}
              <span className="truncate">
                {batchStatus.isRunning
                  ? `กำลังดูด: ${batchStatus.currentFootageId || ''} ${batchStatus.currentFootageTitle || ''}`
                  : 'รันคิวเสร็จสิ้น'}
              </span>
            </div>
            <div className="font-mono tabular-nums font-bold text-slate-600 shrink-0">
              <span className="text-emerald-700">
                สำเร็จ {batchStatus.succeeded}
              </span>
              {batchStatus.failed > 0 && (
                <>
                  {' · '}
                  <span className="text-rose-600">
                    ข้าม {batchStatus.failed}
                  </span>
                </>
              )}
              {' · '}
              {batchStatus.processed}/{batchStatus.total}
            </div>
          </div>
          <div className="w-full h-1 rounded-full bg-white/90 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-300"
              style={{
                width: `${
                  batchStatus.total > 0
                    ? Math.min(
                        100,
                        Math.round(
                          (batchStatus.processed / batchStatus.total) * 100
                        )
                      )
                    : 0
                }%`,
              }}
            />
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
                {/* Left: Root Folder Picker + URL */}
                <div className="lg:col-span-6 space-y-1 min-w-0">
                  <label className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700">
                    <span className="inline-flex items-center gap-1 truncate">
                      <FolderOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span className="truncate">โฟลเดอร์ Google Drive หลัก</span>
                    </span>
                    {!resolvedRootFolderId && (
                      <span className="text-[10px] text-rose-600 font-bold shrink-0">
                        * ต้องเลือกก่อน
                      </span>
                    )}
                  </label>

                  <div className="flex items-center gap-1.5 min-w-0">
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
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono bg-white border border-indigo-100 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50"
                    />

                    {savedFolders.length > 0 && (
                      <select
                        value={resolvedRootFolderId || ''}
                        onChange={(e) => {
                          const picked = savedFolders.find(
                            (f) => f.folderId === e.target.value
                          );
                          if (picked) {
                            onUpdateConfig({
                              ...config,
                              rootParentFolderUrlOrId: picked.folderUrl,
                              rootParentFolderName: picked.folderName,
                            });
                          }
                        }}
                        className="w-[148px] px-2 py-1.5 text-xs font-semibold bg-indigo-50/80 hover:bg-indigo-100/70 border border-indigo-200/80 rounded-xl text-indigo-950 cursor-pointer focus:outline-hidden shrink-0 truncate"
                        title="เลือกโฟลเดอร์ที่บันทึกไว้"
                      >
                        <option value="">โฟลเดอร์ที่บันทึก...</option>
                        {savedFolders.map((folder) => (
                          <option key={folder.folderId} value={folder.folderId}>
                            {folder.folderName}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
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
