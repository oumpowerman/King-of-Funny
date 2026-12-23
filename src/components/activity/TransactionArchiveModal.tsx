import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Archive, Download, FileSearch } from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { TransactionArchiveExportTab } from './TransactionArchiveExportTab';
import { TransactionBackupInspectorTab } from './TransactionBackupInspectorTab';

type ArchiveModalTab = 'EXPORT_PRUNE' | 'INSPECTOR';

const TAB_OPTIONS: {
  id: ArchiveModalTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'EXPORT_PRUNE', label: 'สำรอง & ล้าง Log เก่า', Icon: Download },
  { id: 'INSPECTOR', label: 'เปิดตรวจไฟล์ Backup', Icon: FileSearch },
];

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
  const prefersReducedMotion = useReducedMotion();
  const [activeTab, setActiveTab] = useState<ArchiveModalTab>('EXPORT_PRUNE');
  const tabDirection = activeTab === 'INSPECTOR' ? 1 : -1;

  const panelVariants = {
    enter: (dir: number) =>
      prefersReducedMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: dir * 16 },
    center: { opacity: 1, x: 0 },
    exit: (dir: number) =>
      prefersReducedMotion ? { opacity: 1, x: 0 } : { opacity: 0, x: dir * -12 },
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="สำรองข้อมูล & ล้าง Log เก่า"
      subtitle="ส่งออกไฟล์สำรอง ล้างประวัติเก่าโดยไม่เสียยอดสะสมรายคน และเปิดตรวจไฟล์ Backup ย้อนหลัง"
      icon={<Archive className="w-4 h-4" />}
      maxWidthClass="max-w-4xl"
      heightClass="h-[92dvh] max-h-[92dvh] sm:h-[88dvh] sm:max-h-[88dvh]"
      bodyClassName="flex flex-col p-4 sm:p-5 bg-gradient-to-b from-stone-50/80 via-white/95 to-sky-50/45"
      headerContent={
        <div
          role="tablist"
          aria-label="โหมดจัดการไฟล์สำรอง Log"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100/90 border border-stone-200/80"
        >
          {TAB_OPTIONS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(id)}
                className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 hover:text-indigo-900 hover:bg-white/70'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="archive-modal-active-tab"
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 460, damping: 34 }
                    }
                    className="absolute inset-0 rounded-lg ios-primary-btn"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </span>
              </button>
            );
          })}
        </div>
      }
    >
      <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
        <motion.div
          key={activeTab}
          custom={tabDirection}
          variants={panelVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.16, ease: [0.16, 1, 0.3, 1] }
          }
          className="flex-1 min-h-0 flex flex-col"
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
        </motion.div>
      </AnimatePresence>
    </BaseModal>
  );
};
