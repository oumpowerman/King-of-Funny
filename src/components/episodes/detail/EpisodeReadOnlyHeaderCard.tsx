import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  FileVideo,
  Mic,
  Moon,
  Repeat,
  Sparkles,
  Sun,
  Video,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { CategoryTag } from '../../../types/tag.types';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { copyTextToClipboard } from '../../../utils/episodeShareUrl';
import { getEpisodeCoverPreviewUrls } from '../../../services/episodeCoverDriveService';
import {
  formatMediaBytes,
  getEpisodeMediaAssetsInfo,
} from '../../../services/episodeMediaDriveService';
import { EpisodeCoverImage } from '../cover/EpisodeCoverImage';
import { EpisodeCompletenessBadge } from '../archive/components/EpisodeCompletenessBadge';

interface EpisodeReadOnlyHeaderCardProps {
  episode: Episode;
  mainTag: CategoryTag | undefined;
  newCountInEp: number;
  recycledCountInEp: number;
  multiUsedCount: number;
  filledCount: number;
  onClickCover?: () => void;
}

export const EpisodeReadOnlyHeaderCard: React.FC<
  EpisodeReadOnlyHeaderCardProps
> = ({
  episode,
  mainTag,
  newCountInEp,
  recycledCountInEp,
  multiUsedCount,
  filledCount,
  onClickCover,
}) => {
  const [copiedFileName, setCopiedFileName] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const coverPreview = getEpisodeCoverPreviewUrls(episode.masterVideoInfo, 480);
  const mediaAssets = getEpisodeMediaAssetsInfo(episode.masterVideoInfo);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopyFileName = async () => {
    const fileName = episode.masterVideoInfo?.masterFileName || '';
    if (!fileName) return;
    const ok = await copyTextToClipboard(fileName);
    if (!ok) return;
    setCopiedFileName(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopiedFileName(false), 1800);
  };

  return (
    <div className="bg-gradient-to-r from-sky-50/70 via-white/90 to-pink-50/70 border border-indigo-100/90 rounded-2xl p-3 sm:p-3.5 shadow-2xs">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 min-w-0">
        {/* Compact 16:9 Cover Thumbnail (clicks to Cover & Links tab) */}
        <button
          type="button"
          onClick={onClickCover}
          aria-label={
            coverPreview.hasCover
              ? 'เปิดจัดการปกและลิงก์'
              : 'เพิ่มรูปปกประจำตอน'
          }
          title={
            coverPreview.hasCover
              ? 'คลิกเพื่อจัดการปกและลิงก์'
              : 'คลิกเพื่อเพิ่มรูปปกประจำตอน'
          }
          className={`relative w-full sm:w-36 aspect-video rounded-xl overflow-hidden shrink-0 border transition-colors cursor-pointer text-left ${
            coverPreview.hasCover
              ? 'border-indigo-200/80 bg-slate-100 hover:border-indigo-400'
              : 'border-dashed border-indigo-200/90 bg-white/80 hover:border-indigo-400 hover:bg-indigo-50/40'
          }`}
        >
          <EpisodeCoverImage
            masterVideoInfo={episode.masterVideoInfo}
            alt={`ปกคลิป ${episode.title}`}
            width={480}
            emptyLabel="เพิ่มปก"
            showEmptyAddHint
          />
          {coverPreview.hasCover && episode.masterVideoInfo?.coverChannelName && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent px-2 py-0.5 pointer-events-none">
              <span className="block text-[10px] font-semibold text-white truncate">
                {episode.masterVideoInfo.coverChannelName}
              </span>
            </div>
          )}
        </button>

        {/* Right Info Stack: Unboxed Metadata + Title + Master File */}
        <div className="flex-1 min-w-0 w-full space-y-1.5">
          {/* Top Metadata Line */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 min-w-0">
              <span className="font-mono font-bold text-indigo-700 tabular-nums">
                {episode.id}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-semibold text-emerald-700 truncate">
                {mainTag?.name || 'หมวด'} EP.{episode.categoryEpisodeNo || 1}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600">
                {episode.publishSlot === 'MORNING_0600' ? (
                  <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                ) : (
                  <Moon className="w-3 h-3 text-indigo-500 shrink-0" />
                )}
                <span>{formatThaiDate(episode.publishDate)}</span>
              </span>
            </div>

            <EpisodeCompletenessBadge episode={episode} compact />
          </div>

          {/* Episode Title */}
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug truncate">
              {episode.title}
            </h3>
            {episode.seriesTitle && (
              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                {episode.seriesTitle}
              </div>
            )}
          </div>

          {/* Quiet Inline Metrics + Master File Copy */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-100/70 text-[11px]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                <Sparkles className="w-3 h-3 text-sky-500" />
                <span>ใหม่ {newCountInEp}</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span>วนใช้ {recycledCountInEp}</span>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-indigo-700 font-semibold">
                <Repeat className="w-3 h-3 text-indigo-500" />
                <span>
                  ซ้ำหลาย EP {multiUsedCount}/{filledCount}
                </span>
              </span>
              {mediaAssets.voiceover.hasAsset && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onClickCover}
                    title={mediaAssets.voiceover.fileName || 'มีไฟล์เสียงพากย์จริง'}
                    className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-sans font-semibold cursor-pointer"
                  >
                    <Mic className="w-3 h-3 text-sky-500 shrink-0" />
                    <span>เสียงพากย์</span>
                  </button>
                </>
              )}
              {mediaAssets.intro.hasAsset && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onClickCover}
                    title={mediaAssets.intro.fileName || 'มีไฟล์ Intro MP4'}
                    className="inline-flex items-center gap-1 text-pink-700 hover:text-pink-900 font-sans font-semibold cursor-pointer"
                  >
                    <Clapperboard className="w-3 h-3 text-pink-500 shrink-0" />
                    <span>Intro</span>
                  </button>
                </>
              )}
              {mediaAssets.masterVideo.hasAsset && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={onClickCover}
                    title={
                      mediaAssets.masterVideo.fileName
                        ? `มีคลิปหลังตัดเสร็จ: ${mediaAssets.masterVideo.fileName}${
                            mediaAssets.masterVideo.sizeBytes
                              ? ` (${formatMediaBytes(mediaAssets.masterVideo.sizeBytes)})`
                              : ''
                          }`
                        : 'มีคลิปหลังตัดเสร็จใน Google Drive แล้ว'
                    }
                    className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-sans font-semibold cursor-pointer"
                  >
                    <Video className="w-3 h-3 text-emerald-500 shrink-0" />
                    <span>คลิปตัดเสร็จแล้ว</span>
                  </button>
                </>
              )}
            </div>

            {episode.masterVideoInfo?.masterFileName && (
              <div className="inline-flex items-center gap-1.5 min-w-0 max-w-full sm:max-w-[300px]">
                <FileVideo className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span
                  className="font-mono text-[11px] text-slate-600 truncate"
                  title={episode.masterVideoInfo.masterFileName}
                >
                  {episode.masterVideoInfo.masterFileName}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyFileName()}
                  aria-label="คัดลอกชื่อไฟล์ Master"
                  title={
                    copiedFileName ? 'คัดลอกชื่อไฟล์แล้ว' : 'คัดลอกชื่อไฟล์ Master'
                  }
                  className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
                    copiedFileName
                      ? 'text-emerald-600 bg-emerald-50'
                      : 'text-slate-400 hover:text-indigo-700 hover:bg-indigo-50'
                  }`}
                >
                  {copiedFileName ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
