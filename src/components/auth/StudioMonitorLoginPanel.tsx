import React, { useState } from 'react';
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
import { ChannelBrandProfile } from '../../types/channelBrand.types';
import { SeasonalSlot } from '../seasonal/SeasonalSlot';

interface StudioMonitorLoginPanelProps {
  brand: ChannelBrandProfile;
  logoSrc: string;
  canReturnToRoom: boolean;
  onReturnToRoom: () => void;
  onNavigateLegal: (kind: LegalRouteKind) => void;
}

/**
 * Studio Monitor OS login experience displayed when the camera zooms into the 3D monitor.
 * Uses crisp solid dark-slate surfaces (no backdrop-filter over active WebGL) for peak contrast & 60fps.
 */
export const StudioMonitorLoginPanel: React.FC<StudioMonitorLoginPanelProps> = ({
  brand,
  logoSrc,
  canReturnToRoom,
  onReturnToRoom,
  onNavigateLegal,
}) => {
  const {
    authStatus,
    authErrorMessage,
    isPasswordRecoveryMode,
    isLoading,
    loginWithEmail,
    sendPasswordReset,
    changeOwnPassword,
    clearPasswordRecoveryMode,
    recheckStudioSession,
  } = useAuth();

  const [mode, setMode] = useState<'LOGIN' | 'FORGOT'>('LOGIN');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Recovery password state
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');

  // Dev-only unconfigured Supabase connect state
  const [setupUrl, setSetupUrl] = useState('');
  const [setupAnonKey, setSetupAnonKey] = useState('');
  const [sqlCopied, setSqlCopied] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);

  const activeError = localError || authErrorMessage;
  const isTableMissing = authStatus === 'TABLE_MISSING';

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

  return (
    <div className="w-full max-w-[440px] space-y-3.5">
      {/* Monitor Frame Surface (Solid High-Contrast Dark Studio OS) */}
      <div className="rounded-2xl bg-[#101626]/95 border border-amber-400/25 shadow-2xl shadow-black/60 overflow-hidden">
        <SeasonalSlot slot="login-monitor-header" />
        {/* Studio OS Top Window Bar */}
        <div className="px-4 py-2.5 bg-[#0b101d] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400/90 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90 shrink-0" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/90 shrink-0" />
            <span className="ml-1.5 text-xs font-mono text-slate-400 truncate">
              studio-os
            </span>
          </div>

          {canReturnToRoom && (
            <button
              type="button"
              onClick={onReturnToRoom}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              title="กลับไปดูห้องสตูดิโอ 3D (Esc)"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>กลับห้อง 3D</span>
            </button>
          )}
        </div>

        <div className="p-5 sm:p-7 space-y-4 sm:space-y-5">
          {/* Dynamic Channel Brand Header */}
          <div className="flex items-center gap-3.5 pb-4 border-b border-white/10">
            <div className="relative w-12 h-12 rounded-xl bg-white/8 border border-white/15 flex items-center justify-center p-1.5 shrink-0 overflow-visible">
              <div className="w-full h-full overflow-hidden rounded-lg flex items-center justify-center">
                <img
                  src={logoSrc}
                  alt={brand.channelName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain rounded-lg"
                  onError={(e) => {
                    e.currentTarget.src = '/logo.png';
                  }}
                />
              </div>
              <SeasonalSlot slot="login-brand-charm" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-base font-bold text-white tracking-tight truncate">
                {isPasswordRecoveryMode
                  ? 'ตั้งรหัสผ่านใหม่'
                  : authStatus === 'UNCONFIGURED'
                  ? 'เชื่อมต่อฐานข้อมูลสตูดิโอ'
                  : `${brand.channelName} CMS`}
              </h1>
              <div className="flex items-center gap-1.5 text-xs text-slate-300/80 mt-0.5">
                {isPasswordRecoveryMode ? (
                  <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : authStatus === 'UNCONFIGURED' ? (
                  <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate">
                  {isPasswordRecoveryMode
                    ? 'กำหนดรหัสผ่านอย่างน้อย 8 ตัวอักษรเพื่อเข้าใช้งานต่อ'
                    : authStatus === 'UNCONFIGURED'
                    ? 'ตั้งค่า Supabase CMS เพื่อเปิดระบบ Login ทีมงาน'
                    : 'เฉพาะสมาชิกทีมงานที่ได้รับอนุมัติ'}
                </span>
              </div>
            </div>
          </div>

          {/* 1. Password Recovery Flow */}
          {isPasswordRecoveryMode ? (
            <form onSubmit={(e) => void handleSaveRecoveryPassword(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200">
                  รหัสผ่านใหม่
                </label>
                <input
                  type="password"
                  value={recoveryPassword}
                  onChange={(e) => setRecoveryPassword(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-200">
                  ยืนยันรหัสผ่านใหม่
                </label>
                <input
                  type="password"
                  value={recoveryConfirm}
                  onChange={(e) => setRecoveryConfirm(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {localError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span>{localError}</span>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>บันทึกรหัสผ่านใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={clearPasswordRecoveryMode}
                  className="h-11 px-4 rounded-xl bg-white/8 hover:bg-white/14 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  ข้าม
                </button>
              </div>
            </form>
          ) : authStatus === 'UNCONFIGURED' ? (
            /* 2. Dev-Only Unconfigured Supabase CMS Form */
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-400/30 text-xs text-amber-100 flex items-start gap-2 leading-relaxed">
                <Database className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  ยังไม่พบค่า <span className="font-mono font-semibold">VITE_CMS_SUPABASE_URL</span>{' '}
                  และ <span className="font-mono font-semibold">VITE_CMS_SUPABASE_ANON_KEY</span>{' '}
                  กรุณาตั้งค่าใน Vercel ENV หรือกรอกด้านล่างสำหรับโหมดทดสอบ
                </span>
              </div>

              <form onSubmit={handleSaveDevConfig} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-200">
                    Supabase Project URL
                  </label>
                  <input
                    type="url"
                    value={setupUrl}
                    onChange={(e) => setSetupUrl(e.target.value)}
                    placeholder="https://xxxx.supabase.co"
                    required
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-xs font-mono text-white placeholder:text-slate-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-200">
                    Supabase Anon Public Key
                  </label>
                  <input
                    type="password"
                    value={setupAnonKey}
                    onChange={(e) => setSetupAnonKey(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                    required
                    className="w-full h-11 px-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-xs font-mono text-white placeholder:text-slate-500"
                  />
                </div>

                {localError && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                    {localError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                >
                  เชื่อมต่อฐานข้อมูล
                </button>
              </form>
            </div>
          ) : mode === 'LOGIN' ? (
            /* 3. Primary Email / Password Login Form */
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="studio-login-email"
                  className="block text-xs font-semibold text-slate-200"
                >
                  อีเมลทีมงาน
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@studio.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="studio-login-password"
                    className="block text-xs font-semibold text-slate-200"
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
                    className="text-xs font-medium text-amber-300 hover:text-amber-200 hover:underline cursor-pointer"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-base sm:text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    title={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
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
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{activeError}</span>
                </div>
              )}

              {isTableMissing && (
                <div className="p-3.5 rounded-xl bg-amber-500/12 border border-amber-400/30 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-200">
                      ตั้งค่าตาราง Allowlist บน Supabase SQL Editor
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopySql()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-amber-300/30 text-amber-100 text-[11px] font-bold cursor-pointer"
                    >
                      {sqlCopied ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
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
                      className="text-[11px] font-semibold text-amber-200 hover:underline cursor-pointer"
                    >
                      {showSqlPreview ? 'ซ่อนสคริปต์ SQL' : 'ดูสคริปต์ SQL'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void recheckStudioSession()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>ตรวจสอบอีกครั้ง</span>
                    </button>
                  </div>
                  {showSqlPreview && (
                    <pre className="p-2.5 rounded-xl bg-[#090d18] border border-white/10 text-[10px] font-mono text-slate-200 overflow-x-auto max-h-44 whitespace-pre">
                      {STUDIO_AUTH_ALLOWLIST_SQL}
                    </pre>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isLoading}
                className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {(isSubmitting || isLoading) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                <span>เข้าสู่ระบบสตูดิโอ</span>
              </button>
            </form>
          ) : (
            /* 4. Forgot Password Form */
            <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="studio-reset-email"
                  className="block text-xs font-semibold text-slate-200"
                >
                  อีเมลที่ลงทะเบียนไว้ในระบบ
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="studio-reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="name@studio.com"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0b101d] border border-white/15 focus:border-amber-400 focus:outline-none text-base sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>

              {localError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{localError}</span>
                </div>
              )}

              {infoNotice && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 leading-relaxed">
                  {infoNotice}
                </div>
              )}

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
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
                  className="w-full h-10 rounded-xl bg-white/8 hover:bg-white/14 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>กลับไปหน้าเข้าสู่ระบบ</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Quiet Legal Footer */}
      <div className="flex items-center justify-center gap-2 text-xs text-slate-300/80">
        <button
          type="button"
          onClick={() => onNavigateLegal('privacy')}
          className="hover:text-white hover:underline cursor-pointer"
        >
          นโยบายความเป็นส่วนตัว
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => onNavigateLegal('terms')}
          className="hover:text-white hover:underline cursor-pointer"
        >
          ข้อกำหนดการใช้งาน
        </button>
      </div>
    </div>
  );
};
