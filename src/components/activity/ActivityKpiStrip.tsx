import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FootageTransactionAction } from '../../types/transaction.types';
import { TRANSACTION_ACTION_META } from './transactionDisplayHelpers';

const ACTIVITY_KPI_ORDER: FootageTransactionAction[] = [
  'CREATE',
  'UPDATE',
  'TAG_MOVE',
  'DELETE',
];

interface ActivityKpiStripProps {
  totals: Record<FootageTransactionAction, number>;
  selectedAction: FootageTransactionAction | 'ALL';
  isLoading: boolean;
  onToggleAction: (action: FootageTransactionAction) => void;
}

export const ActivityKpiStrip: React.FC<ActivityKpiStripProps> = ({
  totals,
  selectedAction,
  isLoading,
  onToggleAction,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <section
      aria-label="สรุปยอดรวม 4 กิจกรรม"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3"
    >
      {ACTIVITY_KPI_ORDER.map((actionKey) => {
        const meta = TRANSACTION_ACTION_META[actionKey];
        const ActionIcon = meta.icon;
        const isSelected = selectedAction === actionKey;
        const count = totals[actionKey];

        return (
          <motion.button
            key={actionKey}
            type="button"
            whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
            onClick={() => onToggleAction(actionKey)}
            aria-pressed={isSelected}
            title={`คลิกเพื่อกรองเฉพาะรายการ "${meta.label}"`}
            className={`ios-glass-card text-left rounded-2xl p-3.5 sm:p-4 border cursor-pointer flex items-center justify-between gap-3 ${
              isSelected ? meta.kpiActiveClass : meta.kpiCardClass
            }`}
          >
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-600 truncate">
                {meta.label}
              </div>
              {isLoading ? (
                <div className="h-7 w-16 mt-1.5 rounded-lg bg-indigo-100/60 animate-pulse" />
              ) : (
                <div
                  className={`text-2xl font-extrabold font-mono tabular-nums leading-tight mt-1 ${meta.kpiCountClass}`}
                >
                  {count.toLocaleString()}
                </div>
              )}
            </div>

            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 shadow-2xs ${meta.kpiIconBoxClass}`}
            >
              <ActionIcon className="w-5 h-5" />
            </div>
          </motion.button>
        );
      })}
    </section>
  );
};
