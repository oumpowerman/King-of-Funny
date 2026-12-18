import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Inbox, Link2, MessageSquarePlus } from 'lucide-react';
import { CountUpNumber } from '../ui/CountUpNumber';

const TEXT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface VaultTriageCounts {
  missingDriveCount: number;
  untaggedCount: number;
  missingPunchlineCount: number;
}

export function buildVaultTriageSummary({
  missingDriveCount,
  untaggedCount,
  missingPunchlineCount,
}: VaultTriageCounts): string {
  const parts: string[] = [];
  if (missingDriveCount > 0) parts.push(`รอ Drive ${missingDriveCount.toLocaleString()}`);
  if (untaggedCount > 0) parts.push(`ไร้หมวด ${untaggedCount.toLocaleString()}`);
  if (missingPunchlineCount > 0) {
    parts.push(`ขาดคำสร้อย ${missingPunchlineCount.toLocaleString()}`);
  }
  return parts.join(' · ');
}

interface VaultTriageCornerDotProps {
  visible: boolean;
  totalCount?: number;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Clean non-pulsing iOS-style corner alert dot anchored on the icon corner
 * (used in Collapsed Sidebar Rail & Mobile Bottom Navigation).
 */
export const VaultTriageCornerDot: React.FC<VaultTriageCornerDotProps> = ({
  visible,
  totalCount = 0,
  size = 'md',
  className = '',
}) => {
  const showCompactCount = size === 'md' && totalCount > 0;

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.span
          key="vault-triage-corner-dot"
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.18, ease: TEXT_EASE }}
          aria-hidden="true"
          className={`pointer-events-none inline-flex items-center justify-center rounded-full bg-gradient-to-tr from-rose-500 via-amber-500 to-indigo-500 text-white ring-2 ring-white shadow-xs ${
            showCompactCount
              ? 'min-w-[16px] h-[16px] px-1 text-[9px] font-mono tabular-nums font-extrabold leading-none -top-1.5 -right-1.5'
              : size === 'sm'
              ? 'w-2 h-2 -top-0.5 -right-0.5'
              : 'w-2.5 h-2.5 -top-1 -right-1'
          } ${className || 'absolute'}`}
        >
          {showCompactCount ? <CountUpNumber value={totalCount} maxCap={99} /> : null}
        </motion.span>
      )}
    </AnimatePresence>
  );
};

interface VaultTriageNotiStripProps extends VaultTriageCounts {
  className?: string;
}

/**
 * Compact color-coded triage count chips for expanded Desktop Sidebar & Mobile Drawer.
 * Displays non-zero queues (Drive / หมวด / คำสร้อย) cleanly on a single sub-row.
 */
export const VaultTriageNotiStrip: React.FC<VaultTriageNotiStripProps> = ({
  missingDriveCount,
  untaggedCount,
  missingPunchlineCount,
  className = '',
}) => {
  const hasAny =
    missingDriveCount > 0 || untaggedCount > 0 || missingPunchlineCount > 0;

  if (!hasAny) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -2 }}
      transition={{ duration: 0.16, ease: TEXT_EASE }}
      className={`flex flex-wrap items-center gap-1 ${className}`}
    >
      {missingDriveCount > 0 && (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-rose-50/95 text-rose-700 border border-rose-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap"
          title={`รอใส่ลิงก์ Drive ${missingDriveCount.toLocaleString()} คลิป`}
        >
          <Link2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={missingDriveCount} prefix="Drive " maxCap={999} />
        </span>
      )}

      {untaggedCount > 0 && (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50/95 text-amber-800 border border-amber-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap"
          title={`คลิปยังไม่มีหมวดหมู่ ${untaggedCount.toLocaleString()} คลิป`}
        >
          <Inbox className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={untaggedCount} prefix="หมวด " maxCap={999} />
        </span>
      )}

      {missingPunchlineCount > 0 && (
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50/95 text-indigo-700 border border-indigo-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap"
          title={`คลิปยังไม่มีคำสร้อย ${missingPunchlineCount.toLocaleString()} คลิป`}
        >
          <MessageSquarePlus className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={missingPunchlineCount} prefix="คำสร้อย " maxCap={999} />
        </span>
      )}
    </motion.div>
  );
};
