import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  RefreshCw,
  Users,
  X,
} from 'lucide-react';
import {
  createStudioTeamMember,
  deleteStudioTeamMember,
  handoverStudioSeat,
  listStudioTeamMembers,
  StudioMemberProfile,
  StudioRole,
  updateStudioTeamMember,
} from '../../services/studioAuthService';
import { processAvatarImageFile } from '../../utils/avatarImageProcessor';
import { AddTeamMemberForm } from './AddTeamMemberForm';
import { TeamMemberRow } from './TeamMemberRow';

interface TeamMembersManagerPanelProps {
  currentUserId: string;
  onOwnProfileUpdated?: () => void;
}

interface DraftCredentials {
  email: string;
  password: string;
}

const PANEL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

function generateTempPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const arr = new Uint32Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = Math.floor(Math.random() * chars.length);
    }
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export const TeamMembersManagerPanel: React.FC<TeamMembersManagerPanelProps> = ({
  currentUserId,
  onOwnProfileUpdated,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;

  const [members, setMembers] = useState<StudioMemberProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [lastCreatedCreds, setLastCreatedCreds] =
    useState<DraftCredentials | null>(null);
  const [copiedLastCreds, setCopiedLastCreds] = useState(false);

  // Create form state
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState(() => generateTempPassword());
  const [newRole, setNewRole] = useState<StudioRole>('EDITOR');
  const [newAvatarUrl, setNewAvatarUrl] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedDraftCreds, setCopiedDraftCreds] = useState(false);

  // Row-level mutation states
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [resetTargetUserId, setResetTargetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [handoverTargetUserId, setHandoverTargetUserId] = useState<string | null>(
    null
  );
  const [handoverNameValue, setHandoverNameValue] = useState('');
  const [handoverPasswordValue, setHandoverPasswordValue] = useState('');
  const [handoverNoteValue, setHandoverNoteValue] = useState('');
  const [handoverAvatarValue, setHandoverAvatarValue] = useState<string | null>(
    null
  );
  const [deleteConfirmUserId, setDeleteConfirmUserId] = useState<string | null>(
    null
  );

  const loadMembers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await listStudioTeamMembers();
      setMembers(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อสมาชิกทีมได้'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const activeAdminCount = members.filter(
    (m) => m.role === 'ADMIN' && m.isActive
  ).length;
  const activeEditorCount = members.filter(
    (m) => m.role === 'EDITOR' && m.isActive
  ).length;
  const activeTotalCount = members.filter((m) => m.isActive).length;

  const handleNewAvatarPicked = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const processed = await processAvatarImageFile(file);
      setNewAvatarUrl(processed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปโปรไฟล์ได้'
      );
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);

    const trimmedName = newName.trim();
    const normalizedEmail = newEmail.trim().toLowerCase();
    if (!trimmedName) {
      setErrorMsg('กรุณาระบุชื่อสมาชิก');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg('รหัสผ่านตั้งต้นต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createStudioTeamMember({
        displayName: trimmedName,
        email: normalizedEmail,
        password: newPassword,
        role: newRole,
        avatarUrl: newAvatarUrl,
      });
      setMembers((prev) => {
        const filtered = prev.filter((m) => m.userId !== created.userId);
        return [created, ...filtered];
      });
      setLastCreatedCreds({
        email: created.email,
        password: newPassword,
      });
      setNoticeMsg(`สร้างบัญชี ${created.email} เรียบร้อยแล้ว`);
      setNewName('');
      setNewEmail('');
      setNewPassword(generateTempPassword());
      setNewRole('EDITOR');
      setNewAvatarUrl(null);
      setIsAddFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'สร้างบัญชีไม่สำเร็จ');
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdateMemberAvatar = async (
    member: StudioMemberProfile,
    avatarUrl: string | null
  ) => {
    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      const updated = await updateStudioTeamMember({
        userId: member.userId,
        avatarUrl,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === updated.userId ? updated : m))
      );
      if (member.userId === currentUserId) {
        onOwnProfileUpdated?.();
      }
      setNoticeMsg(
        avatarUrl
          ? `อัปเดตรูปโปรไฟล์ของ ${updated.displayName} เรียบร้อยแล้ว`
          : `ลบรูปโปรไฟล์ของ ${updated.displayName} แล้ว`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ'
      );
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleRole = async (member: StudioMemberProfile) => {
    const nextRole: StudioRole = member.role === 'ADMIN' ? 'EDITOR' : 'ADMIN';
    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      const updated = await updateStudioTeamMember({
        userId: member.userId,
        role: nextRole,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === updated.userId ? updated : m))
      );
      setNoticeMsg(`เปลี่ยนสิทธิ์ ${updated.displayName} เป็น ${updated.role} แล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'อัปเดตสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleActive = async (member: StudioMemberProfile) => {
    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      const updated = await updateStudioTeamMember({
        userId: member.userId,
        isActive: !member.isActive,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === updated.userId ? updated : m))
      );
      setNoticeMsg(
        updated.isActive
          ? `เปิดสิทธิ์ใช้งานให้ ${updated.displayName} แล้ว`
          : `ระงับสิทธิ์ของ ${updated.displayName} เรียบร้อยแล้ว`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'เปลี่ยนสถานะไม่สำเร็จ');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetPassword = async (member: StudioMemberProfile) => {
    if (resetPasswordValue.length < 8) {
      setErrorMsg('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      await updateStudioTeamMember({
        userId: member.userId,
        newPassword: resetPasswordValue,
      });
      setLastCreatedCreds({
        email: member.email,
        password: resetPasswordValue,
      });
      setNoticeMsg(`ตั้งรหัสผ่านใหม่ให้ ${member.email} เรียบร้อยแล้ว`);
      setResetTargetUserId(null);
      setResetPasswordValue('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ตั้งรหัสผ่านใหม่ไม่สำเร็จ');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleHandoverSeat = async (member: StudioMemberProfile) => {
    const trimmedName = handoverNameValue.trim();
    if (!trimmedName) {
      setErrorMsg('กรุณาระบุชื่อผู้รับช่วงต่อคนใหม่');
      return;
    }
    if (handoverPasswordValue.length < 8) {
      setErrorMsg('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }

    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      const res = await handoverStudioSeat({
        userId: member.userId,
        displayName: trimmedName,
        newPassword: handoverPasswordValue,
        handoverNote: handoverNoteValue.trim() || undefined,
        avatarUrl: handoverAvatarValue,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === res.member.userId ? res.member : m))
      );
      setLastCreatedCreds({
        email: member.email,
        password: handoverPasswordValue,
      });
      setNoticeMsg(
        `ส่งต่อ Slot ${member.email} จาก "${res.handover.previousName}" เป็น "${res.handover.newName}" และเตะเครื่องเก่าออกแล้ว`
      );
      setHandoverTargetUserId(null);
      setHandoverNameValue('');
      setHandoverPasswordValue('');
      setHandoverNoteValue('');
      setHandoverAvatarValue(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ส่งต่อ Slot ไม่สำเร็จ');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleSoftDelete = async (member: StudioMemberProfile) => {
    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      await deleteStudioTeamMember(member.userId);
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
      setDeleteConfirmUserId(null);
      setNoticeMsg(`ถอดสิทธิ์บัญชี ${member.email} ออกจากทีมแล้ว`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ถอดสิทธิ์ไม่สำเร็จ');
    } finally {
      setBusyUserId(null);
    }
  };

  const copyCredentials = async (
    creds: DraftCredentials,
    onSuccess: () => void
  ) => {
    if (!creds.email || !creds.password) return;
    try {
      await navigator.clipboard.writeText(
        `Email: ${creds.email}\nPassword: ${creds.password}`
      );
      onSuccess();
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="h-full flex flex-col min-h-0 gap-3">
      {/* Pinned Toolbar */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-xs font-extrabold text-slate-800 truncate">
            สมาชิกที่ได้รับอนุมัติ
          </span>
          <span className="font-mono tabular-nums text-[11px] text-indigo-500 font-semibold shrink-0">
            {members.length} บัญชี
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadMembers()}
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
            onClick={() => {
              setIsAddFormOpen((prev) => !prev);
              setErrorMsg(null);
              setNoticeMsg(null);
              setLastCreatedCreds(null);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl ios-primary-btn text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>เพิ่มสมาชิก</span>
          </button>
        </div>
      </div>

      {/* Collapsible Add Member Form (Pinned shrink-0 when open) */}
      <AnimatePresence initial={false}>
        {isAddFormOpen && (
          <AddTeamMemberForm
            newName={newName}
            newEmail={newEmail}
            newPassword={newPassword}
            newRole={newRole}
            newAvatarUrl={newAvatarUrl}
            isCreating={isCreating}
            copiedDraftCreds={copiedDraftCreds}
            onNameChange={setNewName}
            onEmailChange={setNewEmail}
            onPasswordChange={setNewPassword}
            onRoleChange={setNewRole}
            onAvatarFileChange={(e) => void handleNewAvatarPicked(e)}
            onClearAvatar={() => setNewAvatarUrl(null)}
            onGeneratePassword={() => setNewPassword(generateTempPassword())}
            onCopyDraftCredentials={() =>
              void copyCredentials(
                {
                  email: newEmail.trim().toLowerCase(),
                  password: newPassword,
                },
                () => {
                  setCopiedDraftCreds(true);
                  window.setTimeout(() => setCopiedDraftCreds(false), 1800);
                }
              )
            }
            onCancel={() => setIsAddFormOpen(false)}
            onSubmit={(e) => void handleCreateMember(e)}
          />
        )}
      </AnimatePresence>

      {/* Feedback Alerts (Pinned shrink-0) */}
      <AnimatePresence initial={false}>
        {errorMsg && members.length > 0 && (
          <motion.div
            key="team-error-banner"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
            transition={{ duration: motionDuration, ease: PANEL_EASE }}
            className="shrink-0 p-3 rounded-xl bg-rose-50/90 border border-rose-200 text-xs text-rose-900 flex items-start justify-between gap-2"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void loadMembers()}
                className="text-xs font-bold text-rose-800 hover:underline cursor-pointer"
              >
                ลองใหม่
              </button>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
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
            transition={{ duration: motionDuration, ease: PANEL_EASE }}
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
                  onClick={() =>
                    void copyCredentials(lastCreatedCreds, () => {
                      setCopiedLastCreds(true);
                      window.setTimeout(() => setCopiedLastCreds(false), 1800);
                    })
                  }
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
                onClick={() => {
                  setNoticeMsg(null);
                  setLastCreatedCreds(null);
                }}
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

      {/* Studio Fixed-Height Frosted Glass Container (Balanced even when sparse/empty) */}
      <div className="flex-1 min-h-0 flex flex-col ios-glass-panel border border-white/90 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="flex-1 p-3.5 space-y-2.5 overflow-hidden">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 rounded-xl bg-indigo-50/55 border border-white/90 animate-pulse"
              />
            ))}
          </div>
        ) : errorMsg && members.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5 bg-rose-50/40">
            <AlertTriangle className="w-7 h-7 text-rose-500" />
            <p className="text-xs text-rose-900 leading-relaxed max-w-sm">
              {errorMsg}
            </p>
            <button
              type="button"
              onClick={() => void loadMembers()}
              className="h-8 px-3.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ลองใหม่อีกครั้ง</span>
            </button>
          </div>
        ) : members.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-xs font-bold text-slate-700">
              ยังไม่มีรายชื่อสมาชิกในระบบ
            </p>
            <button
              type="button"
              onClick={() => setIsAddFormOpen(true)}
              className="h-8 px-3.5 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มสมาชิกคนแรก</span>
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin divide-y divide-indigo-100/70">
            {members.map((member) => {
              const isSelf = member.userId === currentUserId;
              const isLastAdmin =
                member.role === 'ADMIN' && member.isActive && activeAdminCount <= 1;

              return (
                <TeamMemberRow
                  key={member.userId}
                  member={member}
                  isSelf={isSelf}
                  isLastAdmin={isLastAdmin}
                  isRowBusy={busyUserId === member.userId}
                  isResetting={resetTargetUserId === member.userId}
                  isHandingOver={handoverTargetUserId === member.userId}
                  isConfirmingDelete={deleteConfirmUserId === member.userId}
                  resetPasswordValue={resetPasswordValue}
                  handoverNameValue={handoverNameValue}
                  handoverPasswordValue={handoverPasswordValue}
                  handoverNoteValue={handoverNoteValue}
                  handoverAvatarValue={handoverAvatarValue}
                  onResetPasswordValueChange={setResetPasswordValue}
                  onHandoverNameChange={setHandoverNameValue}
                  onHandoverPasswordChange={setHandoverPasswordValue}
                  onHandoverNoteChange={setHandoverNoteValue}
                  onHandoverAvatarChange={setHandoverAvatarValue}
                  onUpdateMemberAvatar={(m, url) =>
                    void handleUpdateMemberAvatar(m, url)
                  }
                  onAvatarError={setErrorMsg}
                  onGenerateTempPassword={generateTempPassword}
                  onToggleRole={(m) => void handleToggleRole(m)}
                  onToggleActive={(m) => void handleToggleActive(m)}
                  onToggleResetPanel={(m) => {
                    setDeleteConfirmUserId(null);
                    setHandoverTargetUserId(null);
                    setResetTargetUserId(
                      resetTargetUserId === m.userId ? null : m.userId
                    );
                    setResetPasswordValue(generateTempPassword());
                  }}
                  onCancelReset={() => setResetTargetUserId(null)}
                  onSubmitResetPassword={(m) => void handleResetPassword(m)}
                  onToggleHandoverPanel={(m) => {
                    setDeleteConfirmUserId(null);
                    setResetTargetUserId(null);
                    const opening = handoverTargetUserId !== m.userId;
                    setHandoverTargetUserId(opening ? m.userId : null);
                    if (opening) {
                      setHandoverNameValue('');
                      setHandoverPasswordValue(generateTempPassword());
                      setHandoverNoteValue('');
                      setHandoverAvatarValue(null);
                    }
                  }}
                  onCancelHandover={() => setHandoverTargetUserId(null)}
                  onSubmitHandover={(m) => void handleHandoverSeat(m)}
                  onToggleDeleteConfirm={(m) => {
                    setResetTargetUserId(null);
                    setHandoverTargetUserId(null);
                    setDeleteConfirmUserId(
                      deleteConfirmUserId === m.userId ? null : m.userId
                    );
                  }}
                  onCancelDelete={() => setDeleteConfirmUserId(null)}
                  onConfirmSoftDelete={(m) => void handleSoftDelete(m)}
                />
              );
            })}
          </div>
        )}

        {/* Quiet Pinned Studio Slot Summary Footer */}
        <div className="shrink-0 px-3.5 py-2 border-t border-indigo-100/75 bg-gradient-to-r from-sky-50/55 via-white/80 to-pink-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span className="font-mono tabular-nums">
            ใช้งานอยู่ {activeTotalCount}/{members.length} บัญชี · Admin{' '}
            {activeAdminCount} · Editor {activeEditorCount}
          </span>
          <span className="text-indigo-500/90 font-semibold">
            คลิกที่รูปสมาชิกเพื่อเปลี่ยนรูปโปรไฟล์ได้ทันที
          </span>
        </div>
      </div>
    </div>
  );
};
