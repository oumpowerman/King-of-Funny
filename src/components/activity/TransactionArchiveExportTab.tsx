import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { CMS_SUPABASE_TX_ARCHIVE_ROLLUP_SQL } from '../../firebase/cmsSupabaseTxArchiveSql';
import {
  ArchiveBatchSummary,
  ArchivePruneResult,
  ExportProgressInfo,
  archiveAndPruneTransactionsBefore,
  exportTransactionsForBackup,
  fetchArchiveBatchHistory,
  fetchTransactionArchiveStats,
  resetArchiveRollupProbe,
} from '../../services/footageTransactionArchiveService';
import {
  buildBackupCsvBlob,
  buildBackupFileName,
  buildBackupJsonBlob,
  triggerBrowserDownload,
} from '../../utils/transactionBackupFormat';
import { formatThaiDateTime } from './transactionDisplayHelpers';

type CutoffPreset = '90D' | '180D' | '365D' | 'CUSTOM' | 'ALL_EXPORT_ONLY';

const CUTOFF_PRESETS: { key: CutoffPreset; label: string }[] = [
  { key: '90D', label: 'เก่ากว่า 90 วัน' },
  { key: '180D', label: 'เก่ากว่า 180 วัน' },
  { key: '365D', label: 'เก่ากว่า 1 ปี' },
  { key: 'CUSTOM', label: 'กำหนดวันที่เอง' },
  { key: 'ALL_EXPORT_ONLY', label: 'ทั้งหมด (สำรองเท่านั้น)' },
];

const CONFIRM_PHRASE = 'ยืนยันลบ';

function formatLocalDateInput(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function resolveCutoffIso(
  preset: CutoffPreset,
  customDateStr: string
): string | null {
  if (preset === 'ALL_EXPORT_ONLY') return null;
  if (preset === 'CUSTOM') {
    if (!customDateStr) return null;
    const [y, m, d] = customDateStr.split('-').map(Number);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
  }
  const days = preset === '90D' ? 90 : preset === '180D' ? 180 : 365;
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - days,
    0,
    0,
    0,
    0
  );
  return target.toISOString();
}

function estimateStorageLabel(rowCount: number): string {
  if (rowCount <= 0) return '0 KB';
  const kb = rowCount * 1.5;
  if (kb < 1024) return `~${Math.round(kb)} KB`;
  return `~${(kb / 1024).toFixed(1)} MB`;
}

interface TransactionArchiveExportTabProps {
  isOpen: boolean;
  onPruneSuccess: () => void;
}

export const TransactionArchiveExportTab: React.FC<
  TransactionArchiveExportTabProps
