import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const TEXT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface MissingDrivePulseDotProps {
  visible: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Subtle iOS-style pulsing alert dot anchored on the icon corner
 * (used in Collapsed Sidebar Rail & Mobile Bottom Navigation).
 */
export const MissingDrivePulseDot: React.FC<MissingDrivePulseDotProps> = ({
  visible,
  size = 'md',
  className = '',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const dimCls = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.span
          key="missing-drive-pulse-dot"
          initial={{ opacity: 0, scale: 0.4 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.4 }}
          transition={{ duration: 0.18, ease: TEXT_EASE }}
          aria-hidden="true"
          className={`pointer-events-none inline-flex items-center justify-center ${dimCls} ${className || 'absolute -top-1 -right-1'}`}
        >
          {!prefersReducedMotion && (
            <motion.span
              animate={{
                scale: [1, 2.25],
                opacity: [0.75, 0],
              }}
              transition={{
                duration: 1.55,
                repeat: Infinity,
                ease: 'easeOut',
              }}
              className="absolute inset-0 rounded-full bg-rose-400"
            />
          )}
          <span className="relative inline-flex w-full h-full rounded-full bg-gradient-to-tr from-rose-500 to-amber-400 ring-2 ring-white shadow-[0_0_8px_rgba(244,63,94,0.55)]" />
        </motion.span>
      )}
    </AnimatePresence>
  );
};

interface MissingDriveActionBadgeProps {
  count: number;
  onClick: () => void;
  compact?: boolean;
}

/**
 * Clickable pulsing count badge shown in Expanded Sidebar & Mobile Drawer.
 * Jumps directly to Footage Library filtered by MISSING_DRIVE_ONLY.
 */
export const MissingDriveActionBadge: React.FC<MissingDriveActionBadgeProps> = ({
  count,
  onClick,
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const displayCount = count > 99 ? '99+' : String(count);
  const labelText = `รอใส่ลิงก์ Drive ${count} คลิป — คลิกเพื่อกรองทันที`;

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, scale: 0.85, x: 4 }}
      animate={{ opacity: 1, scale: 1, x: 0 }}
      exit={{ opacity: 0, scale: 0.85, x: 4 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      transition={{ duration: 0.18, ease: TEXT_EASE }}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={labelText}
      title={labelText}
      className={`relative z-20 inline-flex items-center gap-1 rounded-lg bg-rose-50/95 hover:bg-rose-100/95 text-rose-700 border border-rose-200/90 shadow-2xs font-mono tabular-nums font-bold cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 ${
        compact ? 'px-1.5 py-0.5 text-[11px] min-h-[22px]' : 'px-2 py-1 text-xs min-h-[30px]'
      }`}
    >
      <span className="relative inline-flex items-center justify-center w-2 h-2 shrink-0" aria-hidden="true">
        {!prefersReducedMotion && (
          <motion.span
            animate={{
              scale: [1, 2.2],
              opacity: [0.75, 0],
            }}
            transition={{
              duration: 1.55,
              repeat: Infinity,
              ease: 'easeOut',
            }}
            className="absolute inset-0 rounded-full bg-rose-400"
          />
        )}
        <span className="relative inline-flex w-2 h-2 rounded-full bg-rose-500" />
      </span>
      <span>{displayCount}</span>
    </motion.button>
  );
};
