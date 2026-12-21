import React, { useRef } from 'react';
import { Camera, Loader2, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { StudioMemberProfile } from '../../services/studioAuthService';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';

interface StudioSelfProfileCardProps {
  studioMember: StudioMemberProfile | null;
  isAdmin: boolean;
  isUpdatingAvatar: boolean;
  isLoggingOut: boolean;
  isLoading: boolean;
  onAvatarFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveAvatar: () => void;
  onLogoutClick: () => void;
}

export const StudioSelfProfileCard: React.FC<StudioSelfProfileCardProps> = ({
  studioMember,
  isAdmin,
  isUpdatingAvatar,
  isLoggingOut,
  isLoading,
  onAvatarFileChange,
  onRemoveAvatar,
  onLogoutClick,
}) => {
  const selfAvatarInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="ios-glass-card border border-white/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 bg-gradient-to-br from-sky-50/65 via-white/85 to-pink-50/55">
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="relative shrink-0 group">
          <input
            ref={selfAvatarInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onAvatarFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUpdatingAvatar}
            onClick={() => selfAvatarInputRef.current?.click()}
            aria-label="อัปโหลดหรือเปลี่ยนรูปโปรไฟล์"
            title="คลิกเพื่อเลือกและครอปรูปโปรไฟล์"
            className="relative rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-300 cursor-pointer disabled:opacity-60 block"
          >
            <StudioMemberAvatar
              name={studioMember?.displayName}
              avatarUrl={studioMember?.avatarUrl}
              size="xl"
            />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-lg ios-primary-btn text-white border border-white flex items-center justify-center shadow-xs">
              {isUpdatingAvatar ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Camera className="w-3 h-3" />
              )}
            </span>
          </button>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-extrabold text-slate-900 truncate">
              {studioMember?.displayName || 'สมาชิกสตูดิโอ'}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border shrink-0 ${
                isAdmin
                  ? 'bg-indigo-50/90 text-indigo-800 border-indigo-200/80'
                  : 'bg-sky-50/90 text-sky-800 border-sky-200/80'
              }`}
            >
              <ShieldCheck className="w-3 h-3 shrink-0" />
              <span>{isAdmin ? 'Admin' : 'Editor'}</span>
            </span>
          </div>
          <div className="text-xs font-mono text-slate-500 truncate">
            {studioMember?.email || '—'}
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isUpdatingAvatar}
              onClick={() => selfAvatarInputRef.current?.click()}
              className="text-[11px] font-bold text-indigo-700 hover:text-indigo-950 hover:underline cursor-pointer disabled:opacity-50"
            >
              {studioMember?.avatarUrl ? 'เปลี่ยนรูปโปรไฟล์' : 'ใส่รูปโปรไฟล์'}
            </button>
            {studioMember?.avatarUrl && (
              <>
                <span aria-hidden="true" className="text-indigo-200">
                  ·
                </span>
                <button
                  type="button"
                  disabled={isUpdatingAvatar}
                  onClick={onRemoveAvatar}
                  aria-label="ลบรูปโปรไฟล์"
                  title="กลับไปใช้อวาตาร์สีพาสเทล"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-800 hover:underline cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3 h-3 shrink-0" />
                  <span>ลบรูป</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <button
        type="button"
        disabled={isLoading || isLoggingOut}
        onClick={onLogoutClick}
        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50/85 hover:bg-rose-100/85 text-rose-800 border border-rose-200/85 text-xs font-bold shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
      >
        {isLoggingOut ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
        ) : (
          <LogOut className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>ออกจากระบบ</span>
      </button>
    </div>
  );
};
