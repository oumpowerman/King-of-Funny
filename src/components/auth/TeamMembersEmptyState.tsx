import React from 'react';
import { AlertTriangle, Plus, RefreshCw, Users } from 'lucide-react';

interface TeamMembersEmptyStateProps {
  mode: 'loading' | 'error' | 'empty';
  errorMsg?: string | null;
  onRetry: () => void;
  onOpenAddForm: () => void;
}

export const TeamMembersEmptyState: React.FC<TeamMembersEmptyStateProps> = ({
  mode,
  errorMsg,
  onRetry,
  onOpenAddForm,
}) => {
  if (mode === 'loading') {
    return (
      <div className="flex-1 p-3.5 space-y-2.5 overflow-hidden">
        {[1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="h-14 rounded-xl bg-indigo-50/55 border border-white/90 animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (mode === 'error') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5 bg-rose-50/40">
        <AlertTriangle className="w-7 h-7 text-rose-500" />
        <p className="text-xs text-rose-900 leading-relaxed max-w-sm">
          {errorMsg}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="h-8 px-3.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>ลองใหม่อีกครั้ง</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5">
      <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs">
        <Users className="w-5 h-5" />
      </div>
      <p className="text-xs font-bold text-slate-700">
        ยังไม่มีรายชื่อสมาชิกในระบบ
      </p>
      <button
        type="button"
        onClick={onOpenAddForm}
        className="h-8 px-3.5 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>เพิ่มสมาชิกคนแรก</span>
      </button>
    </div>
  );
};
