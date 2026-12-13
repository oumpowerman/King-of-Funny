import React from 'react';
import { Inbox, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { RecursiveScanResult } from '../../../services/driveScannerService';
import {
  DriveCategoryStrategy,
  DriveImportMode,
  SelectedRoutingSummary,
} from './driveImport.types';

interface DriveImportModalFooterProps {
  activeImportMode: DriveImportMode;
  scanResult: RecursiveScanResult | null;
  selectedRoutingSummary: SelectedRoutingSummary;
  selectedCount: number;
  activeNewTagsCount: number;
  categoryStrategy: DriveCategoryStrategy;
  parsedPastedCount: number;
  isImporting: boolean;
  importProgress: number;
  importStatusLabel?: string;
  onClose: () => void;
  onExecuteImport: () => void;
}

export const DriveImportModalFooter: React.FC<DriveImportModalFooterProps> = ({
  activeImportMode,
  scanResult,
  selectedRoutingSummary,
  selectedCount,
  activeNewTagsCount,
  categoryStrategy,
  parsedPastedCount,
  isImporting,
  importProgress,
  importStatusLabel,
  onClose,
  onExecuteImport,
}) => {
  const isDisabled =
    isImporting ||
    (activeImportMode === 'RECURSIVE' && selectedCount === 0) ||
    (activeImportMode === 'PASTE' && parsedPastedCount === 0);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
      <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
        {isImporting && importStatusLabel ? (
          <div className="flex flex-wrap items-center gap-2 text-indigo-800 font-semibold min-w-0">
            <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
            <span className="truncate">{importStatusLabel}</span>
            <span className="text-xs text-amber-800 font-bold shrink-0">
              · ห้ามรีเฟรชหน้าเว็บ
            </span>
          </div>
        ) : activeImportMode === 'RECURSIVE' && scanResult ? (
          <div className="flex items-center gap-1.5 min-w-0">
            {selectedRoutingSummary.toStaging > 0 &&
            selectedRoutingSummary.toCategory === 0 ? (
              <>
                <Inbox className="w-4 h-4 text-amber-600 shrink-0" />
                <span className="truncate">
                  พร้อมนำเข้า{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {selectedCount.toLocaleString()}
                  </strong>{' '}
                  คลิปเข้าพื้นที่พัก
                </span>
              </>
            ) : selectedRoutingSummary.toStaging > 0 ? (
              <>
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">
                  นำเข้า{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {selectedCount.toLocaleString()}
                  </strong>{' '}
                  (หมวดหมู่{' '}
                  <strong className="font-mono tabular-nums text-indigo-700">
                    {selectedRoutingSummary.toCategory.toLocaleString()}
                  </strong>{' '}
                  · พื้นที่พัก{' '}
                  <strong className="font-mono tabular-nums text-amber-700">
                    {selectedRoutingSummary.toStaging.toLocaleString()}
                  </strong>
                  )
                </span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="truncate">
                  นำเข้า{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {selectedCount.toLocaleString()}
                  </strong>{' '}
                  คลิป
                  {activeNewTagsCount > 0 && (
                    <>
                      {' '}
                      · สร้างหมวดใหม่{' '}
                      <strong className="font-mono tabular-nums text-emerald-700">
                        {activeNewTagsCount.toLocaleString()}
                      </strong>
                    </>
                  )}
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
            <span className="truncate">
              {categoryStrategy === 'ALL_TO_STAGING'
                ? 'โหมดพักรอจัดหมวดหมู่'
                : 'โหมดใช้ชื่อ Subfolder เป็นหมวดหมู่'}
            </span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          onClick={onClose}
          disabled={isImporting}
          className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
            isImporting
              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
              : 'text-slate-600 hover:bg-indigo-50/60 border-indigo-100/90 bg-white/85 cursor-pointer'
          }`}
        >
          ยกเลิก
        </button>

        <button
          type="button"
          onClick={onExecuteImport}
          disabled={isDisabled}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all whitespace-nowrap ${
            !isDisabled
              ? 'ios-primary-btn text-white cursor-pointer'
              : 'bg-slate-200/80 text-slate-400 border border-slate-200 cursor-not-allowed'
          }`}
        >
          {isImporting ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin text-white" />
              <span className="font-mono tabular-nums">
                {importStatusLabel || `กำลังนำเข้า ${importProgress}%...`}
              </span>
            </>
          ) : (
            <>
              <Upload className="w-4 h-4" />
              <span>
                {activeImportMode === 'RECURSIVE' && scanResult
                  ? `นำเข้า ${selectedCount.toLocaleString()} คลิป`
                  : `นำเข้า ${parsedPastedCount.toLocaleString()} คลิป`}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
