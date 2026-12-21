import React from 'react';
import { Plus, RefreshCw, Users } from 'lucide-react';

interface TeamMembersToolbarProps {
  totalMembersCount: number;
  isLoading: boolean;
  isAddFormOpen: boolean;
  onRefresh: () => void;
  onToggleAddForm: () => void;
}

export const TeamMembersToolbar: React.FC<TeamMembersToolbarProps> = ({
  totalMembersCount,
  isLoading,
  isAddFormOpen,
  onRefresh,
  onToggleAddForm,
}) => {
  return (
    <div className="flex items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <Users className="w-4 h-4 text-indigo-600 shrink-0" />
        <span className="text-xs font-extrabold text-slate-800 truncate">
          สมาชิกที่ได้รับอนุมัติ
        </span>
        <span className="font-mono tabular-nums text-[11px] text-indigo-500 font-semibold shrink-0">
          {totalMembersCount} บัญชี
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label="รีเฟรชรายชื่อสมาชิก"
          title="รีเฟรชรายชื่อสมาชิก"
          className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-indigo-600 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
        <button
          type="button"
          aria-expanded={isAddFormOpen}
          onClick={onToggleAddForm}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl ios-primary-btn text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span>เพิ่มสมาชิก</span>
        </button>
      </div>
    </div>
  );
};
