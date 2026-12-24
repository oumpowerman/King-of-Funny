import type { ComputedFootage } from './footage.types';
import { extractGoogleDriveFileId } from '../services/driveScannerService';
import { hasRealDriveLink } from '../utils/fileNameGenerator';

export type DriveLinkIssueStatus =
  | 'NOT_FOUND'
  | 'TRASHED'
  | 'FORBIDDEN'
  | 'INVALID_URL';

export type DriveLinkAuditScanMode =
  | 'CHANGES'
  | 'HYBRID'
  | 'DIRECT'
  | 'RECHECK_BROKEN';

export type DriveLinkAuditTrigger = 'MANUAL' | 'CRON';

export interface DriveLinkAuditIssue {
  footageId: string;
  fileId: string | null;
  status: DriveLinkIssueStatus;
  httpStatus?: number;
  driveFileName?: string;
  canUntrash?: boolean;
  errorMessage?: string;
  checkedAt: string;
}

export interface DriveLinkAuditReport {
  version: number;
  scannedAt: string;
  scannedByName?: string;
  scannedByEmail?: string;
  scanMode: DriveLinkAuditScanMode;
  lastRunTrigger?: DriveLinkAuditTrigger;
  totalChecked: number;
  healthyCount: number;
  skippedNoLinkCount: number;
  folderIndexedCount: number;
  changesPageToken?: string;
  changesSyncedAt?: string;
  lastChangesEventCount?: number;
  lastChangesAddedCount?: number;
  lastChangesRecoveredCount?: number;
  lastCronError?: string | null;
  issuesByFootageId: Record<string, DriveLinkAuditIssue>;
}

export type DriveLinkAuditPhase =
  | 'IDLE'
  | 'CHECKING_CHANGES'
  | 'INDEXING_FOLDER'
  | 'VERIFYING_FILES'
  | 'SAVING'
  | 'DONE'
  | 'CANCELLED';

export interface DriveLinkAuditProgress {
  phase: DriveLinkAuditPhase;
  foldersScanned: number;
  indexedFileCount: number;
  checkedCount: number;
  totalToCheck: number;
  brokenCount: number;
  currentLabel: string;
}

export interface ReconciledDriveIssueEntry {
  footage: ComputedFootage;
  issue: DriveLinkAuditIssue;
}

export interface DriveIssueMeta {
  label: string;
  shortLabel: string;
  badgeClass: string;
  hint: string;
}

export const DRIVE_LINK_ISSUE_META: Record<DriveLinkIssueStatus, DriveIssueMeta> = {
  NOT_FOUND: {
    label: 'ไฟล์หาย / ลบถาวร (404)',
    shortLabel: 'ไฟล์หาย (404)',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200/90',
    hint: 'ไม่พบไฟล์ใน Google Drive แล้ว อาจถูกลบถาวรหรือลิงก์ผิด',
  },
  TRASHED: {
    label: 'อยู่ในถังขยะ Drive',
    shortLabel: 'อยู่ในถังขยะ',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200/90',
    hint: 'ไฟล์ยังอยู่ในถังขยะ Google Drive สามารถกู้คืนให้ลิงก์เดิมกลับมาใช้ได้',
  },
  FORBIDDEN: {
    label: 'ไม่มีสิทธิ์เข้าถึง (403)',
    shortLabel: 'ไม่มีสิทธิ์ (403)',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200/90',
    hint: 'ไฟล์อาจถูกปิดแชร์หรืออยู่ในบัญชี Google อื่นที่ทีมไม่มีสิทธิ์เปิดดู',
  },
  INVALID_URL: {
    label: 'ลิงก์ผิดรูปแบบ',
    shortLabel: 'ลิงก์ผิดรูปแบบ',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300/90',
    hint: 'ไม่พบรหัสไฟล์ Google Drive ในลิงก์ที่บันทึกไว้',
  },
};

/**
 * Reconciles a cloud-saved audit report against live footage records.
 * Automatically filters out deleted clips, clips whose Drive link was removed,
 * or clips whose Drive file ID has since been replaced by a teammate.
 */
export function reconcileDriveLinkAuditIssues(
  report: DriveLinkAuditReport | undefined | null,
  computedFootage: readonly ComputedFootage[]
): {
  activeIssuesById: Record<string, DriveLinkAuditIssue>;
  activeEntries: ReconciledDriveIssueEntry[];
  countsByStatus: Record<DriveLinkIssueStatus, number>;
} {
  const activeIssuesById: Record<string, DriveLinkAuditIssue> = {};
  const activeEntries: ReconciledDriveIssueEntry[] = [];
  const countsByStatus: Record<DriveLinkIssueStatus, number> = {
    NOT_FOUND: 0,
    TRASHED: 0,
    FORBIDDEN: 0,
    INVALID_URL: 0,
  };

  if (!report?.issuesByFootageId) {
    return { activeIssuesById, activeEntries, countsByStatus };
  }

  for (let i = 0; i < computedFootage.length; i++) {
    const ft = computedFootage[i];
    const issue = report.issuesByFootageId[ft.id];
    if (!issue) continue;

    // If Drive link was cleared completely, it's now handled by Missing Drive Queue
    if (!hasRealDriveLink(ft.driveFileUrl)) continue;

    // If a teammate already replaced the Drive URL with a different fileId, treat old failure as resolved
    const currentFileId = extractGoogleDriveFileId(ft.driveFileUrl);
    if (issue.status === 'INVALID_URL') {
      if (currentFileId) continue;
    } else if (issue.fileId && currentFileId && currentFileId !== issue.fileId) {
      continue;
    }

    activeIssuesById[ft.id] = issue;
    activeEntries.push({ footage: ft, issue });
    countsByStatus[issue.status] += 1;
  }

  // Sort: TRASHED first (recoverable!), then NOT_FOUND, FORBIDDEN, INVALID_URL; within each, higher EP usage first
  const priority: Record<DriveLinkIssueStatus, number> = {
    TRASHED: 0,
    NOT_FOUND: 1,
    FORBIDDEN: 2,
    INVALID_URL: 3,
  };

  activeEntries.sort((a, b) => {
    const pDiff = priority[a.issue.status] - priority[b.issue.status];
    if (pDiff !== 0) return pDiff;
    const usageDiff = b.footage.usageHistory.length - a.footage.usageHistory.length;
    if (usageDiff !== 0) return usageDiff;
    return a.footage.id.localeCompare(b.footage.id, undefined, { numeric: true });
  });

  return { activeIssuesById, activeEntries, countsByStatus };
}
