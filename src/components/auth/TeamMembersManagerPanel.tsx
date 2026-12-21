import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  createStudioTeamMember,
  deleteStudioTeamMember,
  handoverStudioSeat,
  listStudioTeamMembers,
  StudioMemberProfile,
  StudioRole,
  updateStudioTeamMember,
} from '../../services/studioAuthService';
import {
  compactLegacyBase64TxAvatars,
  migrateLegacyBase64AvatarToStorage,
  uploadStudioAvatarBlob,
} from '../../services/studioAvatarStorageService';
import {
  AvatarCropTransform,
  isLegacyBase64AvatarUrl,
  validateAvatarSourceFile,
} from '../../utils/avatarImageProcessor';
import { useDeferredAvatarDraft } from '../../hooks/useDeferredAvatarDraft';
import {
  AvatarCropConfirmModal,
  AvatarCropConfirmResult,
} from '../ui/AvatarCropConfirmModal';
import { AddTeamMemberForm } from './AddTeamMemberForm';
import { TeamMemberRow } from './TeamMemberRow';
import { TeamMembersEmptyState } from './TeamMembersEmptyState';
import { TeamMembersFeedbackBanners } from './TeamMembersFeedbackBanners';
import { TeamMembersFooter } from './TeamMembersFooter';
import { TeamMembersToolbar } from './TeamMembersToolbar';

interface TeamMembersManagerPanelProps {
  currentUserId: string;
  onOwnProfileUpdated?: () => void;
}

interface DraftCredentials {
  email: string;
  password: string;
}

