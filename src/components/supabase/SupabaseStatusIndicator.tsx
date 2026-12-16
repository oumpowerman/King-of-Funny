import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  RefreshCw,
  WifiOff,
  AlertCircle,
} from 'lucide-react';
import {
  getSupabaseStatusSnapshot,
  subscribeSupabaseStatus,
  SupabaseStatusSnapshot,
  verifySupabaseLiveHealth,
} from '../../services/supabaseStatusMonitor';

interface SupabaseStatusIndicatorProps {
  compact?: boolean;
  variant?: 'navbar' | 'modal';
  onClick?: () => void;
}

export const SupabaseStatusIndicator: React.FC<
  SupabaseStatusIndicatorProps
> = ({ compact = false, variant = 'navbar', onClick }) => {
  const [snapshot, setSnapshot] = useState<SupabaseStatusSnapshot>(
    getSupabaseStatusSnapshot
  );

  useEffect(() => {
    return subscribeSupabaseStatus(setSnapshot);
  }, []);

  const isSyncing = snapshot.status === 'SYNCING';
  const isActive = snapshot.status === 'ACTIVE';
  const isOffline = snapshot.status === 'OFFLINE';

  const statusLabel = isSyncing
    ? 'กำลังซิงก์...'
    : isActive
    ? 'เชื่อมต่อปกติ'
    : isOffline
    ? 'ออฟไลน์'
    : 'ยังไม่ตั้งค่า';

  const pillClasses = isSyncing
    ? 'bg-sky-50 hover:bg-sky-100/70 border-sky-200 text-sky-700'
    : isActive
    ? 'bg-emerald-50/80 hover:bg-emerald-100/70 border-emerald-200/90 text-emerald-700'
    : isOffline
    ? 'bg-rose-50 hover:bg-rose-100/70 border-rose-200 text-rose-700'
    : 'bg-amber-50/80 hover:bg-amber-100/70 border-amber-200 text-amber-700';

  const handleClick = () => {
    if (onClick) {
      onClick();
    } else {
      void verifySupabaseLiveHealth();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`Kontent OS: ${snapshot.detail}`}
      aria-label={`สถานะการเชื่อมต่อ Kontent OS: ${statusLabel}`}
      className={`inline-flex items-center gap-1.5 rounded-xl border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
        compact
          ? 'px-2 py-1.5 text-[11px] font-semibold'
          : variant === 'modal'
          ? 'px-2.5 py-1.5 text-xs font-semibold'
          : 'px-3 py-2 text-xs sm:text-sm font-medium'
      } ${pillClasses}`}
    >
      {isSyncing ? (
        <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-600 shrink-0" />
      ) : isActive ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      ) : isOffline ? (
        <WifiOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
      ) : (
        <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      )}

      {!compact && variant === 'navbar' && (
        <Database className="w-3.5 h-3.5 opacity-70 shrink-0" />
      )}

      <span className="font-semibold">
        {compact
          ? isSyncing
            ? 'ซิงก์...'
            : 'Kontent OS'
          : variant === 'modal'
          ? statusLabel
          : `Kontent OS · ${statusLabel}`}
      </span>
    </button>
  );
};