> = ({ isOpen, onPruneSuccess }) => {
  const defaultCustomDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return formatLocalDateInput(d);
  }, []);

  const todayDateStr = useMemo(() => formatLocalDateInput(new Date()), []);

  const [preset, setPreset] = useState<CutoffPreset>('180D');
  const [customDate, setCustomDate] = useState(defaultCustomDate);

  // Stats & batch history
  const [totalLiveCount, setTotalLiveCount] = useState<number>(0);
  const [matchingCount, setMatchingCount] = useState<number>(0);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [batches, setBatches] = useState<ArchiveBatchSummary[]>([]);
  const [rollupTableMissing, setRollupTableMissing] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  // Export state
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] =
    useState<ExportProgressInfo | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [backedUpCutoffKey, setBackedUpCutoffKey] = useState<string | null>(
    null
  );
  const [lastBackupMeta, setLastBackupMeta] = useState<{
    format: 'JSON' | 'CSV';
    count: number;
    fileName: string;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Prune state
  const [pruneNote, setPruneNote] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [isPruning, setIsPruning] = useState(false);
  const [pruneError, setPruneError] = useState<string | null>(null);
  const [pruneResult, setPruneResult] = useState<ArchivePruneResult | null>(
    null
  );

  const cutoffIso = useMemo(
    () => resolveCutoffIso(preset, customDate),
    [preset, customDate]
  );
  const cutoffKey = cutoffIso || 'ALL_EXPORT_ONLY';
  const canPruneScope = preset !== 'ALL_EXPORT_ONLY' && Boolean(cutoffIso);
  const isBackedUpForCurrentScope =
    backedUpCutoffKey === cutoffKey && Boolean(lastBackupMeta);

  const loadStatsAndHistory = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const [stats, history] = await Promise.all([
        fetchTransactionArchiveStats(cutoffIso),
        fetchArchiveBatchHistory(12),
      ]);
      setTotalLiveCount(stats.totalLiveCount);
      setMatchingCount(stats.matchingCutoffCount);
      setBatches(history.batches);
      setRollupTableMissing(history.tableMissing);
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : 'ไม่สามารถตรวจสอบจำนวน Log ได้'
      );
    } finally {
      setStatsLoading(false);
    }
  }, [cutoffIso]);

  useEffect(() => {
    if (!isOpen) return;
    void loadStatsAndHistory();
  }, [isOpen, loadStatsAndHistory]);

  // Reset backup verification gate whenever cutoff scope changes
  useEffect(() => {
    setBackedUpCutoffKey(null);
    setLastBackupMeta(null);
    setExportError(null);
    setPruneError(null);
    setConfirmText('');
  }, [cutoffKey]);

  // Abort any in-flight export if unmounted
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const handleExport = async (format: 'json' | 'csv') => {
    if (isExporting || matchingCount === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;

    setIsExporting(true);
    setExportError(null);
    setPruneResult(null);
    setExportProgress({ fetched: 0, totalEstimated: matchingCount });

    try {
      const rows = await exportTransactionsForBackup({
        cutoffIso,
        totalEstimated: matchingCount,
        signal: controller.signal,
        onProgress: setExportProgress,
      });

      if (rows.length === 0) {
        setExportError('ไม่พบรายการในช่วงเวลาที่เลือก');
        return;
      }

      const blob =
        format === 'json'
          ? buildBackupJsonBlob({ cutoffBefore: cutoffIso, rows })
          : buildBackupCsvBlob(rows);
      const fileName = buildBackupFileName(format, cutoffIso);
      triggerBrowserDownload(blob, fileName);

      setBackedUpCutoffKey(cutoffKey);
      setLastBackupMeta({
        format: format === 'json' ? 'JSON' : 'CSV',
        count: rows.length,
        fileName,
      });
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'ส่งออกไฟล์สำรองไม่สำเร็จ'
      );
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancelExport = () => {
    abortRef.current?.abort();
  };

  const handlePrune = async () => {
    if (
      !cutoffIso ||
      !isBackedUpForCurrentScope ||
      confirmText.trim() !== CONFIRM_PHRASE ||
      isPruning
    ) {
      return;
    }

    setIsPruning(true);
    setPruneError(null);
    setPruneResult(null);

    try {
      const result = await archiveAndPruneTransactionsBefore(
        cutoffIso,
        pruneNote
      );
      setPruneResult(result);
      setConfirmText('');
      setPruneNote('');
      setBackedUpCutoffKey(null);
      setLastBackupMeta(null);
      onPruneSuccess();
      await loadStatsAndHistory();
    } catch (err) {
      setPruneError(
        err instanceof Error ? err.message : 'ไม่สามารถล้าง Log เก่าได้'
      );
    } finally {
      setIsPruning(false);
    }
  };

  const handleCopyRollupSql = async () => {
    try {
      await navigator.clipboard.writeText(CMS_SUPABASE_TX_ARCHIVE_ROLLUP_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setCopiedSql(false);
    }
  };

  const handleRecheckRollup = () => {
    resetArchiveRollupProbe();
    void loadStatsAndHistory();
  };

  const progressPct =
    exportProgress && exportProgress.totalEstimated > 0
      ? Math.min(
          100,
          Math.round(
            (exportProgress.fetched / exportProgress.totalEstimated) * 100
          )
        )
      : 0;

  const hasBatches = batches.length > 0;
  const isUnlockedForPrune =
    isBackedUpForCurrentScope && canPruneScope && !rollupTableMissing;

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3.5">
      {/* Step 1: Scope & Live Row Preview */}
      <section className="shrink-0 rounded-2xl border border-stone-200/85 bg-white/90 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold text-slate-800">
            1. เลือกช่วงเวลาที่ต้องการสำรองและจัดการ
          </h3>
          <button
            type="button"
            disabled={statsLoading || isExporting || isPruning}
            onClick={() => void loadStatsAndHistory()}
            aria-label="รีเฟรชจำนวนรายการ Log"
            title="นับจำนวนรายการใหม่"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-stone-50 hover:bg-indigo-50 text-indigo-600 border border-stone-200/80 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${statsLoading ? 'animate-spin' : ''}`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {CUTOFF_PRESETS.map((item) => {
            const active = preset === item.key;
            return (
              <button
                key={item.key}
                type="button"
                disabled={isExporting || isPruning}
                onClick={() => setPreset(item.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 ${
                  active
                    ? 'ios-primary-btn text-white border-transparent'
                    : 'bg-stone-50/90 hover:bg-indigo-50/70 text-slate-700 border-stone-200/85'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {preset === 'CUSTOM' && (
            <input
              type="date"
              value={customDate}
              max={todayDateStr}
              disabled={isExporting || isPruning}
              onChange={(e) => setCustomDate(e.target.value)}
              aria-label="เลือกวันที่ขอบเขต"
              className="px-2.5 py-1.5 rounded-xl text-xs font-mono tabular-nums bg-white border border-indigo-200 text-slate-800 focus:outline-none focus:border-indigo-400"
            />
          )}
        </div>

        {/* Quiet Metadata Summary Strip */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-600 border-t border-stone-100">
          <span>
            Log ในฐานข้อมูลทั้งหมด{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {statsLoading ? '...' : totalLiveCount.toLocaleString()}
            </strong>{' '}
            แถว
          </span>
          <span aria-hidden="true" className="text-stone-300">
            ·
          </span>
          <span>
            ตรงเงื่อนไข{' '}
            <strong className="font-mono tabular-nums text-indigo-700">
              {statsLoading ? '...' : matchingCount.toLocaleString()}
            </strong>{' '}
            แถว
            {!statsLoading && matchingCount > 0 && (
              <span className="ml-1 font-mono tabular-nums text-[11px] text-slate-500">
                ({estimateStorageLabel(matchingCount)})
              </span>
            )}
          </span>
          {cutoffIso && (
            <>
              <span aria-hidden="true" className="text-stone-300">
                ·
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500">
                ก่อน {formatThaiDateTime(cutoffIso)}
              </span>
            </>
          )}
        </div>

        {statsError && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span>{statsError}</span>
          </div>
        )}
      </section>

      {/* Step 2: Export Backup (JSON & CSV) */}
      <section className="shrink-0 rounded-2xl border border-indigo-100/90 bg-gradient-to-r from-sky-50/60 via-white/95 to-indigo-50/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold text-slate-800">
            2. ดาวน์โหลดไฟล์สำรอง (Backup)
          </h3>
          {isBackedUpForCurrentScope && lastBackupMeta && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-mono tabular-nums">
                สำรองแล้ว {lastBackupMeta.count.toLocaleString()} แถว (
                {lastBackupMeta.format})
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting || isPruning || statsLoading || matchingCount === 0}
            onClick={() => void handleExport('json')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 ios-primary-btn text-white disabled:opacity-45 cursor-pointer"
          >
            <FileJson className="w-4 h-4 shrink-0" />
            <span>ดาวน์โหลด JSON (ครบทุกฟิลด์)</span>
          </button>

          <button
            type="button"
            disabled={isExporting || isPruning || statsLoading || matchingCount === 0}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 bg-white hover:bg-emerald-50/70 text-emerald-800 border border-emerald-200/90 disabled:opacity-45 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>ดาวน์โหลด CSV (เปิด Excel)</span>
          </button>

          {isExporting && (
            <button
              type="button"
              onClick={handleCancelExport}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200/85 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>ยกเลิก</span>
            </button>
          )}
        </div>

        {isExporting && exportProgress && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-indigo-700">
              <span>
                กำลังดึงข้อมูล {exportProgress.fetched.toLocaleString()} /{' '}
                {exportProgress.totalEstimated.toLocaleString()} แถว
              </span>
              <span>{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-indigo-100/80 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-500 transition-[width] duration-200"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span>{exportError}</span>
          </div>
        )}
      </section>

      {/* Lower Region: Stretches to fill remaining modal height cleanly */}
      <div className="flex-1 min-h-0 flex flex-col gap-3.5">
        {/* Step 3: Atomic Rollup & Prune Gate */}
        <section
          className={`${
            hasBatches ? 'shrink-0' : 'flex-1 min-h-[180px]'
          } rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
            isUnlockedForPrune
              ? 'border-rose-200/90 bg-gradient-to-r from-rose-50/65 via-white/95 to-pink-50/55'
              : rollupTableMissing
                ? 'border-amber-200/90 bg-amber-50/55'
                : 'border-stone-200/80 bg-stone-50/65'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 pb-2.5 border-b border-black/5">
            <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              {isUnlockedForPrune ? (
                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              ) : rollupTableMissing ? (
                <Database className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span>3. เก็บยอดสรุปรายคน (Rollup) และล้าง Log เก่า</span>
            </h3>

            {rollupTableMissing ? (
              <span className="text-[11px] font-bold text-amber-800">
                รอติดตั้ง SQL Rollup
              </span>
            ) : !isUnlockedForPrune ? (
              <span className="text-[11px] font-semibold text-slate-500">
                {canPruneScope ? 'ล็อกอยู่จนกว่าจะดาวน์โหลด Backup' : 'โหมดสำรองเท่านั้น'}
              </span>
            ) : (
              <span className="text-[11px] font-bold text-rose-700">
                พร้อมล้าง Log อย่างปลอดภัย
              </span>
            )}
          </div>

          {rollupTableMissing ? (
            <div className="flex-1 flex flex-col justify-between gap-3 text-xs text-amber-950">
              <div className="flex-1 flex items-center">
                <div className="flex items-start gap-2.5 max-w-2xl">
                  <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    ยังไม่ได้ติดตั้งสคริปต์ SQL ตาราง Rollup ใน Supabase —
                    คัดลอกไปวางรันใน SQL Editor ก่อนเพื่อเปิดใช้งานการล้าง Log
                    แบบไม่เสียยอดรวมรายคน
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-200/60 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyRollupSql()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200 text-amber-900 font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">คัดลอก SQL แล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-700" />
                      <span>คัดลอก SQL Rollup</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleRecheckRollup}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-slate-700 font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-indigo-500" />
                  <span>ตรวจสอบอีกครั้ง</span>
                </button>
              </div>
            </div>
          ) : !canPruneScope ? (
            <div className="flex-1 flex flex-col justify-between gap-2 text-xs text-slate-500">
              <div className="flex-1 flex items-center">
                <p className="leading-relaxed">
                  โหมด &ldquo;ทั้งหมด&rdquo; ใช้สำหรับดาวน์โหลดไฟล์สำรองเท่านั้น —
                  เลือกขอบเขตวันที่ในขั้นที่ 1 หากต้องการล้าง Log เก่า
                </p>
              </div>
              <div className="pt-2 border-t border-stone-200/70 text-[11px] text-slate-400">
                ขอบเขตปัจจุบัน: สำรองข้อมูลทั้งหมดโดยไม่ลบแถวในฐานข้อมูล
              </div>
            </div>
          ) : !isBackedUpForCurrentScope ? (
            <div className="flex-1 flex flex-col justify-between gap-2 text-xs text-slate-500">
              <div className="flex-1 flex items-center">
                <p className="leading-relaxed">
                  ดาวน์โหลดไฟล์สำรอง (JSON หรือ CSV) ในขั้นที่ 2
                  ให้สำเร็จก่อนเพื่อปลดล็อกปุ่มล้าง Log เก่า
                </p>
              </div>
              <div className="pt-2 border-t border-stone-200/70 text-[11px] text-slate-400 font-mono tabular-nums">
                พร้อมสำรอง {matchingCount.toLocaleString()} แถวก่อน{' '}
                {cutoffIso ? formatThaiDateTime(cutoffIso) : '-'}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-3">
                <p className="text-xs text-rose-900/90 leading-relaxed">
                  ระบบจะสรุปยอดผลงานสะสมของทีมทุกคนเข้าตาราง Rollup ก่อนแล้วจึงลบแถว
                  Log ที่เก่ากว่า{' '}
                  <strong className="font-mono tabular-nums">
                    {formatThaiDateTime(cutoffIso)}
                  </strong>{' '}
                  ({matchingCount.toLocaleString()} แถว) ภายในคำสั่งเดียว
                  ยอดสะสมในโหมด &ldquo;ทั้งหมด&rdquo; จะไม่หาย
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={pruneNote}
                    onChange={(e) => setPruneNote(e.target.value)}
                    maxLength={240}
                    placeholder="หมายเหตุรอบนี้ (ไม่บังคับ เช่น Backup Q4)"
                    aria-label="หมายเหตุการล้าง Log เก่า"
                    className="px-3 py-2 rounded-xl text-xs bg-white border border-stone-200/90 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                  />
                  <input
                    type="text"
                    value={confirmText}
                    onChange={(e) => setConfirmText(e.target.value)}
                    placeholder={`พิมพ์คำว่า "${CONFIRM_PHRASE}" เพื่อยืนยัน`}
                    aria-label="พิมพ์คำยืนยันก่อนล้าง Log เก่า"
                    className="px-3 py-2 rounded-xl text-xs bg-white border border-rose-200/90 text-slate-800 placeholder:text-rose-400 focus:outline-none focus:border-rose-400"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-200/60 shrink-0">
                <span className="text-[11px] text-slate-500 truncate max-w-full sm:max-w-[55%]">
                  ไฟล์สำรอง:{' '}
                  <span className="font-mono">{lastBackupMeta?.fileName}</span>
                </span>
                <button
                  type="button"
                  disabled={
                    isPruning ||
                    matchingCount === 0 ||
                    confirmText.trim() !== CONFIRM_PHRASE
                  }
                  onClick={() => void handlePrune()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isPruning
                      ? 'กำลังเก็บยอด Rollup และล้าง Log...'
                      : 'เก็บยอด Rollup และล้าง Log เก่า'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {pruneError && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50/90 border border-rose-200/85 text-rose-800 text-xs shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
              <span>{pruneError}</span>
            </div>
          )}

          {pruneResult && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-emerald-50/95 border border-emerald-200/90 text-emerald-800 text-xs font-semibold shrink-0">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>
                ล้าง Log เก่าแล้ว{' '}
                <strong className="font-mono tabular-nums">
                  {pruneResult.prunedCount.toLocaleString()}
                </strong>{' '}
                แถว และเก็บยอด Rollup สะสม{' '}
                <strong className="font-mono tabular-nums">
                  {pruneResult.rollupActors.toLocaleString()}
                </strong>{' '}
                คนเรียบร้อย
              </span>
            </div>
          )}
        </section>

        {/* Past Archive / Rollup Batch History (fills remaining height & scrolls internally) */}
        {hasBatches && (
          <section className="flex-1 min-h-[150px] rounded-2xl border border-stone-200/80 bg-white/85 p-4 flex flex-col gap-2.5 overflow-hidden">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 shrink-0">
              <Archive className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>ประวัติรอบการ Archive / Rollup ล่าสุด</span>
              <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-500">
                ({batches.length})
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin divide-y divide-stone-100 text-xs pr-1">
              {batches.map((b) => (
                <div
                  key={b.batchId}
                  className="py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-800 font-semibold">
                      <span className="font-mono tabular-nums">
                        ล้างข้อมูลก่อน {formatThaiDateTime(b.archivedBefore)}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-indigo-700">
                        {b.prunedRowCount.toLocaleString()} แถว
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-emerald-700">
                        Rollup {b.actorCount} คน
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                      <span>โดย {b.performedByName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatThaiDateTime(b.createdAt)}
                      </span>
                      {b.note && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[260px]">{b.note}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
