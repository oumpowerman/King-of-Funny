import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  History,
  RefreshCw,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import { isCmsSupabaseConfigured } from '../../../firebase/cmsSupabaseConfig';
import { ComputedFootage } from '../../../types/footage.types';
import { FootageTransactionRecord } from '../../../types/transaction.types';
import {
  fetchTransactionsForFootagePage,
  invalidateFootageTransactionCaches,
} from '../../../services/footageTransactionService';
import { CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL } from '../../../firebase/cmsSupabaseTransactionsSql';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { PaginationBar } from '../../ui/PaginationBar';
import { StudioMemberAvatar } from '../../ui/StudioMemberAvatar';
import {
  formatSourceFlowLabel,
  formatThaiDateTime,
  TRANSACTION_ACTION_META,
} from '../../activity/transactionDisplayHelpers';
import { AdminCreatorReassignModal } from './AdminCreatorReassignModal';

interface TraceabilityTransactionTabProps {
  footage: ComputedFootage;
}

export const TraceabilityTransactionTab: React.FC<
  TraceabilityTransactionTabProps
> = ({ footage }) => {
  const { role } = useAuth();
  const { applyFootageCreatorOverride } = useCMS();
  const canReassignCreator = role === 'ADMIN' && isCmsSupabaseConfigured();

  const [items, setItems] = useState<FootageTransactionRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isLoading, setIsLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [isReassignModalOpen, setIsReassignModalOpen] = useState(false);

  // Reset to page 1 whenever switching to a different footage item
  useEffect(() => {
    setPage(1);
  }, [footage.id]);

  const loadHistory = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) {
        invalidateFootageTransactionCaches();
      }
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchTransactionsForFootagePage(
          footage.id,
          page,
          pageSize,
          { forceRefresh }
        );
        setTableMissing(res.tableMissing);
        setItems(res.items);
        setTotalCount(res.totalCount);
        if (res.error) setErrorMsg(res.error);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติรายการได้'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [footage.id, page, pageSize]
  );

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setErrorMsg(null);

    fetchTransactionsForFootagePage(footage.id, page, pageSize)
      .then((res) => {
        if (!active) return;
        setTableMissing(res.tableMissing);
        setItems(res.items);
        setTotalCount(res.totalCount);
        if (res.error) setErrorMsg(res.error);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติรายการได้'
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [footage.id, page, pageSize]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="h-full min-h-full flex flex-col gap-3">
      {/* Pinned Pastel Glass Creator & Last Editor Metadata Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-50/85 via-indigo-50/65 to-pink-50/80 border border-indigo-100/85 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600 min-w-0">
          {footage.createdByName && (
            <StudioMemberAvatar
              name={footage.createdByName}
              avatarUrl={footage.createdByAvatarUrl}
              size="sm"
            />
          )}
          <span>
            ผู้หาฟุตถาวร:{' '}
            <strong className="text-indigo-950">
              {footage.createdByName || 'ยังไม่ระบุ (ฟุตเดิมก่อนเปิดระบบ)'}
            </strong>
          </span>
          {footage.createdByEmail && (
            <span className="font-mono text-[11px] text-slate-500">
              ({footage.createdByEmail})
            </span>
          )}
          {footage.updatedByName && (
            <>
              <span aria-hidden="true" className="text-indigo-200">
                ·
              </span>
              <span className="text-slate-600">
                แก้ล่าสุดโดย{' '}
                <strong className="text-slate-800">{footage.updatedByName}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canReassignCreator && (
            <button
              type="button"
              onClick={() => setIsReassignModalOpen(true)}
              aria-label="แก้ชื่อผู้หาฟุตถาวร"
              title="แก้ชื่อผู้หาฟุตถาวร (Admin)"
              className="h-7 px-2.5 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-200/90 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
            >
              <UserCog className="w-3 h-3" />
              <span>แก้ผู้หา</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadHistory(true)}
            disabled={isLoading}
            aria-label="รีเฟรชประวัติรายการ"
            title="รีเฟรชประวัติรายการ"
            className="h-7 px-2.5 rounded-xl bg-white/85 hover:bg-white border border-indigo-100/90 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* Studio Fixed-Height Frosted Glass Timeline Card */}
      <div className="flex-1 min-h-[280px] flex flex-col ios-glass-panel border border-white/90 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="flex-1 p-3.5 space-y-2.5 overflow-hidden">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 rounded-xl bg-indigo-50/55 border border-white/90 animate-pulse"
              />
            ))}
          </div>
        ) : tableMissing ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5 bg-gradient-to-br from-sky-50/45 via-indigo-50/35 to-pink-50/40">
            <div className="w-10 h-10 rounded-2xl bg-white/90 border border-indigo-100 text-indigo-600 flex items-center justify-center shadow-2xs">
              <History className="w-4 h-4" />
            </div>
            <p className="text-xs font-bold text-indigo-950">
              ยังไม่พบตาราง cms_footage_transactions บน Supabase
            </p>
            <p className="text-[11px] text-slate-600 max-w-md">
              คัดลอกสคริปต์ SQL ไปวางรันใน Supabase SQL Editor เพื่อเริ่มเก็บประวัติ Transaction ของฟุตเทจนี้
            </p>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="h-8 px-3.5 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>คัดลอก SQL แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกสคริปต์ SQL</span>
                </>
              )}
            </button>
          </div>
        ) : errorMsg ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2.5 bg-rose-50/45">
            <AlertTriangle className="w-6 h-6 text-rose-500" />
            <p className="text-xs text-rose-900 max-w-md">{errorMsg}</p>
            <button
              type="button"
              onClick={() => void loadHistory(true)}
              className="h-8 px-3 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ลองใหม่</span>
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs">
              <History className="w-5 h-5" />
            </div>
            <p className="text-xs font-extrabold text-slate-700">
              ยังไม่มีบันทึก Transaction สำหรับคลิป {footage.id}
            </p>
            <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed">
              ทุกการแก้ไข ย้ายหมวดหมู่ หรือบันทึกใหม่ต่อจากนี้จะถูกบันทึกไว้ที่นี่พร้อมรูปและชื่อผู้ทำรายการ
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin divide-y divide-indigo-100/65">
            {items.map((tx) => {
              const meta = TRANSACTION_ACTION_META[tx.actionType];
              const ActionIcon = meta.icon;
              const flowLabel = formatSourceFlowLabel(tx.sourceFlow);

              return (
                <div
                  key={tx.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-indigo-50/35 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-xl border text-[11px] font-bold shrink-0 ${meta.badgeClass}`}
                    >
                      <ActionIcon className={`w-3 h-3 shrink-0 ${meta.iconClass}`} />
                      <span>{meta.shortLabel}</span>
                    </span>

                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-slate-800 break-words">
                        {tx.summary || meta.label}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                        <StudioMemberAvatar
                          name={tx.actorDisplayName}
                          avatarUrl={tx.actorAvatarUrl}
                          size="xs"
                        />
                        <span className="font-bold text-slate-700">
                          {tx.actorDisplayName}
                        </span>
                        {tx.actorEmail && (
                          <>
                            <span aria-hidden="true" className="text-indigo-200">
                              ·
                            </span>
                            <span className="font-mono">{tx.actorEmail}</span>
                          </>
                        )}
                        {flowLabel && (
                          <>
                            <span aria-hidden="true" className="text-indigo-200">
                              ·
                            </span>
                            <span className="text-indigo-500">{flowLabel}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0 self-end sm:self-center">
                    {formatThaiDateTime(tx.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Server Pagination + Quiet Pinned Studio Ledger Summary Footer */}
        {totalCount > 0 ? (
          <div className="shrink-0 px-3.5 pb-2.5 bg-gradient-to-r from-sky-50/55 via-white/80 to-pink-50/50">
            <PaginationBar
              currentPage={page}
              totalItems={totalCount}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              pageSizeOptions={[15, 30, 50]}
              itemLabel="รายการ"
              compact
            />
          </div>
        ) : (
          <div className="shrink-0 px-3.5 py-2 border-t border-indigo-100/75 bg-gradient-to-r from-sky-50/55 via-white/80 to-pink-50/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-mono tabular-nums">
              {footage.id} · เพิ่มเมื่อ {formatThaiDate(footage.createdAt)} · 0 รายการ
            </span>
            <span className="text-indigo-500/90 font-semibold">
              บันทึกประวัติแบบถาวร (Append-Only)
            </span>
          </div>
        )}
      </div>

      {canReassignCreator && (
        <AdminCreatorReassignModal
          isOpen={isReassignModalOpen}
          onClose={() => setIsReassignModalOpen(false)}
          footage={footage}
          onReassigned={(result) => {
            applyFootageCreatorOverride(result.footageId, {
              version: result.version,
              updatedAt: result.updatedAt,
              updatedByName: result.updatedByName,
              updatedByEmail: result.updatedByEmail,
              createdByUserId: result.createdByUserId,
              createdByName: result.createdByName,
              createdByEmail: result.createdByEmail,
              createdByAvatarUrl: result.createdByAvatarUrl,
            });
            setPage(1);
            void loadHistory(true);
          }}
        />
      )}
    </div>
  );
};
