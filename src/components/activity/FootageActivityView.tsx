import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  Copy,
  Database,
  ExternalLink,
  History,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { useAuth } from '../../context/AuthContext';
import { CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL } from '../../firebase/cmsSupabaseTransactionsSql';
import {
  fetchFootageFinderSummary,
  fetchFootageTransactionsPage,
  fetchSeatHandoverPage,
  resetFootageTransactionsAvailability,
} from '../../services/footageTransactionService';
import {
  FootageFinderSummaryRow,
  FootageTransactionAction,
  FootageTransactionRecord,
  SeatHandoverRecord,
} from '../../types/transaction.types';
import { PaginationBar } from '../ui/PaginationBar';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { ActivityKpiStrip } from './ActivityKpiStrip';
import { FinderSummarySection } from './FinderSummarySection';
import { SeatHandoverAuditPanel } from './SeatHandoverAuditPanel';
import { TransactionArchiveModal } from './TransactionArchiveModal';
import {
  formatSourceFlowLabel,
  formatThaiDateTime,
  TRANSACTION_ACTION_META,
} from './transactionDisplayHelpers';

type DateRangeKey = 'TODAY' | '7D' | '30D' | '90D' | 'ALL';

const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: 'TODAY', label: 'วันนี้' },
  { key: '7D', label: '7 วัน' },
  { key: '30D', label: '30 วัน' },
  { key: '90D', label: '90 วัน' },
  { key: 'ALL', label: 'ทั้งหมด' },
];

const ACTION_FILTER_OPTIONS: {
  value: FootageTransactionAction | 'ALL';
  label: string;
}[] = [
  { value: 'ALL', label: 'ทุกกิจกรรม' },
  { value: 'CREATE', label: TRANSACTION_ACTION_META.CREATE.label },
  { value: 'UPDATE', label: TRANSACTION_ACTION_META.UPDATE.label },
  { value: 'TAG_MOVE', label: TRANSACTION_ACTION_META.TAG_MOVE.label },
  { value: 'DELETE', label: TRANSACTION_ACTION_META.DELETE.label },
];

function computeSinceIso(range: DateRangeKey): string | null {
  if (range === 'ALL') return null;
  const now = new Date();
  if (range === 'TODAY') {
    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );
    return startOfDay.toISOString();
  }
  const days = range === '7D' ? 7 : range === '30D' ? 30 : 90;
  // Floor to minute boundary so repeated mounts within the cache TTL hit cleanly
  const flooredNowMs = Math.floor(now.getTime() / 60_000) * 60_000;
  return new Date(flooredNowMs - days * 86_400_000).toISOString();
}

