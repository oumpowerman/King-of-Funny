import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Link2Off,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  DRIVE_LINK_ISSUE_META,
  DriveLinkIssueStatus,
  ReconciledDriveIssueEntry,
} from '../../../types/driveLinkAudit.types';
import type { DriveItemFeedback } from './useDriveLinkAudit';

interface DriveLinkAuditRowProps {
  entry: ReconciledDriveIssueEntry;
  isBusy: boolean;
  feedback?: DriveItemFeedback;
  onUntrash: (footageId: string) => Promise<void>;
  onRecheck: (footageId: string) => Promise<void>;
  onRelink: (footageId: string, newDriveUrl: string) => Promise<boolean>;
  onDelete: (footageId: string) => void;
  onOpenTraceability: (footageId: string) => void;
}

function renderStatusIcon(status: DriveLinkIssueStatus) {
  switch (status) {
    case 'TRASHED':
      return <Trash2 className="w-3 h-3 shrink-0" />;
    case 'FORBIDDEN':
      return <Lock className="w-3 h-3 shrink-0" />;
    case 'INVALID_URL':
      return <AlertTriangle className="w-3 h-3 shrink-0" />;
    case 'NOT_FOUND':
    default:
      return <Link2Off className="w-3 h-3 shrink-0" />;
  }
}

export const DriveLinkAuditRow: React.FC<DriveLinkAuditRowProps> = React.memo(
  ({
    entry,
    isBusy,
    feedback,
    onUntrash,
    onRecheck,
    onRelink,
    onDelete,
    onOpenTraceability,
  }) => {
    const { footage, issue } = entry;
    const meta = DRIVE_LINK_ISSUE_META[issue.status];

    const [isEditingLink, setIsEditingLink] = useState(false);
    const [draftUrl, setDraftUrl] = useState(footage.driveFileUrl || '');
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [copiedName, setCopiedName] = useState(false);

    const usedEpisodes = footage.usageHistory || [];
    const episodePreviewIds = usedEpisodes.slice(0, 3).map((u) => u.episodeId);
    const remainingEpCount = Math.max(0, usedEpisodes.length - episodePreviewIds.length);
    const fileLabel = issue.driveFileName || footage.standardFileName || footage.id;

    const handleSaveRelink = async () => {
      if (!draftUrl.trim() || isBusy) return;
      const ok = await onRelink(footage.id, draftUrl);
      if (ok) {
        setIsEditingLink(false);
      }
    };

    const handleCopyFileName = () => {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        void navigator.clipboard.writeText(fileLabel).then(() => {
          setCopiedName(true);
          window.setTimeout(() => setCopiedName(false), 1800);
        });
      }
    };

    return (
      <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 space-y-2">
        {/* Top Row: Identity + Status + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 min-w-0">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-mono text-xs font-extrabold text-slate-800 tabular-nums shrink-0">
                {footage.id}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold shrink-0 ${meta.badgeClass}`}
                title={issue.errorMessage || meta.hint}
              >
                {renderStatusIcon(issue.status)}
                <span>{meta.shortLabel}</span>
              </span>
              <span className="text-xs sm:text-sm font-bold text-slate-900 truncate min-w-0">
                {footage.title}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 min-w-0">
              <span className="font-mono truncate max-w-[260px] sm:max-w-[340px]">
                {fileLabel}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              {usedEpisodes.length > 0 ? (
                <span className="font-semibold text-amber-800 font-mono tabular-nums">
                  ใช้ใน {usedEpisodes.length} EP ({episodePreviewIds.join(', ')}
                  {remainingEpCount > 0 ? ` +${remainingEpCount}` : ''})
                </span>
              ) : (
                <span className="text-slate-500">ยังไม่เคยใช้ใน EP</span>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-1.5 shrink-0">
            {issue.status === 'TRASHED' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void onUntrash(footage.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                title="สั่งกู้คืนไฟล์ออกจากถังขยะ Google Drive ทันที"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>กู้จากถังขยะ</span>
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setIsConfirmingDelete(false);
                setDraftUrl(footage.driveFileUrl || '');
                setIsEditingLink((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                isEditingLink
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white hover:bg-indigo-50 text-indigo-800 border-indigo-200'
              }`}
              title="วางลิงก์ Google Drive ใหม่"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>แก้ลิงก์</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => void onRecheck(footage.id)}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="ตรวจสถานะไฟล์นี้ซ้ำ"
              title="ตรวจซ้ำไฟล์นี้"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => onOpenTraceability(footage.id)}
              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              aria-label="เปิดรายละเอียดฟุตเทจ"
              title="เปิดรายละเอียดฟุตเทจ"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setIsEditingLink(false);
                setIsConfirmingDelete((prev) => !prev);
              }}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isConfirmingDelete
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-700'
              }`}
              aria-label="ลบฟุตเทจนี้ออกจากคลัง"
              title="ลบฟุตเทจออกจากคลัง"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Inline Relink Input */}
        {isEditingLink && (
          <div className="pt-1.5 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
            <input
              type="url"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSaveRelink();
                } else if (e.key === 'Escape') {
                  setIsEditingLink(false);
                }
              }}
              placeholder="วางลิงก์ Google Drive ใหม่ (https://drive.google.com/file/d/...)"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-slate-50 border border-indigo-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white"
              autoFocus
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isBusy || !draftUrl.trim()}
                onClick={() => void handleSaveRelink()}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                {isBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>ตรวจและบันทึก</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingLink(false)}
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 flex items-center justify-center cursor-pointer"
                aria-label="ยกเลิกการแก้ลิงก์"
                title="ยกเลิก"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Inline Delete Confirmation with Explicit EP Usage Warning */}
        {isConfirmingDelete && (
          <div className="rounded-lg border border-rose-200 bg-rose-50/90 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 min-w-0 text-rose-900">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold">
                  ยืนยันลบ {footage.id} ออกจากคลังฟุตเทจ?
                </p>
                {usedEpisodes.length > 0 ? (
                  <p className="text-[11px] text-rose-800 mt-0.5">
                    คำเตือน: คลิปนี้ถูกอ้างอิงอยู่ใน{' '}
                    <span className="font-mono font-bold tabular-nums">
                      {usedEpisodes.length} EP
                    </span>{' '}
                    ({usedEpisodes.map((u) => u.episodeId).join(', ')})
                  </p>
                ) : (
                  <p className="text-[11px] text-rose-800/90 mt-0.5">
                    คลิปนี้ยังไม่เคยใช้ในตอนใด ลบได้โดยไม่กระทบประวัติ EP
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsConfirmingDelete(false);
                  onDelete(footage.id);
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                ยืนยันลบ
              </button>
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
                className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold text-xs cursor-pointer whitespace-nowrap"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {/* Per-item Feedback + Scope-Restricted Trash Fallback */}
        {feedback && (
          <div
            className={`rounded-lg border px-2.5 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              feedback.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : feedback.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <span className="font-medium">{feedback.message}</span>

            {feedback.scopeRestricted && (
              <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyFileName}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100/70 border border-amber-300 text-amber-950 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  {copiedName ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{copiedName ? 'คัดลอกชื่อไฟล์แล้ว' : 'คัดลอกชื่อไฟล์'}</span>
                </button>

                <a
                  href="https://drive.google.com/drive/trash"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] whitespace-nowrap"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>เปิดถังขยะ Drive</span>
                </a>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void onRecheck(footage.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>ตรวจซ้ำ</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

DriveLinkAuditRow.displayName = 'DriveLinkAuditRow';
