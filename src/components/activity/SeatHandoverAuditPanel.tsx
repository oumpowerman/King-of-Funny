import React from 'react';
import { ArrowRight, ChevronDown, ChevronUp, UserCheck } from 'lucide-react';
import { SeatHandoverRecord } from '../../types/transaction.types';
import { PaginationBar } from '../ui/PaginationBar';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { formatThaiDateTime } from './transactionDisplayHelpers';

interface SeatHandoverAuditPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  items: SeatHandoverRecord[];
  totalCount: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  isLoading: boolean;
  errorMsg: string | null;
  loadedOnce: boolean;
}

export const SeatHandoverAuditPanel: React.FC<SeatHandoverAuditPanelProps> = ({
  isOpen,
  onToggle,
  items,
  totalCount,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  isLoading,
  errorMsg,
  loadedOnce,
}) => {
  return (
    <section
      aria-label="ประวัติการส่งต่อ Slot บัญชีบริษัท"
      className="ios-glass-panel border border-white/90 rounded-2xl overflow-hidden"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-indigo-50/40 transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-100 via-sky-100 to-indigo-100 border border-white/95 text-indigo-700 shadow-2xs flex items-center justify-center shrink-0">
            <UserCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-slate-900 truncate">
              ประวัติการส่งต่อ Slot บัญชีกลาง (Admin)
            </div>
            {loadedOnce && (
              <div className="text-[11px] text-indigo-500 font-mono tabular-nums font-semibold">
                {totalCount.toLocaleString()} รายการทั้งหมด
              </div>
            )}
          </div>
        </div>

        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-indigo-500 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-indigo-500 shrink-0" />
        )}
      </button>

      {isOpen && (
        <div className="border-t border-indigo-100/75 bg-white/45">
          {errorMsg && (
            <div className="m-4 px-3.5 py-2.5 rounded-xl bg-rose-50/90 border border-rose-200 text-rose-800 text-xs">
              {errorMsg}
            </div>
          )}

          {isLoading ? (
            <div className="p-4 space-y-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-10 rounded-xl bg-indigo-50/60 animate-pulse"
                />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-slate-500">
              ยังไม่มีประวัติการส่งต่อ Slot
            </div>
          ) : (
            <>
              <ul className="divide-y divide-indigo-100/65">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className="px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2 hover:bg-indigo-50/35 transition-colors"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-slate-800">
                        <span className="font-mono text-[11px] text-indigo-600 font-semibold">
                          {item.seatEmail}
                        </span>
                        <span className="text-indigo-200">·</span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                          <StudioMemberAvatar
                            name={item.previousHolderName}
                            avatarUrl={item.previousHolderAvatarUrl}
                            size="xs"
                          />
                          <span>{item.previousHolderName}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                          <StudioMemberAvatar
                            name={item.newHolderName}
                            avatarUrl={item.newHolderAvatarUrl}
                            size="xs"
                          />
                          <span>{item.newHolderName}</span>
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
                        {item.performedByName && (
                          <span>ดำเนินการโดย {item.performedByName}</span>
                        )}
                        {item.note && (
                          <>
                            <span className="text-indigo-200">·</span>
                            <span className="text-slate-600">{item.note}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                      {formatThaiDateTime(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>

              {totalCount > 0 && (
                <div className="px-4 pb-3.5 pt-1 bg-gradient-to-r from-sky-50/35 via-white/70 to-pink-50/35">
                  <PaginationBar
                    currentPage={page}
                    totalItems={totalCount}
                    pageSize={pageSize}
                    onPageChange={onPageChange}
                    onPageSizeChange={onPageSizeChange}
                    pageSizeOptions={[10, 25]}
                    itemLabel="รายการ"
                    compact
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};