export const FootageActivityView: React.FC = () => {
  const { computedFootageMap, setTraceabilityFootageId } = useCMS();
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);

  const [dateRange, setDateRange] = useState<DateRangeKey>('30D');
  const [actionFilter, setActionFilter] = useState<
    FootageTransactionAction | 'ALL'
  >('ALL');
  const [actorFilter, setActorFilter] = useState<string>('ALL');
  const [searchDraft, setSearchDraft] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [refreshNonce, setRefreshNonce] = useState(0);

  // Finder summary state
  const [summaryRows, setSummaryRows] = useState<FootageFinderSummaryRow[]>([]);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  // Transaction ledger state
  const [transactions, setTransactions] = useState<FootageTransactionRecord[]>(
    []
  );
  const [totalCount, setTotalCount] = useState(0);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [tableMissing, setTableMissing] = useState(false);

  // SQL Copy feedback
  const [copiedSql, setCopiedSql] = useState(false);

  // Admin seat handover audit state (server-side paginated)
  const [handoverOpen, setHandoverOpen] = useState(false);
  const [handovers, setHandovers] = useState<SeatHandoverRecord[]>([]);
  const [handoverTotalCount, setHandoverTotalCount] = useState(0);
  const [handoverPage, setHandoverPage] = useState(1);
  const [handoverPageSize, setHandoverPageSize] = useState(10);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [handoverError, setHandoverError] = useState<string | null>(null);
  const [handoverLoadedOnce, setHandoverLoadedOnce] = useState(false);

  useEffect(() => {
    const trimmed = searchDraft.trim();
    if (trimmed === debouncedSearch) return;
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchDraft, debouncedSearch]);

  const sinceIso = useMemo(() => computeSinceIso(dateRange), [dateRange]);

  // Derived 4-Activity KPI Totals (zero extra DB calls)
  const activityTotals = useMemo(() => {
    const totals: Record<FootageTransactionAction, number> = {
      CREATE: 0,
      UPDATE: 0,
      TAG_MOVE: 0,
      DELETE: 0,
    };
    for (const row of summaryRows) {
      totals.CREATE += row.createdCount;
      totals.UPDATE += row.updatedCount;
      totals.TAG_MOVE += row.tagMoveCount;
      totals.DELETE += row.deletedCount;
    }
    return totals;
  }, [summaryRows]);

  // Reuse 1 avatar per actor from summaryRows so the ledger avoids fetching repeated Base64 strings
  const avatarByActorName = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of summaryRows) {
      if (row.actorDisplayName && row.actorAvatarUrl) {
        map.set(row.actorDisplayName, row.actorAvatarUrl);
      }
    }
    return map;
  }, [summaryRows]);

  // Load Finder Summary (in-memory cached per dateRange, invalidated on write/refresh)
  useEffect(() => {
    let active = true;
    setSummaryLoading(true);
    setSummaryError(null);

    fetchFootageFinderSummary(sinceIso, { rangeCacheKey: dateRange })
      .then((res) => {
        if (!active) return;
        if (res.tableMissing) {
          setTableMissing(true);
          setSummaryRows([]);
        } else {
          setSummaryRows(res.rows);
          setSummaryError(res.error || null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setSummaryError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดสรุปยอดรายคนได้'
        );
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [dateRange, sinceIso, refreshNonce]);

  // Load Paginated Transaction Ledger (lean projection without unused `changes` or duplicate Base64 avatars)
  useEffect(() => {
    let active = true;
    setLedgerLoading(true);
    setLedgerError(null);

    fetchFootageTransactionsPage({
      page,
      pageSize,
      search: debouncedSearch || undefined,
      actionType: actionFilter,
      actorDisplayName: actorFilter,
      sinceIso,
      rangeCacheKey: dateRange,
      includeAvatar: false,
    })
      .then((res) => {
        if (!active) return;
        if (res.tableMissing) {
          setTableMissing(true);
          setTransactions([]);
          setTotalCount(0);
        } else {
          setTableMissing(false);
          setTransactions(res.items);
          setTotalCount(res.totalCount);
          setLedgerError(res.error || null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLedgerError(
          err instanceof Error ? err.message : 'ไม่สามารถโหลดประวัติรายการได้'
        );
      })
      .finally(() => {
        if (active) setLedgerLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    page,
    pageSize,
    debouncedSearch,
    actionFilter,
    actorFilter,
    dateRange,
    sinceIso,
    refreshNonce,
  ]);

  // Clamp page safely if totalCount shrinks below current page
  useEffect(() => {
    if (totalCount === 0) return;
    const maxPage = Math.max(1, Math.ceil(totalCount / pageSize));
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [totalCount, pageSize, page]);

  // Load Admin Seat Handover History lazily on expand (cache-backed + server paginated)
  useEffect(() => {
    if (!isAdmin || !handoverOpen || tableMissing) return;
    let active = true;
    setHandoverLoading(true);
    setHandoverError(null);

    fetchSeatHandoverPage({
      page: handoverPage,
      pageSize: handoverPageSize,
    })
      .then((res) => {
        if (!active) return;
        setHandovers(res.items);
        setHandoverTotalCount(res.totalCount);
        setHandoverError(res.error || null);
        setHandoverLoadedOnce(true);
      })
      .catch((err) => {
        if (!active) return;
        setHandoverError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดประวัติการส่งต่อ Slot ได้'
        );
      })
      .finally(() => {
        if (active) setHandoverLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    isAdmin,
    handoverOpen,
    tableMissing,
    handoverPage,
    handoverPageSize,
    refreshNonce,
  ]);

  const handleRefreshAll = useCallback(() => {
    resetFootageTransactionsAvailability();
    setTableMissing(false);
    setRefreshNonce((prev) => prev + 1);
  }, []);

  const handleCopySql = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2400);
    } catch {
      setCopiedSql(false);
    }
  }, []);

  const handleToggleActionKpi = useCallback(
    (action: FootageTransactionAction) => {
      setActionFilter((prev) => (prev === action ? 'ALL' : action));
      setPage(1);
    },
    []
  );

  const handleSelectActorCard = useCallback((displayName: string) => {
    setActorFilter((prev) => (prev === displayName ? 'ALL' : displayName));
    setPage(1);
  }, []);

  const hasActiveFilters =
    actionFilter !== 'ALL' ||
    actorFilter !== 'ALL' ||
    debouncedSearch.length > 0;

  const handleClearFilters = useCallback(() => {
    setActionFilter('ALL');
    setActorFilter('ALL');
    setSearchDraft('');
    setDebouncedSearch('');
    setPage(1);
  }, []);

  const actorOptions = useMemo(() => {
    const names = new Set<string>();
    for (const row of summaryRows) {
      if (row.actorDisplayName) names.add(row.actorDisplayName);
    }
    if (actorFilter !== 'ALL') names.add(actorFilter);
    return Array.from(names).sort((a, b) => a.localeCompare(b, 'th'));
  }, [summaryRows, actorFilter]);

  const existingFootageIds = useMemo(
    () => new Set(Object.keys(computedFootageMap)),
    [computedFootageMap]
  );

  const isBusy = summaryLoading || ledgerLoading;

  return (
    <div className="space-y-5">
      {/* 1. Pastel Glass Header: Title + Date Range + Single Global Refresh */}
      <header className="ios-glass-panel border border-white/90 rounded-2xl px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white/95 text-indigo-700 shadow-2xs flex items-center justify-center shrink-0">
            <History className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
              ประวัติหาฟุต &amp; ยอดรายคน
            </h1>
            <p className="text-xs text-slate-500 truncate">
              แยกยอดตามชื่อผู้หาฟุต ณ ตอนบันทึก แม้บัญชี Slot จะถูกส่งต่อแล้ว
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="เลือกช่วงเวลา"
            className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-indigo-50/75 border border-indigo-100/85"
          >
            {DATE_RANGE_OPTIONS.map((opt) => {
              const active = dateRange === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    setDateRange(opt.key);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'ios-primary-btn text-white border border-transparent'
                      : 'text-slate-600 hover:text-indigo-900 hover:bg-white/60 border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {isAdmin && !tableMissing && (
            <button
              type="button"
              onClick={() => setArchiveModalOpen(true)}
              title="สำรองข้อมูล Log (JSON/CSV), ล้าง Log เก่าพร้อมเก็บยอด Rollup และเปิดตรวจไฟล์ Backup"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/90 hover:bg-indigo-50/90 text-indigo-800 border border-indigo-200/85 shadow-2xs text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>สำรอง &amp; ล้าง Log</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRefreshAll}
            disabled={isBusy}
            aria-label="รีเฟรชข้อมูลประวัติหาฟุต"
            title="รีเฟรชข้อมูล"
            className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-white/85 hover:bg-white text-indigo-600 border border-indigo-100/90 shadow-2xs disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isBusy ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      {/* Setup Required Notice when SQL migration has not yet been executed */}
      {tableMissing ? (
        <section className="ios-glass-panel border border-indigo-200/85 bg-gradient-to-br from-sky-50/85 via-indigo-50/75 to-pink-50/80 rounded-2xl p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-100 to-indigo-100 border border-white/95 text-indigo-700 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-sm font-bold text-indigo-950">
                ยังไม่ได้สร้างตารางประวัติ Transaction ใน Supabase
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                คัดลอกสคริปต์ SQL ด้านล่างไปวางและกด Run ใน Supabase SQL Editor
                เพื่อเปิดใช้งานการบันทึกชื่อผู้หาฟุต ประวัติ Transaction และระบบส่งต่อ Slot
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl ios-primary-btn text-white cursor-pointer"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>คัดลอก SQL แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกสคริปต์ SQL Migration</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRefreshAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-white/85 hover:bg-white text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>ตรวจสอบอีกครั้ง</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* 2. 4-Activity Pastel Glass KPI Summary Strip (Click to toggle ledger filter) */}
          <ActivityKpiStrip
            totals={activityTotals}
            selectedAction={actionFilter}
            isLoading={summaryLoading}
            onToggleAction={handleToggleActionKpi}
          />

          {/* 3. Finder Summary Cards (Grouped by Immutable Display Name with Photo/Pastel Avatars) */}
          <FinderSummarySection
            rows={summaryRows}
            isLoading={summaryLoading}
            errorMsg={summaryError}
            actorFilter={actorFilter}
            onSelectActor={handleSelectActorCard}
            onClearActorFilter={() => {
              setActorFilter('ALL');
              setPage(1);
            }}
            onRetry={handleRefreshAll}
          />

          {/* 4. Paginated Transaction Ledger (Balanced Studio Frosted Glass Panel) */}
          <section
            aria-label="ตารางประวัติ Transaction ฟุตเทจ"
            className="ios-glass-panel border border-white/90 rounded-2xl overflow-hidden min-h-[420px] flex flex-col"
          >
            {/* Pastel Filter Row */}
            <div className="shrink-0 p-3.5 sm:px-4 border-b border-indigo-100/75 flex flex-wrap items-center gap-2.5 bg-gradient-to-r from-sky-50/60 via-indigo-50/45 to-pink-50/55">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="ค้นหารหัสคลิป, ชื่อคลิป, ผู้ทำรายการ หรือรายละเอียด..."
                  aria-label="ค้นหาประวัติรายการฟุตเทจ"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 hover:bg-white border border-indigo-100/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 focus:bg-white transition-colors"
                />
              </div>

              <select
                value={actionFilter}
                onChange={(e) => {
                  setActionFilter(
                    e.target.value as FootageTransactionAction | 'ALL'
                  );
                  setPage(1);
                }}
                aria-label="กรองตามประเภทกิจกรรม"
                className="px-3 py-2 text-xs font-semibold bg-white/85 hover:bg-white border border-indigo-100/90 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-400 cursor-pointer transition-colors"
              >
                {ACTION_FILTER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={actorFilter}
                onChange={(e) => {
                  setActorFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="กรองตามผู้ทำรายการ"
                className="px-3 py-2 text-xs font-semibold bg-white/85 hover:bg-white border border-indigo-100/90 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-400 cursor-pointer max-w-[200px] transition-colors"
              >
                <option value="ALL">ผู้ทำรายการ: ทุกคน</option>
                {actorOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold rounded-xl bg-pink-50/90 hover:bg-pink-100/80 text-rose-800 border border-pink-200/85 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>ล้างตัวกรอง</span>
                </button>
              )}
            </div>

            {/* Ledger Error */}
            {ledgerError && (
              <div className="m-4 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span className="truncate">{ledgerError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleRefreshAll}
                  className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-800 font-bold hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  ลองใหม่
                </button>
              </div>
            )}

            {/* Table Area */}
            {ledgerLoading ? (
              <div className="flex-1 p-4 space-y-2.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-11 rounded-xl bg-indigo-50/60 animate-pulse"
                  />
                ))}
              </div>
            ) : transactions.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center px-4 py-12 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs">
                  <History className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-600">
                  ไม่พบประวัติ Transaction ตามเงื่อนไขที่เลือก
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleClearFilters}
                    className="mt-1 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-indigo-50 border border-indigo-100/90 text-xs font-bold text-indigo-700 cursor-pointer transition-colors"
                  >
                    แสดงรายการทั้งหมด
                  </button>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[760px]">
                  <thead>
                    <tr className="border-b border-indigo-100/75 bg-indigo-50/40 text-[11px] font-bold text-indigo-900/65">
                      <th className="py-2.5 px-4 whitespace-nowrap">เวลา</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">กิจกรรม</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        ผู้ทำรายการ
                      </th>
                      <th className="py-2.5 px-3 whitespace-nowrap">ฟุตเทจ</th>
                      <th className="py-2.5 px-4">รายละเอียด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100/60 text-xs">
                    {transactions.map((tx) => {
                      const meta = TRANSACTION_ACTION_META[tx.actionType];
                      const ActionIcon = meta.icon;
                      const existsInVault = Boolean(
                        computedFootageMap[tx.footageId]
                      );
                      const flowLabel = formatSourceFlowLabel(tx.sourceFlow);

                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-indigo-50/40 transition-colors align-top"
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                            {formatThaiDateTime(tx.createdAt)}
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold ${meta.badgeClass}`}
                            >
                              <ActionIcon
                                className={`w-3.5 h-3.5 shrink-0 ${meta.iconClass}`}
                              />
                              <span>{meta.label}</span>
                            </span>
                          </td>

                          <td className="py-3 px-3 min-w-[160px] max-w-[220px]">
                            <div className="flex items-center gap-2 min-w-0">
                              <StudioMemberAvatar
                                name={tx.actorDisplayName}
                                avatarUrl={
                                  tx.actorAvatarUrl ||
                                  avatarByActorName.get(tx.actorDisplayName) ||
                                  null
                                }
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 truncate">
                                  {tx.actorDisplayName}
                                </div>
                                {tx.actorEmail && (
                                  <div className="text-[11px] font-mono text-slate-400 truncate">
                                    {tx.actorEmail}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3 px-3 min-w-[180px] max-w-[260px]">
                            {existsInVault ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setTraceabilityFootageId(tx.footageId)
                                }
                                title={`เปิดรายละเอียดฟุตเทจ ${tx.footageId}`}
                                className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-bold text-indigo-700 hover:text-indigo-950 hover:underline cursor-pointer"
                              >
                                <span>{tx.footageId}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] text-slate-400">
                                <span>{tx.footageId}</span>
                                <span className="font-sans text-[10px] text-rose-500">
                                  (ลบแล้ว)
                                </span>
                              </span>
                            )}
                            {tx.footageTitle && (
                              <div className="text-slate-700 truncate mt-0.5">
                                {tx.footageTitle}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 min-w-[220px]">
                            <div className="text-slate-700 leading-relaxed">
                              {tx.summary || '—'}
                            </div>
                            {flowLabel && (
                              <div className="text-[11px] text-indigo-400 mt-0.5">
                                {flowLabel}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination / Quiet Studio Ledger Footer */}
            {totalCount > 0 ? (
              <div className="shrink-0 p-3.5 border-t border-indigo-100/70 bg-gradient-to-r from-sky-50/40 via-white/70 to-pink-50/40">
                <PaginationBar
                  currentPage={page}
                  totalItems={totalCount}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                  pageSizeOptions={[15, 25, 50]}
                  itemLabel="รายการ"
                  compact
                />
              </div>
            ) : (
              <div className="shrink-0 px-4 py-2.5 border-t border-indigo-100/70 bg-gradient-to-r from-sky-50/40 via-white/70 to-pink-50/40 flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-mono tabular-nums">0 รายการ</span>
                <span className="text-indigo-500/85 font-semibold">
                  บันทึกทุกกิจกรรมอัตโนมัติพร้อมรูปและชื่อผู้หาฟุต
                </span>
              </div>
            )}
          </section>

          {/* 5. Admin-Only Collapsible Seat Handover Audit Panel (Pastel Glass + Server Paginated) */}
          {isAdmin && (
            <SeatHandoverAuditPanel
              isOpen={handoverOpen}
              onToggle={() => setHandoverOpen((prev) => !prev)}
              items={handovers}
              totalCount={handoverTotalCount}
              page={handoverPage}
              pageSize={handoverPageSize}
              onPageChange={setHandoverPage}
              onPageSizeChange={(nextSize) => {
                setHandoverPageSize(nextSize);
                setHandoverPage(1);
              }}
              isLoading={handoverLoading}
              errorMsg={handoverError}
              loadedOnce={handoverLoadedOnce}
            />
          )}
        </>
      )}

      {/* Admin Backup, Rollup Prune & Local Backup Inspector Modal */}
      {isAdmin && (
        <TransactionArchiveModal
          isOpen={archiveModalOpen}
          onClose={() => setArchiveModalOpen(false)}
          existingFootageIds={existingFootageIds}
          onOpenFootage={(footageId) => setTraceabilityFootageId(footageId)}
          onPruneSuccess={handleRefreshAll}
        />
      )}
    </div>
  );
};
