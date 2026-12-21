import React, { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeftRight,
  Camera,
  Check,
  Clapperboard,
  Copy,
  Crop,
  Crown,
  KeyRound,
  Loader2,
  PencilLine,
  RefreshCw,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { StudioMemberProfile } from '../../services/studioAuthService';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { TeamMemberRenamePanel } from './TeamMemberRenamePanel';

interface TeamMemberRowProps {
  member: StudioMemberProfile;
  isSelf: boolean;
  isLastAdmin: boolean;
  isRowBusy: boolean;
  isRenaming: boolean;
  isResetting: boolean;
  isHandingOver: boolean;
  isConfirmingDelete: boolean;
  renameNameValue: string;
  resetPasswordValue: string;
  handoverNameValue: string;
  handoverPasswordValue: string;
  handoverNoteValue: string;
  handoverAvatarPreviewUrl: string | null;
  onRenameNameValueChange: (val: string) => void;
  onToggleRenamePanel: (member: StudioMemberProfile) => void;
  onCancelRename: () => void;
  onSubmitRename: (member: StudioMemberProfile) => void;
  onResetPasswordValueChange: (val: string) => void;
  onHandoverNameChange: (val: string) => void;
  onHandoverPasswordChange: (val: string) => void;
  onHandoverNoteChange: (val: string) => void;
  onPickHandoverAvatarFile: (member: StudioMemberProfile, file: File) => void;
  onEditHandoverAvatarCrop: (member: StudioMemberProfile) => void;
  onClearHandoverAvatar: () => void;
  onPickMemberAvatarFile: (member: StudioMemberProfile, file: File) => void;
  onRemoveMemberAvatar: (member: StudioMemberProfile) => void;
  onGenerateTempPassword: () => string;
  onToggleRole: (member: StudioMemberProfile) => void;
  onToggleActive: (member: StudioMemberProfile) => void;
  onToggleResetPanel: (member: StudioMemberProfile) => void;
  onCancelReset: () => void;
  onSubmitResetPassword: (member: StudioMemberProfile) => void;
  onToggleHandoverPanel: (member: StudioMemberProfile) => void;
  onCancelHandover: () => void;
  onSubmitHandover: (member: StudioMemberProfile) => void;
  onToggleDeleteConfirm: (member: StudioMemberProfile) => void;
  onCancelDelete: () => void;
  onConfirmSoftDelete: (member: StudioMemberProfile) => void;
}

const ROW_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function formatThaiShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}

