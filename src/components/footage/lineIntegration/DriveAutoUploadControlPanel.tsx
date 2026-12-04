import React, { useCallback, useEffect, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  FolderOpen,
  Loader2,
  Play,
  RefreshCw,
  Server,
  Settings2,
  Sparkles,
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
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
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

  const resolvedRootFolderId = extractGoogleDriveFolderId(
    config.rootParentFolderUrlOrId
  );
  const sampleDateFolderName = resolveTargetDateFolderName(undefined, config);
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
    <div className="ios-glass-card border border-indigo-200/90 rounded-2xl overflow-hidden shadow-2xs">
      {/* Top Bar */}
      <div className="px-3.5 py-2.5 bg-gradient-to-r from-sky-50/85 via-indigo-50/75 to-emerald-50/75 border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <CloudUpload className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-extrabold text-slate-900">
                ระบบดึงคลิป Social &amp; อัปโหลดเข้าโฟลเดอร์ Google Drive ตามวันอัตโนมัติ
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 border border-indigo-200/80 text-indigo-800 font-mono text-[10px] font-bold tabular-nums">
                <FolderOpen className="w-3 h-3 text-indigo-600" />
                <span>โฟลเดอร์รายวัน: {sampleDateFolderName}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Connect / Refresh Google Drive Write Permission Button */}
          <button
            type="button"
            onClick={() => void onConnectGoogleDrive()}
            disabled={isSigningInDrive || batchStatus.isRunning}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer shadow-2xs ${
              isDriveConnected
                ? 'bg-emerald-50/90 hover:bg-emerald-100/90 border-emerald-200/90 text-emerald-900'
                : 'bg-amber-50/95 hover:bg-amber-100/95 border-amber-300 text-amber-950'
            }`}
            title="เชื่อมต่อหรือรีเฟรชสิทธิ์ Google Drive สำหรับสร้างโฟลเดอร์รายวันและอัปโหลดคลิป"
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
            <span>
              {isDriveConnected
                ? 'เชื่อม Drive แล้ว (รีเฟรชสิทธิ์)'
                : 'เชื่อมต่อ Google Drive ก่อนอัปโหลด'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>{isExpanded ? 'ซ่อนตั้งค่า' : 'ตั้งค่าโฟลเดอร์ / คิว'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isExpanded ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-3.5 space-y-3 bg-white/60">
          {/* Row 1: Root Parent Drive Folder + Date Folder Grouping Mode */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-start">
            {/* Root Parent Folder Input & Saved Folder Quick Selector */}
            <div className="lg:col-span-6 space-y-1.5">
              <label className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>
                    โฟลเดอร์ Google Drive หลักปลายทาง (สำหรับสร้างโฟลเดอร์รายวัน)
                  </span>
                </span>
                {resolvedRootFolderId ? (
                  <span className="text-[10px] font-mono text-emerald-700 font-bold">
                    ID: {resolvedRootFolderId.slice(0, 10)}...
                  </span>
                ) : (
                  <span className="text-[10px] text-rose-600 font-bold">
                    * กรุณาวางลิงก์โฟลเดอร์หลัก
                  </span>
                )}
              </label>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={config.rootParentFolderUrlOrId}
                  onChange={(e) =>
                    handleFieldChange('rootParentFolderUrlOrId', e.target.value)
                  }
                  placeholder="วางลิงก์โฟลเดอร์ Google Drive หลัก (https://drive.google.com/drive/folders/...)..."
                  className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-white/90 border border-indigo-100/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50"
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
                    className="max-w-[165px] px-2.5 py-1.5 text-xs font-bold bg-indigo-50/90 hover:bg-indigo-100/80 border border-indigo-200/90 rounded-xl text-indigo-950 cursor-pointer focus:outline-hidden shrink-0"
                    title="เลือกจากโฟลเดอร์ Google Drive ที่บันทึกไว้"
                  >
                    <option value="">เลือกโฟลเดอร์ที่บันทึกไว้...</option>
                    {savedFolders.map((folder) => (
                      <option key={folder.folderId} value={folder.folderId}>
                        {folder.folderName}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Date Grouping Mode Toggle + Optional Prefix */}
            <div className="lg:col-span-6 space-y-1.5">
              <label className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>รูปแบบการแยกโฟลเดอร์ตามวันใน Google Drive</span>
                </span>
                <span className="text-[10px] font-mono text-slate-500">
                  ตัวอย่างชื่อ:{' '}
                  <strong className="text-indigo-700">
                    {sampleDateFolderName}
                  </strong>
                </span>
              </label>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                <div className="grid grid-cols-2 gap-1 p-1 bg-indigo-50/75 border border-indigo-100/90 rounded-xl flex-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleFieldChange('dateFolderMode', 'UPLOAD_DATE')
                    }
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      config.dateFolderMode === 'UPLOAD_DATE'
                        ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
                        : 'text-slate-600 hover:text-indigo-900 border border-transparent'
                    }`}
                  >
                    ตามวันที่อัปโหลดจริง
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleFieldChange('dateFolderMode', 'CREATED_DATE')
                    }
                    className={`py-1 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                      config.dateFolderMode === 'CREATED_DATE'
                        ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-200/80'
                        : 'text-slate-600 hover:text-indigo-900 border border-transparent'
                    }`}
                  >
                    ตามวันสร้างฟุต (createdAt)
                  </button>
                </div>

                <input
                  type="text"
                  value={config.folderNamePrefix}
                  onChange={(e) =>
                    handleFieldChange('folderNamePrefix', e.target.value)
                  }
                  placeholder="คำนำหน้า (เช่น ฟุต_)"
                  className="sm:w-32 px-2.5 py-1.5 text-xs font-mono bg-white/90 border border-indigo-100/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400"
                  title="คำนำหน้าชื่อโฟลเดอร์รายวัน (เว้นว่างได้ เช่น 2026-12-03 หรือใส่ ฟุต_2026-12-03)"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Batch Queue Runner Bar + Vercel RapidAPI Server Status Toggle */}
          <div className="pt-2 border-t border-indigo-100/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                <Sparkles className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                <span>
                  {isAllSocialServerReady
                    ? 'พร้อมดูดคลิป YT / TT / FB / IG ขึ้น Drive ผ่าน Vercel Server อัตโนมัติครบทุกแพลตฟอร์ม'
                    : 'รองรับ TikTok อัตโนมัติทันที + ลากไฟล์ .MP4 วางที่การ์ด (เปิด RapidAPI บน Vercel เพื่อดูด YT/FB/IG)'}
                </span>
              </span>

              <button
                type="button"
                onClick={() => setShowServerSetupGuide((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                  isAllSocialServerReady
                    ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800'
                    : 'bg-white/85 hover:bg-indigo-50/80 border-indigo-100 text-indigo-700'
                }`}
              >
                <Settings2 className="w-3 h-3" />
                <span>
                  {isAllSocialServerReady
                    ? 'Vercel RapidAPI พร้อมใช้งาน'
                    : 'วิธีตั้งค่า RapidAPI บน Vercel (YT/FB/IG)'}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {batchStatus.isRunning ? (
                <button
                  type="button"
                  onClick={onStopBatchQueue}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>
                    หยุดคิว ({batchStatus.processed}/{batchStatus.total})
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    eligibleSocialQueueCount === 0 || !resolvedRootFolderId
                  }
                  onClick={onStartBatchQueue}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-extrabold transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                  title="รันคิวดึงคลิปจากลิงก์ Social และอัปโหลดเข้าโฟลเดอร์รายวันบน Google Drive ต่อเนื่องอัตโนมัติ"
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>
                    รันคิวดูดคลิปขึ้น Drive อัตโนมัติ ({eligibleSocialQueueCount}{' '}
                    คลิป)
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Optional Batch Progress Bar */}
          {(batchStatus.isRunning || batchStatus.processed > 0) && (
            <div className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 px-3 py-2 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="font-bold text-indigo-950 flex items-center gap-1.5 min-w-0">
                  {batchStatus.isRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="truncate">
                    {batchStatus.isRunning
                      ? `กำลังอัปโหลดคิวอัตโนมัติ: ${batchStatus.currentFootageId || ''} ${batchStatus.currentFootageTitle || ''}`
                      : 'รันคิวอัปโหลดอัตโนมัติเสร็จสิ้น'}
                  </span>
                </div>
                <div className="font-mono tabular-nums font-bold text-slate-700 shrink-0">
                  สำเร็จ{' '}
                  <span className="text-emerald-700">
                    {batchStatus.succeeded}
                  </span>{' '}
                  · ข้าม/ล้มเหลว{' '}
                  <span className="text-rose-600">{batchStatus.failed}</span> ·
                  รวม {batchStatus.processed}/{batchStatus.total}
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/90 overflow-hidden">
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

          {/* Collapsible Vercel Server Proxy & RapidAPI Setup Guide */}
          {showServerSetupGuide && (
            <div className="p-3 rounded-xl bg-sky-50/70 border border-sky-200/85 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold text-sky-950 flex items-center gap-1.5">
                  <Server className="w-3.5 h-3.5 text-sky-600" />
                  <span>
                    สถานะเซิร์ฟเวอร์ดึงคลิปอัตโนมัติ (/api/social-to-drive บน
                    Vercel)
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                      serverStatus.proxyReady
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    {serverStatus.proxyReady
                      ? 'Vercel API: ออนไลน์'
                      : 'โหมด Preview (ยังไม่ได้ Deploy บน Vercel)'}
                  </span>

                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                      serverStatus.rapidApiConfigured
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {serverStatus.rapidApiConfigured
                      ? 'RAPIDAPI_KEY: ตั้งค่าแล้ว'
                      : 'RAPIDAPI_KEY: ยังไม่ได้ใส่ใน Vercel'}
                  </span>

                  <button
                    type="button"
                    onClick={() => void refreshServerStatus()}
                    disabled={isCheckingServer}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white border border-sky-200 text-[10px] font-bold text-sky-800 hover:bg-sky-100/70 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        isCheckingServer ? 'animate-spin' : ''
                      }`}
                    />
                    <span>เช็คใหม่</span>
                  </button>
                </div>
              </div>

              <ol className="text-[11px] text-slate-700 space-y-1 list-decimal list-inside leading-relaxed">
                <li>
                  สมัคร <strong>RapidAPI</strong> → ค้นหา{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-sky-200 font-mono text-[10px]">
                    Social Download All In One
                  </code>{' '}
                  (ของ <em>manh&apos;g</em>) → เลือกแพ็กเกจ Basic (ฟรี 100 คลิป)
                  หรือ Pro ($2/เดือน) แล้วคัดลอกค่า{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-sky-200 font-mono text-[10px]">
                    X-RapidAPI-Key
                  </code>
                </li>
                <li>
                  ไปที่ <strong>Vercel Dashboard</strong> → Project →{' '}
                  <strong>Settings → Environment Variables</strong> → เพิ่มตัวแปร{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-sky-200 font-mono text-[10px] font-bold text-indigo-800">
                    RAPIDAPI_KEY
                  </code>{' '}
                  แล้วกด <strong>Redeploy</strong> (ปลอดภัย 100% คีย์อยู่บน
                  Server และใช้ร่วมกันได้ทุกเครื่องโดยไม่ต้องกรอกใหม่)
                </li>
                <li>
                  เพิ่มโดเมน Vercel ของคุณ (เช่น{' '}
                  <code className="px-1 py-0.5 rounded bg-white border border-sky-200 font-mono text-[10px]">
                    https://your-app.vercel.app
                  </code>
                  ) ใน{' '}
                  <strong>
                    Google Cloud Console → APIs &amp; Services → Credentials →
                    OAuth 2.0 Client ID → Authorized JavaScript origins
                  </strong>{' '}
                  (ไม่ต้องแตะ Firebase Console)
                </li>
              </ol>

              <div className="pt-1.5 border-t border-sky-200/70">
                <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                  หรือระบุ Cobalt API Instance URL สำรอง (ถ้ามีเซิร์ฟเวอร์เอง)
                </label>
                <input
                  type="url"
                  value={config.cobaltApiUrl}
                  onChange={(e) =>
                    handleFieldChange('cobaltApiUrl', e.target.value)
                  }
                  placeholder="https://your-cobalt-instance.example.com (เว้นว่างได้หากใช้ RapidAPI บน Vercel)"
                  className="w-full px-2.5 py-1 text-xs font-mono bg-white/95 border border-sky-200 rounded-lg text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-sky-400"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
