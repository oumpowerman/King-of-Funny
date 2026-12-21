import React, { useState } from 'react';
import { Archive, Download, FileSearch } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { TransactionArchiveExportTab } from './TransactionArchiveExportTab';
import { TransactionBackupInspectorTab } from './TransactionBackupInspectorTab';

type ArchiveModalTab = 'EXPORT_PRUNE' | 'INSPECTOR';

interface TransactionArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingFootageIds: Set<string>;
  onOpenFootage: (footageId: string) => void;
  onPruneSuccess: () => void;
}

export const TransactionArchiveModal: React.FC<
  TransactionArchiveModalProps
> = ({
  isOpen,
  onClose,
  existingFootageIds,
  onOpenFootage,
  onPruneSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<ArchiveModalTab>('EXPORT_PRUNE');

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="สำรองข้อมูล & ล้าง Log เก่า"
      subtitle="ส่งออกไฟล์สำรอง ล้างประวัติเก่าโดยไม่เสียยอดสะสมรายคน และเปิดตรวจไฟล์ Backup ย้อนหลัง"
      icon={<Archive className="w-4 h-4" />}
      maxWidthClass="max-w-4xl"
      heightClass="max-h-[92dvh] sm:max-h-[88dvh]"
      bodyClassName="p-4 sm:p-5 bg-gradient-to-b from-stone-50/80 via-white/95 to-sky-50/45"
      headerContent={
        <div
          role="tablist"
          aria-label="โหมดจัดการไฟล์สำรอง Log"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100/90 border border-stone-200/80"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'EXPORT_PRUNE'}
            onClick={() => setActiveTab('EXPORT_PRUNE')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'EXPORT_PRUNE'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-900 hover:bg-white/70'
            }`}
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>สำรอง &amp; ล้าง Log เก่า</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'INSPECTOR'}
            onClick={() => setActiveTab('INSPECTOR')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'INSPECTOR'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-900 hover:bg-white/70'
            }`}
          >
            <FileSearch className="w-3.5 h-3.5 shrink-0" />
            <span>เปิดตรวจไฟล์ Backup</span>
          </button>
        </div>
      }
    >
      {activeTab === 'EXPORT_PRUNE' ? (
        <TransactionArchiveExportTab
          isOpen={isOpen}
          onPruneSuccess={onPruneSuccess}
        />
      ) : (
        <TransactionBackupInspectorTab
          existingFootageIds={existingFootageIds}
          onOpenFootage={onOpenFootage}
        />
      )}
    </BaseModal>
  );
};
