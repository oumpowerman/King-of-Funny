import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ChevronDown, ChevronUp, Users, X } from 'lucide-react';
import { FootageFinderSummaryRow } from '../../types/transaction.types';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { formatThaiDateTime } from './transactionDisplayHelpers';

const INITIAL_VISIBLE_FINDERS = 8;

interface FinderSummarySectionProps {
  rows: FootageFinderSummaryRow[];
  isLoading: boolean;
  errorMsg: string | null;
  actorFilter: string;
  onSelectActor: (displayName: string) => void;
  onClearActorFilter: () => void;
  onRetry: () => void;
}

export const FinderSummarySection: React.FC<FinderSummarySectionProps> = ({
  rows,
  isLoading,
  errorMsg,
  actorFilter,
  onSelectActor,
  onClearActorFilter,
  onRetry,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [showAll, setShowAll] = useState(false);

  const selectedIndex = useMemo(
    () =>
      actorFilter === 'ALL'
        ? -1
        : rows.findIndex((r) => r.actorDisplayName === actorFilter),
    [rows, actorFilter]
  );

  const hasOverflow = rows.length > INITIAL_VISIBLE_FINDERS;
  const isExpanded = showAll || selectedIndex >= INITIAL_VISIBLE_FINDERS;
  const visibleRows = isExpanded
    ? rows
    : rows.slice(0, INITIAL_VISIBLE_FINDERS);

  return (
    <section aria-label="ยอดหาฟุตรายคน" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 text-slate-800">
          <Users className="w-4 h-4 text-indigo-600 shrink-0" />
          <h2 className="text-sm font-extrabold text-slate-900">
            สรุปยอดตามชื่อผู้หาฟุต
          </h2>
          <span className="text-xs text-indigo-500/90 font-mono tabular-nums font-semibold">
            {rows.length.toLocaleString()} คน
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {actorFilter !== 'ALL' && (
            <button
              type="button"
              onClick={onClearActorFilter}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-950 cursor-pointer"
            >
              <span>กำลังกรอง: {actorFilter}</span>
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {!isLoading && hasOverflow && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/85 hover:bg-white border border-indigo-100/90 text-[11px] font-bold text-indigo-700 transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <span>ย่อเหลือ {INITIAL_VISIBLE_FINDERS} อันดับแรก</span>
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <span>ดูทั้งหมด ({rows.length.toLocaleString()} คน)</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
            <span className="truncate">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-800 font-bold hover:bg-rose-50 cursor-pointer shrink-0"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-2xl ios-glass-panel border border-white/80 animate-pulse"
            />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="ios-glass-panel border border-white/90 rounded-2xl px-4 py-7 text-center space-y-2">
          <div className="w-10 h-10 mx-auto rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <p className="text-xs font-medium text-slate-500">
            ยังไม่มีประวัติการบันทึกฟุตในช่วงเวลาที่เลือก
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {visibleRows.map((row) => {
            const isSelected = actorFilter === row.actorDisplayName;

            return (
              <motion.button
                key={row.actorDisplayName}
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                onClick={() => onSelectActor(row.actorDisplayName)}
                aria-pressed={isSelected}
                title={`คลิกเพื่อดูรายการของ ${row.actorDisplayName}`}
                className={`ios-glass-card text-left rounded-2xl p-4 border cursor-pointer flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-gradient-to-br from-sky-100/80 via-indigo-50/90 to-pink-100/75 border-indigo-300 ring-2 ring-indigo-200/75'
                    : 'border-white/90 hover:border-indigo-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <StudioMemberAvatar
                      name={row.actorDisplayName}
                      avatarUrl={row.actorAvatarUrl}
                      size="lg"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {row.actorDisplayName}
                      </div>
                      {row.seatEmails.length > 0 && (
                        <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                          {row.seatEmails.join(' · ')}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xl font-extrabold font-mono tabular-nums text-emerald-700 leading-none">
                      {row.createdCount.toLocaleString()}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500 mt-1">
                      บันทึกใหม่
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-indigo-100/75 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-500 font-mono tabular-nums">
                  <span className="truncate">
                    แก้ {row.updatedCount} · ย้ายหมวด {row.tagMoveCount} · ลบ{' '}
                    {row.deletedCount}
                  </span>
                  <span className="text-indigo-400 shrink-0">
                    {formatThaiDateTime(row.lastActivityAt)}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </section>
  );
};
