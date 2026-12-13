import React, { useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CalendarClock,
  Clock,
  Folder,
  FolderTree,
  History,
  Inbox,
  Link2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ScanProgressUpdate } from '../../../services/driveScannerService';
import {
  DriveSyncMode,
  DriveSyncRecord,
  SavedDriveFolderPreset,
} from '../../../types/driveSync.types';
import { CategoryGroup } from '../../../types/tag.types';
import { DriveCategoryStrategy } from './driveImport.types';

interface DriveRecursiveConfigPanelProps {
  folderUrl: string;
  onFolderUrlChange: (url: string) => void;
  activeFolderId: string;
  savedFolders: SavedDriveFolderPreset[];
  onSelectSavedFolder: (preset: SavedDriveFolderPreset) => void;
  onSaveCurrentFolderPreset: (customName?: string) => void;
  onRemoveSavedFolder: (folderId: string) => void;
  isScanning: boolean;
  onStartScan: () => void;
  onCancelScan: () => void;
  syncMode: DriveSyncMode;
  onSyncModeChange: (mode: DriveSyncMode) => void;
  folderSyncRecord: DriveSyncRecord | null;
  isLoadingSyncRecord: boolean;
  onResetFolderSyncHistory?: () => void;
  onAdjustSyncLookbackDays?: (daysAgo: number) => void;
  onSetCustomSyncTimestamp?: (isoDateStr: string) => void;
  categoryStrategy: DriveCategoryStrategy;
  onSelectSubfolderStrategy: () => void;
  onSelectAllToStagingStrategy: () => void;
  nonStagingGroups: CategoryGroup[];
  targetGroupIdForNewTags: string;
  onTargetGroupIdChange: (groupId: string) => void;
  scanError: string | null;
  scanProgress: ScanProgressUpdate | null;
}

