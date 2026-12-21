import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  saveCmsSupabaseDbConfig,
  STUDIO_AUTH_ALLOWLIST_SQL,
} from '../../firebase/cmsSupabaseConfig';
import { LegalRouteKind } from '../../constants/legalDocuments';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import { fetchPublicChannelBrand } from '../../services/publicChannelBrandService';

interface StudioAuthGateProps {
  children: React.ReactNode;
  onNavigateLegal: (kind: LegalRouteKind) => void;
}

export const StudioAuthGate: React.FC<StudioAuthGateProps> = ({
  children,
  onNavigateLegal,
}) => {
  const {
    authStatus,
    authErrorMessage,
    isPasswordRecoveryMode,
    isAuthenticated,
    isLoading,
    loginWithEmail,
    sendPasswordReset,
    changeOwnPassword,
    clearPasswordRecoveryMode,
    recheckStudioSession,
  } = useAuth();
  const { brand, logoSrc } = useChannelBrand();

  useEffect(() => {
    void fetchPublicChannelBrand();
  }, [authStatus]);

  const [mode, setMode] = useState<'LOGIN' | 'FORGOT'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Recovery password update form
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');

  // Dev-only unconfigured Supabase connect form
  const [setupUrl, setSetupUrl] = useState('');
  const [setupAnonKey, setSetupAnonKey] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);

  // Password recovery overlay takes precedence even if authenticated via recovery token
  if (isPasswordRecoveryMode) {
    const handleSaveRecoveryPassword = async (e: React.FormEvent) => {
      e.preventDefault();
      setLocalError(null);
      if (recoveryPassword.length < 8) {
        setLocalError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
        return;
      }
      if (recoveryPassword !== recoveryConfirm) {
        setLocalError('รหัสผ่านยืนยันไม่ตรงกัน');
        return;
      }
      setIsSubmitting(true);
      try {
        const res = await changeOwnPassword(recoveryPassword);
        if (!res.ok) {
          setLocalError(res.error || 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
        } else {
          setRecoveryPassword('');
          setRecoveryConfirm('');
        }
      } finally {
        setIsSubmitting(false);
      }
    };

    return (
      <div className="min-h-dvh w-full bg-[#FAF8F5] text-stone-800 flex flex-col items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-md bg-[#FFFDF9] border border-stone-200/90 rounded-2xl p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-700 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-stone-900 truncate">
                ตั้งรหัสผ่านใหม่
              </h1>
              <p className="text-xs text-stone-500">
                กำหนดรหัสผ่านอย่างน้อย 8 ตัวอักษรเพื่อเข้าใช้งานต่อ
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleSaveRecoveryPassword(e)} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                รหัสผ่านใหม่
              </label>
              <input
                type="password"
                value={recoveryPassword}
                onChange={(e) => setRecoveryPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-500 focus:outline-none text-sm text-stone-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                ยืนยันรหัสผ่านใหม่
              </label>
              <input
                type="password"
                value={recoveryConfirm}
                onChange={(e) => setRecoveryConfirm(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-500 focus:outline-none text-sm text-stone-900"
              />
            </div>

            {localError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{localError}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>บันทึกรหัสผ่านใหม่</span>
              </button>
              <button
                type="button"
                onClick={clearPasswordRecoveryMode}
                className="h-11 px-4 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                ข้าม
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    );
  }

  // Authenticated & Allowlisted -> Render CMS Workspace
  if (isAuthenticated) {
    return <>{children}</>;
  }

  // Initial Session Verification
  if (authStatus === 'LOADING') {
    return (
      <div className="min-h-dvh w-full bg-[#FAF8F5] text-stone-700 flex items-center justify-center p-4">
        <div className="inline-flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#FFFDF9] border border-stone-200/90 text-xs font-semibold text-stone-700">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-700 shrink-0" />
          <span>กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...</span>
        </div>
      </div>
    );
  }

  // Unconfigured Supabase CMS (typically fresh Dev Preview before .env is set)
  if (authStatus === 'UNCONFIGURED') {
    const handleSaveDevConfig = (e: React.FormEvent) => {
      e.preventDefault();
      setLocalError(null);
      const cleanUrl = setupUrl.trim().replace(/\/+$/, '');
      const cleanKey = setupAnonKey.trim();
      if (!/^https?:\/\/.+/i.test(cleanUrl) || cleanKey.length < 20) {
        setLocalError('กรุณากรอก Supabase Project URL และ Anon Key ให้ถูกต้อง');
        return;
      }
      saveCmsSupabaseDbConfig(
        { url: cleanUrl, anonKey: cleanKey, enabled: true },
        false
      );
      void recheckStudioSession();
    };

    return (
      <div className="min-h-dvh w-full bg-[#FAF8F5] text-stone-800 flex flex-col items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-md bg-[#FFFDF9] border border-stone-200/90 rounded-2xl p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-stone-200/80">
            <img
              src={logoSrc}
              alt={brand.channelName}
              className="w-10 h-10 object-contain rounded-xl shrink-0"
              onError={(e) => {
                e.currentTarget.src = '/logo.png';
              }}
            />
            <div className="min-w-0">
              <h1 className="text-base font-bold text-stone-900 truncate">
                เชื่อมต่อฐานข้อมูลสตูดิโอ
              </h1>
              <p className="text-xs text-stone-500 truncate">
                ตั้งค่า Supabase CMS เพื่อเปิดระบบ Login ทีมงาน
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex items-start gap-2 leading-relaxed">
            <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              ยังไม่พบค่า <span className="font-mono font-semibold">VITE_CMS_SUPABASE_URL</span>{' '}
              และ <span className="font-mono font-semibold">VITE_CMS_SUPABASE_ANON_KEY</span>{' '}
              กรุณาตั้งค่าใน Vercel ENV หรือกรอกด้านล่างสำหรับโหมดทดสอบ
            </span>
          </div>

          <form onSubmit={handleSaveDevConfig} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={setupUrl}
                onChange={(e) => setSetupUrl(e.target.value)}
                placeholder="https://xxxx.supabase.co"
                required
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-500 focus:outline-none text-xs font-mono text-stone-900"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                Supabase Anon Public Key
              </label>
              <input
                type="password"
                value={setupAnonKey}
                onChange={(e) => setSetupAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                required
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-500 focus:outline-none text-xs font-mono text-stone-900"
              />
            </div>

            {localError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {localError}
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer"
            >
              เชื่อมต่อฐานข้อมูล
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoNotice(null);
    setIsSubmitting(true);
    try {
      const res = await loginWithEmail(email, password);
      if (!res.ok && res.error) {
        setLocalError(res.error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoNotice(null);
    setIsSubmitting(true);
    try {
      const res = await sendPasswordReset(email);
      if (res.ok) {
        setInfoNotice(
          'ส่งลิงก์ตั้งรหัสผ่านใหม่ไปยังอีเมลของคุณแล้ว (หากอีเมลนี้อยู่ในระบบ)'
        );
      } else {
        setLocalError(res.error || 'ไม่สามารถส่งอีเมลรีเซ็ตรหัสผ่านได้');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(STUDIO_AUTH_ALLOWLIST_SQL);
      setSqlCopied(true);
      window.setTimeout(() => setSqlCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const activeError = localError || authErrorMessage;
  const isTableMissing = authStatus === 'TABLE_MISSING';

  return (
    <div className="min-h-dvh w-full bg-[#FAF8F5] text-stone-800 flex flex-col items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px] space-y-4"
      >
        <div className="bg-[#FFFDF9] border border-stone-200/90 rounded-2xl p-6 sm:p-7 space-y-5">
          {/* Studio Brand Header */}
          <div className="flex items-center gap-3 pb-4 border-b border-stone-200/75">
            <div className="w-11 h-11 rounded-xl bg-stone-100/90 border border-stone-200/80 flex items-center justify-center p-1.5 shrink-0 overflow-hidden">
              <img
                src={logoSrc}
                alt={brand.channelName}
                className="w-full h-full object-contain rounded-lg"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-stone-900 tracking-tight truncate">
                {brand.channelName} CMS
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-stone-500 mt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate">เฉพาะสมาชิกทีมงานที่ได้รับอนุมัติ</span>
              </div>
            </div>
          </div>

          {mode === 'LOGIN' ? (
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="studio-login-email"
                  className="block text-xs font-semibold text-stone-700"
                >
                  อีเมลทีมงาน
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@studio.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm text-stone-900 placeholder:text-stone-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="studio-login-password"
                    className="block text-xs font-semibold text-stone-700"
                  >
                    รหัสผ่าน
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('FORGOT');
                      setLocalError(null);
                      setInfoNotice(null);
                    }}
                    className="text-xs font-medium text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm text-stone-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {activeError && (
                <div className="p-3 rounded-xl bg-rose-50/90 border border-rose-200/90 text-xs text-rose-900 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{activeError}</span>
                </div>
              )}

              {isTableMissing && (
                <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/90 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-950">
                      ตั้งค่าตาราง Allowlist บน Supabase SQL Editor
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySql()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100/70 border border-amber-300/80 text-amber-900 text-[11px] font-bold cursor-pointer"
                    >
                      {sqlCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-700" />
                          <span>คัดลอกแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>คัดลอก SQL</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSqlPreview((prev) => !prev)}
                      className="text-[11px] font-semibold text-amber-900 hover:underline cursor-pointer"
                    >
                      {showSqlPreview ? 'ซ่อนสคริปต์ SQL' : 'ดูสคริปต์ SQL'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void recheckStudioSession()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>ตรวจสอบอีกครั้ง</span>
                    </button>
                  </div>
                  {showSqlPreview && (
                    <pre className="p-2.5 rounded-xl bg-stone-100/90 border border-stone-200 text-[10px] font-mono text-stone-800 overflow-x-auto max-h-44 whitespace-pre">
                      {STUDIO_AUTH_ALLOWLIST_SQL}
                    </pre>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isLoading}
                className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {(isSubmitting || isLoading) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>เข้าสู่ระบบสตูดิโอ</span>
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="studio-reset-email"
                  className="block text-xs font-semibold text-stone-700"
                >
                  อีเมลที่ลงทะเบียนไว้ในระบบ
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@studio.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-sm text-stone-900 placeholder:text-stone-400"
                  />
                </div>
              </div>

              {localError && (
                <div className="p-3 rounded-xl bg-rose-50/90 border border-rose-200/90 text-xs text-rose-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{localError}</span>
                </div>
              )}

              {infoNotice && (
                <div className="p-3 rounded-xl bg-emerald-50/90 border border-emerald-200/90 text-xs text-emerald-900 leading-relaxed">
                  {infoNotice}
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>ส่งลิงก์ตั้งรหัสผ่านใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('LOGIN');
                    setLocalError(null);
                    setInfoNotice(null);
                  }}
                  className="w-full h-10 rounded-xl bg-stone-100/80 hover:bg-stone-200/70 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>กลับไปหน้าเข้าสู่ระบบ</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Public Legal Footer */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-stone-500">
          <button
            type="button"
            onClick={() => onNavigateLegal('privacy')}
            className="hover:text-stone-800 hover:underline cursor-pointer"
          >
            นโยบายความเป็นส่วนตัว
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onNavigateLegal('terms')}
            className="hover:text-stone-800 hover:underline cursor-pointer"
          >
            ข้อกำหนดการใช้งาน
          </button>
        </div>
      </motion.div>
    </div>
  );
};
