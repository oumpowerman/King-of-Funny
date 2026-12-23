import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  FileSearch,
  FolderOpen,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { FootageTransactionAction } from '../../types/transaction.types';
import {
  ParsedTransactionBackup,
  parseTransactionBackupFile,
} from '../../utils/transactionBackupFormat';
import { PaginationBar } from '../ui/PaginationBar';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import {
  formatSourceFlowLabel,
  formatThaiDateTime,
  TRANSACTION_ACTION_META,
} from './transactionDisplayHelpers';

const ACTION_OPTIONS: {
  value: FootageTransactionAction | 'ALL';
  label: string;
}[] = [
  { value: 'ALL', label: 'ทุกกิจกรรม' },
  { value: 'CREATE', label: TRANSACTION_ACTION_META.CREATE.label },
  { value: 'UPDATE', label: TRANSACTION_ACTION_META.UPDATE.label },
  { value: 'TAG_MOVE', label: TRANSACTION_ACTION_META.TAG_MOVE.label },
  { value: 'DELETE', label: TRANSACTION_ACTION_META.DELETE.label },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface TransactionBackupInspectorTabProps {
  existingFootageIds: Set<string>;
  onOpenFootage: (footageId: string) => void;
}

export const TransactionBackupInspectorTab: React.FC<
  TransactionBackupInspectorTabProps
> = ({ existingFootageIds, onOpenFootage }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backup, setBackup] = useState<ParsedTransactionBackup | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Local read-only inspection filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<
    FootageTransactionAction | 'ALL'
  >('ALL');
  const [actorFilter, setActorFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const loadFile = async (file: File) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseTransactionBackupFile(file);
      setBackup(parsed);
      setSearch('');
      setActionFilter('ALL');
      setActorFilter('ALL');
      setPage(1);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์สำรองนี้ได้'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      void loadFile(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void loadFile(file);
    }
  };

  const filteredRows = useMemo(() => {
    if (!backup) return [];
    const q = search.trim().toLowerCase();
    return backup.rows.filter((row) => {
      if (actionFilter !== 'ALL' && row.actionType !== actionFilter) {
        return false;
      }
      if (actorFilter !== 'ALL' && row.actorDisplayName !== actorFilter) {
        return false;
      }
      if (q) {
        const haystack =
          `${row.footageId} ${row.footageTitle} ${row.actorDisplayName} ${row.actorEmail || ''} ${row.summary}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [backup, search, actionFilter, actorFilter]);

  const pagedRows = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, page, pageSize]);

  const hasActiveFilters =
    actionFilter !== 'ALL' || actorFilter !== 'ALL' || search.trim().length > 0;

  const handleClearFilters = () => {
    setSearch('');
    setActionFilter('ALL');
    setActorFilter('ALL');
    setPage(1);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.csv,application/json,text/csv"
        onChange={handleFileChange}
        className="hidden"
      />

      {!backup ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex-1 min-h-[260px] rounded-2xl border-2 border-dashed p-6 sm:p-10 flex flex-col items-center justify-center text-center gap-4 transition-colors ${
            isDragging
              ? 'border-indigo-400 bg-indigo-50/75'
              : 'border-stone-300/90 bg-stone-50/70 hover:border-indigo-300'
          }`}
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs shrink-0">
            <Upload className="w-6 h-6" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-800">
              เปิดไฟล์ Backup (.json หรือ .csv) เพื่อตรวจสอบย้อนหลัง
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              อ่านและค้นหาบนเครื่องแบบ Read-Only ทันที — ไม่เขียนซ้ำกลับเข้าฐานข้อมูล Cloud
            </p>
            <p className="text-[11px] text-slate-400">
              รองรับ .json · .csv · ลากไฟล์มาวางได้เต็มพื้นที่นี้
            </p>
          </div>
          <div>
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ios-primary-btn text-white disabled:opacity-50 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 shrink-0" />
              <span>{isParsing ? 'กำลังอ่านไฟล์...' : 'เลือกไฟล์ Backup'}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* File Metadata Strip */}
          <section className="shrink-0 rounded-2xl border border-indigo-100/90 bg-gradient-to-r from-sky-50/70 via-white/95 to-stone-50/75 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <FileSearch className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-xs font-extrabold text-slate-900 truncate max-w-[320px]">
                  {backup.fileName}
                </span>
                <span className="text-[11px] font-mono font-bold text-indigo-700">
                  {backup.fileFormat}
                </span>
                <span aria-hidden="true" className="text-stone-300">
                  ·
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatFileSize(backup.fileSizeBytes)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                <span className="font-mono tabular-nums text-slate-700 font-semibold">
                  {backup.rows.length.toLocaleString()} รายการ
                </span>
                {backup.earliestAt && backup.latestAt && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      ช่วงข้อมูล {formatThaiDateTime(backup.earliestAt)} –{' '}
                      {formatThaiDateTime(backup.latestAt)}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-semibold">
                  Read-Only ในเครื่อง
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isParsing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-100 text-xs font-bold whitespace-nowrap shrink-0 text-indigo-800 cursor-pointer transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>เปลี่ยนไฟล์</span>
              </button>
              <button
                type="button"
                onClick={() => setBackup(null)}
                aria-label="ปิดไฟล์ที่กำลังตรวจ"
                title="ปิดไฟล์"
                className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-white hover:bg-rose-50 border border-stone-200 text-slate-500 hover:text-rose-700 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* Clickable Actor Summary Strip inside this Backup */}
          {backup.summarySnapshot.length > 0 && (
            <section
              aria-label="สรุปยอดรายคนในไฟล์ Backup"
              className="shrink-0 flex flex-wrap items-center gap-2 max-h-24 overflow-y-auto scrollbar-thin pr-1"
            >
              {backup.summarySnapshot.map((actor) => {
                const selected = actorFilter === actor.actorDisplayName;
                const total =
                  actor.createdCount +
                  actor.updatedCount +
                  actor.tagMoveCount +
                  actor.deletedCount;
                return (
                  <button
                    key={actor.actorDisplayName}
                    type="button"
                    onClick={() => {
                      setActorFilter((prev) =>
                        prev === actor.actorDisplayName
                          ? 'ALL'
                          : actor.actorDisplayName
                      );
                      setPage(1);
                    }}
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-colors cursor-pointer ${
                      selected
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-950 ring-1 ring-indigo-200'
                        : 'bg-white/90 hover:bg-stone-50 border-stone-200/85 text-slate-700'
                    }`}
                  >
                    <StudioMemberAvatar
                      name={actor.actorDisplayName}
                      avatarUrl={actor.actorAvatarUrl || null}
                      size="xs"
                    />
                    <span className="font-bold max-w-[130px] truncate">
                      {actor.actorDisplayName}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-emerald-700 font-bold">
                      +{actor.createdCount.toLocaleString()}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-400">
                      /{total.toLocaleString()}
                    </span>
                  </button>
                );
              })}
            </section>
          )}

          {/* Filter + Results Table (stretches to fill remaining modal height) */}
          <section className="flex-1 min-h-[260px] rounded-2xl border border-stone-200/85 bg-white/95 overflow-hidden flex flex-col">
            <div className="shrink-0 p-3 border-b border-stone-100 bg-stone-50/70 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[190px]">
                <Search className="w-3.5 h-3.5 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ค้นหารหัสฟุต, ชื่อคลิป, ชื่อคนทำ หรือรายละเอียด..."
                  aria-label="ค้นหาในไฟล์ Backup"
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-stone-200/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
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
                aria-label="กรองประเภทกิจกรรมในไฟล์ Backup"
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-stone-200/90 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-400 cursor-pointer"
              >
                {ACTION_OPTIONS.map((opt) => (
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
                aria-label="กรองผู้ทำรายการในไฟล์ Backup"
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-stone-200/90 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-400 cursor-pointer max-w-[180px]"
              >
                <option value="ALL">ผู้ทำรายการ: ทุกคน</option>
                {backup.summarySnapshot.map((a) => (
                  <option key={a.actorDisplayName} value={a.actorDisplayName}>
                    {a.actorDisplayName}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200/85 cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>ล้าง</span>
                </button>
              )}
            </div>

            {pagedRows.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-10 text-center text-xs text-slate-500">
                ไม่พบรายการที่ตรงกับเงื่อนไขค้นหาในไฟล์นี้
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-x-auto overflow-y-auto scrollbar-thin">
                <table className="w-full text-left border-collapse min-w-[680px]">
                  <thead className="sticky top-0 z-10 bg-stone-50/95 backdrop-blur-xs">
                    <tr className="border-b border-stone-200/80 text-[11px] font-bold text-slate-600">
                      <th className="py-2 px-3 whitespace-nowrap">เวลา</th>
                      <th className="py-2 px-2.5 whitespace-nowrap">กิจกรรม</th>
                      <th className="py-2 px-2.5 whitespace-nowrap">ผู้ทำรายการ</th>
                      <th className="py-2 px-2.5 whitespace-nowrap">ฟุตเทจ</th>
                      <th className="py-2 px-3">รายละเอียด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-xs">
                    {pagedRows.map((tx) => {
                      const meta = TRANSACTION_ACTION_META[tx.actionType];
                      const ActionIcon = meta.icon;
                      const existsInVault = existingFootageIds.has(tx.footageId);
                      const flowLabel = formatSourceFlowLabel(tx.sourceFlow);

                      return (
                        <tr
                          key={tx.id}
                          className="hover:bg-sky-50/40 transition-colors align-top"
                        >
                          <td className="py-2.5 px-3 font-mono tabular-nums text-[11px] text-slate-500 whitespace-nowrap">
                            {formatThaiDateTime(tx.createdAt)}
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${meta.badgeClass}`}
                            >
                              <ActionIcon
                                className={`w-3 h-3 shrink-0 ${meta.iconClass}`}
                              />
                              <span>{meta.shortLabel}</span>
                            </span>
                          </td>
                          <td className="py-2.5 px-2.5 max-w-[170px]">
                            <div className="font-bold text-slate-800 truncate">
                              {tx.actorDisplayName}
                            </div>
                            {tx.actorEmail && (
                              <div className="text-[10px] font-mono text-slate-400 truncate">
                                {tx.actorEmail}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-2.5 max-w-[220px]">
                            {existsInVault ? (
                              <button
                                type="button"
                                onClick={() => onOpenFootage(tx.footageId)}
                                title={`เปิดรายละเอียดฟุตเทจ ${tx.footageId}`}
                                className="inline-flex items-center gap-1 font-mono tabular-nums text-[11px] font-bold text-indigo-700 hover:underline cursor-pointer"
                              >
                                <span>{tx.footageId}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </button>
                            ) : (
                              <span className="font-mono tabular-nums text-[11px] text-slate-400">
                                {tx.footageId}
                              </span>
                            )}
                            {tx.footageTitle && (
                              <div className="text-slate-700 truncate mt-0.5">
                                {tx.footageTitle}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 min-w-[200px]">
                            <div className="text-slate-700 leading-relaxed">
                              {tx.summary || '—'}
                            </div>
                            {flowLabel && (
                              <div className="text-[10px] text-indigo-400 mt-0.5">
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

            {filteredRows.length > 0 && (
              <div className="shrink-0 p-3 border-t border-stone-100 bg-stone-50/50">
                <PaginationBar
                  currentPage={page}
                  totalItems={filteredRows.length}
                  pageSize={pageSize}
                  onPageChange={setPage}
                  onPageSizeChange={(nextSize) => {
                    setPageSize(nextSize);
                    setPage(1);
                  }}
                  pageSizeOptions={[25, 50, 100]}
                  itemLabel="รายการ"
                  compact
                />
              </div>
            )}
          </section>
        </>
      )}

      {parseError && (
        <div className="shrink-0 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{parseError}</span>
        </div>
      )}
    </div>
  );
};
