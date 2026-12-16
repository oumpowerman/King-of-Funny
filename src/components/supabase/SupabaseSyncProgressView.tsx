import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { SupabaseSyncProgress } from '../../types/supabaseSync.types';

interface SupabaseSyncProgressViewProps {
  progress: SupabaseSyncProgress;
}

export const SupabaseSyncProgressView: React.FC<
  SupabaseSyncProgressViewProps
> = ({ progress }) => {
  const shouldReduceMotion = useReducedMotion();
  const clampedFraction = Math.min(1, Math.max(0, progress.percent / 100));

  return (
    <div className="p-8 max-w-md w-full mx-auto text-center space-y-5">
      <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-50 via-indigo-50 to-pink-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600">
        <RefreshCw className="w-7 h-7 animate-spin" />
      </div>

      <div className="space-y-1">
        <h3 className="text-base font-bold text-slate-800">
          {progress.phaseLabel}
        </h3>
        {progress.currentTitle && (
          <p className="text-xs text-slate-500 truncate max-w-sm mx-auto">
            {progress.currentTitle}
          </p>
        )}
      </div>

      {/* GPU-Composited Pastel Progress Bar */}
      <div className="space-y-2">
        <div className="w-full bg-indigo-100/70 h-2.5 rounded-full overflow-hidden">
          <motion.div
            initial={false}
            animate={{ scaleX: clampedFraction }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.25, ease: 'easeOut' }
            }
            className="w-full h-full origin-left bg-gradient-to-r from-indigo-500 via-sky-500 to-pink-400 rounded-full"
          />
        </div>
        <div className="flex justify-between text-xs font-mono tabular-nums text-slate-500">
          <span className="font-semibold text-indigo-700">
            {progress.percent}%
          </span>
          <span>
            {progress.completedItems.toLocaleString()} /{' '}
            {progress.totalItems.toLocaleString()} รายการ
          </span>
        </div>
      </div>
    </div>
  );
};
