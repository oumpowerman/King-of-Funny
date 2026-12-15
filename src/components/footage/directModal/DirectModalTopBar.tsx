import React from 'react';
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
    <div className="grid grid-cols-3 gap-1 p-1 bg-gradient-to-r from-sky-50/85 via-indigo-50/70 to-pink-50/80 rounded-xl border border-indigo-100/90">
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
            className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap min-w-0 ${
              isActive
                ? 'ios-primary-btn text-white'
                : isPassed
                ? 'bg-sky-50/95 text-indigo-700 hover:bg-sky-100/80 border border-sky-200/70 cursor-pointer'
                : canClick
                ? 'bg-white/80 text-slate-700 hover:bg-white hover:text-indigo-700 border border-indigo-100/70 cursor-pointer'
                : 'text-slate-400 cursor-not-allowed'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono tabular-nums font-bold shrink-0 ${
                isActive
                  ? 'bg-white/95 text-indigo-600'
                  : isPassed
                  ? 'bg-indigo-500 text-white'
                  : 'bg-indigo-100/80 text-indigo-500'
              }`}
            >
              {isPassed ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : s.num}
            </span>
            <span className="truncate">{s.label}</span>
          </button>
        );
      })}
    </div>
  );
};
