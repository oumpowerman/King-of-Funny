import { useCallback, useRef, useState } from 'react';
import { extractGoogleDriveFileId } from '../../../../services/driveScannerService';
import {
  EpisodeZipExportError,
  EpisodeZipExportProgress,
  EpisodeZipExportResult,
  exportEpisodeProductionZip,
} from '../../../../services/episodeZipExportService';
import type { Episode } from '../../../../types/episode.types';
import type { ComputedFootage, Footage } from '../../../../types/footage.types';
import type { CategoryTag } from '../../../../types/tag.types';
import { downloadAuthenticatedDriveFileToDisk } from '../../../../utils/driveEpisodeImporterHelpers';

interface UseDriveImporterExportParams {
  driveAccessToken: string | null;
  signInWithGoogle: () => Promise<string>;
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
  createdEpisode: Episode | null;
  createdNewFootages: Footage[];
}

export function useDriveImporterExport({
  driveAccessToken,
  signInWithGoogle,
  computedFootageMap,
  tagMap,
  createdEpisode,
  createdNewFootages,
}: UseDriveImporterExportParams) {
  const [isDownloadingMaster, setIsDownloadingMaster] = useState(false);
  const [masterDownloadPercent, setMasterDownloadPercent] = useState<
    number | null
  >(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipProgress, setZipProgress] =
    useState<EpisodeZipExportProgress | null>(null);
  const [zipResult, setZipResult] = useState<EpisodeZipExportResult | null>(
    null
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const resetExportState = useCallback(() => {
    downloadAbortRef.current?.abort();
    setIsDownloadingMaster(false);
    setMasterDownloadPercent(null);
    setIsExportingZip(false);
    setZipProgress(null);
    setZipResult(null);
    setDownloadError(null);
  }, []);

  const abortExport = useCallback(() => {
    downloadAbortRef.current?.abort();
  }, []);

  const handleDownloadMasterVideo = useCallback(async () => {
    if (!createdEpisode || isDownloadingMaster) return;
    const driveFileId =
      createdEpisode.masterVideoInfo?.masterDriveFileId ||
      extractGoogleDriveFileId(
        createdEpisode.masterVideoInfo?.masterDriveUrl || ''
      );
    if (!driveFileId || driveFileId.startsWith('MASTER-')) {
      setDownloadError('ตอนนี้ยังไม่มีไฟล์คลิปหลังตัดเสร็จบน Google Drive');
      return;
    }

    setDownloadError(null);
    setIsDownloadingMaster(true);
    setMasterDownloadPercent(0);
    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }
      const fileName =
        createdEpisode.masterVideoInfo?.masterVideoFileName ||
        createdEpisode.masterVideoInfo?.masterFileName ||
        `${createdEpisode.id}.mp4`;

      await downloadAuthenticatedDriveFileToDisk({
        fileId: driveFileId,
        fileName,
        accessToken: token,
        signal: controller.signal,
        onProgress: (loaded, total) => {
          if (total > 0) {
            setMasterDownloadPercent(
              Math.min(100, Math.round((loaded / total) * 100))
            );
          }
        },
      });
      setMasterDownloadPercent(100);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setDownloadError(
          'สิทธิ์ Google Drive หมดอายุ กรุณากดเชื่อมต่อ Google ใหม่แล้วลองดาวน์โหลดอีกครั้ง'
        );
      } else {
        setDownloadError(
          err instanceof Error ? err.message : 'ดาวน์โหลดคลิปหลังตัดเสร็จไม่สำเร็จ'
        );
      }
    } finally {
      setIsDownloadingMaster(false);
    }
  }, [createdEpisode, driveAccessToken, isDownloadingMaster, signInWithGoogle]);

  const handleExportZipPackage = useCallback(async () => {
    if (!createdEpisode || isExportingZip) return;
    setDownloadError(null);
    setIsExportingZip(true);
    setZipProgress(null);

    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }

      const mergedMap: Record<string, ComputedFootage> = {
        ...computedFootageMap,
      };
      for (const ft of createdNewFootages) {
        if (!mergedMap[ft.id]) {
          mergedMap[ft.id] = {
            ...ft,
            totalUsageCount: 1,
            usageCount: 1,
            usageLast30Days: 1,
            usageLast90Days: 1,
            daysSinceLastUsed: 0,
            daysSinceLastUse: 0,
            daysSinceCreated: 0,
            averageDaysBetweenUses: null,
            lastUsedDate: createdEpisode.publishDate,
            usageHistory: [],
            coUsedWithMap: {},
            cooldownStatus: 'RECENT_COOLDOWN',
            velocitySummaryText: 'เพิ่งสร้างจาก Google Drive',
          };
        }
      }

      const res = await exportEpisodeProductionZip({
        episode: createdEpisode,
        computedFootageMap: mergedMap,
        tagMap,
        accessToken: token,
        signal: controller.signal,
        onProgress: setZipProgress,
      });
      setZipResult(res);
    } catch (err) {
      if (err instanceof EpisodeZipExportError && err.code === 'ABORTED') {
        return;
      }
      setDownloadError(
        err instanceof Error ? err.message : 'ส่งออกชุดไฟล์ ZIP ไม่สำเร็จ'
      );
    } finally {
      setIsExportingZip(false);
    }
  }, [
    computedFootageMap,
    createdEpisode,
    createdNewFootages,
    driveAccessToken,
    isExportingZip,
    signInWithGoogle,
    tagMap,
  ]);

  return {
    isDownloadingMaster,
    masterDownloadPercent,
    isExportingZip,
    zipProgress,
    zipResult,
    downloadError,
    resetExportState,
    abortExport,
    handleDownloadMasterVideo,
    handleExportZipPackage,
  };
}
