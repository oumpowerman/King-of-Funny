import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, Check, CheckCircle2, Copy, X } from 'lucide-react';

interface DraftCredentials {
  email: string;
  password: string;
}

interface TeamMembersFeedbackBannersProps {
  errorMsg: string | null;
  showErrorBanner: boolean;
  noticeMsg: string | null;
  lastCreatedCreds: DraftCredentials | null;
  copiedLastCreds: boolean;
  onRetryLoad: () => void;
  onDismissError: () => void;
  onCopyLastCredentials: () => void;
  onDismissNotice: () => void;
}

const BANNER_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const TeamMembersFeedbackBanners: React.FC<
  TeamMembersFeedbackBannersProps
> = ({
  errorMsg,
  showErrorBanner,
  noticeMsg,
  lastCreatedCreds,
  copiedLastCreds,
  onRetryLoad,
  onDismissError,
  onCopyLastCredentials,
  onDismissNotice,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;

  return (
    <AnimatePresence initial={false}>
      {errorMsg && showErrorBanner && (
        <motion.div
          key="team-error-banner"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          transition={{ duration: motionDuration, ease: BANNER_EASE }}
          className="shrink-0 p-3 rounded-xl bg-rose-50/90 border border-rose-200 text-xs text-rose-900 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRetryLoad}
              className="text-xs font-bold text-rose-800 hover:underline cursor-pointer"
            >
              ลองใหม่
            </button>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="ปิดข้อความแจ้งเตือน"
              title="ปิดข้อความแจ้งเตือน"
              className="text-rose-500 hover:text-rose-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}

      {noticeMsg && (
        <motion.div
          key="team-notice-banner"
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
          transition={{ duration: motionDuration, ease: BANNER_EASE }}
          className="shrink-0 p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{noticeMsg}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {lastCreatedCreds && (
              <button
                type="button"
                onClick={onCopyLastCredentials}
                className="h-7 px-2.5 rounded-lg bg-white hover:bg-emerald-100/70 border border-emerald-300/80 text-emerald-900 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedLastCreds ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-700" />
                    <span>คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>คัดลอกข้อมูลเข้าใช้</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="ปิดข้อความแจ้งเตือน"
              title="ปิดข้อความแจ้งเตือน"
              className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
