import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Loader2,
  Play,
  Settings2,
  ShieldAlert,
  Square,
} from 'lucide-react';
import {
  DriveAutoUploadConfig,
  ItemUploadPhase,
  resolveTargetDateFolderName,
} from '../../../services/socialDriveAutoUploadService';
import type { SocialExtractErrorCode } from '../../../services/socialProviderHealthService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';
import { BatchQueueProgressBar } from './BatchQueueProgressBar';
import type { ProviderHealthMonitorController } from './useProviderHealthMonitor';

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
  savedFolders: SavedDriveFolderPreset[];
  isDriveConnected: boolean;
  isSigningInDrive: boolean;
  onConnectGoogleDrive: () => Promise<void>;
  eligibleSocialQueueCount: number;
  batchStatus: BatchQueueStatus;
  autoFollowActive: boolean;
  onToggleAutoFollow: () => void;
  onStartBatchQueue: () => void;
  onStopBatchQueue: () => void;
  isLocalBatchUploading: boolean;
  healthMonitor: ProviderHealthMonitorController;
  onOpenSettingsTab: () => void;
}

export const DriveAutoUploadControlPanel: React.FC<
  DriveAutoUploadControlPanelProps
> = ({
  config,
  savedFolders,
  isDriveConnected,
  isSigningInDrive,
  onConnectGoogleDrive,
  eligibleSocialQueueCount,
  batchStatus,
  autoFollowActive,
  onToggleAutoFollow,
  onStartBatchQueue,
  onStopBatchQueue,
  isLocalBatchUploading,
  healthMonitor,
  onOpenSettingsTab,
}) => {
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
    (resolvedRootFolderId ? 'โฟลเดอร์ปลายทาง' : 'ยังไม่เลือกโฟลเดอร์หลัก');

  const { healthSnapshot } = healthMonitor;

  return (
    <div className="ios-glass-card border border-indigo-200/80 rounded-2xl overflow-hidden shadow-2xs">
      {/* Slim 1-Line Destination & Run Queue Strip */}
      <div className="px-3 py-2 bg-gradient-to-r from-sky-50/75 via-white/85 to-indigo-50/70 flex flex-wrap items-center justify-between gap-2 min-w-0">
        {/* Left: Target Folder Summary -> Jumps to Settings Tab */}
        <button
          type="button"
          onClick={onOpenSettingsTab}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer group"
          title="คลิกเพื่อไปตั้งค่าโฟลเดอร์ Google Drive และเช็กโควตา"
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <CloudUpload className="w-3.5 h-3.5" />
          </div>

          <div className="flex items-center gap-1.5 min-w-0 text-xs">
            <span
              className={`font-bold truncate max-w-[140px] sm:max-w-[210px] group-hover:underline ${
                resolvedRootFolderId ? 'text-slate-900' : 'text-rose-600'
              }`}
            >
              {displayFolderName}
            </span>
            <span className="text-slate-300 shrink-0" aria-hidden="true">
              /
            </span>
            <span className="font-mono tabular-nums font-bold text-indigo-700 truncate">
              {sampleDateFolderName}
            </span>
            {healthSnapshot.rapidApiQuota && (
              <>
                <span
                  className="hidden md:inline text-[11px] text-slate-300 shrink-0"
                  aria-hidden="true"
                >
                  ·
                </span>
                <span
                  className={`hidden md:inline text-[11px] font-mono tabular-nums font-bold whitespace-nowrap shrink-0 ${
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

        {/* Right: Drive Connect + Primary Batch CTA + Settings Link */}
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
            onClick={onOpenSettingsTab}
            aria-label="ตั้งค่าโฟลเดอร์และสถานะ API"
            title="ตั้งค่าโฟลเดอร์และสถานะ API"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-indigo-100 bg-white/90 hover:bg-indigo-50/80 text-slate-600 hover:text-indigo-800 transition-colors cursor-pointer shrink-0"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Batch Progress Strip */}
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
                onClick={onOpenSettingsTab}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100/70 text-amber-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                ดูโควตา & สุขภาพ API
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
