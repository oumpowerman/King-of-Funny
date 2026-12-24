import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import {
  runDriveLinkAuditScan,
  untrashGoogleDriveFile,
  verifySingleDriveFile,
} from '../../../services/driveLinkAuditService';
import { runDriveChangesAuditScan } from '../../../services/driveLinkChangesAudit';
import { extractGoogleDriveFileId } from '../../../services/driveScannerService';
import {
  DriveLinkAuditIssue,
  DriveLinkAuditProgress,
  DriveLinkAuditReport,
  DriveLinkAuditScanMode,
  reconcileDriveLinkAuditIssues,
} from '../../../types/driveLinkAudit.types';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';

export interface DriveItemFeedback {
  tone: 'success' | 'warning' | 'error';
  message: string;
  scopeRestricted?: boolean;
}

export interface DriveChangesDeltaSummary {
  matchedEventCount: number;
  addedBrokenCount: number;
  recoveredCount: number;
}

const INITIAL_PROGRESS: DriveLinkAuditProgress = {
  phase: 'IDLE',
  foldersScanned: 0,
  indexedFileCount: 0,
  checkedCount: 0,
  totalToCheck: 0,
  brokenCount: 0,
  currentLabel: '',
};

export function useDriveLinkAudit() {
  const {
    computedFootage,
    settings,
    updateSettings,
    updateFootage,
    deleteFootage,
  } = useCMS();
  const {
    driveAccessToken,
    connectedDriveEmail,
    isGoogleDriveConnected,
    isAdmin,
    currentUser,
    signInWithGoogle,
    refreshDriveTokenSilently,
  } = useAuth();

  const [isScanning, setIsScanning] = useState(false);
  const [progress, setProgress] =
    useState<DriveLinkAuditProgress>(INITIAL_PROGRESS);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastDeltaSummary, setLastDeltaSummary] =
    useState<DriveChangesDeltaSummary | null>(null);
  const [busyById, setBusyById] = useState<Record<string, boolean>>({});
  const [feedbackById, setFeedbackById] = useState<
    Record<string, DriveItemFeedback>
  >({});

  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const auditReport = settings.driveLinkAudit ?? null;
  const hasRootFolderConfigured = Boolean(settings.driveRootFolderUrl?.trim());
  const hasChangesCursor = Boolean(auditReport?.changesPageToken);

  const reconciled = useMemo(
    () => reconcileDriveLinkAuditIssues(auditReport, computedFootage),
    [auditReport, computedFootage]
  );

  const totalClipsWithDriveLink = useMemo(() => {
    let count = 0;
    for (let i = 0; i < computedFootage.length; i++) {
      if (hasRealDriveLink(computedFootage[i].driveFileUrl)) {
        count += 1;
      }
    }
    return count;
  }, [computedFootage]);

  const setItemBusy = useCallback((footageId: string, busy: boolean) => {
    setBusyById((prev) => {
      if (busy) return { ...prev, [footageId]: true };
      const next = { ...prev };
      delete next[footageId];
      return next;
    });
  }, []);

  const setItemFeedback = useCallback(
    (footageId: string, feedback: DriveItemFeedback | null) => {
      setFeedbackById((prev) => {
        if (!feedback) {
          const next = { ...prev };
          delete next[footageId];
          return next;
        }
        return { ...prev, [footageId]: feedback };
      });
    },
    []
  );

  const ensureDriveToken = useCallback(async (): Promise<string> => {
    if (driveAccessToken) return driveAccessToken;
    const silent = await refreshDriveTokenSilently();
    if (silent) return silent;
    if (isAdmin) {
      return await signInWithGoogle();
    }
    throw new Error(
      'ยังไม่ได้เชื่อมต่อ Google Drive กลางของสตูดิโอ กรุณาแจ้ง Admin เพื่อเชื่อมต่อสิทธิ์ Google Drive ก่อนสแกน'
    );
  }, [driveAccessToken, refreshDriveTokenSilently, isAdmin, signInWithGoogle]);

  /**
   * Patches only the affected footageId inside `settings.driveLinkAudit` and commits to shared cloud.
   */
  const patchAuditIssue = useCallback(
    (footageId: string, nextIssue: DriveLinkAuditIssue | null) => {
      const currentReport = settings.driveLinkAudit;
      if (!currentReport) return;

      const nextIssues = { ...currentReport.issuesByFootageId };
      if (nextIssue) {
        nextIssues[footageId] = nextIssue;
      } else {
        delete nextIssues[footageId];
      }

      const nextBrokenCount = Object.keys(nextIssues).length;
      const updatedReport: DriveLinkAuditReport = {
        ...currentReport,
        version: (currentReport.version || 0) + 1,
        healthyCount: Math.max(0, currentReport.totalChecked - nextBrokenCount),
        issuesByFootageId: nextIssues,
      };
      updateSettings({ driveLinkAudit: updatedReport });
    },
    [settings.driveLinkAudit, updateSettings]
  );

  const startScan = useCallback(
    async (mode: DriveLinkAuditScanMode) => {
      if (isScanning) return;
      setScanError(null);
      setFeedbackById({});
      setLastDeltaSummary(null);

      let token: string;
      try {
        token = await ensureDriveToken();
      } catch (err) {
        setScanError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถเชื่อมต่อ Google Drive ได้'
        );
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsScanning(true);

      const actorName =
        currentUser?.displayName || currentUser?.email || 'สมาชิกทีม';
      const actorEmail = currentUser?.email || undefined;
      const fullFallbackMode: Exclude<DriveLinkAuditScanMode, 'CHANGES'> =
        hasRootFolderConfigured ? 'HYBRID' : 'DIRECT';

      try {
        let effectiveFullMode: Exclude<DriveLinkAuditScanMode, 'CHANGES'> | null =
          mode === 'CHANGES' ? null : mode;

        if (mode === 'CHANGES') {
          if (auditReport?.changesPageToken) {
            setProgress({
              phase: 'CHECKING_CHANGES',
              foldersScanned: 0,
              indexedFileCount: 0,
              checkedCount: 0,
              totalToCheck: 0,
              brokenCount: reconciled.activeEntries.length,
              currentLabel: 'กำลังถาม Google Drive หาเฉพาะไฟล์ที่เปลี่ยนแปลง...',
            });

            const changesResult = await runDriveChangesAuditScan({
              footages: computedFootage,
              accessToken: token,
              startPageToken: auditReport.changesPageToken,
              existingReport: auditReport,
              actorName,
              actorEmail,
              onProgress: (p) => setProgress(p),
              signal: controller.signal,
            });

            if (changesResult.ok) {
              setProgress((prev) => ({
                ...prev,
                phase: 'SAVING',
                currentLabel: 'กำลังอัปเดตผลตรวจขึ้นคลาวด์ให้ทั้งทีม...',
              }));

              updateSettings({ driveLinkAudit: changesResult.report });
              setLastDeltaSummary({
                matchedEventCount: changesResult.matchedEventCount,
                addedBrokenCount: changesResult.addedBrokenCount,
                recoveredCount: changesResult.recoveredCount,
              });

              setProgress({
                phase: 'DONE',
                foldersScanned: 0,
                indexedFileCount: changesResult.report.folderIndexedCount,
                checkedCount: changesResult.report.totalChecked,
                totalToCheck: changesResult.report.totalChecked,
                brokenCount: Object.keys(changesResult.report.issuesByFootageId)
                  .length,
                currentLabel:
                  changesResult.matchedEventCount === 0
                    ? 'ตรวจเสร็จแล้ว ไม่มีการเปลี่ยนแปลงในคลัง'
                    : 'อัปเดตสถานะที่เปลี่ยนแปลงขึ้นคลาวด์เรียบร้อย',
              });
              return;
            }

            // Expired/invalid Changes cursor → seamlessly run baseline full scan
            effectiveFullMode = fullFallbackMode;
            setProgress({
              phase:
                fullFallbackMode === 'HYBRID'
                  ? 'INDEXING_FOLDER'
                  : 'VERIFYING_FILES',
              foldersScanned: 0,
              indexedFileCount: 0,
              checkedCount: 0,
              totalToCheck: totalClipsWithDriveLink,
              brokenCount: 0,
              currentLabel:
                'จุดอ้างอิง Changes หมดอายุ กำลังสแกนเต็มคลังตั้งต้นใหม่...',
            });
          } else {
            effectiveFullMode = fullFallbackMode;
          }
        }

        const runMode = effectiveFullMode ?? fullFallbackMode;

        setProgress({
          phase: runMode === 'HYBRID' ? 'INDEXING_FOLDER' : 'VERIFYING_FILES',
          foldersScanned: 0,
          indexedFileCount: 0,
          checkedCount: 0,
          totalToCheck:
            runMode === 'RECHECK_BROKEN'
              ? reconciled.activeEntries.length
              : totalClipsWithDriveLink,
          brokenCount: 0,
          currentLabel: 'กำลังเตรียมรายการฟุตเทจ...',
        });

        const report = await runDriveLinkAuditScan({
          footages: computedFootage,
          accessToken: token,
          rootFolderUrl: settings.driveRootFolderUrl,
          mode: runMode,
          existingIssuesById: reconciled.activeIssuesById,
          existingChangesPageToken: auditReport?.changesPageToken,
          actorName,
          actorEmail,
          previousVersion: auditReport?.version || 0,
          onProgress: (p) => setProgress(p),
          signal: controller.signal,
        });

        setProgress((prev) => ({
          ...prev,
          phase: 'SAVING',
          currentLabel: 'กำลังบันทึกผลสแกนขึ้นคลาวด์ให้ทั้งทีม...',
        }));

        updateSettings({ driveLinkAudit: report });

        setProgress({
          phase: 'DONE',
          foldersScanned: 0,
          indexedFileCount: report.folderIndexedCount,
          checkedCount: report.totalChecked,
          totalToCheck: report.totalChecked,
          brokenCount: Object.keys(report.issuesByFootageId).length,
          currentLabel: 'สแกนและอัปเดตสถานะขึ้นคลาวด์เรียบร้อย',
        });
      } catch (err) {
        const isCancelled =
          err instanceof DOMException
            ? err.name === 'AbortError'
            : err instanceof Error && err.name === 'AbortError';
        if (isCancelled) {
          setProgress((prev) => ({
            ...prev,
            phase: 'CANCELLED',
            currentLabel: 'ยกเลิกการสแกนแล้ว',
          }));
        } else {
          setScanError(
            err instanceof Error
              ? err.message
              : 'เกิดข้อผิดพลาดระหว่างสแกนลิงก์ Google Drive'
          );
          setProgress((prev) => ({ ...prev, phase: 'IDLE' }));
        }
      } finally {
        abortControllerRef.current = null;
        setIsScanning(false);
      }
    },
    [
      isScanning,
      ensureDriveToken,
      hasRootFolderConfigured,
      auditReport,
      reconciled.activeEntries.length,
      reconciled.activeIssuesById,
      totalClipsWithDriveLink,
      computedFootage,
      settings.driveRootFolderUrl,
      currentUser?.displayName,
      currentUser?.email,
      updateSettings,
    ]
  );

  const runSmartScan = useCallback(async () => {
    const mode: DriveLinkAuditScanMode = hasChangesCursor
      ? 'CHANGES'
      : hasRootFolderConfigured
      ? 'HYBRID'
      : 'DIRECT';
    await startScan(mode);
  }, [hasChangesCursor, hasRootFolderConfigured, startScan]);

  const cancelScan = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const recheckSingleClip = useCallback(
    async (footageId: string) => {
      const target = computedFootage.find((ft) => ft.id === footageId);
      if (!target) return;

      setItemBusy(footageId, true);
      setItemFeedback(footageId, null);

      try {
        const fileId = extractGoogleDriveFileId(target.driveFileUrl);
        if (!fileId) {
          patchAuditIssue(footageId, {
            footageId,
            fileId: null,
            status: 'INVALID_URL',
            errorMessage: 'ไม่พบรหัสไฟล์ Google Drive ในลิงก์',
            checkedAt: new Date().toISOString(),
          });
          setItemFeedback(footageId, {
            tone: 'error',
            message: 'ลิงก์ยังไม่มีรหัสไฟล์ Google Drive ที่ถูกต้อง',
          });
          return;
        }

        const token = await ensureDriveToken();
        const res = await verifySingleDriveFile({ fileId, accessToken: token });
        if (res.ok) {
          patchAuditIssue(footageId, null);
          setItemFeedback(footageId, {
            tone: 'success',
            message: 'ไฟล์กลับมาใช้งานได้ปกติแล้ว',
          });
        } else {
          patchAuditIssue(footageId, {
            footageId,
            fileId,
            status: res.status,
            httpStatus: res.httpStatus,
            driveFileName: res.driveFileName,
            canUntrash: res.canUntrash,
            errorMessage: res.errorMessage,
            checkedAt: new Date().toISOString(),
          });
          setItemFeedback(footageId, {
            tone: 'warning',
            message: res.errorMessage || 'ไฟล์ยังไม่พร้อมใช้งาน',
          });
        }
      } catch (err) {
        setItemFeedback(footageId, {
          tone: 'error',
          message:
            err instanceof Error ? err.message : 'ตรวจซ้ำไฟล์ไม่สำเร็จ',
        });
      } finally {
        setItemBusy(footageId, false);
      }
    },
    [computedFootage, ensureDriveToken, patchAuditIssue, setItemBusy, setItemFeedback]
  );

  const untrashClip = useCallback(
    async (footageId: string) => {
      const target = computedFootage.find((ft) => ft.id === footageId);
      if (!target) return;
      const fileId = extractGoogleDriveFileId(target.driveFileUrl);
      if (!fileId) return;

      setItemBusy(footageId, true);
      setItemFeedback(footageId, null);

      try {
        const token = await ensureDriveToken();
        const result = await untrashGoogleDriveFile({
          fileId,
          accessToken: token,
        });

        if (result.ok) {
          patchAuditIssue(footageId, null);
          setItemFeedback(footageId, {
            tone: 'success',
            message: 'กู้คืนไฟล์ออกจากถังขยะ Drive สำเร็จ ลิงก์เดิมใช้ได้แล้ว',
          });
        } else {
          setItemFeedback(footageId, {
            tone: result.scopeRestricted ? 'warning' : 'error',
            scopeRestricted: result.scopeRestricted,
            message:
              result.errorMessage || 'ไม่สามารถกู้คืนไฟล์จากถังขยะได้',
          });
        }
      } catch (err) {
        setItemFeedback(footageId, {
          tone: 'error',
          message:
            err instanceof Error ? err.message : 'กู้คืนไฟล์จากถังขยะไม่สำเร็จ',
        });
      } finally {
        setItemBusy(footageId, false);
      }
    },
    [computedFootage, ensureDriveToken, patchAuditIssue, setItemBusy, setItemFeedback]
  );

  const relinkClip = useCallback(
    async (footageId: string, newDriveUrl: string): Promise<boolean> => {
      const trimmed = newDriveUrl.trim();
      const newFileId = extractGoogleDriveFileId(trimmed);
      if (!newFileId) {
        setItemFeedback(footageId, {
          tone: 'error',
          message: 'กรุณาวางลิงก์ไฟล์ Google Drive ที่มีรหัสไฟล์ถูกต้อง',
        });
        return false;
      }

      setItemBusy(footageId, true);
      setItemFeedback(footageId, null);

      try {
        const token = driveAccessToken || (await refreshDriveTokenSilently());
        let verifiedThumbnail: string | undefined;
        if (token) {
          const check = await verifySingleDriveFile({
            fileId: newFileId,
            accessToken: token,
          });
          if (!check.ok) {
            setItemFeedback(footageId, {
              tone: 'error',
              message: `ลิงก์ใหม่ยังเข้าไม่ได้ (${check.errorMessage || check.status})`,
            });
            return false;
          }
          verifiedThumbnail = check.thumbnailLink;
        }

        const saveRes = await updateFootage(footageId, {
          driveFileUrl: trimmed,
          ...(verifiedThumbnail ? { thumbnailUrl: verifiedThumbnail } : {}),
        });

        if (!saveRes.ok) {
          setItemFeedback(footageId, {
            tone: 'error',
            message: saveRes.error || 'บันทึกลิงก์ใหม่ไม่สำเร็จ',
          });
          return false;
        }

        patchAuditIssue(footageId, null);
        setItemFeedback(footageId, {
          tone: 'success',
          message: 'อัปเดตลิงก์ Google Drive ใหม่เรียบร้อยแล้ว',
        });
        return true;
      } catch (err) {
        setItemFeedback(footageId, {
          tone: 'error',
          message:
            err instanceof Error ? err.message : 'บันทึกลิงก์ใหม่ไม่สำเร็จ',
        });
        return false;
      } finally {
        setItemBusy(footageId, false);
      }
    },
    [
      driveAccessToken,
      refreshDriveTokenSilently,
      updateFootage,
      patchAuditIssue,
      setItemBusy,
      setItemFeedback,
    ]
  );

  const deleteBrokenClip = useCallback(
    (footageId: string) => {
      deleteFootage(footageId);
      patchAuditIssue(footageId, null);
      setItemFeedback(footageId, null);
    },
    [deleteFootage, patchAuditIssue, setItemFeedback]
  );

  const connectGoogleDrive = useCallback(async () => {
    setScanError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : 'เชื่อมต่อ Google Drive ไม่สำเร็จ'
      );
    }
  }, [signInWithGoogle]);

  return {
    auditReport,
    activeEntries: reconciled.activeEntries,
    activeIssuesById: reconciled.activeIssuesById,
    countsByStatus: reconciled.countsByStatus,
    brokenCount: reconciled.activeEntries.length,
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
    runSmartScan,
    startScan,
    cancelScan,
    recheckSingleClip,
    untrashClip,
    relinkClip,
    deleteBrokenClip,
    connectGoogleDrive,
  };
}
