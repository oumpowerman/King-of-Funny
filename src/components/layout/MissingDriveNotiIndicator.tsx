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

export interface VaultTriageRowMetrics {
  activeCount: 0 | 1 | 2 | 3;
  totalCount: number;
  rowHeightClass: 'h-12' | 'h-[76px]' | 'h-[100px]' | 'h-[124px]';
  expandedIconSizeClass: 'w-8 h-8' | 'w-9 h-9' | 'w-10 h-10';
}

const VAULT_ROW_HEIGHT_BY_COUNT: Record<
  0 | 1 | 2 | 3,
  VaultTriageRowMetrics['rowHeightClass']
> = {
  0: 'h-12',
  1: 'h-[76px]',
  2: 'h-[100px]',
  3: 'h-[124px]',
};

const VAULT_EXPANDED_ICON_BY_COUNT: Record<
  0 | 1 | 2 | 3,
  VaultTriageRowMetrics['expandedIconSizeClass']
> = {
  0: 'w-8 h-8',
  1: 'w-9 h-9',
  2: 'w-10 h-10',
  3: 'w-10 h-10',
};

/**
 * Deterministic sidebar slot height (0/1/2/3 active alert types -> 48/76/100/124px)
 * so collapsed and expanded states share exact vertical geometry with zero layout shift.
 */
export function getVaultTriageRowMetrics({
  missingDriveCount,
  untaggedCount,
  missingPunchlineCount,
}: VaultTriageCounts): VaultTriageRowMetrics {
  const rawCount =
    (missingDriveCount > 0 ? 1 : 0) +
    (untaggedCount > 0 ? 1 : 0) +
    (missingPunchlineCount > 0 ? 1 : 0);
  const activeCount = rawCount as 0 | 1 | 2 | 3;

  return {
    activeCount,
    totalCount: missingDriveCount + untaggedCount + missingPunchlineCount,
    rowHeightClass: VAULT_ROW_HEIGHT_BY_COUNT[activeCount],
    expandedIconSizeClass: VAULT_EXPANDED_ICON_BY_COUNT[activeCount],
  };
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
  singleLine?: boolean;
  stacked?: boolean;
}

/**
 * Compact color-coded triage count chips for expanded Desktop Sidebar & Mobile Drawer.
 * Supports horizontal flow (default, mobile-safe) or vertical 1-chip-per-row stack (h-5 each).
 */
export const VaultTriageNotiStrip: React.FC<VaultTriageNotiStripProps> = ({
  missingDriveCount,
  untaggedCount,
  missingPunchlineCount,
  className = '',
  singleLine = false,
  stacked = false,
}) => {
  const hasAny =
    missingDriveCount > 0 || untaggedCount > 0 || missingPunchlineCount > 0;

  if (!hasAny) return null;

  const chipHeightClass = stacked ? 'h-5 box-border' : 'py-0.5';
  const containerLayoutClass = stacked
    ? 'flex flex-col items-start gap-1'
    : `flex items-center gap-1 ${singleLine ? 'flex-nowrap overflow-hidden' : 'flex-wrap'}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: -2 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -2 }}
      transition={{ duration: 0.16, ease: TEXT_EASE }}
      className={`${containerLayoutClass} ${className}`}
    >
      {missingDriveCount > 0 && (
        <span
          className={`inline-flex items-center gap-1 px-1.5 ${chipHeightClass} rounded-md bg-rose-50/95 text-rose-700 border border-rose-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap`}
          title={`รอใส่ลิงก์ Drive ${missingDriveCount.toLocaleString()} คลิป`}
        >
          <Link2 className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={missingDriveCount} prefix="Drive " maxCap={999} />
        </span>
      )}

      {untaggedCount > 0 && (
        <span
          className={`inline-flex items-center gap-1 px-1.5 ${chipHeightClass} rounded-md bg-amber-50/95 text-amber-800 border border-amber-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap`}
          title={`คลิปยังไม่มีหมวดหมู่ ${untaggedCount.toLocaleString()} คลิป`}
        >
          <Inbox className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={untaggedCount} prefix="หมวด " maxCap={999} />
        </span>
      )}

      {missingPunchlineCount > 0 && (
        <span
          className={`inline-flex items-center gap-1 px-1.5 ${chipHeightClass} rounded-md bg-indigo-50/95 text-indigo-700 border border-indigo-200/90 text-[10px] font-mono tabular-nums font-bold leading-none whitespace-nowrap`}
          title={`คลิปยังไม่มีคำสร้อย ${missingPunchlineCount.toLocaleString()} คลิป`}
        >
          <MessageSquarePlus className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <CountUpNumber value={missingPunchlineCount} prefix="คำสร้อย " maxCap={999} />
        </span>
      )}
    </motion.div>
  );
};
