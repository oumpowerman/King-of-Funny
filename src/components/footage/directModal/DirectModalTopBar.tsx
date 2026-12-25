import React from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';

interface DirectModalTopBarProps {
  currentStep: number;
  onSelectStep: (step: number) => void;
  canProceedToStep2: boolean;
  canProceedToStep3: boolean;
}

export const DirectModalTopBar: React.FC<DirectModalTopBarProps> = ({
  currentStep,
  onSelectStep,
  canProceedToStep2,
  canProceedToStep3,
}) => {
  const steps = [
    { num: 1, label: 'ลิงก์', ready: true },
    { num: 2, label: 'ชื่อคลิป & คำสร้อย', ready: canProceedToStep2 },
    { num: 3, label: 'หมวดหมู่', ready: canProceedToStep3 },
  ];

  return (
    <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100/80 wood:bg-[#EFE6D8] rounded-xl border border-indigo-100/80 wood:border-[#DFD2C0]">
      {steps.map((s) => {
        const isActive = currentStep === s.num;
        const isPassed = currentStep > s.num;
        const canClick = s.ready || isPassed;

        return (
          <button
            key={s.num}
            type="button"
            disabled={!canClick}
            onClick={() => canClick && onSelectStep(s.num)}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40 ${
              isActive
                ? 'text-white'
                : isPassed
                ? 'text-indigo-700 hover:text-indigo-900 cursor-pointer'
                : canClick
                ? 'text-slate-700 hover:text-indigo-700 cursor-pointer'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId="direct-modal-active-step-pill"
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 34,
                  mass: 0.8,
                }}
                className="absolute inset-0 rounded-lg ios-primary-btn shadow-xs"
              />
            )}

            <span
              className={`relative z-10 w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono tabular-nums font-bold shrink-0 ${
                isActive
                  ? 'bg-white/95 text-indigo-600'
                  : isPassed
                  ? 'bg-indigo-500 text-white'
                  : 'bg-white/90 text-slate-500 border border-slate-200/80'
              }`}
            >
              {isPassed ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : s.num}
            </span>
            <span className="relative z-10 truncate">{s.label}</span>
          </button>
        );
      })}
    </div>
  );
};
