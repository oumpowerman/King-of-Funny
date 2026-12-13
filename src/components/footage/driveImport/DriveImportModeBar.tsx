import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronDown, FileText, FolderTree, SlidersHorizontal } from 'lucide-react';
import { CleanPrefixedTitlesButton } from '../CleanPrefixedTitlesButton';
import { DriveClipIdPrefix, DriveImportMode } from './driveImport.types';

interface DriveImportModeBarProps {
  activeImportMode: DriveImportMode;
  onModeChange: (mode: DriveImportMode) => void;
  idPrefix: DriveClipIdPrefix;
  onIdPrefixChange: (prefix: DriveClipIdPrefix) => void;
  maxDepth: number;
  onMaxDepthChange: (depth: number) => void;
}

export const DriveImportModeBar: React.FC<DriveImportModeBarProps> = ({
  activeImportMode,
  onModeChange,
  idPrefix,
  onIdPrefixChange,
  maxDepth,
  onMaxDepthChange,
}) => {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const settingsSummary =
    activeImportMode === 'RECURSIVE'
      ? `${idPrefix} · ลึก ${maxDepth}`
      : idPrefix;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Clean 2-Mode Segmented Switch */}
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-indigo-50/75 border border-indigo-100/90">
          <button
            type="button"
            onClick={() => onModeChange('RECURSIVE')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeImportMode === 'RECURSIVE'
                ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-100/80'
                : 'text-slate-600 hover:text-indigo-900'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>สแกนโฟลเดอร์</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange('PASTE')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeImportMode === 'PASTE'
                ? 'bg-white text-indigo-950 shadow-2xs border border-indigo-100/80'
                : 'text-slate-600 hover:text-indigo-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span>วางรายชื่อ</span>
          </button>
        </div>

        {/* Single Collapsible Settings Trigger */}
        <button
          type="button"
          onClick={() => setIsSettingsOpen((prev) => !prev)}
          aria-expanded={isSettingsOpen}
          title="ตั้งค่าเสริม: รหัสคลิป ความลึกโฟลเดอร์ และล้างเลขหน้าชื่อ"
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
            isSettingsOpen
              ? 'bg-indigo-50/90 text-indigo-800 border-indigo-200/90'
              : 'bg-white/85 hover:bg-indigo-50/60 text-slate-700 border-indigo-100/90'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>ตั้งค่า</span>
          <span className="font-mono tabular-nums text-xs text-slate-500 font-semibold">
            {settingsSummary}
          </span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              isSettingsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {/* Collapsible Advanced Settings Drawer */}
      <AnimatePresence>
        {isSettingsOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <span>รหัสคลิป:</span>
                  <select
                    value={idPrefix}
                    onChange={(e) =>
                      onIdPrefixChange(e.target.value as DriveClipIdPrefix)
                    }
                    className="px-2.5 py-1 rounded-lg border border-indigo-200/80 bg-white/90 font-mono font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                  >
                    <option value="CLP">CLP-xxx (แนะนำ)</option>
                    <option value="FT">FT-xxxx</option>
                  </select>
                </label>

                {activeImportMode === 'RECURSIVE' && (
                  <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                    <span>ความลึกโฟลเดอร์:</span>
                    <select
                      value={maxDepth}
                      onChange={(e) => onMaxDepthChange(Number(e.target.value))}
                      className="px-2.5 py-1 rounded-lg border border-indigo-200/80 bg-white/90 font-mono font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                    >
                      <option value="5">5 ชั้น</option>
                      <option value="10">10 ชั้น (แนะนำ)</option>
                      <option value="20">20 ชั้น</option>
                    </select>
                  </label>
                )}
              </div>

              <CleanPrefixedTitlesButton compact />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
