import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, FileVideo, ListChecks, Loader2, Settings2 } from 'lucide-react';

export type QuickDriveModalTab = 'QUEUE' | 'MULTI_MP4' | 'SETTINGS';

interface QuickDriveModalTabBarProps {
  activeTab: QuickDriveModalTab;
  onTabChange: (tab: QuickDriveModalTab) => void;
  remainingMissingCount: number;
  localDraftCount: number;
  isLocalBatchUploading: boolean;
  hasSettingsAttention: boolean;
}

export const QuickDriveModalTabBar: React.FC<QuickDriveModalTabBarProps> = ({
  activeTab,
  onTabChange,
  remainingMissingCount,
  localDraftCount,
  isLocalBatchUploading,
  hasSettingsAttention,
}) => {
  return (
    <div
      role="tablist"
      aria-label="โหมดการทำงานคิวลิงก์ Google Drive"
      className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-indigo-50/75 border border-indigo-100/90 rounded-2xl w-full sm:w-auto"
    >
      {/* Tab 1: Pending Queue */}
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'QUEUE'}
        onClick={() => onTabChange('QUEUE')}
        className={`relative px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
          activeTab === 'QUEUE'
            ? 'text-indigo-950'
            : 'text-slate-600 hover:text-indigo-900'
        }`}
      >
        {activeTab === 'QUEUE' && (
          <motion.span
            layoutId="quick-drive-modal-tab-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 bg-white border border-indigo-200/80 rounded-xl shadow-2xs"
          />
        )}
        <span className="relative z-10 inline-flex items-center gap-1.5">
          <ListChecks className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>คิวรอลิงก์</span>
          <span className="font-mono tabular-nums text-[11px] text-indigo-700">
            ({remainingMissingCount})
          </span>
        </span>
      </button>

      {/* Tab 2: Batch Local .MP4 Upload */}
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'MULTI_MP4'}
        onClick={() => onTabChange('MULTI_MP4')}
        className={`relative px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
          activeTab === 'MULTI_MP4'
            ? 'text-emerald-950'
            : 'text-slate-600 hover:text-emerald-900'
        }`}
      >
        {activeTab === 'MULTI_MP4' && (
          <motion.span
            layoutId="quick-drive-modal-tab-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 bg-white border border-emerald-200/80 rounded-xl shadow-2xs"
          />
        )}
        <span className="relative z-10 inline-flex items-center gap-1.5">
          {isLocalBatchUploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600 shrink-0" />
          ) : (
            <FileVideo className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          )}
          <span className="hidden sm:inline">อัปโหลด .MP4 หลายไฟล์</span>
          <span className="sm:hidden">หลาย MP4</span>
          {localDraftCount > 0 && (
            <span className="font-mono tabular-nums text-[11px] text-emerald-700">
              ({localDraftCount})
            </span>
          )}
        </span>
      </button>

      {/* Tab 3: Settings & Provider Health */}
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'SETTINGS'}
        onClick={() => onTabChange('SETTINGS')}
        className={`relative px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
          activeTab === 'SETTINGS'
            ? 'text-slate-900'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        {activeTab === 'SETTINGS' && (
          <motion.span
            layoutId="quick-drive-modal-tab-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="absolute inset-0 bg-white border border-slate-200/90 rounded-xl shadow-2xs"
          />
        )}
        <span className="relative z-10 inline-flex items-center gap-1.5">
          {hasSettingsAttention ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : (
            <Settings2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
          )}
          <span className="hidden sm:inline">ตั้งค่า &amp; สถานะ</span>
          <span className="sm:hidden">ตั้งค่า</span>
        </span>
      </button>
    </div>
  );
};
