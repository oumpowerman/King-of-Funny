import React, { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Camera, Check, Copy, Crop, Loader2, RefreshCw, X } from 'lucide-react';
import { StudioRole } from '../../services/studioAuthService';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';

interface AddTeamMemberFormProps {
  newName: string;
  newEmail: string;
  newPassword: string;
  newRole: StudioRole;
  newAvatarUrl: string | null;
  isCreating: boolean;
  copiedDraftCreds: boolean;
  onNameChange: (val: string) => void;
  onEmailChange: (val: string) => void;
  onPasswordChange: (val: string) => void;
  onRoleChange: (val: StudioRole) => void;
  onAvatarFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onEditAvatarCrop?: () => void;
  onClearAvatar: () => void;
  onGeneratePassword: () => void;
  onCopyDraftCredentials: () => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

const PANEL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const AddTeamMemberForm: React.FC<AddTeamMemberFormProps> = ({
  newName,
  newEmail,
  newPassword,
  newRole,
  newAvatarUrl,
  isCreating,
  copiedDraftCreds,
  onNameChange,
  onEmailChange,
  onPasswordChange,
  onRoleChange,
  onAvatarFileChange,
  onEditAvatarCrop,
  onClearAvatar,
  onGeneratePassword,
  onCopyDraftCredentials,
  onCancel,
  onSubmit,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <motion.form
      key="add-member-form"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
      transition={{ duration: motionDuration, ease: PANEL_EASE }}
      onSubmit={onSubmit}
      className="shrink-0 p-3.5 rounded-2xl bg-gradient-to-br from-sky-50/80 via-white/90 to-pink-50/75 border border-indigo-100/90 space-y-2.5"
    >
      {/* Optional Avatar Picker */}
      <div className="flex items-center gap-2.5">
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={onAvatarFileChange}
          className="hidden"
        />
        <StudioMemberAvatar
          name={newName || 'สมาชิกใหม่'}
          avatarUrl={newAvatarUrl}
          size="md"
        />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold text-slate-700">
            รูปโปรไฟล์ (ไม่บังคับ)
          </div>
          <div className="text-[10px] text-slate-500">
            {newAvatarUrl
              ? 'ครอปพร้อมแล้ว · จะอัปโหลดตอนกดสร้างบัญชีจริงเท่านั้น'
              : 'รองรับ JPG, PNG, WebP พร้อมหน้าต่างครอปและหมุนภาพ'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {newAvatarUrl && onEditAvatarCrop && (
            <button
              type="button"
              disabled={isCreating}
              onClick={onEditAvatarCrop}
              aria-label="ปรับครอปรูปภาพอีกครั้ง"
              title="ปรับครอป / หมุนรูปใหม่"
              className="w-7 h-7 rounded-lg bg-white hover:bg-indigo-50 disabled:opacity-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center cursor-pointer"
            >
              <Crop className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            disabled={isCreating}
            onClick={() => avatarInputRef.current?.click()}
            className="h-7 px-2.5 rounded-lg bg-white hover:bg-indigo-50 disabled:opacity-60 border border-indigo-100/90 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3 h-3 shrink-0" />
            <span>{newAvatarUrl ? 'เปลี่ยนรูป' : 'เลือกรูป'}</span>
          </button>
          {newAvatarUrl && (
            <button
              type="button"
              disabled={isCreating}
              onClick={onClearAvatar}
              aria-label="ล้างรูปที่เลือก"
              title="ล้างรูปที่เลือก"
              className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-50 border border-rose-200 text-rose-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700">
            ชื่อสมาชิก
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => onNameChange(e.target.value)}
            placeholder="เช่น น้องมายด์ (Slot 1)"
            required
            maxLength={120}
            className="w-full h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700">
            อีเมลสำหรับเข้าสู่ระบบ
          </label>
          <input
            type="email"
            value={newEmail}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="editor01@studio.com"
            required
            className="w-full h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs font-mono text-slate-900"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700">
            รหัสผ่านตั้งต้น (อย่างน้อย 8 ตัว)
          </label>
          <div className="flex items-center gap-1">
            <input
              type="text"
              value={newPassword}
              onChange={(e) => onPasswordChange(e.target.value)}
              required
              minLength={8}
              className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs font-mono text-slate-900"
            />
            <button
              type="button"
              onClick={onGeneratePassword}
              aria-label="สุ่มรหัสผ่านใหม่"
              title="สุ่มรหัสผ่านใหม่"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onCopyDraftCredentials}
              aria-label="คัดลอกอีเมลและรหัสผ่าน"
              title="คัดลอกอีเมลและรหัสผ่าน"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {copiedDraftCreds ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[11px] font-bold text-slate-700">
            ระดับสิทธิ์
          </label>
          <select
            value={newRole}
            onChange={(e) => onRoleChange(e.target.value as StudioRole)}
            className="w-full h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs font-semibold text-slate-900"
          >
            <option value="EDITOR">Editor (ผู้ตัดต่อ / หาฟุต)</option>
            <option value="ADMIN">Admin (ผู้ดูแลระบบ)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-0.5">
        <button
          type="button"
          onClick={onCancel}
          className="h-8 px-3 rounded-xl bg-white/90 hover:bg-white border border-indigo-100/90 text-slate-600 text-xs font-semibold cursor-pointer"
        >
          ยกเลิก
        </button>
        <button
          type="submit"
          disabled={isCreating}
          className="h-8 px-4 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>สร้างบัญชีและอนุมัติ</span>
        </button>
      </div>
    </motion.form>
  );
};