export const TeamMemberRow: React.FC<TeamMemberRowProps> = ({
  member,
  isSelf,
  isLastAdmin,
  isRowBusy,
  isRenaming,
  isResetting,
  isHandingOver,
  isConfirmingDelete,
  renameNameValue,
  resetPasswordValue,
  handoverNameValue,
  handoverPasswordValue,
  handoverNoteValue,
  handoverAvatarPreviewUrl,
  onRenameNameValueChange,
  onToggleRenamePanel,
  onCancelRename,
  onSubmitRename,
  onResetPasswordValueChange,
  onHandoverNameChange,
  onHandoverPasswordChange,
  onHandoverNoteChange,
  onPickHandoverAvatarFile,
  onEditHandoverAvatarCrop,
  onClearHandoverAvatar,
  onPickMemberAvatarFile,
  onRemoveMemberAvatar,
  onGenerateTempPassword,
  onToggleRole,
  onToggleActive,
  onToggleResetPanel,
  onCancelReset,
  onSubmitResetPassword,
  onToggleHandoverPanel,
  onCancelHandover,
  onSubmitHandover,
  onToggleDeleteConfirm,
  onCancelDelete,
  onConfirmSoftDelete,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;
  const rowAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const handoverAvatarInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedResetPwd, setCopiedResetPwd] = useState(false);
  const [copiedHandoverCreds, setCopiedHandoverCreds] = useState(false);

  const handleRowAvatarPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onPickMemberAvatarFile(member, file);
  };

  const handleHandoverAvatarPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onPickHandoverAvatarFile(member, file);
  };

  const handleCopyResetPassword = async () => {
    if (!resetPasswordValue) return;
    try {
      await navigator.clipboard.writeText(resetPasswordValue);
      setCopiedResetPwd(true);
      window.setTimeout(() => setCopiedResetPwd(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyHandoverCredentials = async () => {
    if (!handoverPasswordValue) return;
    try {
      await navigator.clipboard.writeText(
        `ชื่อผู้ใช้งาน: ${handoverNameValue.trim() || member.displayName}\nEmail: ${member.email}\nPassword: ${handoverPasswordValue}`
      );
      setCopiedHandoverCreds(true);
      window.setTimeout(() => setCopiedHandoverCreds(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="p-3 space-y-2.5 hover:bg-indigo-50/25 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="relative shrink-0 group">
            <input
              ref={rowAvatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleRowAvatarPicked}
              className="hidden"
            />
            <button
              type="button"
              disabled={isRowBusy}
              onClick={() => rowAvatarInputRef.current?.click()}
              aria-label={`เปลี่ยนรูปโปรไฟล์ของ ${member.displayName}`}
              title="คลิกเพื่อเลือกและครอปรูปโปรไฟล์"
              className="relative rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-300 cursor-pointer disabled:opacity-60 block"
            >
              <StudioMemberAvatar
                name={member.displayName}
                avatarUrl={member.avatarUrl}
                size="md"
              />
              <span className="absolute inset-0 rounded-xl bg-indigo-950/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                <Camera className="w-3.5 h-3.5" />
              </span>
            </button>

            {member.avatarUrl && !isRowBusy && (
              <button
                type="button"
                onClick={() => onRemoveMemberAvatar(member)}
                aria-label={`ลบรูปโปรไฟล์ของ ${member.displayName}`}
                title="ลบรูปโปรไฟล์ (กลับใช้อวาตาร์พาสเทล)"
                className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-white hover:bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer shadow-2xs"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-bold text-slate-900 truncate">
                {member.displayName}
              </span>
              {member.role === 'ADMIN' ? (
                <Crown
                  className="w-3.5 h-3.5 text-indigo-500 shrink-0"
                  aria-label="Admin"
                />
              ) : (
                <Clapperboard
                  className="w-3.5 h-3.5 text-sky-500 shrink-0"
                  aria-label="Editor"
                />
              )}
              {isSelf && (
                <span className="text-[10px] font-bold text-emerald-700 shrink-0">
                  (คุณ)
                </span>
              )}
              {isRowBusy && (
                <Loader2 className="w-3 h-3 animate-spin text-indigo-600 shrink-0" />
              )}
            </div>
            <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
              {member.email} · {member.role} ·{' '}
              {member.isActive ? 'ใช้งานอยู่' : 'ถูกระงับ'} ·{' '}
              {formatThaiShortDate(member.updatedAt)}
            </div>
          </div>
        </div>

        {/* Row Actions */}
        <div className="flex items-center justify-end gap-1 shrink-0">
          <button
            type="button"
            disabled={isRowBusy || isSelf || isLastAdmin}
            onClick={() => onToggleRole(member)}
            title={
              isSelf || isLastAdmin
                ? 'ไม่สามารถลดสิทธิ์บัญชีนี้ได้'
                : `สลับเป็น ${member.role === 'ADMIN' ? 'Editor' : 'Admin'}`
            }
            aria-label={`สลับสิทธิ์ของ ${member.displayName}`}
            className="h-8 px-2.5 rounded-xl bg-white/90 hover:bg-indigo-50/80 disabled:opacity-40 border border-indigo-100/90 text-[11px] font-bold text-slate-700 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap transition-colors"
          >
            {member.role === 'ADMIN' ? 'Admin' : 'Editor'}
          </button>

          <button
            type="button"
            disabled={isRowBusy || isSelf || isLastAdmin}
            onClick={() => onToggleActive(member)}
            title={member.isActive ? 'ระงับสิทธิ์ชั่วคราว' : 'เปิดสิทธิ์ใช้งาน'}
            aria-label={
              member.isActive
                ? `ระงับสิทธิ์ ${member.displayName}`
                : `เปิดสิทธิ์ ${member.displayName}`
            }
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
              member.isActive
                ? 'bg-emerald-50/90 border-emerald-200/85 text-emerald-700 hover:bg-pink-50 hover:text-rose-700 hover:border-pink-200'
                : 'bg-rose-50/90 border-rose-200/85 text-rose-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
            }`}
          >
            {member.isActive ? (
              <UserCheck className="w-3.5 h-3.5" />
            ) : (
              <UserX className="w-3.5 h-3.5" />
            )}
          </button>

          {!isSelf && (
            <button
              type="button"
              disabled={isRowBusy}
              onClick={() => {
                setCopiedHandoverCreds(false);
                onToggleHandoverPanel(member);
              }}
              title="ส่งต่อ Slot ให้คนใหม่ (เปลี่ยนชื่อ + รูป + รหัสผ่าน + เตะเครื่องเก่า)"
              aria-label={`ส่งต่อ Slot ของ ${member.displayName}`}
              className={`h-8 px-2.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 whitespace-nowrap transition-colors ${
                isHandingOver
                  ? 'ios-primary-btn text-white border-transparent'
                  : 'bg-gradient-to-r from-sky-50/95 via-indigo-50/90 to-pink-50/90 hover:from-sky-100/90 hover:to-pink-100/85 border-indigo-200/85 text-indigo-800'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
              <span>ส่งต่อ Slot</span>
            </button>
          )}

          <button
            type="button"
            disabled={isRowBusy}
            onClick={() => onToggleRenamePanel(member)}
            title="แก้ไขชื่อเจ้าของบัญชี"
            aria-label={`แก้ไขชื่อแสดงผลของ ${member.displayName}`}
            className={`w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors ${
              isRenaming
                ? 'ios-primary-btn text-white border-transparent'
                : 'bg-white/90 hover:bg-indigo-50/80 border-indigo-100/90 text-indigo-600'
            }`}
          >
            <PencilLine className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={isRowBusy}
            onClick={() => {
              setCopiedResetPwd(false);
              onToggleResetPanel(member);
            }}
            title="ตั้งรหัสผ่านใหม่"
            aria-label={`ตั้งรหัสผ่านใหม่ให้ ${member.displayName}`}
            className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-indigo-600 flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
          </button>

          {!isSelf && !isLastAdmin && (
            <button
              type="button"
              disabled={isRowBusy}
              onClick={() => onToggleDeleteConfirm(member)}
              title="ถอดออกจากทีม"
              aria-label={`ถอด ${member.displayName} ออกจากทีม`}
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-rose-50 border border-indigo-100/90 hover:border-rose-200 text-slate-400 hover:text-rose-600 flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Rename, Reset Password, Handover Slot & Delete Confirm Bars */}
      <AnimatePresence initial={false}>
        {isRenaming && (
          <TeamMemberRenamePanel
            memberId={member.userId}
            currentDisplayName={member.displayName}
            value={renameNameValue}
            isBusy={isRowBusy}
            onChange={onRenameNameValueChange}
            onSubmit={() => onSubmitRename(member)}
            onCancel={onCancelRename}
          />
        )}

        {isResetting && (
          <motion.form
            key={`reset-${member.userId}`}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: motionDuration, ease: ROW_EASE }}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitResetPassword(member);
            }}
            className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-indigo-100/75"
          >
            <input
              type="text"
              value={resetPasswordValue}
              onChange={(e) => onResetPasswordValueChange(e.target.value)}
              required
              minLength={8}
              placeholder="รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)"
              className="flex-1 min-w-[150px] h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs font-mono text-slate-900"
            />
            <button
              type="button"
              onClick={() =>
                onResetPasswordValueChange(onGenerateTempPassword())
              }
              aria-label="สุ่มรหัสผ่านใหม่"
              title="สุ่มรหัสผ่านใหม่"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleCopyResetPassword()}
              aria-label="คัดลอกรหัสผ่านใหม่"
              title="คัดลอกรหัสผ่านใหม่"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {copiedResetPwd ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="submit"
              disabled={isRowBusy}
              className="h-8 px-3 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {isRowBusy && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>บันทึก</span>
            </button>
            <button
              type="button"
              onClick={onCancelReset}
              className="h-8 px-2.5 rounded-xl bg-white/90 hover:bg-indigo-50/70 border border-indigo-100/90 text-slate-600 text-xs font-semibold cursor-pointer"
            >
              ยกเลิก
            </button>
          </motion.form>
        )}

        {isHandingOver && (
          <motion.form
            key={`handover-${member.userId}`}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: motionDuration, ease: ROW_EASE }}
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitHandover(member);
            }}
            className="pt-3 border-t border-indigo-100/85 bg-gradient-to-br from-sky-50/80 via-indigo-50/65 to-pink-50/75 -mx-3 -mb-3 px-3.5 pb-3.5 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <span className="font-extrabold text-indigo-950">
                ส่งต่อ Slot จาก &ldquo;{member.displayName}&rdquo;
              </span>
              <span className="text-slate-600">
                ฟุตเดิมจะคงชื่อและรูปของ &ldquo;{member.displayName}&rdquo; ไว้ถาวร
              </span>
            </div>

            {/* Optional New Holder Photo Picker */}
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/75 border border-indigo-100/85">
              <input
                ref={handoverAvatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleHandoverAvatarPicked}
                className="hidden"
              />
              <StudioMemberAvatar
                name={handoverNameValue || 'คนใหม่'}
                avatarUrl={handoverAvatarPreviewUrl}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-slate-700">
                  รูปโปรไฟล์คนใหม่ (ไม่บังคับ)
                </div>
                <div className="text-[10px] text-slate-500">
                  {handoverAvatarPreviewUrl
                    ? 'ครอปพร้อมแล้ว · จะอัปโหลดตอนกดยืนยันส่งต่อเท่านั้น'
                    : 'หากไม่ใส่ ระบบจะล้างรูปคนเก่าแล้วใช้อวาตาร์สีพาสเทลแทน'}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {handoverAvatarPreviewUrl && (
                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={() => onEditHandoverAvatarCrop(member)}
                    aria-label="ปรับครอปรูปคนใหม่อีกครั้ง"
                    title="ปรับครอป / หมุนรูปใหม่"
                    className="w-7 h-7 rounded-lg bg-white hover:bg-indigo-50 disabled:opacity-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center cursor-pointer"
                  >
                    <Crop className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => handoverAvatarInputRef.current?.click()}
                  className="h-7 px-2.5 rounded-lg bg-white hover:bg-indigo-50 disabled:opacity-60 border border-indigo-100/90 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Camera className="w-3 h-3 shrink-0" />
                  <span>{handoverAvatarPreviewUrl ? 'เปลี่ยนรูป' : 'เลือกรูป'}</span>
                </button>
                {handoverAvatarPreviewUrl && (
                  <button
                    type="button"
                    disabled={isRowBusy}
                    onClick={onClearHandoverAvatar}
                    aria-label="ล้างรูปที่เลือก"
                    title="ล้างรูปที่เลือก"
                    className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 disabled:opacity-50 border border-rose-200/80 text-rose-500 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  ชื่อผู้รับช่วงต่อคนใหม่
                </label>
                <input
                  type="text"
                  value={handoverNameValue}
                  onChange={(e) => onHandoverNameChange(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="เช่น น้องบีม (รุ่น 5)"
                  className="w-full h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-700">
                  รหัสผ่านใหม่ (เตะเครื่องเก่าทันที)
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={handoverPasswordValue}
                    onChange={(e) => onHandoverPasswordChange(e.target.value)}
                    required
                    minLength={8}
                    className="flex-1 min-w-0 h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs font-mono text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onHandoverPasswordChange(onGenerateTempPassword())
                    }
                    aria-label="สุ่มรหัสผ่านใหม่"
                    title="สุ่มรหัสผ่านใหม่"
                    className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyHandoverCredentials()}
                    aria-label="คัดลอกข้อมูลเข้าใช้ใหม่"
                    title="คัดลอกข้อมูลเข้าใช้ใหม่"
                    className="w-8 h-8 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {copiedHandoverCreds ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={handoverNoteValue}
                onChange={(e) => onHandoverNoteChange(e.target.value)}
                maxLength={240}
                placeholder="หมายเหตุการส่งต่อ (ไม่บังคับ เช่น จบรอบฝึกงานรุ่น 4)"
                className="flex-1 min-w-[180px] h-8 px-2.5 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-800"
              />
              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                <button
                  type="button"
                  onClick={onCancelHandover}
                  className="h-8 px-2.5 rounded-xl bg-white/90 hover:bg-white border border-indigo-100/90 text-slate-600 text-xs font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isRowBusy}
                  className="h-8 px-3.5 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {isRowBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>ยืนยันส่งต่อ &amp; เตะเครื่องเก่า</span>
                </button>
              </div>
            </div>
          </motion.form>
        )}

        {isConfirmingDelete && (
          <motion.div
            key={`delete-${member.userId}`}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: motionDuration, ease: ROW_EASE }}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2.5 border-t border-rose-100 bg-rose-50/75 -mx-3 -mb-3 px-3.5 py-2.5"
          >
            <span className="text-[11px] font-bold text-rose-900 truncate">
              ยืนยันถอดสิทธิ์บัญชี {member.email} ออกจากสตูดิโอ?
            </span>
            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => onConfirmSoftDelete(member)}
                className="h-7 px-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                {isRowBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>ยืนยัน</span>
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                className="h-7 px-2.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-slate-600 text-[11px] font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
