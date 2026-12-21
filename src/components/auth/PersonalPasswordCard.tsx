import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from 'lucide-react';

interface PersonalPasswordCardProps {
  showPasswordForm: boolean;
  onToggleForm: () => void;
  onSubmitPassword: (
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onSuccess: (message: string) => void;
}

const CARD_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const PersonalPasswordCard: React.FC<PersonalPasswordCardProps> = ({
  showPasswordForm,
  onToggleForm,
  onSubmitPassword,
  onSuccess,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const motionDuration = shouldReduceMotion ? 0 : 0.16;

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const handleToggleClick = () => {
    setPasswordError(null);
    onToggleForm();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError('รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('รหัสผ่านยืนยันไม่ตรงกัน');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const res = await onSubmitPassword(newPassword);
      if (!res.ok) {
        setPasswordError(res.error || 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
      } else {
        setNewPassword('');
        setConfirmPassword('');
        setShowNewPassword(false);
        setShowConfirmPassword(false);
        setPasswordError(null);
        onSuccess('เปลี่ยนรหัสผ่านบัญชีของคุณเรียบร้อยแล้ว');
      }
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="ios-glass-card border border-white/90 rounded-2xl overflow-hidden">
      <button
        type="button"
        aria-expanded={showPasswordForm}
        onClick={handleToggleClick}
        className="w-full px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 hover:bg-indigo-50/40 cursor-pointer transition-colors"
      >
        <span className="inline-flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>เปลี่ยนรหัสผ่านบัญชีของฉัน</span>
        </span>
        <motion.span
          animate={{ rotate: showPasswordForm ? 180 : 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: CARD_EASE }}
          className="inline-flex text-indigo-400 shrink-0"
        >
          <ChevronDown className="w-4 h-4" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {showPasswordForm && (
          <motion.form
            key="personal-password-form"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: motionDuration, ease: CARD_EASE }}
            onSubmit={(e) => void handleSubmit(e)}
            className="p-4 pt-3 border-t border-indigo-100/75 bg-white/45 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor="auth-new-password"
                  className="block text-[11px] font-bold text-slate-700"
                >
                  รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)
                </label>
                <div className="relative">
                  <input
                    id="auth-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full h-9 pl-3 pr-9 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword ? 'ซ่อนรหัสผ่านใหม่' : 'แสดงรหัสผ่านใหม่'
                    }
                    title={
                      showNewPassword ? 'ซ่อนรหัสผ่านใหม่' : 'แสดงรหัสผ่านใหม่'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-[11px] font-bold text-slate-700"
                >
                  ยืนยันรหัสผ่านใหม่
                </label>
                <div className="relative">
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full h-9 pl-3 pr-9 rounded-xl bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={
                      showConfirmPassword
                        ? 'ซ่อนรหัสผ่านยืนยัน'
                        : 'แสดงรหัสผ่านยืนยัน'
                    }
                    title={
                      showConfirmPassword
                        ? 'ซ่อนรหัสผ่านยืนยัน'
                        : 'แสดงรหัสผ่านยืนยัน'
                    }
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {passwordError && (
                <motion.div
                  key="password-error"
                  initial={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  transition={{ duration: motionDuration, ease: CARD_EASE }}
                  className="p-2.5 rounded-xl bg-rose-50/90 border border-rose-200 text-xs text-rose-900 flex items-center gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>{passwordError}</span>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="h-9 px-4 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isUpdatingPassword && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>บันทึกรหัสผ่านใหม่</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
};
