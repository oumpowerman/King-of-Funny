import React from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  ExternalLink,
  FolderPlus,
  Loader2,
} from 'lucide-react';
import type { Episode } from '../../../../../types/episode.types';
import type { Footage } from '../../../../../types/footage.types';
import type {
  EpisodeZipExportProgress,
  EpisodeZipExportResult,
} from '../../../../../services/episodeZipExportService';
import { hasRealMasterDriveLink } from '../../../../../utils/episodeValidator';

interface DriveImporterStepDoneProps {
  createdEpisode: Episode;
  createdNewFootages: Footage[];
  reusedCountOnSave: number;
  savedRanksCount: number;
  isDownloadingMaster: boolean;
  masterDownloadPercent: number | null;
  isExportingZip: boolean;
  zipProgress: EpisodeZipExportProgress | null;
  zipResult: EpisodeZipExportResult | null;
  downloadError: string | null;
  onDownloadMasterVideo: () => void;
  onExportZipPackage: () => void;
  onOpenEpisodeDetail: () => void;
  onCreateAnother: () => void;
}

export const DriveImporterStepDone: React.FC<DriveImporterStepDoneProps> = ({
  createdEpisode,
  createdNewFootages,
  reusedCountOnSave,
  savedRanksCount,
  isDownloadingMaster,
  masterDownloadPercent,
  isExportingZip,
  zipProgress,
  zipResult,
  downloadError,
  onDownloadMasterVideo,
  onExportZipPackage,
  onOpenEpisodeDetail,
  onCreateAnother,
}) => {
  const hasMasterVideo = hasRealMasterDriveLink(
    createdEpisode.masterVideoInfo?.masterDriveUrl
  );

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 space-y-1">
        <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-950">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="truncate">
            สร้าง {createdEpisode.id} · {createdEpisode.title} เรียบร้อยแล้ว
          </span>
        </div>
        <div className="text-xs text-emerald-900/85 font-mono tabular-nums pl-6">
          ทั้งหมด {savedRanksCount} อันดับ · เพิ่มฟุตใหม่เข้าคลัง{' '}
          {createdNewFootages.length} คลิป · ใช้ฟุตเดิม/คลังระบบ{' '}
          {reusedCountOnSave} คลิป
          {hasMasterVideo ? ' · แนบคลิปหลังตัดเสร็จบน Drive แล้ว' : ''}
        </div>
      </div>

      {/* Download & Action Panel */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {hasMasterVideo && (
          <button
            type="button"
            onClick={onDownloadMasterVideo}
            disabled={isDownloadingMaster}
            className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer min-h-[44px]"
          >
            {isDownloadingMaster ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span className="truncate font-mono tabular-nums">
              {isDownloadingMaster
                ? `กำลังโหลด MP4 ${masterDownloadPercent ?? 0}%`
                : 'ดาวน์โหลดคลิปหลังตัดเสร็จ (MP4)'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onExportZipPackage}
          disabled={isExportingZip}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-bold cursor-pointer min-h-[44px]"
        >
          {isExportingZip ? (
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          ) : (
            <Archive className="w-4 h-4 text-indigo-600" />
          )}
          <span className="truncate font-mono tabular-nums">
            {isExportingZip && zipProgress
              ? `กำลังรวม ZIP ${zipProgress.percent}%`
              : `ดาวน์โหลดชุด ${savedRanksCount} ฟุต + สคริปต์ (.zip)`}
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenEpisodeDetail}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 text-xs font-bold cursor-pointer min-h-[44px]"
        >
          <ExternalLink className="w-4 h-4 text-slate-600" />
          <span>เปิดจัดการตอน (เพิ่มปก / เสียงพากย์)</span>
        </button>

        <button
          type="button"
          onClick={onCreateAnother}
          className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer min-h-[44px]"
        >
          <FolderPlus className="w-4 h-4 text-slate-500" />
          <span>สร้างตอนถัดไปจาก Drive</span>
        </button>
      </div>

      {zipResult && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs text-emerald-900 font-mono tabular-nums">
          ดาวน์โหลด {zipResult.zipFileName} สำเร็จ ({zipResult.includedVideosCount}/{savedRanksCount} คลิป)
        </div>
      )}

      {downloadError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-800">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="font-medium break-words">{downloadError}</span>
        </div>
      )}
    </div>
  );
};
