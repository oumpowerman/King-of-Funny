import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, FolderOpen, Inbox, Tag } from 'lucide-react';
import { STAGING_TAG_ID } from '../../../services/seedData';
import { DriveImportSuccessSummary } from './driveImport.types';

interface DriveImportSuccessViewProps {
  importSuccessData: DriveImportSuccessSummary;
  onGoToLibrary: (filterTagId?: string) => void;
  onClose: () => void;
}

export const DriveImportSuccessView: React.FC<DriveImportSuccessViewProps> = ({
  importSuccessData,
  onGoToLibrary,
  onClose,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="ios-glass-card p-6 sm:p-8 text-center space-y-4 border border-emerald-200/80 bg-gradient-to-br from-emerald-50/75 via-white/90 to-sky-50/70 rounded-2xl my-2"
    >
      <div className="w-12 h-12 rounded-2xl bg-emerald-100/90 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-2xs">
        <CheckCircle2 className="w-7 h-7" />
      </div>

      <div className="space-y-2">
        <h4 className="text-base sm:text-lg font-extrabold text-slate-900">
          นำเข้าสำเร็จ{' '}
          <span className="font-mono tabular-nums text-emerald-700">
            {importSuccessData.totalImported.toLocaleString()}
          </span>{' '}
          คลิป
        </h4>

        <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-700 pt-0.5">
          {importSuccessData.categorizedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-800">
              <Tag className="w-3.5 h-3.5 text-indigo-600" />
              <span>
                เข้าหมวดหมู่{' '}
                <strong className="font-mono tabular-nums">
                  {importSuccessData.categorizedCount.toLocaleString()}
                </strong>
              </span>
            </span>
          )}
          {importSuccessData.stagedCount > 0 && (
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800">
              <Inbox className="w-3.5 h-3.5 text-amber-600" />
              <span>
                พื้นที่พัก{' '}
                <strong className="font-mono tabular-nums">
                  {importSuccessData.stagedCount.toLocaleString()}
                </strong>
              </span>
            </span>
          )}
          {importSuccessData.skippedDuplicatesCount !== undefined &&
            importSuccessData.skippedDuplicatesCount > 0 && (
              <span className="font-mono tabular-nums text-slate-500">
                ข้ามไฟล์เดิม {importSuccessData.skippedDuplicatesCount.toLocaleString()}
              </span>
            )}
        </div>

        {importSuccessData.newTagsCreated > 0 && (
          <div className="text-xs text-slate-700 pt-1 max-w-lg mx-auto">
            <p className="font-semibold mb-1.5">
              สร้างหมวดหมู่ใหม่ {importSuccessData.newTagsCreated} หมวด:
            </p>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {importSuccessData.createdTagNames.map((name, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-lg bg-white/90 border border-emerald-200 font-bold text-emerald-800 text-xs"
                >
                  #{name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        {importSuccessData.stagedCount > 0 && (
          <button
            type="button"
            onClick={() => onGoToLibrary(STAGING_TAG_ID)}
            className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 text-xs font-bold inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
          >
            <Inbox className="w-4 h-4" />
            <span>เปิดพื้นที่พัก ({importSuccessData.stagedCount})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onGoToLibrary('ALL')}
          className="px-4 py-2 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          <span>ไปคลังฟุตเทจ</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-white/90 border border-indigo-100/90 text-slate-700 hover:bg-indigo-50/70 text-xs font-bold cursor-pointer transition-colors"
        >
          ปิด
        </button>
      </div>
    </motion.div>
  );
};
