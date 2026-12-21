import React from 'react';
import { Loader2, UploadCloud } from 'lucide-react';

interface TeamMembersFooterProps {
  activeTotalCount: number;
  totalMembersCount: number;
  activeAdminCount: number;
  activeEditorCount: number;
  legacyBase64Count: number;
  isMigratingLegacyAvatars: boolean;
  onMigrateLegacyAvatars: () => void;
}

export const TeamMembersFooter: React.FC<TeamMembersFooterProps> = ({
  activeTotalCount,
  totalMembersCount,
  activeAdminCount,
  activeEditorCount,
  legacyBase64Count,
  isMigratingLegacyAvatars,
  onMigrateLegacyAvatars,
}) => {
  return (
    <div className="shrink-0 px-3.5 py-2 border-t border-indigo-100/75 bg-gradient-to-r from-sky-50/55 via-white/80 to-pink-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
      <span className="font-mono tabular-nums">
        ใช้งานอยู่ {activeTotalCount}/{totalMembersCount} บัญชี · Admin{' '}
        {activeAdminCount} · Editor {activeEditorCount}
      </span>
      {legacyBase64Count > 0 ? (
        <button
          type="button"
          disabled={isMigratingLegacyAvatars}
          onClick={onMigrateLegacyAvatars}
          title="ย้ายรูปโปรไฟล์แบบเก่า (Base64) ของทีมขึ้น Supabase Storage Bucket และลดขนาดประวัติเดิม"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/95 hover:bg-indigo-50 disabled:opacity-60 border border-indigo-200/85 text-indigo-700 font-bold cursor-pointer transition-colors"
        >
          {isMigratingLegacyAvatars ? (
            <Loader2 className="w-3 h-3 animate-spin shrink-0" />
          ) : (
            <UploadCloud className="w-3 h-3 shrink-0" />
          )}
          <span>ย้ายรูปเก่าขึ้น Storage ({legacyBase64Count})</span>
        </button>
      ) : (
        <span className="text-indigo-500/90 font-semibold">
          คลิกที่รูปเพื่อเปลี่ยนรูป หรือกดไอคอนดินสอเพื่อแก้ชื่อเจ้าของบัญชี
        </span>
      )}
    </div>
  );
};
