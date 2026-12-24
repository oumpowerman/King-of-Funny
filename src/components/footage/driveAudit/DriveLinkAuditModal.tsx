import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Link2Off,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  X,
  Zap,
} from 'lucide-react';
import type {
  DriveLinkAuditProgress,
  DriveLinkAuditReport,
  DriveLinkAuditScanMode,
  DriveLinkIssueStatus,
  ReconciledDriveIssueEntry,
} from '../../../types/driveLinkAudit.types';
import { getActiveScriptTemplate } from '../../../utils/channelBrandUtils';
import { BaseModal } from '../../ui/BaseModal';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';
import { DriveLinkAuditRow } from './DriveLinkAuditRow';
import type {
  DriveChangesDeltaSummary,
  DriveItemFeedback,
} from './useDriveLinkAudit';

type StatusFilterTab = 'ALL' | DriveLinkIssueStatus;

const PAGE_CHUNK_SIZE = 50;

interface DriveLinkAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  auditReport: DriveLinkAuditReport | null;
  activeEntries: ReconciledDriveIssueEntry[];
  countsByStatus: Record<DriveLinkIssueStatus, number>;
  brokenCount: number;
  totalClipsWithDriveLink: number;
  hasRootFolderConfigured: boolean;
  hasChangesCursor: boolean;
  lastDeltaSummary: DriveChangesDeltaSummary | null;
  isGoogleDriveConnected: boolean;
  connectedDriveEmail: string | null;
  isAdmin: boolean;
  isScanning: boolean;
  progress: DriveLinkAuditProgress;
  scanError: string | null;
  busyById: Record<string, boolean>;
  feedbackById: Record<string, DriveItemFeedback>;
  onSmartScan: () => Promise<void>;
  onStartScan: (mode: DriveLinkAuditScanMode) => Promise<void>;
  onCancelScan: () => void;
  onRecheckSingle: (footageId: string) => Promise<void>;
  onUntrash: (footageId: string) => Promise<void>;
  onRelink: (footageId: string, newDriveUrl: string) => Promise<boolean>;
  onDelete: (footageId: string) => void;
  onConnectDrive: () => Promise<void>;
  onOpenTraceability: (footageId: string) => void;
  onFilterInVault: () => void;
}

function formatAuditDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const era = getActiveScriptTemplate().dateEra;
  try {
    return new Intl.DateTimeFormat(
      era === 'AD' ? 'th-TH-u-ca-gregory' : 'th-TH-u-ca-buddhist',
      {
        day: 'numeric',
        month: 'short',
        year: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }
    ).format(d);
  } catch {
    return '';
  }
}

