import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clapperboard,
  Crown,
  HardDrive,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unplug,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { processAvatarImageFile } from '../../utils/avatarImageProcessor';
import { BaseModal } from '../ui/BaseModal';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { PersonalPasswordCard } from './PersonalPasswordCard';
import { TeamMembersManagerPanel } from './TeamMembersManagerPanel';

type AccountModalTab = 'profile' | 'team';

const MODAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    studioMember,
    role,
    isAdmin,
    signInWithGoogle,
    disconnectGoogleDrive,
    refreshDriveTokenSilently,
    connectedDriveEmail,
    isGoogleDriveConnected,
    isPersistentRefreshEnabled,
    isServerRefreshConfigured,
    changeOwnPassword,
    updateOwnAvatar,
    recheckStudioSession,
    logout,
    isLoading,
  } = useAuth();

  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;
  const selfAvatarInputRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<AccountModalTab>('profile');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Action-level loading & confirmation states
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [isRefreshingDrive, setIsRefreshingDrive] = useState(false);
  const [isDisconnectingDrive, setIsDisconnectingDrive] = useState(false);
  const [confirmDisconnectDrive, setConfirmDisconnectDrive] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  useEffect(() => {
    if (!isAuthModalOpen) {
      setActiveTab('profile');
      setErrorMsg(null);
      setNoticeMsg(null);
      setConfirmDisconnectDrive(false);
      setShowPasswordForm(false);
    }
  }, [isAuthModalOpen]);

  const handleTabChange = (nextTab: AccountModalTab) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setErrorMsg(null);
    setNoticeMsg(null);
    setConfirmDisconnectDrive(false);
  };

  const handleSelfAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setNoticeMsg(null);
    setIsUpdatingAvatar(true);
    try {
      const processedDataUrl = await processAvatarImageFile(file);
      const res = await updateOwnAvatar(processedDataUrl);
      if (!res.ok) {
        setErrorMsg(res.error || 'ไม่สามารถบันทึกรูปโปรไฟล์ได้');
      } else {
        setNoticeMsg('อัปเดตรูปโปรไฟล์เรียบร้อยแล้ว');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถประมวลผลรูปโปรไฟล์ได้'
      );
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleRemoveSelfAvatar = async () => {
    if (!studioMember?.avatarUrl) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsUpdatingAvatar(true);
    try {
      const res = await updateOwnAvatar(null);
      if (!res.ok) {
        setErrorMsg(res.error || 'ไม่สามารถลบรูปโปรไฟล์ได้');
      } else {
        setNoticeMsg('กลับไปใช้อวาตาร์สีพาสเทลเรียบร้อยแล้ว');
      }
    } finally {
      setIsUpdatingAvatar(false);
    }
  };

  const handleLogout = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsLoggingOut(true);
    try {
      await logout();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถออกจากระบบได้ในขณะนี้'
      );
    } finally {
      setIsLoggingOut(false);
    }
  };

  const handleGoogleConnect = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setConfirmDisconnectDrive(false);
    setIsConnectingDrive(true);
    try {
      await signInWithGoogle();
      setNoticeMsg('เชื่อมต่อ Google Drive ส่วนกลางของสตูดิโอเรียบร้อยแล้ว');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเชื่อมต่อบัญชี Google Drive ได้'
      );
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleRefreshDriveOnly = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsRefreshingDrive(true);
    try {
      const token = await refreshDriveTokenSilently();
      if (token) {
        setNoticeMsg('รีเฟรชสิทธิ์ Google Drive กลางเรียบร้อยแล้ว');
      } else {
        setErrorMsg(
          'ไม่สามารถรีเฟรชสิทธิ์อัตโนมัติได้ กรุณาแจ้ง Admin เชื่อมต่อ Google Drive กลางใหม่'
        );
      }
    } finally {
      setIsRefreshingDrive(false);
    }
  };

  const handleDisconnectDrive = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setIsDisconnectingDrive(true);
    try {
      await disconnectGoogleDrive();
      setConfirmDisconnectDrive(false);
      setNoticeMsg('ถอดการเชื่อมต่อ Google Drive ส่วนกลางแล้ว');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'ไม่สามารถถอดการเชื่อมต่อ Drive ได้'
      );
    } finally {
      setIsDisconnectingDrive(false);
    }
  };

  const isDriveBusy =
    isLoading || isConnectingDrive || isRefreshingDrive || isDisconnectingDrive;

  return (
    <BaseModal
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
      title="บัญชีผู้ใช้งาน & สิทธิ์สตูดิโอ"
      subtitle={
        <span className="font-mono tabular-nums">
          {studioMember?.email || '—'} · {role === 'ADMIN' ? 'Admin' : 'Editor'}
        </span>
      }
      icon={
        isAdmin ? (
          <Crown className="w-4 h-4 text-indigo-600" />
        ) : (
          <Clapperboard className="w-4 h-4 text-sky-600" />
        )
      }
      headerContent={
        isAdmin ? (
          <div
            role="tablist"
            aria-label="หมวดบัญชีและทีมงาน"
            className="flex items-center gap-1 border-t border-indigo-100/80 pt-2"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'profile'}
              onClick={() => handleTabChange('profile')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                activeTab === 'profile'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
              }`}
            >
              {activeTab === 'profile' && (
                <motion.div
                  layoutId="auth-modal-active-tab"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 34 }
                  }
                  className="absolute inset-0 rounded-xl ios-primary-btn"
                />
              )}
              <User className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">บัญชี &amp; Drive กลาง</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'team'}
              onClick={() => handleTabChange('team')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${
                activeTab === 'team'
                  ? 'text-white'
                  : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
              }`}
            >
              {activeTab === 'team' && (
                <motion.div
                  layoutId="auth-modal-active-tab"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 440, damping: 34 }
                  }
                  className="absolute inset-0 rounded-xl ios-primary-btn"
                />
              )}
              <Users className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10">จัดการสมาชิกทีม</span>
            </button>
          </div>
        ) : undefined
      }
      maxWidthClass={isAdmin ? 'max-w-2xl' : 'max-w-lg'}
      heightClass="h-[88dvh] max-h-[90dvh] sm:h-[min(660px,86dvh)] sm:max-h-[86dvh]"
      bodyClassName="flex flex-col overflow-hidden p-4 bg-gradient-to-b from-sky-50/45 via-white/60 to-pink-50/35"
      footer={
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              title="นโยบายความเป็นส่วนตัว (เปิดแท็บใหม่)"
              className="hover:text-indigo-700 hover:underline"
            >
              /privacy
            </a>
            <span aria-hidden="true" className="text-indigo-200">
              ·
            </span>
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              title="ข้อกำหนดการใช้งาน (เปิดแท็บใหม่)"
              className="hover:text-indigo-700 hover:underline"
            >
              /terms
            </a>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            className="px-4 py-2 text-xs font-bold text-indigo-800 bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 rounded-xl cursor-pointer transition-colors"
          >
            ปิด
          </button>
        </div>
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        {activeTab === 'team' && isAdmin && studioMember ? (
          <motion.div
            key="team-tab"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: motionDuration, ease: MODAL_EASE }}
            className="h-full flex flex-col min-h-0"
          >
            <TeamMembersManagerPanel
              currentUserId={studioMember.userId}
              onOwnProfileUpdated={() => void recheckStudioSession()}
            />
          </motion.div>
        ) : (
          <motion.div
            key="profile-tab"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: motionDuration, ease: MODAL_EASE }}
            className="h-full overflow-y-auto overflow-x-hidden scrollbar-thin pr-0.5 space-y-3.5"
          >
            {/* Verified Studio Profile Card with Interactive Photo Upload */}
            <div className="ios-glass-card border border-white/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 bg-gradient-to-br from-sky-50/65 via-white/85 to-pink-50/55">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative shrink-0 group">
                  <input
                    ref={selfAvatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleSelfAvatarFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={isUpdatingAvatar}
                    onClick={() => selfAvatarInputRef.current?.click()}
                    aria-label="อัปโหลดหรือเปลี่ยนรูปโปรไฟล์"
                    title="คลิกเพื่ออัปโหลดรูปโปรไฟล์ (ย่อขนาดอัตโนมัติ)"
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
                          onClick={() => void handleRemoveSelfAvatar()}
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
                onClick={() => void handleLogout()}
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

            <AnimatePresence initial={false}>
              {errorMsg && (
                <motion.div
                  key="auth-error"
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: motionDuration, ease: MODAL_EASE }}
                  className="p-3 rounded-xl bg-rose-50/90 border border-rose-200 text-xs text-rose-900 flex items-start justify-between gap-2 leading-relaxed"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    aria-label="ปิดข้อความแจ้งเตือน"
                    title="ปิดข้อความแจ้งเตือน"
                    className="text-rose-500 hover:text-rose-800 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}

              {noticeMsg && (
                <motion.div
                  key="auth-notice"
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: motionDuration, ease: MODAL_EASE }}
                  className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs text-emerald-900 flex items-start justify-between gap-2 leading-relaxed"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{noticeMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNoticeMsg(null)}
                    aria-label="ปิดข้อความแจ้งเตือน"
                    title="ปิดข้อความแจ้งเตือน"
                    className="text-emerald-600 hover:text-emerald-900 shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Shared Studio Google Drive OAuth Card */}
            <div className="ios-glass-card border border-white/90 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-900 truncate">
                    Google Drive ส่วนกลางของสตูดิโอ
                  </span>
                </div>
                {isGoogleDriveConnected ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50/90 text-emerald-800 border border-emerald-200/85 shrink-0">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>
                      {isPersistentRefreshEnabled
                        ? 'ต่ออายุอัตโนมัติ'
                        : 'เชื่อมต่อแล้ว'}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>ยังไม่เชื่อมต่อ</span>
                  </span>
                )}
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                {connectedDriveEmail && (
                  <div className="font-mono text-[11px] text-slate-700 truncate">
                    บัญชีกลาง: {connectedDriveEmail}
                  </div>
                )}
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {isPersistentRefreshEnabled
                    ? 'ระบบต่ออายุสิทธิ์ Drive กลางให้อัตโนมัติสำหรับสมาชิกทุกคนที่ล็อกอินแล้ว'
                    : isServerRefreshConfigured
                    ? 'เซิร์ฟเวอร์รองรับต่ออายุอัตโนมัติแล้ว — Admin กดเชื่อมต่อเพื่อบันทึกสิทธิ์กลาง'
                    : 'ใช้บัญชี Google Drive กลางร่วมกันสำหรับนำเข้าและอัปโหลดไฟล์คลิปของทีม'}
                </p>
              </div>

              {isAdmin ? (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isDriveBusy}
                      onClick={() => void handleGoogleConnect()}
                      className="flex-1 min-w-[180px] h-10 px-3.5 rounded-xl bg-white/90 hover:bg-indigo-50/75 disabled:opacity-60 text-indigo-900 border border-indigo-100/90 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      {isConnectingDrive ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
                      )}
                      <span>
                        {isGoogleDriveConnected
                          ? 'สลับบัญชี / รีเฟรช Drive กลาง'
                          : 'เชื่อมต่อ Google Drive กลาง'}
                      </span>
                    </button>

                    {isGoogleDriveConnected && (
                      <button
                        type="button"
                        disabled={isDriveBusy}
                        onClick={() =>
                          setConfirmDisconnectDrive((prev) => !prev)
                        }
                        aria-label="ถอดการเชื่อมต่อ Google Drive กลาง"
                        title="ถอดการเชื่อมต่อ Google Drive กลาง"
                        className="h-10 px-3 rounded-xl bg-white/90 hover:bg-rose-50 text-rose-700 border border-rose-200/85 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      >
                        <Unplug className="w-3.5 h-3.5 shrink-0" />
                        <span>ถอด Drive</span>
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {confirmDisconnectDrive && isGoogleDriveConnected && (
                      <motion.div
                        key="disconnect-drive-confirm"
                        initial={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: -4 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={
                          shouldReduceMotion
                            ? { opacity: 1 }
                            : { opacity: 0, y: -4 }
                        }
                        transition={{ duration: motionDuration, ease: MODAL_EASE }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl bg-rose-50/80 border border-rose-200/85"
                      >
                        <span className="text-[11px] font-semibold text-rose-900">
                          ยืนยันถอดสิทธิ์ Drive กลางของทั้งทีม?
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                          <button
                            type="button"
                            disabled={isDisconnectingDrive}
                            onClick={() => void handleDisconnectDrive()}
                            className="h-8 px-3 rounded-xl bg-rose-500 hover:bg-rose-600 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {isDisconnectingDrive && (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            )}
                            <span>ยืนยันถอด</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDisconnectingDrive}
                            onClick={() => setConfirmDisconnectDrive(false)}
                            className="h-8 px-2.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-slate-600 text-[11px] font-semibold cursor-pointer"
                          >
                            ยกเลิก
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500">
                    การสลับหรือถอดบัญชี Drive กลางสงวนสิทธิ์เฉพาะ Admin
                  </span>
                  {isPersistentRefreshEnabled && (
                    <button
                      type="button"
                      disabled={isDriveBusy}
                      onClick={() => void handleRefreshDriveOnly()}
                      className="h-8 px-3 rounded-xl bg-white/90 hover:bg-indigo-50 disabled:opacity-60 border border-indigo-100/90 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${isRefreshingDrive ? 'animate-spin' : ''}`}
                      />
                      <span>รีเฟรชสิทธิ์</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Collapsible Personal Password Update */}
            <PersonalPasswordCard
              showPasswordForm={showPasswordForm}
              onToggleForm={() => setShowPasswordForm((prev) => !prev)}
              onSubmitPassword={changeOwnPassword}
              onSuccess={(message) => {
                setShowPasswordForm(false);
                setNoticeMsg(message);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </BaseModal>
  );
};
