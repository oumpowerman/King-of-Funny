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
    <div className="space-y-2">
      {/* Step 1: Slim Connection Strip */}
      <div className="ios-glass-card border border-indigo-100/90 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              isGoogleDriveConnected
                ? 'bg-emerald-50/90 text-emerald-600 border-emerald-200/80'
                : 'bg-indigo-50/80 text-indigo-500 border-indigo-200/70'
            }`}
          >
            {isGoogleDriveConnected ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            ) : (
              <Lock className="w-4 h-4 text-indigo-500" />
            )}
          </div>

          <div className="min-w-0 flex items-center gap-1.5 text-xs">
            <span className="font-bold text-slate-900 truncate">
              {isGoogleDriveConnected
                ? currentUser?.displayName || currentUser?.email || 'บัญชี Google'
                : 'เชื่อมต่อ Google Drive'}
            </span>
            <span className="text-slate-300 shrink-0 hidden sm:inline">·</span>
            <span
              className={`text-xs truncate hidden sm:inline ${
                isGoogleDriveConnected ? 'text-emerald-700 font-semibold' : 'text-slate-500'
              }`}
            >
              {isGoogleDriveConnected ? 'พร้อมสแกน' : 'ยืนยันสิทธิ์เพื่อเข้าถึงโฟลเดอร์'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isGoogleDriveConnected ? (
            <button
              type="button"
              onClick={onSignInWithGoogle}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-700 bg-white/85 border border-indigo-100/90 rounded-xl hover:bg-indigo-50/70 transition-colors cursor-pointer"
            >
              สลับบัญชี
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInWithGoogle}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white/95 hover:bg-indigo-50/70 border border-indigo-200/90 rounded-xl shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
            aria-label="ตั้งค่า Google Drive API Key สำรอง"
            title="ตั้งค่า API Key สำรอง (สำหรับโฟลเดอร์สาธารณะ)"
            className={`w-8 h-8 flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              isApiKeyExpanded || apiKey
                ? 'bg-indigo-50/90 text-indigo-600 border-indigo-200/90'
                : 'bg-white/85 text-slate-500 hover:text-indigo-600 border-indigo-100/90'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible API Key Input */}
      <AnimatePresence>
        {isApiKeyExpanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Key className="w-3.5 h-3.5 text-indigo-600" />
                  <span>API Key สำรอง (โฟลเดอร์สาธารณะ)</span>
                </span>
                {apiKey && (
                  <span className="text-xs text-emerald-700 font-mono font-bold">
                    บันทึกแล้ว
                  </span>
                )}
              </div>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => onSaveApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full px-3 py-1.5 bg-white/90 border border-indigo-200/80 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
