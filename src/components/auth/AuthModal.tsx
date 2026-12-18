import React, { useState } from 'react';
import {
  Clapperboard,
  Crown,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../firebase/authService';
import { Modal } from '../ui/Modal';

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    currentUser,
    userProfile,
    role,
    quickLoginAsRole,
    signInWithGoogle,
    isGoogleDriveConnected,
    isPersistentRefreshEnabled,
    isServerRefreshConfigured,
    logout,
    isLoading,
  } = useAuth();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
      setIsAuthModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถเชื่อมต่อบัญชี Google OAuth ได้'
      );
    }
  };

  const handleQuickSwitch = async (targetRole: UserRole) => {
    setErrorMsg(null);
    try {
      await quickLoginAsRole(
        targetRole,
        targetRole === 'ADMIN'
          ? 'หัวหน้าโปรดิวเซอร์ (Admin)'
          : 'นักตัดต่อคลิป (Editor)'
      );
      setIsAuthModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'สลับบทบาทผู้ใช้งานไม่สำเร็จ'
      );
    }
  };

  return (
    <Modal
      isOpen={isAuthModalOpen}
      onClose={() => setIsAuthModalOpen(false)}
      title="จัดการบัญชี Google Drive & สิทธิ์ทีมงาน"
      subtitle="เชื่อมต่อผ่าน Google OAuth (Google Identity Services) โดยตรง และสลับบทบาทการทำงานระหว่าง Admin / Editor"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {/* Current User Info Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
              {role === 'ADMIN' ? (
                <Crown className="w-5 h-5 text-amber-400" />
              ) : (
                <Clapperboard className="w-5 h-5 text-sky-400" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                <span className="truncate">
                  {userProfile?.displayName || 'ผู้ใช้งานระบบ'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    role === 'ADMIN'
                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                      : 'bg-sky-100 text-sky-900 border border-sky-300'
                  }`}
                >
                  {role === 'ADMIN' ? (
                    <>
                      <Crown className="w-3 h-3 text-amber-600" />
                      <span>ADMIN (สิทธิ์เต็ม)</span>
                    </>
                  ) : (
                    <>
                      <Clapperboard className="w-3 h-3 text-sky-600" />
                      <span>EDITOR (ผู้ตัดต่อ)</span>
                    </>
                  )}
                </span>
              </div>
              <div className="text-[11px] font-mono text-slate-500 truncate">
                {currentUser?.email ||
                  userProfile?.email ||
                  'admin@studio.local'}
              </div>
            </div>
          </div>

          {(currentUser || isGoogleDriveConnected) && (
            <button
              type="button"
              onClick={() => void logout()}
              className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออก</span>
            </button>
          )}
        </div>

        {/* Primary Action: Direct Google OAuth (GIS + Server Persistent Refresh) */}
        <div className="bg-indigo-50/70 border border-indigo-200/90 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-indigo-950 flex items-center gap-1.5 min-w-0 truncate">
              <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="truncate">เชื่อมต่อ Google Drive</span>
            </span>
            {isGoogleDriveConnected && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                {isPersistentRefreshEnabled && (
                  <RefreshCw className="w-2.5 h-2.5 shrink-0" />
                )}
                <span>
                  {isPersistentRefreshEnabled
                    ? 'ต่ออายุอัตโนมัติ (ถาวร)'
                    : 'เชื่อมต่อแล้ว (1 ชม.)'}
                </span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {isPersistentRefreshEnabled
              ? 'ระบบเก็บ Refresh Token แบบเข้ารหัสไว้บนเซิร์ฟเวอร์และต่ออายุสิทธิ์อัตโนมัติทุกชั่วโมงโดยไม่ต้องล็อกอินซ้ำ'
              : isServerRefreshConfigured
              ? 'เซิร์ฟเวอร์พร้อมรองรับการต่ออายุอัตโนมัติแล้ว — กดเชื่อมต่ออีกครั้งเพื่อบันทึกสิทธิ์แบบถาวร'
              : 'โหมดชั่วคราว 1 ชม. — ตั้งค่า GOOGLE_OAUTH_CLIENT_SECRET บน Vercel (และปรับ OAuth Consent Screen เป็น Production) เพื่อเปิดต่ออายุอัตโนมัติแบบถาวร'}
          </p>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void handleGoogleLogin()}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 border border-slate-300 font-bold text-xs shadow-2xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>
              {isGoogleDriveConnected
                ? 'สลับบัญชี / รีเฟรชสิทธิ์ Google Drive'
                : 'Sign in with Google'}
            </span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {/* 1-Click Role Switch */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>สลับบทบาทการทำงานในระบบ (1-Click)</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleQuickSwitch('ADMIN')}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                role === 'ADMIN'
                  ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-300'
                  : 'bg-white border-slate-200 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-amber-100 border border-amber-300 flex items-center justify-center">
                  <Crown className="w-4 h-4 text-amber-700" />
                </div>
                {role === 'ADMIN' && (
                  <span className="text-[10px] font-bold text-amber-800 bg-amber-200 px-1.5 py-0.5 rounded">
                    กำลังใช้งาน
                  </span>
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  หัวหน้าทีม (Admin)
                </div>
                <div className="text-[10px] text-slate-500">
                  มีสิทธิ์ตั้งค่า Time-Decay, จัดการหมวด และตั้งค่าฐานข้อมูล
                </div>
              </div>
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleQuickSwitch('EDITOR')}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between gap-1.5 cursor-pointer ${
                role === 'EDITOR'
                  ? 'bg-sky-50 border-sky-400 ring-2 ring-sky-300'
                  : 'bg-white border-slate-200 hover:border-sky-400'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="w-7 h-7 rounded-lg bg-sky-100 border border-sky-300 flex items-center justify-center">
                  <Clapperboard className="w-4 h-4 text-sky-700" />
                </div>
                {role === 'EDITOR' && (
                  <span className="text-[10px] font-bold text-sky-800 bg-sky-200 px-1.5 py-0.5 rounded">
                    กำลังใช้งาน
                  </span>
                )}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  ผู้ตัดต่อ (Editor)
                </div>
                <div className="text-[10px] text-slate-500">
                  นำเข้าฟุต, หั่นไลฟ์, จัดคิวคลิป 5 อันดับ และอัปโหลดเข้า Drive
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Legal Policy Links for Google OAuth Transparency */}
        <div className="pt-2 border-t border-slate-200/80 flex items-center justify-center gap-2 text-[11px] text-slate-500">
          <a
            href="/privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-indigo-700 hover:underline font-medium"
          >
            นโยบายความเป็นส่วนตัว (/privacy)
          </a>
          <span aria-hidden="true">·</span>
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-indigo-700 hover:underline font-medium"
          >
            ข้อกำหนดการใช้งาน (/terms)
          </a>
        </div>
      </div>
    </Modal>
  );
};
