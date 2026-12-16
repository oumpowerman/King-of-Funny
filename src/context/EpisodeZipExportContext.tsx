import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { Episode } from '../types/episode.types';
import { useAuth } from './AuthContext';
import { useCMS } from './CMSContext';
import {
  EpisodeZipExportError,
  EpisodeZipExportProgress,
  EpisodeZipExportResult,
  exportEpisodeProductionZip,
} from '../services/episodeZipExportService';

export interface ActiveEpisodeZipJob {
  episodeId: string;
  episodeTitle: string;
  status: 'RUNNING' | 'DONE' | 'ERROR';
  progress: EpisodeZipExportProgress;
  result?: EpisodeZipExportResult;
  errorMessage?: string;
  needsDriveAuth?: boolean;
}

interface EpisodeZipExportContextValue {
  activeJob: ActiveEpisodeZipJob | null;
  startEpisodeZipExport: (episode: Episode) => Promise<void>;
  cancelActiveZipExport: () => void;
  dismissZipExportNotice: () => void;
  connectDriveAndRetryExport: () => Promise<void>;
}

const EpisodeZipExportContext = createContext<
  EpisodeZipExportContextValue | undefined
>(undefined);

export const EpisodeZipExportProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { driveAccessToken, signInWithGoogle } = useAuth();
  const { computedFootageMap, tagMap, episodes } = useCMS();

  const [activeJob, setActiveJob] = useState<ActiveEpisodeZipJob | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastTargetEpisodeIdRef = useRef<string | null>(null);
  const autoDismissTimerRef = useRef<number | null>(null);

  const clearAutoDismissTimer = () => {
    if (autoDismissTimerRef.current !== null) {
      window.clearTimeout(autoDismissTimerRef.current);
      autoDismissTimerRef.current = null;
    }
  };

  const runExportWithToken = useCallback(
    async (episode: Episode, token: string) => {
      clearAutoDismissTimer();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastTargetEpisodeIdRef.current = episode.id;

      setActiveJob({
        episodeId: episode.id,
        episodeTitle: episode.title,
        status: 'RUNNING',
        progress: {
          phase: 'PREPARING',
          statusLabel: 'กำลังเตรียมรายการไฟล์...',
          completedVideos: 0,
          totalVideos: 5,
          bytesLoaded: 0,
          totalEstimatedBytes: 0,
          percent: 2,
        },
      });

      try {
        const result = await exportEpisodeProductionZip({
          episode,
          computedFootageMap,
          tagMap,
          accessToken: token,
          signal: controller.signal,
          onProgress: (progress) => {
            setActiveJob((prev) => {
              if (!prev || prev.episodeId !== episode.id) return prev;
              return {
                ...prev,
                progress,
              };
            });
          },
        });

        setActiveJob({
          episodeId: episode.id,
          episodeTitle: episode.title,
          status: 'DONE',
          result,
          progress: {
            phase: 'DONE',
            statusLabel:
              result.warnings.length > 0
                ? `บันทึก ZIP แล้ว (${result.includedVideosCount} คลิป · มีหมายเหตุ ${result.warnings.length} รายการ)`
                : `บันทึก ZIP ครบชุดแล้ว (${result.includedVideosCount} คลิป + สคริปต์ 2 ไฟล์${
                    result.includedCover ? ' + ปก' : ''
                  }${result.includedVoiceover ? ' + เสียงพากย์' : ''}${
                    result.includedIntro ? ' + Intro' : ''
                  })`,
            completedVideos: result.includedVideosCount,
            totalVideos: result.includedVideosCount,
            bytesLoaded: result.zipSizeBytes,
            totalEstimatedBytes: result.zipSizeBytes,
            percent: 100,
            currentFileName: result.zipFileName,
          },
        });

        if (result.warnings.length === 0) {
          autoDismissTimerRef.current = window.setTimeout(() => {
            setActiveJob((prev) =>
              prev && prev.episodeId === episode.id && prev.status === 'DONE'
                ? null
                : prev
            );
          }, 7000);
        }
      } catch (err) {
        if (
          err instanceof EpisodeZipExportError &&
          err.code === 'ABORTED'
        ) {
          setActiveJob(null);
          return;
        }
        if (err instanceof DOMException && err.name === 'AbortError') {
          setActiveJob(null);
          return;
        }

        const isAuthError =
          err instanceof EpisodeZipExportError &&
          (err.code === 'DRIVE_AUTH_REQUIRED' ||
            err.code === 'DRIVE_AUTH_EXPIRED');

        setActiveJob({
          episodeId: episode.id,
          episodeTitle: episode.title,
          status: 'ERROR',
          needsDriveAuth: isAuthError,
          errorMessage:
            err instanceof Error
              ? err.message
              : 'สร้างไฟล์ ZIP ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
          progress: {
            phase: 'ERROR',
            statusLabel: 'ดาวน์โหลดไม่สำเร็จ',
            completedVideos: 0,
            totalVideos: 5,
            bytesLoaded: 0,
            totalEstimatedBytes: 0,
            percent: 0,
          },
        });
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [computedFootageMap, tagMap]
  );

  const startEpisodeZipExport = useCallback(
    async (episode: Episode) => {
      // Prevent duplicate overlapping exports
      if (abortControllerRef.current) {
        return;
      }

      lastTargetEpisodeIdRef.current = episode.id;
      let token = driveAccessToken;

      if (!token) {
        try {
          token = await signInWithGoogle();
        } catch (err) {
          setActiveJob({
            episodeId: episode.id,
            episodeTitle: episode.title,
            status: 'ERROR',
            needsDriveAuth: true,
            errorMessage:
              err instanceof Error
                ? err.message
                : 'กรุณาเชื่อมต่อ Google Drive เพื่อดึงไฟล์วิดีโอ 5 ฟุต',
            progress: {
              phase: 'ERROR',
              statusLabel: 'รอเชื่อมต่อ Google Drive',
              completedVideos: 0,
              totalVideos: 5,
              bytesLoaded: 0,
              totalEstimatedBytes: 0,
              percent: 0,
            },
          });
          return;
        }
      }

      await runExportWithToken(episode, token);
    },
    [driveAccessToken, signInWithGoogle, runExportWithToken]
  );

  const cancelActiveZipExport = useCallback(() => {
    clearAutoDismissTimer();
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setActiveJob(null);
  }, []);

  const dismissZipExportNotice = useCallback(() => {
    clearAutoDismissTimer();
    if (!abortControllerRef.current) {
      setActiveJob(null);
    }
  }, []);

  const connectDriveAndRetryExport = useCallback(async () => {
    const targetId = lastTargetEpisodeIdRef.current || activeJob?.episodeId;
    if (!targetId) return;
    const ep = episodes.find((e) => e.id === targetId);
    if (!ep) return;

    try {
      const freshToken = await signInWithGoogle();
      await runExportWithToken(ep, freshToken);
    } catch (err) {
      setActiveJob((prev) =>
        prev
          ? {
              ...prev,
              status: 'ERROR',
              needsDriveAuth: true,
              errorMessage:
                err instanceof Error
                  ? err.message
                  : 'เชื่อมต่อ Google Drive ไม่สำเร็จ',
            }
          : null
      );
    }
  }, [activeJob?.episodeId, episodes, signInWithGoogle, runExportWithToken]);

  return (
    <EpisodeZipExportContext.Provider
      value={{
        activeJob,
        startEpisodeZipExport,
        cancelActiveZipExport,
        dismissZipExportNotice,
        connectDriveAndRetryExport,
      }}
    >
      {children}
    </EpisodeZipExportContext.Provider>
  );
};

export function useEpisodeZipExport(): EpisodeZipExportContextValue {
  const ctx = useContext(EpisodeZipExportContext);
  if (!ctx) {
    throw new Error(
      'useEpisodeZipExport must be used within EpisodeZipExportProvider'
    );
  }
  return ctx;
}
