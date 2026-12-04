import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Key, Lock, ShieldCheck } from 'lucide-react';
import { AppAuthUser } from '../../../firebase/authService';

interface DriveWorkspaceAuthBannerProps {
  currentUser: AppAuthUser | null;
  isGoogleDriveConnected: boolean;
  onSignInWithGoogle: () => void;
  apiKey: string;
  onSaveApiKey: (val: string) => void;
  isApiKeyExpanded: boolean;
  onToggleApiKeyExpanded: () => void;
}

export const DriveWorkspaceAuthBanner: React.FC<DriveWorkspaceAuthBannerProps> = ({
  currentUser,
  isGoogleDriveConnected,
  onSignInWithGoogle,
  apiKey,
  onSaveApiKey,
  isApiKeyExpanded,
  onToggleApiKeyExpanded,
}) => {
  return (
    <>
      {/* 1. Google Workspace Connection Card */}
      <div className="bg-slate-50/90 border border-slate-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
              isGoogleDriveConnected
                ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            {isGoogleDriveConnected ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            ) : (
              <Lock className="w-5 h-5 text-slate-400" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-900 truncate">
                {isGoogleDriveConnected
                  ? `เชื่อมต่อบัญชี Google: ${currentUser?.displayName || currentUser?.email}`
                  : 'การเชื่อมต่อ Google Workspace / Drive API'}
              </span>
              <span
                className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold ${
                  isGoogleDriveConnected
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {isGoogleDriveConnected ? 'OAuth พร้อมใช้งาน' : 'ต้องยืนยันสิทธิ์'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5 truncate">
              {isGoogleDriveConnected
                ? 'พร้อมสแกนโฟลเดอร์ส่วนตัวของทีม และ Shared Drives ได้อย่างปลอดภัย'
                : 'เข้าสู่ระบบด้วย Google เพื่อให้แอปสามารถเข้าถึงและจัดระเบียบไฟล์ตามที่ได้รับอนุญาต'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          {isGoogleDriveConnected ? (
            <button
              type="button"
              onClick={onSignInWithGoogle}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              สลับบัญชี Google
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInWithGoogle}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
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
              <span>Sign in with Google</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleApiKeyExpanded}
            className="p-2 text-slate-500 hover:text-slate-800 bg-white border border-slate-200 rounded-xl transition-colors cursor-pointer"
            title="ตั้งค่า Google Drive API Key สำรอง"
          >
            <Key className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Collapsible API Key setting */}
      <AnimatePresence>
        {isApiKeyExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2 overflow-hidden text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-indigo-600" />
                <span>Google Drive API Key สำรอง (สำหรับโฟลเดอร์สาธารณะโดยไม่ต้องล็อกอิน)</span>
              </span>
              {apiKey && (
                <span className="text-[10px] text-emerald-700 font-mono font-bold">
                  บันทึกไว้แล้ว
                </span>
              )}
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => onSaveApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