export const DriveLinkAuditModal: React.FC<DriveLinkAuditModalProps> = ({
  isOpen,
  onClose,
  auditReport,
  activeEntries,
  countsByStatus,
  brokenCount,
  totalClipsWithDriveLink,
  hasRootFolderConfigured,
  hasChangesCursor,
  lastDeltaSummary,
  isGoogleDriveConnected,
  connectedDriveEmail,
  isAdmin,
  isScanning,
  progress,
  scanError,
  busyById,
  feedbackById,
  onSmartScan,
  onStartScan,
  onCancelScan,
  onRecheckSingle,
  onUntrash,
  onRelink,
  onDelete,
  onConnectDrive,
  onOpenTraceability,
  onFilterInVault,
}) => {
  const [statusTab, setStatusTab] = useState<StatusFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_CHUNK_SIZE);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeEntries.filter(({ footage, issue }) => {
      if (statusTab !== 'ALL' && issue.status !== statusTab) return false;
      if (!q) return true;
      return (
        footage.id.toLowerCase().includes(q) ||
        footage.title.toLowerCase().includes(q) ||
        (issue.driveFileName || '').toLowerCase().includes(q)
      );
    });
  }, [activeEntries, statusTab, searchQuery]);

  const visibleEntries = useMemo(
    () => filteredEntries.slice(0, visibleLimit),
    [filteredEntries, visibleLimit]
  );

  const progressPercent =
    progress.totalToCheck > 0
      ? Math.min(
          100,
          Math.round((progress.checkedCount / progress.totalToCheck) * 100)
        )
      : 0;

  const statusTabs: Array<{
    key: StatusFilterTab;
    label: string;
    count: number;
  }> = [
    { key: 'ALL', label: 'ทั้งหมด', count: brokenCount },
    { key: 'TRASHED', label: 'ถังขยะ', count: countsByStatus.TRASHED },
    { key: 'NOT_FOUND', label: 'ไฟล์หาย', count: countsByStatus.NOT_FOUND },
    { key: 'FORBIDDEN', label: 'ไม่มีสิทธิ์', count: countsByStatus.FORBIDDEN },
    { key: 'INVALID_URL', label: 'ลิงก์ผิด', count: countsByStatus.INVALID_URL },
  ];

  const fullScanMode: Exclude<DriveLinkAuditScanMode, 'CHANGES'> =
    hasRootFolderConfigured ? 'HYBRID' : 'DIRECT';

  const lastScannedLabel = formatAuditDateTime(auditReport?.scannedAt);
  const lastRunActor =
    auditReport?.lastRunTrigger === 'CRON'
      ? 'อัตโนมัติ 04:00 น.'
      : auditReport?.scannedByName || '';
  const lastModeLabel =
    auditReport?.scanMode === 'CHANGES'
      ? 'Changes'
      : auditReport?.scanMode === 'RECHECK_BROKEN'
      ? 'ตรวจซ้ำที่เสีย'
      : 'เต็มคลัง';

  const resolvedDelta: DriveChangesDeltaSummary | null =
    lastDeltaSummary ??
    (auditReport?.scanMode === 'CHANGES' &&
    typeof auditReport.lastChangesEventCount === 'number'
      ? {
          matchedEventCount: auditReport.lastChangesEventCount,
          addedBrokenCount: auditReport.lastChangesAddedCount ?? 0,
          recoveredCount: auditReport.lastChangesRecoveredCount ?? 0,
        }
      : null);

  const progressBarWidth =
    progress.phase === 'INDEXING_FOLDER'
      ? '25%'
      : progress.phase === 'CHECKING_CHANGES'
      ? progress.totalToCheck > 0
        ? `${Math.max(20, progressPercent)}%`
        : '60%'
      : `${Math.max(4, progressPercent)}%`;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="ตรวจลิงก์ Google Drive เสีย"
      subtitle={
        auditReport && lastScannedLabel
          ? `อัปเดตล่าสุด ${lastScannedLabel}${
              lastRunActor ? ` · ${lastRunActor}` : ''
            } · ${lastModeLabel}`
          : `คลังลิงก์ Drive ${totalClipsWithDriveLink.toLocaleString()} รายการ · ตั้งตรวจอัตโนมัติทุกวัน 04:00 น.`
      }
      icon={<Link2Off className="w-4 h-4 text-rose-600" />}
      badge={
        brokenCount > 0 ? (
          <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-extrabold font-mono tabular-nums">
            {brokenCount.toLocaleString()} เสีย
          </span>
        ) : auditReport ? (
          <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">
            ปกติครบ
          </span>
        ) : undefined
      }
      maxWidthClass="max-w-4xl"
      bodyClassName="p-3.5 sm:p-4 bg-slate-50/70 space-y-3"
      footer={
        <div className="flex items-center justify-between gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-600 font-mono tabular-nums truncate">
            {brokenCount > 0
              ? `คงค้าง ${brokenCount.toLocaleString()} รายการ`
              : auditReport
              ? `ตรวจแล้ว ${auditReport.totalChecked.toLocaleString()} รายการ`
              : `พร้อมสแกน ${totalClipsWithDriveLink.toLocaleString()} คลิป`}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {brokenCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  onFilterInVault();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Filter className="w-3.5 h-3.5 shrink-0" />
                <span>กรองดูในคลังหลัก</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              ปิด
            </button>
          </div>
        </div>
      }
    >
      {/* Top Action & Connection Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {/* Drive Connection Indicator */}
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <GoogleDriveIcon className="w-4 h-4 shrink-0" />
            {isGoogleDriveConnected ? (
              <span className="font-semibold text-slate-700 truncate">
                เชื่อมต่อ Drive แล้ว
                {connectedDriveEmail ? ` (${connectedDriveEmail})` : ''}
              </span>
            ) : (
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-semibold text-amber-800 truncate">
                  ยังไม่เชื่อมต่อ Google Drive
                </span>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => void onConnectDrive()}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    เชื่อมต่อ Drive
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Smart Primary + Secondary Scan Trigger Controls */}
          <div className="flex items-center flex-wrap gap-1.5 shrink-0">
            {isScanning ? (
              <button
                type="button"
                onClick={onCancelScan}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3 h-3 fill-current shrink-0" />
                <span>หยุดสแกน</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={totalClipsWithDriveLink === 0}
                  onClick={() => void onSmartScan()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl ios-primary-btn disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer whitespace-nowrap"
                  title={
                    hasChangesCursor
                      ? 'ใช้ Google Drive Changes API ตรวจเฉพาะไฟล์ที่เปลี่ยนแปลงตั้งแต่รอบล่าสุด (< 1 วินาที)'
                      : 'สแกนตั้งต้นทั้งคลังเพื่อบันทึกจุดอ้างอิงสำหรับตรวจเฉพาะที่เปลี่ยนและรอบอัตโนมัติ 04:00 น.'
                  }
                >
                  {hasChangesCursor ? (
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>
                    {hasChangesCursor
                      ? 'ตรวจที่เปลี่ยน (เร็ว)'
                      : 'เริ่มสแกนตั้งต้น'}
                  </span>
                </button>

                {hasChangesCursor && (
                  <button
                    type="button"
                    disabled={totalClipsWithDriveLink === 0}
                    onClick={() => void onStartScan(fullScanMode)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer whitespace-nowrap"
                    title="สแกนตรวจทุกไฟล์ในคลังใหม่ทั้งหมดและรีเซ็ตจุดอ้างอิง Changes"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span>สแกนเต็มคลัง</span>
                  </button>
                )}

                {brokenCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void onStartScan('RECHECK_BROKEN')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold cursor-pointer whitespace-nowrap"
                    title="ตรวจซ้ำเฉพาะรายการที่กำลังเสียอยู่"
                  >
                    <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono tabular-nums">
                      ตรวจซ้ำที่เสีย ({brokenCount})
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Live Scan Progress Bar */}
        {isScanning && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-900 truncate">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 shrink-0" />
                <span className="truncate">{progress.currentLabel}</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-700 shrink-0">
                {progress.phase === 'INDEXING_FOLDER'
                  ? `${progress.indexedFileCount.toLocaleString()} ไฟล์`
                  : progress.phase === 'CHECKING_CHANGES'
                  ? progress.totalToCheck > 0
                    ? `${progress.checkedCount.toLocaleString()}/${progress.totalToCheck.toLocaleString()}`
                    : 'Changes API'
                  : `${progress.checkedCount.toLocaleString()}/${progress.totalToCheck.toLocaleString()} (${progressPercent}%)`}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-indigo-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-[width] duration-200"
                style={{ width: progressBarWidth }}
              />
            </div>
          </div>
        )}

        {/* Cloud Audit Metrics & Daily Cron Schedule Strip */}
        {!isScanning && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600">
            <span className="inline-flex items-center gap-1 text-indigo-700 font-semibold">
              <Clock className="w-3 h-3 shrink-0" />
              <span>อัตโนมัติทุกวัน 04:00 น.</span>
            </span>

            {auditReport && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  ตรวจแล้ว{' '}
                  <strong className="text-slate-900">
                    {auditReport.totalChecked.toLocaleString()}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-emerald-700">
                  ปกติ{' '}
                  <strong>
                    {Math.max(
                      0,
                      auditReport.totalChecked - brokenCount
                    ).toLocaleString()}
                  </strong>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={brokenCount > 0 ? 'text-rose-700 font-bold' : ''}
                >
                  ลิงก์เสีย <strong>{brokenCount.toLocaleString()}</strong>
                </span>
                {auditReport.skippedNoLinkCount > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span>
                      ไม่มีลิงก์{' '}
                      {auditReport.skippedNoLinkCount.toLocaleString()}
                    </span>
                  </>
                )}
              </>
            )}

            {resolvedDelta && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="text-slate-700">
                  รอบล่าสุด: เปลี่ยน {resolvedDelta.matchedEventCount.toLocaleString()}
                  {resolvedDelta.addedBrokenCount > 0
                    ? ` · เสียเพิ่ม ${resolvedDelta.addedBrokenCount.toLocaleString()}`
                    : ''}
                  {resolvedDelta.recoveredCount > 0
                    ? ` · กู้คืน ${resolvedDelta.recoveredCount.toLocaleString()}`
                    : ''}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Non-Destructive Scheduled Cron Warning (if last 04:00 run failed) */}
      {!isScanning && auditReport?.lastCronError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 flex items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold truncate">
              รอบตรวจอัตโนมัติ 04:00 น. ล่าสุดขัดข้อง: {auditReport.lastCronError}
            </span>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void onConnectDrive()}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold shrink-0 cursor-pointer whitespace-nowrap"
            >
              เชื่อมต่อ Drive ใหม่
            </button>
          )}
        </div>
      )}

      {/* Inline Error Banner with Retry */}
      {scanError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">{scanError}</span>
          </div>
          <button
            type="button"
            onClick={() => void onSmartScan()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 border border-rose-200 text-rose-800 font-bold shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>ลองใหม่</span>
          </button>
        </div>
      )}

      {/* Filter & Search Bar (when broken entries exist) */}
      {brokenCount > 0 && (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
          <div className="overflow-x-auto scrollbar-ultraslim">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-slate-200/90 font-mono tabular-nums text-xs">
              {statusTabs.map((tab) => {
                const isActive = statusTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusTab(tab.key);
                      setVisibleLimit(PAGE_CHUNK_SIZE);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[11px] opacity-85">
                      ({tab.count.toLocaleString()})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative sm:w-60 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(PAGE_CHUNK_SIZE);
              }}
              placeholder="ค้นหารหัส หรือชื่อคลิป..."
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="ล้างคำค้นหา"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body States: Empty / Healthy / Populated */}
      {brokenCount === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-8 text-center space-y-2.5">
          {auditReport ? (
            <>
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-extrabold text-slate-900">
                ลิงก์ Google Drive ทั้งหมดใช้งานได้ปกติ
              </p>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                ตรวจแล้ว {auditReport.totalChecked.toLocaleString()} คลิป · ไม่พบไฟล์หายหรืออยู่ในถังขยะ
              </p>
            </>
          ) : (
            <>
              <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-600 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <p className="text-sm font-extrabold text-slate-900">
                ยังไม่มีจุดอ้างอิงการสแกนลิงก์ Google Drive
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                กด &ldquo;เริ่มสแกนตั้งต้น&rdquo; ด้านบนครั้งแรกเพื่อให้ระบบจดจำจุดอ้างอิง จากนั้นรอบถัดไปและรอบอัตโนมัติ 04:00 น. จะตรวจเฉพาะไฟล์ที่เปลี่ยนในไม่ถึง 1 วินาที
              </p>
            </>
          )}
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 text-center space-y-2">
          <p className="text-xs font-bold text-slate-700">
            ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusTab('ALL');
              setSearchQuery('');
            }}
            className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
          >
            แสดงทั้งหมด
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {visibleEntries.map((entry) => (
            <DriveLinkAuditRow
              key={entry.footage.id}
              entry={entry}
              isBusy={Boolean(busyById[entry.footage.id])}
              feedback={feedbackById[entry.footage.id]}
              onUntrash={onUntrash}
              onRecheck={onRecheckSingle}
              onRelink={onRelink}
              onDelete={onDelete}
              onOpenTraceability={(fid) => {
                onOpenTraceability(fid);
              }}
            />
          ))}

          {filteredEntries.length > visibleLimit && (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_CHUNK_SIZE)}
                className="px-4 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-indigo-700 font-mono tabular-nums cursor-pointer"
              >
                แสดงเพิ่มอีก{' '}
                {Math.min(
                  PAGE_CHUNK_SIZE,
                  filteredEntries.length - visibleLimit
                ).toLocaleString()}{' '}
                รายการ (เหลือ{' '}
                {(filteredEntries.length - visibleLimit).toLocaleString()})
              </button>
            </div>
          )}
        </div>
      )}
    </BaseModal>
  );
};
