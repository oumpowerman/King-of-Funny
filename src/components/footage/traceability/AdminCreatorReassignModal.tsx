import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Loader2,
  RefreshCw,
  UserCog,
  Users,
} from 'lucide-react';
import { ComputedFootage } from '../../../types/footage.types';
import {
  adminReassignFootageCreator,
  AdminCreatorReassignResult,
  listTeamMembersForCreatorReassign,
  StudioTeamMemberOption,
} from '../../../services/footageIdSequenceService';
import { BaseModal } from '../../ui/BaseModal';
import { StudioMemberAvatar } from '../../ui/StudioMemberAvatar';

interface AdminCreatorReassignModalProps {
  isOpen: boolean;
  onClose: () => void;
  footage: ComputedFootage;
  onReassigned: (result: AdminCreatorReassignResult) => void;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  EDITOR: 'Editor',
};

export const AdminCreatorReassignModal: React.FC<
  AdminCreatorReassignModalProps
> = ({ isOpen, onClose, footage, onReassigned }) => {
  const [members, setMembers] = useState<StudioTeamMemberOption[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    setIsLoadingMembers(true);
    setLoadError(null);
    try {
      const list = await listTeamMembersForCreatorReassign();
      setMembers(list);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อสมาชิกทีมได้'
      );
    } finally {
      setIsLoadingMembers(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedMemberId('');
    setReason('');
    setSubmitError(null);
    void loadMembers();
  }, [isOpen, loadMembers]);

  const selectedMember =
    members.find((m) => m.id === selectedMemberId) || null;
  const isSameAsCurrent = Boolean(
    selectedMember &&
      footage.createdByEmail &&
      selectedMember.email.trim().toLowerCase() ===
        footage.createdByEmail.trim().toLowerCase() &&
      selectedMember.displayName.trim() ===
        (footage.createdByName || '').trim()
  );

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId || isSameAsCurrent || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await adminReassignFootageCreator({
        footageId: footage.id,
        targetMemberId: selectedMemberId,
        reason: reason.trim() || undefined,
      });
      onReassigned(result);
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'แก้ไขชื่อผู้หาฟุตถาวรไม่สำเร็จ กรุณาลองใหม่'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => undefined : onClose}
      icon={<UserCog className="w-4 h-4" />}
      title="แก้ผู้หาฟุตถาวร"
      badge={
        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200/80 text-[11px] font-mono font-bold tabular-nums text-indigo-700">
          {footage.id}
        </span>
      }
      subtitle={`ผู้หาปัจจุบัน: ${footage.createdByName || 'ยังไม่ระบุ'}${
        footage.createdByEmail ? ` (${footage.createdByEmail})` : ''
      }`}
      maxWidthClass="max-w-lg"
      zIndexClass="z-60"
      closeOnBackdropClick={!isSubmitting}
      closeOnEsc={!isSubmitting}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-9 px-3.5 rounded-xl bg-white hover:bg-slate-50 border border-indigo-100 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50 transition-colors"
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            form="admin-creator-reassign-form"
            disabled={!selectedMemberId || isSameAsCurrent || isSubmitting}
            className="h-9 px-4 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>กำลังบันทึก...</span>
              </>
            ) : (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>ยืนยันแก้ผู้หา</span>
              </>
            )}
          </button>
        </div>
      }
    >
      <form
        id="admin-creator-reassign-form"
        onSubmit={(e) => void handleConfirm(e)}
        className="space-y-3.5"
      >
        {/* Member Picker (4-State UI) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800">
              เลือกผู้หาฟุตตัวจริง
            </label>
            <button
              type="button"
              onClick={() => void loadMembers()}
              disabled={isLoadingMembers}
              aria-label="รีโหลดรายชื่อสมาชิก"
              title="รีโหลดรายชื่อสมาชิก"
              className="h-7 w-7 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-100/90 text-indigo-600 flex items-center justify-center cursor-pointer disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingMembers ? 'animate-spin' : ''}`}
              />
            </button>
          </div>

          {isLoadingMembers ? (
            <div className="space-y-2">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-12 rounded-xl bg-indigo-50/60 border border-white animate-pulse"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="p-3.5 rounded-xl bg-rose-50/80 border border-rose-200 flex items-center justify-between gap-2 text-xs text-rose-900">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="truncate">{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadMembers()}
                className="h-7 px-2.5 rounded-lg bg-white border border-rose-200 text-rose-800 font-bold shrink-0 cursor-pointer"
              >
                ลองใหม่
              </button>
            </div>
          ) : members.length === 0 ? (
            <div className="p-6 rounded-xl bg-white/70 border border-indigo-100/80 flex flex-col items-center text-center gap-1.5">
              <Users className="w-5 h-5 text-slate-400" />
              <p className="text-xs font-semibold text-slate-600">
                ไม่พบรายชื่อสมาชิกทีมในระบบ
              </p>
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto scrollbar-thin rounded-xl border border-indigo-100/90 bg-white/80 divide-y divide-indigo-100/60">
              {members.map((member) => {
                const isSelected = member.id === selectedMemberId;
                const isCurrent = Boolean(
                  footage.createdByEmail &&
                    member.email.trim().toLowerCase() ===
                      footage.createdByEmail.trim().toLowerCase() &&
                    member.displayName.trim() ===
                      (footage.createdByName || '').trim()
                );

                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      setSelectedMemberId(member.id);
                      setSubmitError(null);
                    }}
                    className={`w-full min-h-[48px] px-3 py-2 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/90 text-indigo-950'
                        : 'hover:bg-indigo-50/40 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudioMemberAvatar
                        name={member.displayName}
                        avatarUrl={member.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-bold truncate">
                            {member.displayName}
                          </span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {ROLE_LABELS[member.role] || member.role}
                          </span>
                          {!member.isActive && (
                            <span className="text-[10px] text-amber-700 shrink-0">
                              (ปิดใช้งาน)
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-slate-500 truncate">
                          {member.email}
                        </p>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="text-[11px] font-semibold text-slate-400 shrink-0">
                        ปัจจุบัน
                      </span>
                    ) : isSelected ? (
                      <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Audit Reason */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="reassign-creator-reason"
              className="text-xs font-bold text-slate-800"
            >
              เหตุผล (บันทึกลงประวัติถาวร)
            </label>
            <span className="text-[11px] font-mono tabular-nums text-slate-400">
              {reason.length}/240
            </span>
          </div>
          <input
            id="reassign-creator-reason"
            type="text"
            maxLength={240}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="เช่น รหัสชนตอน 17:29 คืนเครดิตให้ตัง"
            className="w-full h-9 px-3 rounded-xl bg-white border border-indigo-200/85 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>

        {isSameAsCurrent && (
          <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            สมาชิกที่เลือกเป็นผู้หาฟุตปัจจุบันอยู่แล้ว กรุณาเลือกสมาชิกคนอื่น
          </p>
        )}

        {submitError && (
          <div className="flex items-start gap-2 text-xs text-rose-900 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}
      </form>
    </BaseModal>
  );
};
