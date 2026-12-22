import { useCallback, useRef, useState } from 'react';
import {
  DriveAutoUploadConfig,
  ItemAutoUploadProgress,
  detectSocialPlatform,
  executeAutoDriveUploadForFootage,
  getSocialPlatformLabel,
} from '../../../services/socialDriveAutoUploadService';
import {
  RapidApiQuotaSnapshot,
  SocialExtractError,
  SocialExtractErrorCode,
  formatQuotaResetCountdown,
  getFriendlyErrorLabel,
  isRapidApiBlockingErrorCode,
  loadSocialProviderHealth,
} from '../../../services/socialProviderHealthService';
import type { Footage } from '../../../types/footage.types';
import {
  generateStandardFileName,
  hasRealDriveLink,
} from '../../../utils/fileNameGenerator';
import type { BatchLocalVideoDraft } from '../../../utils/batchLocalMp4Matcher';
import type { BatchQueueStatus } from './DriveAutoUploadControlPanel';

export interface LocalBatchUploadStatus {
  isRunning: boolean;
  total: number;
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  currentDraftId?: string;
  currentFootageId?: string;
  currentFileName?: string;
  authError?: boolean;
}

const EMPTY_BATCH_STATUS: BatchQueueStatus = {
  isRunning: false,
  total: 0,
  processed: 0,
  succeeded: 0,
  skipped: 0,
  failed: 0,
  completedDurationsMs: [],
  haltAlert: null,
};

const EMPTY_LOCAL_BATCH_STATUS: LocalBatchUploadStatus = {
  isRunning: false,
  total: 0,
  processed: 0,
  succeeded: 0,
  failed: 0,
  skipped: 0,
  authError: false,
};

interface UseQuickDriveBatchUploadParams {
  driveAccessToken: string | null;
  autoUploadConfig: DriveAutoUploadConfig;
  eligibleSocialQueueItems: Footage[];
  getFieldValue: <K extends keyof Footage>(
    id: string,
    field: K,
    fallback: Footage[K]
  ) => Footage[K];
  scheduleUpdate: (
    id: string,
    patch: Partial<Footage>,
    options?: { immediate?: boolean }
  ) => void;
  onConnectGoogleDrive: () => Promise<void>;
}

