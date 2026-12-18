import React from 'react';
import {
  AlertTriangle,
  Database,
  FolderSearch,
  Loader2,
  X,
} from 'lucide-react';
import type { ScanProgressUpdate } from '../../../../../services/driveScannerService';

interface DriveImporterStepScanProps {
  isGoogleDriveConnected: boolean;
  onSignInWithGoogle: () => Promise<string>;
  folderUrlInput: string;
  onChangeFolderUrlInput: (val: string) => void;
  isScanning: boolean;
  scanProgress: ScanProgressUpdate | null;
  scanError: string | null;
  onScanFolder: () => void;
  onCancelScan: () => void;
  onOpenVaultRankMode: () => void;
}

export const DriveImporterStepScan: React.FC<DriveImporterStepScanProps> = ({
  isGoogleDriveConnected,
  onSignInWithGoogle,
  folderUrlInput,
  onChangeFolderUrlInput,
  isScanning,
  scanProgress,
  scanError,
  onScanFolder,
  onCancelScan,
  onOpenVaultRankMode,
}) => {
  return (
    <div className="space-y-4">
      {!isGoogleDriveConnected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-indigo-950">
              เชื่อมต่อบัญชี Google เพื่ออ่านโฟลเดอร์และอัปโหลดไฟล์ขึ้น Drive
            </div>
            <div className="text-[11px] text-indigo-800/80 mt-0.5">
              ระบบจะขอสิทธิ์อ่านวิดีโอจากโฟลเดอร์ Drive และบันทึกไฟล์คลิปหลังตัดเสร็จเมื่อคุณอนุญาต
            </div>
          </div>
          <button
            type="button"
            onClick={() => void onSignInWithGoogle()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs font-bold shadow-2xs cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <svg
              aria-hidden="true"
              className="w-4 h-4 shrink-0"
              viewBox="0 0 48 48"
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              />
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              />
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              />
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>
      )}

      <div className="space-y-2">
        <label
          htmlFor="drive-episode-folder-url"
          className="block text-xs font-extrabold text-slate-800"
        >
          ลิงก์โฟลเดอร์ Google Drive (หรือ Folder ID)
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            id="drive-episode-folder-url"
            type="text"
            value={folderUrlInput}
            onChange={(e) => onChangeFolderUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && folderUrlInput.trim() && !isScanning) {
                e.preventDefault();
                onScanFolder();
              }
            }}
            placeholder="https://drive.google.com/drive/folders/..."
            disabled={isScanning}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white border border-indigo-200/90 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/50 focus:border-indigo-400 disabled:opacity-60 min-h-[44px]"
          />

          {isScanning ? (
            <button
              type="button"
              onClick={onCancelScan}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <X className="w-4 h-4" />
              <span>ยกเลิก</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onScanFolder}
              disabled={!folderUrlInput.trim()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 shadow-2xs min-h-[44px]"
            >
              <FolderSearch className="w-4 h-4" />
              <span>ดึงฟุตจากโฟลเดอร์</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            รองรับโฟลเดอร์ที่มีฟุต 1–5+ คลิป · คละและสลับใช้ฟุตที่มีในคลังระบบได้ในขั้นตอนถัดไป
          </span>
          <button
            type="button"
            onClick={onOpenVaultRankMode}
            disabled={isScanning}
            className="inline-flex items-center gap-1 text-indigo-700 hover:text-indigo-800 font-bold cursor-pointer disabled:opacity-50"
          >
            <Database className="w-3.5 h-3.5" />
            <span>หรือเลือกจากคลังฟุตในระบบเลย</span>
          </button>
        </div>
      </div>

      {isScanning && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-indigo-900">
            <span className="inline-flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
              <span className="truncate">
                กำลังสแกนโฟลเดอร์{' '}
                {scanProgress?.currentFolder
                  ? `· ${scanProgress.currentFolder}`
                  : ''}
              </span>
            </span>
            <span className="font-mono tabular-nums shrink-0">
              {scanProgress?.videosFound ?? 0} คลิป
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="h-9 rounded-lg bg-white/80 border border-indigo-100/80 animate-pulse" />
            <div className="h-9 rounded-lg bg-white/80 border border-indigo-100/80 animate-pulse" />
            <div className="h-9 rounded-lg bg-white/80 border border-indigo-100/80 animate-pulse" />
          </div>
        </div>
      )}

      {scanError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-rose-800 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="font-medium break-words">{scanError}</span>
          </div>
          <button
            type="button"
            onClick={onScanFolder}
            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer shrink-0"
          >
            ลองใหม่
          </button>
        </div>
      )}
    </div>
  );
};
