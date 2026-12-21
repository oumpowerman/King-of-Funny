import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2 } from 'lucide-react';

const PANEL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface TeamMemberRenamePanelProps {
  memberId: string;
  currentDisplayName: string;
  value: string;
  isBusy: boolean;
  onChange: (nextVal: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

export const TeamMemberRenamePanel: React.FC<TeamMemberRenamePanelProps> = ({
  memberId,
  currentDisplayName,
  value,
  isBusy,
  onChange,
  onSubmit,
  onCancel,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;

  const trimmed = value.trim();
  const canSave =
    !isBusy &&
    trimmed.length >= 1 &&
    trimmed.length <= 120 &&
    trimmed !== currentDisplayName.trim();

  return (
    <motion.form
      key={`rename-${memberId}`}
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
      transition={{ duration: motionDuration, ease: PANEL_EASE }}
      onSubmit={(e) => {
        e.preventDefault();
        if (canSave) onSubmit();
      }}
      className="pt-2.5 border-t border-indigo-100/80 bg-gradient-to-r from-sky-50/75 via-white/95 to-indigo-50/65 -mx-3 -mb-3 px-3.5 pb-3 space-y-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              onCancel();
            }
          }}
          autoFocus
          required
          maxLength={120}
          placeholder="ชื่อแสดงผลใหม่ (1–120 ตัวอักษร)"
          aria-label={`ชื่อแสดงผลใหม่ของ ${currentDisplayName}`}
          className="flex-1 min-w-[170px] h-8 px-2.5 rounded-xl bg-white border border-indigo-200/90 focus:border-indigo-400 focus:outline-none text-xs font-medium text-slate-900 placeholder:text-slate-400"
        />

        <button
          type="submit"
          disabled={!canSave}
          className="h-8 px-3 rounded-xl ios-primary-btn disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
        >
          {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
          <span>บันทึกชื่อ</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onCancel}
          className="h-8 px-2.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200/90 text-slate-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          ยกเลิก
        </button>
      </div>

      <p className="text-[11px] text-slate-500">
        เปลี่ยนเฉพาะชื่อบัญชีปัจจุบัน ไม่กระทบป้าย &ldquo;หาโดย&rdquo; และประวัติเก่า
      </p>
    </motion.form>
  );
};