export function useQuickDriveBatchUpload({
  driveAccessToken,
  autoUploadConfig,
  eligibleSocialQueueItems,
  getFieldValue,
  scheduleUpdate,
  onConnectGoogleDrive,
}: UseQuickDriveBatchUploadParams) {
  const [itemUploadProgressMap, setItemUploadProgressMap] = useState<
    Record<string, ItemAutoUploadProgress>
  >({});
  const [batchStatus, setBatchStatus] =
    useState<BatchQueueStatus>(EMPTY_BATCH_STATUS);
  const [localBatchUploadStatus, setLocalBatchUploadStatus] =
    useState<LocalBatchUploadStatus>(EMPTY_LOCAL_BATCH_STATUS);
  const batchAbortRef = useRef<boolean>(false);
  const localBatchAbortRef = useRef<boolean>(false);

  const resetBatchState = useCallback(() => {
    setItemUploadProgressMap({});
    setBatchStatus(EMPTY_BATCH_STATUS);
    setLocalBatchUploadStatus(EMPTY_LOCAL_BATCH_STATUS);
    batchAbortRef.current = false;
    localBatchAbortRef.current = false;
  }, []);

  const abortBatch = useCallback(() => {
    batchAbortRef.current = true;
    localBatchAbortRef.current = true;
  }, []);

  const updateItemProgress = useCallback(
    (footageId: string, progress: ItemAutoUploadProgress) => {
      setItemUploadProgressMap((prev) => ({
        ...prev,
        [footageId]: progress,
      }));
    },
    []
  );

  const handleSingleItemAutoUpload = useCallback(
    async (
      ft: Footage,
      localVideoFile?: File,
      options?: { skipRapidApi?: boolean }
    ): Promise<{
      ok: boolean;
      errorCode?: SocialExtractErrorCode;
      errorMessage?: string;
      rapidApiQuota?: RapidApiQuotaSnapshot | null;
    }> => {
      const liveTitle = getFieldValue(ft.id, 'title', ft.title);
      const liveStandardFileName = generateStandardFileName(ft.id, liveTitle);

      if (!driveAccessToken) {
        const msg = 'กดปุ่ม "เชื่อม Drive" ด้านบนก่อนอัปโหลด';
        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: 'ยังไม่เชื่อมต่อ Google Drive',
          errorMessage: msg,
          errorCode: 'DRIVE_AUTH_EXPIRED',
        });
        return {
          ok: false,
          errorCode: 'DRIVE_AUTH_EXPIRED',
          errorMessage: msg,
        };
      }

      try {
        const completed = await executeAutoDriveUploadForFootage({
          accessToken: driveAccessToken,
          config: autoUploadConfig,
          footageId: ft.id,
          footageTitle: liveTitle,
          footageCreatedAt: ft.createdAt,
          ingestionFlow: ft.ingestionFlow,
          socialUrl: ft.originalUrl,
          standardFileName: liveStandardFileName,
          localVideoFile,
          skipRapidApi: options?.skipRapidApi,
          onProgress: (prog) => {
            updateItemProgress(ft.id, prog);
            setBatchStatus((prev) =>
              prev.isRunning && prev.currentFootageId === ft.id
                ? { ...prev, currentPhase: prog.phase }
                : prev
            );
          },
        });

        scheduleUpdate(
          ft.id,
          {
            driveFileUrl: completed.webViewLink,
            standardFileName: completed.fileName,
          },
          { immediate: true }
        );
        return {
          ok: true,
          rapidApiQuota: completed.rapidApiQuota,
        };
      } catch (err) {
        const extractErr = err instanceof SocialExtractError ? err : null;
        const errorCode: SocialExtractErrorCode =
          extractErr?.errorCode || 'UNKNOWN_ERROR';
        const msg =
          err instanceof Error
            ? err.message
            : 'อัปโหลดขึ้น Google Drive ไม่สำเร็จ';
        const statusLabel = extractErr
          ? getFriendlyErrorLabel(extractErr.errorCode)
          : 'อัปโหลดไม่สำเร็จ';

        updateItemProgress(ft.id, {
          phase: 'ERROR',
          statusText: statusLabel,
          errorMessage: msg,
          errorCode,
        });
        return {
          ok: false,
          errorCode,
          errorMessage: msg,
          rapidApiQuota: extractErr?.rapidApiQuota,
        };
      }
    },
    [
      autoUploadConfig,
      driveAccessToken,
      getFieldValue,
      scheduleUpdate,
      updateItemProgress,
    ]
  );

  const handleStartBatchQueue = useCallback(async () => {
    const queue = eligibleSocialQueueItems;
    if (queue.length === 0) return;

    if (!driveAccessToken) {
      await onConnectGoogleDrive();
      return;
    }

    batchAbortRef.current = false;
    const batchStartedAtMs = Date.now();
    setBatchStatus({
      isRunning: true,
      total: queue.length,
      processed: 0,
      succeeded: 0,
      skipped: 0,
      failed: 0,
      currentFootageId: queue[0]?.id,
      currentFootageTitle: queue[0]?.title,
      currentPhase: 'ENSURING_FOLDER',
      startedAtMs: batchStartedAtMs,
      finishedAtMs: undefined,
      completedDurationsMs: [],
      haltAlert: null,
    });

    let succeeded = 0;
    let skipped = 0;
    let failed = 0;
    const completedDurationsMs: number[] = [];
    let rapidApiBlockedCode: SocialExtractErrorCode | null = null;
    const hasCobaltFallback = Boolean(autoUploadConfig.cobaltApiUrl.trim());

    for (let i = 0; i < queue.length; i++) {
      if (batchAbortRef.current) break;
      const item = queue[i];
      const liveTitle = getFieldValue(item.id, 'title', item.title);
      const platform = detectSocialPlatform(item.originalUrl);

      setBatchStatus((prev) => ({
        ...prev,
        currentFootageId: item.id,
        currentFootageTitle: liveTitle,
        currentPhase: 'ENSURING_FOLDER',
      }));

      // Smart pause: if RapidAPI returned 429 or 401/403, auto-skip remaining YT/FB/IG/X/Threads items
      // while continuing to process TikTok items via free TikWM (and direct MP4 links).
      if (
        rapidApiBlockedCode &&
        platform !== 'TIKTOK' &&
        platform !== 'DIRECT_VIDEO' &&
        !hasCobaltFallback
      ) {
        const platformLabel = getSocialPlatformLabel(platform);
        const skipReason =
          rapidApiBlockedCode === 'RAPIDAPI_QUOTA_EXCEEDED'
            ? `โควตา RapidAPI หมดชั่วคราว — ข้าม ${platformLabel} อัตโนมัติ (ลากไฟล์ .MP4 วางได้ทันที)`
            : `RAPIDAPI_KEY ไม่ถูกต้อง/หมดอายุ — ข้าม ${platformLabel} อัตโนมัติ`;

        updateItemProgress(item.id, {
          phase: 'SKIPPED',
          statusText: 'ข้ามอัตโนมัติ',
          errorMessage: skipReason,
          errorCode: rapidApiBlockedCode,
        });
        skipped += 1;
        setBatchStatus((prev) => ({
          ...prev,
          processed: i + 1,
          succeeded,
          skipped,
          failed,
        }));
        continue;
      }

      const itemStartedAtMs = Date.now();
      const outcome = await handleSingleItemAutoUpload(item, undefined, {
        skipRapidApi: Boolean(rapidApiBlockedCode),
      });
      completedDurationsMs.push(Math.max(400, Date.now() - itemStartedAtMs));

      if (outcome.ok) {
        succeeded += 1;
      } else {
        failed += 1;

        if (outcome.errorCode === 'DRIVE_AUTH_EXPIRED') {
          setBatchStatus((prev) => ({
            ...prev,
            processed: i + 1,
            succeeded,
            skipped,
            failed,
            haltAlert: {
              code: 'DRIVE_AUTH_EXPIRED',
              title: 'สิทธิ์ Google Drive หมดอายุ — หยุดคิวอัตโนมัติ',
              detail:
                'กรุณากดปุ่ม "เชื่อม Google Drive ใหม่" แล้วรันคิวรายการที่เหลือต่อได้เลยครับ',
              rapidApiOnly: false,
            },
          }));
          break;
        }

        if (
          !rapidApiBlockedCode &&
          isRapidApiBlockingErrorCode(outcome.errorCode)
        ) {
          rapidApiBlockedCode = outcome.errorCode || 'RAPIDAPI_QUOTA_EXCEEDED';
          const latestQuota =
            outcome.rapidApiQuota ?? loadSocialProviderHealth().rapidApiQuota;
          const resetLabel = formatQuotaResetCountdown(latestQuota);
          const isQuota = rapidApiBlockedCode === 'RAPIDAPI_QUOTA_EXCEEDED';

          setBatchStatus((prev) => ({
            ...prev,
            haltAlert: {
              code: rapidApiBlockedCode!,
              title: isQuota
                ? `RapidAPI โควตาหมด (HTTP 429)${
                    resetLabel ? ` · ${resetLabel}` : ''
                  }`
                : 'RapidAPI Key ไม่ถูกต้องหรือไม่ได้สมัครแพ็กเกจ (401/403)',
              detail: hasCobaltFallback
                ? 'หยุดเรียก RapidAPI อัตโนมัติและสลับไปใช้ TikWM / Cobalt สำรองสำหรับคิวที่เหลือ'
                : 'หยุดยิง RapidAPI และข้ามคิว YT / FB / IG / X / Threads ที่เหลืออัตโนมัติ — แต่ยังดึงคลิป TikTok ต่อด้วย TikWM ฟรีจนจบคิว',
              rapidApiOnly: true,
            },
          }));
        }
      }

      setBatchStatus((prev) => ({
        ...prev,
        processed: i + 1,
        succeeded,
        skipped,
        failed,
        completedDurationsMs: [...completedDurationsMs],
      }));
    }

    setBatchStatus((prev) => ({
      ...prev,
      isRunning: false,
      currentFootageId: undefined,
      currentFootageTitle: undefined,
      currentPhase: undefined,
      finishedAtMs: Date.now(),
      completedDurationsMs: [...completedDurationsMs],
    }));
  }, [
    autoUploadConfig.cobaltApiUrl,
    driveAccessToken,
    eligibleSocialQueueItems,
    getFieldValue,
    onConnectGoogleDrive,
    handleSingleItemAutoUpload,
    updateItemProgress,
  ]);

  const handleStopBatchQueue = useCallback(() => {
    batchAbortRef.current = true;
    setBatchStatus((prev) => ({
      ...prev,
      isRunning: false,
      currentPhase: undefined,
      finishedAtMs: Date.now(),
    }));
  }, []);

  const handleStartLocalFilesBatchUpload = useCallback(
    async (params: {
      drafts: BatchLocalVideoDraft[];
      queueFootages: Footage[];
      skipAlreadyLinked: boolean;
      onUpdateDraftStatus: (
        draftId: string,
        patch: Partial<Pick<BatchLocalVideoDraft, 'status' | 'errorMessage'>>
      ) => void;
    }) => {
      const { drafts, queueFootages, skipAlreadyLinked, onUpdateDraftStatus } =
        params;

      const footageById = new Map<string, Footage>();
      for (const ft of queueFootages) {
        footageById.set(ft.id, ft);
      }

      const candidates = drafts.filter(
        (d) =>
          Boolean(d.matchedFootageId) &&
          (d.status === 'PENDING' || d.status === 'ERROR')
      );
      if (candidates.length === 0) return;

      if (!driveAccessToken) {
        await onConnectGoogleDrive();
        return;
      }

      localBatchAbortRef.current = false;

      let preSkipped = 0;
      let preFailed = 0;
      const runnable: Array<{ draft: BatchLocalVideoDraft; footage: Footage }> =
        [];

      for (const draft of candidates) {
        const target = draft.matchedFootageId
          ? footageById.get(draft.matchedFootageId)
          : undefined;
        if (!target) {
          onUpdateDraftStatus(draft.draftId, {
            status: 'ERROR',
            errorMessage: 'ไม่พบรายการ FT นี้ในคิวปัจจุบัน',
          });
          preFailed += 1;
          continue;
        }

        const liveDrive = getFieldValue(
          target.id,
          'driveFileUrl',
          target.driveFileUrl || ''
        );
        if (skipAlreadyLinked && hasRealDriveLink(liveDrive)) {
          onUpdateDraftStatus(draft.draftId, {
            status: 'SKIPPED',
            errorMessage: 'ข้ามเนื่องจากมีลิงก์ Google Drive อยู่แล้ว',
          });
          preSkipped += 1;
          continue;
        }

        runnable.push({ draft, footage: target });
      }

      const totalCount = runnable.length + preSkipped + preFailed;
      if (runnable.length === 0) {
        setLocalBatchUploadStatus({
          isRunning: false,
          total: totalCount,
          processed: totalCount,
          succeeded: 0,
          failed: preFailed,
          skipped: preSkipped,
          authError: false,
        });
        return;
      }

      let processed = preSkipped + preFailed;
      let succeeded = 0;
      let failed = preFailed;
      const skipped = preSkipped;

      setLocalBatchUploadStatus({
        isRunning: true,
        total: totalCount,
        processed,
        succeeded,
        failed,
        skipped,
        currentDraftId: runnable[0].draft.draftId,
        currentFootageId: runnable[0].footage.id,
        currentFileName: runnable[0].draft.file.name,
        authError: false,
      });

      let authExpired = false;

      for (const { draft, footage } of runnable) {
        if (localBatchAbortRef.current) break;

        setLocalBatchUploadStatus((prev) => ({
          ...prev,
          currentDraftId: draft.draftId,
          currentFootageId: footage.id,
          currentFileName: draft.file.name,
        }));

        onUpdateDraftStatus(draft.draftId, {
          status: 'UPLOADING',
          errorMessage: undefined,
        });

        const outcome = await handleSingleItemAutoUpload(footage, draft.file);
        processed += 1;

        if (outcome.ok) {
          succeeded += 1;
          onUpdateDraftStatus(draft.draftId, {
            status: 'DONE',
            errorMessage: undefined,
          });
        } else {
          failed += 1;
          onUpdateDraftStatus(draft.draftId, {
            status: 'ERROR',
            errorMessage:
              outcome.errorMessage || 'อัปโหลดขึ้น Google Drive ไม่สำเร็จ',
          });

          if (outcome.errorCode === 'DRIVE_AUTH_EXPIRED') {
            authExpired = true;
            setLocalBatchUploadStatus({
              isRunning: false,
              total: totalCount,
              processed,
              succeeded,
              failed,
              skipped,
              authError: true,
            });
            break;
          }
        }

        setLocalBatchUploadStatus((prev) => ({
          ...prev,
          processed,
          succeeded,
          failed,
          skipped,
        }));
      }

      if (!authExpired) {
        setLocalBatchUploadStatus({
          isRunning: false,
          total: totalCount,
          processed,
          succeeded,
          failed,
          skipped,
          authError: false,
        });
      }
    },
    [
      driveAccessToken,
      getFieldValue,
      handleSingleItemAutoUpload,
      onConnectGoogleDrive,
    ]
  );

  const handleStopLocalFilesBatchUpload = useCallback(() => {
    localBatchAbortRef.current = true;
    setLocalBatchUploadStatus((prev) => ({
      ...prev,
      isRunning: false,
      currentDraftId: undefined,
      currentFootageId: undefined,
      currentFileName: undefined,
    }));
  }, []);

  return {
    itemUploadProgressMap,
    batchStatus,
    localBatchUploadStatus,
    resetBatchState,
    abortBatch,
    handleSingleItemAutoUpload,
    handleStartBatchQueue,
    handleStopBatchQueue,
    handleStartLocalFilesBatchUpload,
    handleStopLocalFilesBatchUpload,
  };
}
