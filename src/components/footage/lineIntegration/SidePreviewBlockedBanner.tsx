import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ExternalLink, X } from 'lucide-react';
import type { PopupBlockedState } from './useSidePreviewWindow';

interface SidePreviewBlockedBannerProps {
  blocked: PopupBlockedState | null;
  onDismiss: () => void;
}

export const SidePreviewBlockedBanner: React.FC<
  SidePreviewBlockedBannerProps
> = ({ blocked, onDismiss }) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {blocked && (
        <motion.div
          key="side-preview-blocked"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.15 }}
          className="px-3 py-2 rounded-xl bg-amber-50/95 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">
              เบราว์เซอร์บล็อกหน้าต่างแยก (Pop-up) — กดอนุญาต Pop-ups หรือเปิดแบบแท็บปกติ
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={blocked.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onDismiss}
              className="h-7 px-2.5 rounded-lg bg-white hover:bg-amber-100/70 border border-amber-300 text-amber-900 text-[11px] font-bold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>เปิดแท็บปกติ</span>
            </a>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="ปิดคำแนะนำ Pop-up"
              title="ปิดคำแนะนำ"
              className="w-7 h-7 rounded-lg hover:bg-amber-100 text-amber-700 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