type PendingCropSession =
  | { mode: 'new-member'; file: File; initialCrop?: AvatarCropTransform }
  | {
      mode: 'handover';
      member: StudioMemberProfile;
      file: File;
      initialCrop?: AvatarCropTransform;
    }
  | { mode: 'member-row'; member: StudioMemberProfile; file: File };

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
  const [members, setMembers] = useState<StudioMemberProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [lastCreatedCreds, setLastCreatedCreds] =
    useState<DraftCredentials | null>(null);
  const [copiedLastCreds, setCopiedLastCreds] = useState(false);

  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState(() => generateTempPassword());
  const [newRole, setNewRole] = useState<StudioRole>('EDITOR');
  const newAvatarDraft = useDeferredAvatarDraft();
  const [isMigratingLegacyAvatars, setIsMigratingLegacyAvatars] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [copiedDraftCreds, setCopiedDraftCreds] = useState(false);

  // Row-level & shared crop modal states
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [renameTargetUserId, setRenameTargetUserId] = useState<string | null>(null);
  const [renameNameValue, setRenameNameValue] = useState('');
  const [resetTargetUserId, setResetTargetUserId] = useState<string | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [handoverTargetUserId, setHandoverTargetUserId] = useState<string | null>(null);
  const [handoverNameValue, setHandoverNameValue] = useState('');
  const [handoverPasswordValue, setHandoverPasswordValue] = useState('');
  const [handoverNoteValue, setHandoverNoteValue] = useState('');
  const handoverAvatarDraft = useDeferredAvatarDraft();
  const [deleteConfirmUserId, setDeleteConfirmUserId] = useState<string | null>(null);
  const [cropSession, setCropSession] = useState<PendingCropSession | null>(null);
  const [cropModalError, setCropModalError] = useState<string | null>(null);
  const [isSavingCrop, setIsSavingCrop] = useState(false);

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
  const legacyBase64Members = members.filter((m) =>
    isLegacyBase64AvatarUrl(m.avatarUrl)
  );

  const openCropSession = (next: PendingCropSession) => {
    try {
      validateAvatarSourceFile(next.file);
      setErrorMsg(null);
      setCropModalError(null);
      setCropSession(next);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไฟล์รูปภาพไม่ถูกต้อง');
    }
  };

  const handleNewAvatarPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    openCropSession({ mode: 'new-member', file });
  };

  const handleConfirmCropSession = async (result: AvatarCropConfirmResult) => {
    if (!cropSession) return;
    if (cropSession.mode === 'new-member') {
      newAvatarDraft.setFromCropResult(result);
      setCropSession(null);
      return;
    }
    if (cropSession.mode === 'handover') {
      handoverAvatarDraft.setFromCropResult(result);
      setCropSession(null);
      return;
    }
    const targetMember = cropSession.member;
    setCropModalError(null);
    setIsSavingCrop(true);
    try {
      const { url } = await uploadStudioAvatarBlob(result.processed, {
        ownerFolder: targetMember.userId,
        fallbackSourceFile: result.sourceFile,
      });
      const saveRes = await handleUpdateMemberAvatar(targetMember, url);
      if (!saveRes.ok) {
        setCropModalError(saveRes.error || 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ');
      } else {
        setCropSession(null);
      }
    } catch (err) {
      setCropModalError(
        err instanceof Error ? err.message : 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ'
      );
    } finally {
      setIsSavingCrop(false);
    }
  };

  const handleMigrateLegacyBase64Avatars = async () => {
    if (legacyBase64Members.length === 0 || isMigratingLegacyAvatars) return;
    setIsMigratingLegacyAvatars(true);
    setErrorMsg(null);
    setNoticeMsg(null);
    let migratedProfiles = 0;
    let ownMigrated = false;

    try {
      for (const member of legacyBase64Members) {
        if (!member.avatarUrl) continue;
        const storageUrl = await migrateLegacyBase64AvatarToStorage(
          member.avatarUrl,
          member.userId
        );
        const updated = await updateStudioTeamMember({
          userId: member.userId,
          avatarUrl: storageUrl,
        });
        setMembers((prev) =>
          prev.map((m) => (m.userId === updated.userId ? updated : m))
        );
        migratedProfiles += 1;
        if (member.userId === currentUserId) {
          ownMigrated = true;
        }
      }

      const compactedRows = await compactLegacyBase64TxAvatars();
      if (ownMigrated) {
        onOwnProfileUpdated?.();
      }
      setNoticeMsg(
        compactedRows > 0
          ? `ย้ายรูปโปรไฟล์ขึ้น Storage สำเร็จ ${migratedProfiles} บัญชี และบีบอัดประวัติเดิม ${compactedRows.toLocaleString('th-TH')} รายการแล้ว`
          : `ย้ายรูปโปรไฟล์ขึ้น Storage สำเร็จ ${migratedProfiles} บัญชีแล้ว`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถย้ายรูปเดิมขึ้น Storage ได้'
      );
    } finally {
      setIsMigratingLegacyAvatars(false);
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
      let uploadedAvatarUrl: string | null = null;
      if (newAvatarDraft.draft) {
        const uploaded = await uploadStudioAvatarBlob(
          newAvatarDraft.draft.processed,
          {
            ownerFolder: 'admin-staged',
            fallbackSourceFile: newAvatarDraft.draft.sourceFile,
          }
        );
        uploadedAvatarUrl = uploaded.url;
      }
      const created = await createStudioTeamMember({
        displayName: trimmedName,
        email: normalizedEmail,
        password: newPassword,
        role: newRole,
        avatarUrl: uploadedAvatarUrl,
      });
      setMembers((prev) => {
        const filtered = prev.filter((m) => m.userId !== created.userId);
        return [created, ...filtered];
      });
      setLastCreatedCreds({ email: created.email, password: newPassword });
      setNoticeMsg(`สร้างบัญชี ${created.email} เรียบร้อยแล้ว`);
      setNewName('');
      setNewEmail('');
      setNewPassword(generateTempPassword());
      setNewRole('EDITOR');
      newAvatarDraft.clearDraft();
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
  ): Promise<{ ok: boolean; error?: string }> => {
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
      return { ok: true };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ';
      setErrorMsg(msg);
      return { ok: false, error: msg };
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

  const handleRenameMember = async (member: StudioMemberProfile) => {
    const trimmedName = renameNameValue.trim();
    if (!trimmedName || trimmedName.length > 120) {
      setErrorMsg('กรุณาระบุชื่อแสดงผล (1–120 ตัวอักษร)');
      return;
    }
    if (trimmedName === member.displayName.trim()) {
      setRenameTargetUserId(null);
      return;
    }

    setBusyUserId(member.userId);
    setErrorMsg(null);
    setNoticeMsg(null);
    setLastCreatedCreds(null);
    try {
      const updated = await updateStudioTeamMember({
        userId: member.userId,
        displayName: trimmedName,
        expectedVersion: member.version,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === updated.userId ? updated : m))
      );
      if (member.userId === currentUserId) {
        onOwnProfileUpdated?.();
      }
      setNoticeMsg(
        `อัปเดตชื่อจาก "${member.displayName}" เป็น "${updated.displayName}" แล้ว`
      );
      setRenameTargetUserId(null);
      setRenameNameValue('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'แก้ไขชื่อไม่สำเร็จ');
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
      let uploadedHandoverAvatar: string | null = null;
      if (handoverAvatarDraft.draft) {
        const uploaded = await uploadStudioAvatarBlob(
          handoverAvatarDraft.draft.processed,
          {
            ownerFolder: member.userId,
            fallbackSourceFile: handoverAvatarDraft.draft.sourceFile,
          }
        );
        uploadedHandoverAvatar = uploaded.url;
      }
      const res = await handoverStudioSeat({
        userId: member.userId,
        displayName: trimmedName,
        newPassword: handoverPasswordValue,
        handoverNote: handoverNoteValue.trim() || undefined,
        avatarUrl: uploadedHandoverAvatar,
      });
      setMembers((prev) =>
        prev.map((m) => (m.userId === res.member.userId ? res.member : m))
      );
      setLastCreatedCreds({ email: member.email, password: handoverPasswordValue });
      setNoticeMsg(
        `ส่งต่อ Slot ${member.email} จาก "${res.handover.previousName}" เป็น "${res.handover.newName}" และเตะเครื่องเก่าออกแล้ว`
      );
      setHandoverTargetUserId(null);
      setHandoverNameValue('');
      setHandoverPasswordValue('');
      setHandoverNoteValue('');
      handoverAvatarDraft.clearDraft();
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
      <TeamMembersToolbar
        totalMembersCount={members.length}
        isLoading={isLoading}
        isAddFormOpen={isAddFormOpen}
        onRefresh={() => void loadMembers()}
        onToggleAddForm={() => {
          setIsAddFormOpen((prev) => !prev);
          setErrorMsg(null);
          setNoticeMsg(null);
          setLastCreatedCreds(null);
        }}
      />

      {/* Collapsible Add Member Form (Pinned shrink-0 when open) */}
      <AnimatePresence initial={false}>
        {isAddFormOpen && (
          <AddTeamMemberForm
            newName={newName}
            newEmail={newEmail}
            newPassword={newPassword}
            newRole={newRole}
            newAvatarUrl={newAvatarDraft.previewUrl}
            isCreating={isCreating}
            copiedDraftCreds={copiedDraftCreds}
            onNameChange={setNewName}
            onEmailChange={setNewEmail}
            onPasswordChange={setNewPassword}
            onRoleChange={setNewRole}
            onAvatarFileChange={handleNewAvatarPicked}
            onEditAvatarCrop={
              newAvatarDraft.draft
                ? () =>
                    openCropSession({
                      mode: 'new-member',
                      file: newAvatarDraft.draft!.sourceFile,
                      initialCrop: newAvatarDraft.draft!.crop,
                    })
                : undefined
            }
            onClearAvatar={newAvatarDraft.clearDraft}
            onGeneratePassword={() => setNewPassword(generateTempPassword())}
            onCopyDraftCredentials={() =>
              void copyCredentials(
                { email: newEmail.trim().toLowerCase(), password: newPassword },
                () => {
                  setCopiedDraftCreds(true);
                  window.setTimeout(() => setCopiedDraftCreds(false), 1800);
                }
              )
            }
            onCancel={() => {
              newAvatarDraft.clearDraft();
              setIsAddFormOpen(false);
            }}
            onSubmit={(e) => void handleCreateMember(e)}
          />
        )}
      </AnimatePresence>

      <TeamMembersFeedbackBanners
        errorMsg={errorMsg}
        showErrorBanner={members.length > 0}
        noticeMsg={noticeMsg}
        lastCreatedCreds={lastCreatedCreds}
        copiedLastCreds={copiedLastCreds}
        onRetryLoad={() => void loadMembers()}
        onDismissError={() => setErrorMsg(null)}
        onCopyLastCredentials={() => {
          if (!lastCreatedCreds) return;
          void copyCredentials(lastCreatedCreds, () => {
            setCopiedLastCreds(true);
            window.setTimeout(() => setCopiedLastCreds(false), 1800);
          });
        }}
        onDismissNotice={() => {
          setNoticeMsg(null);
          setLastCreatedCreds(null);
        }}
      />

      {/* Studio Fixed-Height Frosted Glass Container (Balanced even when sparse/empty) */}
      <div className="flex-1 min-h-0 flex flex-col ios-glass-panel border border-white/90 rounded-2xl overflow-hidden">
        {isLoading ? (
          <TeamMembersEmptyState
            mode="loading"
            onRetry={() => void loadMembers()}
            onOpenAddForm={() => setIsAddFormOpen(true)}
          />
        ) : errorMsg && members.length === 0 ? (
          <TeamMembersEmptyState
            mode="error"
            errorMsg={errorMsg}
            onRetry={() => void loadMembers()}
            onOpenAddForm={() => setIsAddFormOpen(true)}
          />
        ) : members.length === 0 ? (
          <TeamMembersEmptyState
            mode="empty"
            onRetry={() => void loadMembers()}
            onOpenAddForm={() => setIsAddFormOpen(true)}
          />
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
                  isRenaming={renameTargetUserId === member.userId}
                  isResetting={resetTargetUserId === member.userId}
                  isHandingOver={handoverTargetUserId === member.userId}
                  isConfirmingDelete={deleteConfirmUserId === member.userId}
                  renameNameValue={renameNameValue}
                  resetPasswordValue={resetPasswordValue}
                  handoverNameValue={handoverNameValue}
                  handoverPasswordValue={handoverPasswordValue}
                  handoverNoteValue={handoverNoteValue}
                  handoverAvatarPreviewUrl={handoverAvatarDraft.previewUrl}
                  onRenameNameValueChange={setRenameNameValue}
                  onToggleRenamePanel={(m) => {
                    setDeleteConfirmUserId(null);
                    setResetTargetUserId(null);
                    setHandoverTargetUserId(null);
                    handoverAvatarDraft.clearDraft();
                    const opening = renameTargetUserId !== m.userId;
                    setRenameTargetUserId(opening ? m.userId : null);
                    setRenameNameValue(opening ? m.displayName : '');
                  }}
                  onCancelRename={() => {
                    setRenameTargetUserId(null);
                    setRenameNameValue('');
                  }}
                  onSubmitRename={(m) => void handleRenameMember(m)}
                  onResetPasswordValueChange={setResetPasswordValue}
                  onHandoverNameChange={setHandoverNameValue}
                  onHandoverPasswordChange={setHandoverPasswordValue}
                  onHandoverNoteChange={setHandoverNoteValue}
                  onPickHandoverAvatarFile={(m, file) =>
                    openCropSession({ mode: 'handover', member: m, file })
                  }
                  onEditHandoverAvatarCrop={(m) => {
                    if (handoverAvatarDraft.draft) {
                      openCropSession({
                        mode: 'handover',
                        member: m,
                        file: handoverAvatarDraft.draft.sourceFile,
                        initialCrop: handoverAvatarDraft.draft.crop,
                      });
                    }
                  }}
                  onClearHandoverAvatar={handoverAvatarDraft.clearDraft}
                  onPickMemberAvatarFile={(m, file) =>
                    openCropSession({ mode: 'member-row', member: m, file })
                  }
                  onRemoveMemberAvatar={(m) => void handleUpdateMemberAvatar(m, null)}
                  onGenerateTempPassword={generateTempPassword}
                  onToggleRole={(m) => void handleToggleRole(m)}
                  onToggleActive={(m) => void handleToggleActive(m)}
                  onToggleResetPanel={(m) => {
                    setRenameTargetUserId(null);
                    setDeleteConfirmUserId(null);
                    setHandoverTargetUserId(null);
                    handoverAvatarDraft.clearDraft();
                    setResetTargetUserId(
                      resetTargetUserId === m.userId ? null : m.userId
                    );
                    setResetPasswordValue(generateTempPassword());
                  }}
                  onCancelReset={() => setResetTargetUserId(null)}
                  onSubmitResetPassword={(m) => void handleResetPassword(m)}
                  onToggleHandoverPanel={(m) => {
                    setRenameTargetUserId(null);
                    setDeleteConfirmUserId(null);
                    setResetTargetUserId(null);
                    const opening = handoverTargetUserId !== m.userId;
                    setHandoverTargetUserId(opening ? m.userId : null);
                    handoverAvatarDraft.clearDraft();
                    if (opening) {
                      setHandoverNameValue('');
                      setHandoverPasswordValue(generateTempPassword());
                      setHandoverNoteValue('');
                    }
                  }}
                  onCancelHandover={() => {
                    handoverAvatarDraft.clearDraft();
                    setHandoverTargetUserId(null);
                  }}
                  onSubmitHandover={(m) => void handleHandoverSeat(m)}
                  onToggleDeleteConfirm={(m) => {
                    setRenameTargetUserId(null);
                    setResetTargetUserId(null);
                    setHandoverTargetUserId(null);
                    handoverAvatarDraft.clearDraft();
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

        <TeamMembersFooter
          activeTotalCount={activeTotalCount}
          totalMembersCount={members.length}
          activeAdminCount={activeAdminCount}
          activeEditorCount={activeEditorCount}
          legacyBase64Count={legacyBase64Members.length}
          isMigratingLegacyAvatars={isMigratingLegacyAvatars}
          onMigrateLegacyAvatars={() => void handleMigrateLegacyBase64Avatars()}
        />
      </div>

      <AvatarCropConfirmModal
        isOpen={Boolean(cropSession)}
        file={cropSession?.file ?? null}
        initialCrop={
          cropSession && 'initialCrop' in cropSession
            ? cropSession.initialCrop
            : undefined
        }
        previewName={
          cropSession?.mode === 'member-row'
            ? cropSession.member.displayName
            : cropSession?.mode === 'handover'
            ? handoverNameValue.trim() || cropSession.member.displayName
            : newName.trim() || 'สมาชิกใหม่'
        }
        confirmLabel={
          cropSession?.mode === 'member-row' ? 'ยืนยันและบันทึก' : 'ใช้รูปนี้'
        }
        isSubmitting={isSavingCrop}
        errorMessage={cropModalError}
        onChangeFile={(nextFile) => {
          setCropModalError(null);
          setCropSession((prev) =>
            prev ? { ...prev, file: nextFile, initialCrop: undefined } : null
          );
        }}
        onClose={() => {
          setCropSession(null);
          setCropModalError(null);
        }}
        onConfirm={handleConfirmCropSession}
      />
    </div>
  );
};