export const DriveRecursiveConfigPanel: React.FC<DriveRecursiveConfigPanelProps> = ({
  folderUrl,
  onFolderUrlChange,
  activeFolderId,
  savedFolders,
  onSelectSavedFolder,
  onSaveCurrentFolderPreset,
  onRemoveSavedFolder,
  isScanning,
  onStartScan,
  onCancelScan,
  syncMode,
  onSyncModeChange,
  folderSyncRecord,
  isLoadingSyncRecord,
  onResetFolderSyncHistory,
  onAdjustSyncLookbackDays,
  onSetCustomSyncTimestamp,
  categoryStrategy,
  onSelectSubfolderStrategy,
  onSelectAllToStagingStrategy,
  nonStagingGroups,
  targetGroupIdForNewTags,
  onTargetGroupIdChange,
  scanError,
  scanProgress,
}) => {
  const [isNamingFolder, setIsNamingFolder] = useState(false);
  const [customFolderName, setCustomFolderName] = useState('');
  const [isAdjustingSyncDate, setIsAdjustingSyncDate] = useState(false);
  const [lookbackDaysInput, setLookbackDaysInput] = useState<string>('12');
  const [customDateInput, setCustomDateInput] = useState<string>('');

  const currentSavedPreset = savedFolders.find(
    (f) => f.folderId === activeFolderId
  );

  const formatSyncDate = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const formatRelativeDaysAgo = (isoString?: string) => {
    if (!isoString) return '';
    try {
      const target = new Date(isoString).getTime();
      if (isNaN(target)) return '';
      const diffMs = Date.now() - target;
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return 'วันนี้';
      return `${diffDays} วันที่แล้ว`;
    } catch {
      return '';
    }
  };

  const handleOpenNameEditor = () => {
    setCustomFolderName(
      currentSavedPreset?.folderName ||
        folderSyncRecord?.folderName ||
        ''
    );
    setIsNamingFolder(true);
  };

  const handleConfirmSavePreset = () => {
    onSaveCurrentFolderPreset(customFolderName);
    setIsNamingFolder(false);
  };

  const handleApplyLookbackDays = (days: number) => {
    onAdjustSyncLookbackDays?.(days);
    setIsAdjustingSyncDate(false);
  };

  const handleApplyCustomDate = (dateVal: string) => {
    if (!dateVal) return;
    const d = new Date(`${dateVal}T00:00:00`);
    if (!isNaN(d.getTime())) {
      onSetCustomSyncTimestamp?.(d.toISOString());
      setIsAdjustingSyncDate(false);
    }
  };

  const isDeltaReady =
    syncMode === 'DELTA' && Boolean(folderSyncRecord?.lastSyncTimestamp);

  return (
    <div className="space-y-3">
      {/* Step 3: Primary Folder Scan Surface (Single Flat Elevation) */}
      <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3">
        {/* 3.1 Folder URL + Bookmark + Primary Scan CTA */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <label
              htmlFor="drive-folder-url-input"
              className="text-xs font-bold text-slate-800 truncate"
            >
              ลิงก์โฟลเดอร์ Google Drive หรือ Folder ID
            </label>

            <div className="flex items-center gap-2 shrink-0">
              {isLoadingSyncRecord && (
                <span className="text-xs text-indigo-600 inline-flex items-center gap-1">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  <span>เช็กประวัติ...</span>
                </span>
              )}
              {activeFolderId && !isNamingFolder && (
                <button
                  type="button"
                  onClick={handleOpenNameEditor}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/85 hover:bg-indigo-50/80 text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer"
                  title={
                    currentSavedPreset
                      ? 'แก้ไขชื่อเรียกโฟลเดอร์นี้'
                      : 'บันทึกโฟลเดอร์นี้ไว้ใช้ซ้ำ'
                  }
                >
                  {currentSavedPreset ? (
                    <>
                      <Pencil className="w-3 h-3" />
                      <span>ตั้งชื่อโฟลเดอร์</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3 h-3" />
                      <span>บันทึกโฟลเดอร์</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Link2 className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="drive-folder-url-input"
                type="text"
                value={folderUrl}
                onChange={(e) => onFolderUrlChange(e.target.value)}
                placeholder="วางลิงก์โฟลเดอร์ เช่น https://drive.google.com/drive/folders/..."
                className="w-full pl-9 pr-3 py-2 text-xs font-mono bg-white/90 border border-indigo-200/80 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
            </div>

            <button
              type="button"
              onClick={onStartScan}
              disabled={isScanning || !folderUrl.trim()}
              className={`px-4 py-2 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
                isDeltaReady
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-105 text-white shadow-sm'
                  : 'ios-primary-btn text-white'
              }`}
            >
              {isScanning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>กำลังสแกน...</span>
                </>
              ) : isDeltaReady ? (
                <>
                  <Zap className="w-4 h-4 fill-current" />
                  <span>สแกนไฟล์ใหม่</span>
                </>
              ) : (
                <>
                  <FolderTree className="w-4 h-4" />
                  <span>เริ่มสแกนโฟลเดอร์</span>
                </>
              )}
            </button>
          </div>

          {/* Inline Custom Name Editor */}
          {isNamingFolder && (
            <div className="p-2.5 rounded-xl bg-white/90 border border-indigo-200/90 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={customFolderName}
                onChange={(e) => setCustomFolderName(e.target.value)}
                placeholder="ตั้งชื่อเรียกโฟลเดอร์ เช่น คลังฟุตเทจหลัก..."
                className="flex-1 min-w-[200px] px-2.5 py-1 text-xs bg-white border border-indigo-200/80 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
              <button
                type="button"
                onClick={handleConfirmSavePreset}
                className="px-3 py-1 rounded-lg text-xs font-bold ios-primary-btn text-white cursor-pointer"
              >
                บันทึก
              </button>
              <button
                type="button"
                onClick={() => setIsNamingFolder(false)}
                className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          )}

          {/* Compact Saved Bookmarks Strip */}
          {savedFolders.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <Bookmark
                className="w-3.5 h-3.5 text-indigo-400 shrink-0 mr-0.5"
                aria-hidden="true"
              />
              {savedFolders.map((preset) => {
                const isActive = preset.folderId === activeFolderId;
                return (
                  <div
                    key={preset.folderId}
                    className={`inline-flex items-center rounded-xl border text-xs transition-colors ${
                      isActive
                        ? 'bg-indigo-50/90 border-indigo-300 text-indigo-950'
                        : 'bg-white/80 hover:bg-indigo-50/50 border-indigo-100/90 text-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSavedFolder(preset)}
                      className="px-2.5 py-1 flex items-center gap-1.5 cursor-pointer text-left"
                      title={`สลับไปยังโฟลเดอร์: ${preset.folderName}`}
                    >
                      <Folder
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="font-semibold truncate max-w-[210px]">
                        {preset.folderName}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSavedFolder(preset.folderId)}
                      aria-label={`ลบโฟลเดอร์ ${preset.folderName}`}
                      title="ลบออกจากรายการที่บันทึก"
                      className="pr-2 pl-1 py-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 3.2 1-Row Category Strategy + Group Selector */}
        <div className="pt-2.5 border-t border-indigo-100/70 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 shrink-0">
              จัดหมวดหมู่:
            </span>
            <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-indigo-50/75 border border-indigo-100/90">
              <button
                type="button"
                onClick={onSelectSubfolderStrategy}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  categoryStrategy === 'SUBFOLDER_TO_CATEGORY'
                    ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-100/80'
                    : 'text-slate-600 hover:text-indigo-900'
                }`}
              >
                <FolderTree className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>ใช้ชื่อ Subfolder</span>
              </button>
              <button
                type="button"
                onClick={onSelectAllToStagingStrategy}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  categoryStrategy === 'ALL_TO_STAGING'
                    ? 'bg-white text-amber-900 shadow-2xs border border-amber-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Inbox className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>เข้าพื้นที่พักก่อน</span>
              </button>
            </div>
          </div>

          {categoryStrategy === 'SUBFOLDER_TO_CATEGORY' && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="shrink-0">กลุ่มใหญ่:</span>
              <select
                value={targetGroupIdForNewTags}
                onChange={(e) => onTargetGroupIdChange(e.target.value)}
                className="px-2.5 py-1 rounded-xl border border-indigo-200/80 bg-white/90 font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              >
                {nonStagingGroups.map((grp) => (
                  <option key={grp.id} value={grp.id}>
                    {grp.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* 3.3 Quiet Sync Metadata & Collapsible Lookback Controls */}
        {(folderSyncRecord?.lastSyncTimestamp ||
          (folderUrl.trim() && !isLoadingSyncRecord)) && (
          <div className="pt-2.5 border-t border-indigo-100/70 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              {folderSyncRecord?.lastSyncTimestamp ? (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-600 min-w-0">
                    <History className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>ซิงก์ล่าสุด:</span>
                    <span className="font-mono tabular-nums font-bold text-slate-900">
                      {formatSyncDate(folderSyncRecord.lastSyncTimestamp)}
                    </span>
                    {formatRelativeDaysAgo(folderSyncRecord.lastSyncTimestamp) && (
                      <span className="text-slate-400">
                        · {formatRelativeDaysAgo(folderSyncRecord.lastSyncTimestamp)}
                      </span>
                    )}
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => setIsAdjustingSyncDate((prev) => !prev)}
                      className={`inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer ${
                        isAdjustingSyncDate
                          ? 'text-indigo-700'
                          : 'text-slate-500 hover:text-indigo-700'
                      }`}
                      title="ถอยวันซิงก์ย้อนหลัง"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>ปรับวัน</span>
                    </button>
                    {onResetFolderSyncHistory && (
                      <button
                        type="button"
                        onClick={onResetFolderSyncHistory}
                        aria-label="ล้างประวัติซิงก์"
                        title="ล้างประวัติซิงก์โฟลเดอร์นี้"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50/80 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Compact Delta vs Full Switch */}
                  <div className="inline-flex rounded-lg border border-indigo-100/90 bg-indigo-50/70 p-0.5 text-xs shrink-0">
                    <button
                      type="button"
                      onClick={() => onSyncModeChange('DELTA')}
                      className={`px-2.5 py-0.5 rounded-md font-bold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        syncMode === 'DELTA'
                          ? 'bg-white text-emerald-700 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="สแกนเฉพาะไฟล์ที่เพิ่มหรือแก้ไขหลังซิงก์ล่าสุด"
                    >
                      <Zap className="w-3 h-3 text-emerald-600 fill-emerald-600" />
                      <span>ไฟล์ใหม่</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSyncModeChange('FULL')}
                      className={`px-2.5 py-0.5 rounded-md font-bold transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                        syncMode === 'FULL'
                          ? 'bg-white text-indigo-700 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                      title="สแกนทุกไฟล์ในโฟลเดอร์ใหม่ทั้งหมด"
                    >
                      <RefreshCw className="w-3 h-3 text-indigo-600" />
                      <span>ทั้งหมด</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-1.5 text-slate-600">
                    <Clock className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                    <span>ยังไม่เคยซิงก์ · สแกนเต็มรูปแบบครั้งแรก</span>
                    <span className="text-slate-300">·</span>
                    <button
                      type="button"
                      onClick={() => setIsAdjustingSyncDate((prev) => !prev)}
                      className={`inline-flex items-center gap-1 font-semibold transition-colors cursor-pointer ${
                        isAdjustingSyncDate
                          ? 'text-indigo-700'
                          : 'text-indigo-600 hover:text-indigo-800'
                      }`}
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>กำหนดวันย้อนหลัง</span>
                    </button>
                  </div>
                  <span className="font-mono text-xs font-semibold text-indigo-700">
                    Full Scan
                  </span>
                </>
              )}
            </div>

            {/* Collapsible Lookback Date Adjuster */}
            {isAdjustingSyncDate && (
              <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-200/80 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <RotateCcw className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span className="font-bold text-slate-800">ดึงย้อนหลัง:</span>
                    <input
                      type="number"
                      min={0}
                      max={3650}
                      value={lookbackDaysInput}
                      onChange={(e) => setLookbackDaysInput(e.target.value)}
                      className="w-16 px-2 py-1 text-xs font-mono tabular-nums font-bold text-center bg-white border border-indigo-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                    />
                    <span className="text-slate-600">วัน</span>
                    <button
                      type="button"
                      onClick={() =>
                        handleApplyLookbackDays(
                          Math.max(0, parseInt(lookbackDaysInput, 10) || 0)
                        )
                      }
                      className="px-3 py-1 rounded-lg ios-primary-btn text-white font-bold cursor-pointer"
                    >
                      ยืนยัน
                    </button>
                  </div>

                  {folderSyncRecord?.lastSyncTimestamp && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">วันที่:</span>
                      <input
                        type="date"
                        value={customDateInput}
                        onChange={(e) => {
                          setCustomDateInput(e.target.value);
                          handleApplyCustomDate(e.target.value);
                        }}
                        className="px-2 py-1 text-xs font-mono bg-white border border-indigo-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-indigo-100/70">
                  {[1, 3, 7, 12, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setLookbackDaysInput(String(d));
                        handleApplyLookbackDays(d);
                      }}
                      className="px-2.5 py-0.5 rounded-lg bg-indigo-50/70 hover:bg-indigo-100/80 text-indigo-800 border border-indigo-100 font-semibold text-xs cursor-pointer transition-colors"
                    >
                      ย้อน {d} วัน
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Scan Error Message */}
      {scanError && (
        <div className="p-3 bg-rose-50/85 border border-rose-200/90 rounded-2xl flex items-start gap-2.5 text-xs text-rose-900">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-bold">ไม่สามารถสแกนโฟลเดอร์ได้</div>
            <div className="mt-0.5 text-rose-700">{scanError}</div>
          </div>
        </div>
      )}

      {/* Live Scan Progress Indicator */}
      {isScanning && scanProgress && (
        <div className="ios-glass-card p-3.5 border border-indigo-200/90 rounded-2xl space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <RefreshCw className="w-4 h-4 text-indigo-600 animate-spin shrink-0" />
              <span className="text-xs font-bold text-slate-900 truncate">
                กำลังสแกนโฟลเดอร์ ·{' '}
                <span className="text-indigo-700">
                  {scanProgress.scanMode === 'DELTA' ? 'Delta Sync' : 'Full Scan'}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelScan}
              className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              ยกเลิก
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100/90">
              <div className="text-xs text-slate-500">สแกนแล้ว</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                {scanProgress.foldersScanned} โฟลเดอร์
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100/90">
              <div className="text-xs text-slate-500">คลิปใหม่</div>
              <div className="text-sm font-bold font-mono tabular-nums text-emerald-600">
                {scanProgress.newVideosFound ?? scanProgress.videosFound} ไฟล์
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100/90">
              <div className="text-xs text-slate-500">มีในระบบแล้ว</div>
              <div className="text-sm font-bold font-mono tabular-nums text-amber-700">
                {scanProgress.duplicatesFound ?? 0} ไฟล์
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/85 border border-indigo-100/90 min-w-0">
              <div className="text-xs text-slate-500 truncate">โฟลเดอร์ปัจจุบัน</div>
              <div className="text-xs font-bold text-indigo-900 truncate">
                {scanProgress.currentFolder}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
