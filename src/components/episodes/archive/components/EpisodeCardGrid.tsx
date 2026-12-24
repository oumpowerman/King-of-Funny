import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Sun,
  Moon,
  Film,
  Loader2,
  Mic,
  Clapperboard,
  Video,
  AlertTriangle,
  Copy,
} from 'lucide-react';
import { useAuth } from '../../../../context/AuthContext';
import { useCMS } from '../../../../context/CMSContext';
import { formatThaiDate } from '../../../../utils/fileNameGenerator';
import { extractEpisodeSeriesInfo } from '../../../../utils/seriesExtractor';
import {
  evaluateEpisodeCompleteness,
  sortEpisodeRankingsDesc,
} from '../../../../utils/episodeValidator';
import {
  evaluateEpisodeProductionReadiness,
  isEpisodePublishedOrUploaded,
} from '../../../../utils/episodeProductionReadiness';
import {
  formatEpisodeSequenceIssueTooltip,
  formatEpisodeSkippedBeforeLabel,
  type EpisodeSequenceIssueInfo,
} from '../../../../utils/seriesSequenceAudit';
import {
  DEFAULT_COVER_CHANNEL_ID,
  getEpisodeCoverPreviewUrls,
  resolveAvailableCoverChannels,
  resolveFallbackDriveRootFolder,
  uploadEpisodeCoverToDrive,
} from '../../../../services/episodeCoverDriveService';
import {
  formatMediaBytes,
  getEpisodeMediaAssetsInfo,
} from '../../../../services/episodeMediaDriveService';
import { TagPill } from '../../../ui/TagPill';
import { PaginationBar } from '../../../ui/PaginationBar';
import { VideoThumbnailPreview } from '../../../footage/VideoThumbnailPreview';
import { EpisodeCoverImage } from '../../cover/EpisodeCoverImage';
import { EpisodeCompletenessBadge } from './EpisodeCompletenessBadge';
import {
  EpisodeCardTopProgressBar,
  EpisodeReadinessPercentChip,
} from './EpisodeReadinessIndicators';
import { EpisodeZipActionButton } from './EpisodeZipActionButton';
import { EpisodeShareLinkButton } from './EpisodeShareLinkButton';
import { EpisodePublishToggleButton } from './EpisodePublishToggleButton';
import type { Episode } from '../../../../types/episode.types';
import type { EpisodeFootageMix } from '../hooks/useMasterArchiveMetrics';

interface EpisodeCardGridProps {
  paginatedEpisodes: Episode[];
  totalFilteredCount: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  getEpisodeFootageMix: (ep: Episode) => EpisodeFootageMix;
  episodeSequenceIssueMap?: Record<string, EpisodeSequenceIssueInfo>;
  onSelectEpisode: (episodeId: string) => void;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const EpisodeCardGrid: React.FC<EpisodeCardGridProps> = ({
  paginatedEpisodes,
  totalFilteredCount,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  getEpisodeFootageMix,
  episodeSequenceIssueMap,
  onSelectEpisode,
}) => {
  const { driveAccessToken, signInWithGoogle } = useAuth();
  const {
    tagMap,
    computedFootageMap,
    setPreviewFootageId,
    settings,
    updateEpisodeMasterInfo,
  } = useCMS();
  const prefersReducedMotion = useReducedMotion();

  const [dragHoverEpId, setDragHoverEpId] = useState<string | null>(null);
  const [uploadingCoverEpId, setUploadingCoverEpId] = useState<string | null>(
    null
  );
  const [cardCoverError, setCardCoverError] = useState<{
    episodeId: string;
    message: string;
  } | null>(null);

  const channelOptions = useMemo(
    () => resolveAvailableCoverChannels(settings),
    [settings]
  );
  const fallbackRootFolder = useMemo(
    () => resolveFallbackDriveRootFolder(settings),
    [settings]
  );

  const handleCardCoverDrop = async (
    ep: Episode,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragHoverEpId(null);

    const file = e.dataTransfer.files?.[0];
    if (!file || uploadingCoverEpId) return;

    setCardCoverError(null);
    setUploadingCoverEpId(ep.id);

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }

      const preferredChannelId =
        ep.masterVideoInfo?.coverChannelId ||
        ep.supabaseSyncInfo?.channelId ||
        channelOptions[0]?.channelId ||
        DEFAULT_COVER_CHANNEL_ID;
      const targetChannel =
        channelOptions.find((c) => c.channelId === preferredChannelId) ||
        channelOptions[0] || {
          channelId: DEFAULT_COVER_CHANNEL_ID,
          channelName: settings.channelName || 'ช่องหลัก',
        };

      const uploaded = await uploadEpisodeCoverToDrive({
        accessToken: token,
        episode: ep,
        file,
        channelId: targetChannel.channelId,
        channelName: targetChannel.channelName,
        channelFolderConfig: targetChannel.folderConfig,
        fallbackRootFolderUrlOrId: fallbackRootFolder,
      });

      updateEpisodeMasterInfo(ep.id, {
        coverImageUrl: uploaded.webViewLink,
        coverDriveFileId: uploaded.fileId,
        coverFileName: uploaded.fileName,
        coverChannelId: uploaded.channelId,
        coverChannelName: uploaded.channelName,
        coverUpdatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setCardCoverError({
        episodeId: ep.id,
        message:
          err instanceof Error
            ? err.message
            : 'อัปโหลดปกคลิปไม่สำเร็จ เปิดหน้ารายละเอียดเพื่อตั้งค่าโฟลเดอร์',
      });
    } finally {
      setUploadingCoverEpId(null);
    }
  };

  if (paginatedEpisodes.length === 0) {
    return (
      <div className="ios-glass-panel border border-white/90 rounded-2xl p-10 text-center space-y-2">
        <p className="text-sm font-bold text-slate-900">
          ไม่พบคลิปหลักที่ตรงกับเงื่อนไขการค้นหา
        </p>
        <p className="text-xs text-slate-500">
          ลองปรับตัวกรองหมวดคลังคลิป ซีรีส์ 5 อันดับ แท็กฟุตเทจ หรือล้างคำค้นหา
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {paginatedEpisodes.map((ep, idx) => {
          const mix = getEpisodeFootageMix(ep);
          const seriesInfo = extractEpisodeSeriesInfo(ep, tagMap);
          const completeness = evaluateEpisodeCompleteness(ep);
          const readiness = evaluateEpisodeProductionReadiness(
            ep,
            computedFootageMap
          );
          const coverPreview = getEpisodeCoverPreviewUrls(ep.masterVideoInfo, 480);
          const mediaAssets = getEpisodeMediaAssetsInfo(ep.masterVideoInfo);
          const seqIssue = episodeSequenceIssueMap?.[ep.id];
          const isDropTarget = dragHoverEpId === ep.id;
          const isUploadingCover = uploadingCoverEpId === ep.id;
          const epCoverErr =
            cardCoverError?.episodeId === ep.id ? cardCoverError.message : null;

          const isPublishedOrUploaded = isEpisodePublishedOrUploaded(ep);
          const isCompleteGreenCard =
            (readiness.isFullyComplete || isPublishedOrUploaded) &&
            !seqIssue?.isDuplicate &&
            !(seqIssue && seqIssue.skippedBeforeNos.length > 0);

          const cardBaseSurfaceClass = isCompleteGreenCard
            ? 'backdrop-blur-md bg-gradient-to-br from-emerald-50/90 via-emerald-50/55 to-teal-50/75 border border-emerald-300/90 hover:border-emerald-400 shadow-[0_2px_12px_-3px_rgba(16,185,129,0.22)] hover:shadow-[0_6px_18px_-4px_rgba(16,185,129,0.28)]'
            : `ios-glass-card border ${
                seqIssue?.isDuplicate
                  ? 'border-rose-300 hover:border-rose-400 ring-2 ring-rose-200/80 shadow-[0_0_22px_-4px_rgba(244,63,94,0.38)]'
                  : seqIssue && seqIssue.skippedBeforeNos.length > 0
                  ? 'border-amber-300 hover:border-amber-400 ring-2 ring-amber-200/80 shadow-[0_0_22px_-4px_rgba(245,158,11,0.36)]'
                  : !completeness.isComplete && !isPublishedOrUploaded
                  ? 'border-amber-200/90 hover:border-amber-300'
                  : 'border-white/90 hover:border-indigo-200/90'
              }`;

          return (
            <motion.div
              key={`${ep.id}-${currentPage}`}
              initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : {
                      duration: 0.22,
                      delay: Math.min(idx * 0.02, 0.16),
                      ease: SLIDE_EASE,
                    }
              }
              className="min-w-0"
            >
              <div
                onClick={() => onSelectEpisode(ep.id)}
                className={`relative group rounded-2xl p-3 pt-4 sm:p-4 sm:pt-5 cursor-pointer flex flex-col justify-between gap-2.5 h-full transition-colors ${cardBaseSurfaceClass}`}
              >
                {/* Flush Top-Edge Readiness Progress Bar (Hover for Missing Items Checklist) */}
                <EpisodeCardTopProgressBar readiness={readiness} />

                <div className="space-y-2.5 min-w-0">
                  {/* Top Row: Clean unboxed metadata + percentage & status */}
                  <div className="flex items-center justify-between gap-1 sm:gap-2 text-xs min-w-0">
                    <div className="mobile-compact-btn flex items-center gap-1 sm:gap-1.5 min-w-0 truncate text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-indigo-700 tabular-nums shrink-0">
                        {ep.id}
                      </span>
                      <span className="text-slate-300 shrink-0">·</span>
                      <span className="font-semibold text-emerald-700 truncate">
                        <span className="sm:hidden">
                          {seriesInfo.seriesName} EP.{seriesInfo.parsedEpisodeNo}
                        </span>
                        <span className="hidden sm:inline">
                          5 อันดับ {seriesInfo.seriesName} EP.{seriesInfo.parsedEpisodeNo}
                        </span>
                      </span>
                      <span className="text-slate-300 shrink-0">·</span>
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 font-mono tabular-nums shrink-0">
                        {ep.publishSlot === 'MORNING_0600' ? (
                          <Sun className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-500 shrink-0" />
                        ) : (
                          <Moon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-indigo-500 shrink-0" />
                        )}
                        <span>{formatThaiDate(ep.publishDate)}</span>
                      </span>
                    </div>

                    {/* Readiness % (Hoverable) + Existing Completeness & Drive Status */}
                    <div className="inline-flex items-center gap-1 sm:gap-1.5 shrink-0">
                      <EpisodeReadinessPercentChip readiness={readiness} />
                      <EpisodeCompletenessBadge episode={ep} compact />
                    </div>
                  </div>

                  {/* Sequence Duplicate / Preceding Gap Indicator */}
                  {seqIssue?.hasIssue && (
                    <div
                      title={formatEpisodeSequenceIssueTooltip(seqIssue)}
                      className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums"
                    >
                      {seqIssue.isDuplicate && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-100/90 text-rose-800 border border-rose-200/90 font-bold">
                          <Copy className="w-3 h-3 text-rose-600 shrink-0" />
                          <span>
                            ซ้ำ EP.{seqIssue.episodeNo} (×
                            {seqIssue.duplicateCount})
                          </span>
                          {seqIssue.duplicatePeerIds.length > 0 && (
                            <span className="text-rose-600/90 font-normal">
                              · ชนกับ{' '}
                              {seqIssue.duplicatePeerIds
                                .slice(0, 2)
                                .join(', ')}
                              {seqIssue.duplicatePeerIds.length > 2
                                ? ` +${seqIssue.duplicatePeerIds.length - 2}`
                                : ''}
                            </span>
                          )}
                        </span>
                      )}
                      {seqIssue.skippedBeforeNos.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100/90 text-amber-900 border border-amber-200/90 font-bold">
                          <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>
                            {formatEpisodeSkippedBeforeLabel(
                              seqIssue.skippedBeforeNos
                            )}
                          </span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Cover Preview (16:9 Dropzone) + Title Split */}
                  <div className="flex flex-col sm:flex-row gap-3 items-start min-w-0">
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragHoverEpId(ep.id);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragHoverEpId((prev) =>
                          prev === ep.id ? null : prev
                        );
                      }}
                      onDrop={(e) => void handleCardCoverDrop(ep, e)}
                      title={
                        coverPreview.hasCover
                          ? 'ลากรูปใหม่มาวางเพื่อเปลี่ยนปก หรือคลิกเพื่อจัดการปก'
                          : 'ลากไฟล์รูปปกมาวางที่นี่เพื่ออัปโหลดเข้า Drive หรือคลิกเพื่อเพิ่มปก'
                      }
                      className={`relative w-full sm:w-36 aspect-video rounded-xl overflow-hidden shrink-0 border transition-colors ${
                        isDropTarget
                          ? 'border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-300/50'
                          : coverPreview.hasCover
                          ? 'border-slate-200/90 bg-slate-100'
                          : 'border-dashed border-indigo-200/90 bg-white/70 hover:border-indigo-400'
                      }`}
                    >
                      <EpisodeCoverImage
                        masterVideoInfo={ep.masterVideoInfo}
                        alt={`ปกคลิป ${ep.title}`}
                        width={480}
                        emptyLabel="ลาก/เพิ่มปก"
                        showEmptyAddHint
                      />

                      {coverPreview.hasCover &&
                        ep.masterVideoInfo?.coverChannelName && (
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent px-2 py-1 pointer-events-none">
                            <span className="block text-[10px] font-semibold text-white truncate">
                              {ep.masterVideoInfo.coverChannelName}
                            </span>
                          </div>
                        )}

                      {isUploadingCover && (
                        <div className="absolute inset-0 bg-slate-900/65 flex flex-col items-center justify-center gap-1 text-white">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span className="text-[10px] font-bold">
                            อัปโหลดปก...
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      {/* Episode Title */}
                      <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug line-clamp-2 group-hover:text-indigo-700 transition-colors">
                        {ep.title}
                      </h2>

                      {epCoverErr && (
                        <p className="text-[11px] font-semibold text-rose-600 line-clamp-2">
                          {epCoverErr}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 5-Rank Responsive Footage Grid (#5 -> #1) */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-0.5">
                    {sortEpisodeRankingsDesc(ep.rankings).map((slot) => {
                      const ft = slot.footageId
                        ? computedFootageMap[slot.footageId]
                        : null;
                      const slotContent = (
                        <>
                          <div
                            className={`relative w-12 sm:w-full aspect-video shrink-0 sm:shrink rounded-md overflow-hidden border border-indigo-100/70 ${
                              ft
                                ? 'bg-slate-100'
                                : 'bg-slate-100/80 flex items-center justify-center'
                            }`}
                          >
                            {ft ? (
                              <VideoThumbnailPreview
                                footage={ft}
                                size="xs"
                                fill
                                hideProviderBadge
                                asDiv
                              />
                            ) : (
                              <Film className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            <span className="absolute top-0.5 left-0.5 z-10 px-1 py-0.5 rounded bg-black/75 text-white font-mono font-black text-[8px] leading-none pointer-events-none tabular-nums">
                              #{slot.rank}
                            </span>
                          </div>

                          <span
                            className={`min-w-0 truncate text-[10px] font-mono font-bold tabular-nums leading-tight sm:text-center ${
                              ft ? 'text-indigo-700' : 'text-slate-400'
                            }`}
                          >
                            {slot.footageId || '—'}
                          </span>
                        </>
                      );

                      if (ft) {
                        return (
                          <button
                            key={slot.rank}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewFootageId(ft.id);
                            }}
                            title={`อันดับ #${slot.rank}: ${ft.id} — ${ft.title} (คลิกดูวิดีโอ)`}
                            aria-label={`ดูตัวอย่างฟุตเทจอันดับ ${slot.rank} ${ft.id}`}
                            className="group/thumb w-full min-w-0 text-left flex flex-row sm:flex-col items-center sm:items-stretch gap-1.5 sm:gap-1 p-1 rounded-lg border transition-colors bg-white/80 hover:bg-indigo-50/80 border-indigo-100/80 hover:border-indigo-300/80 cursor-pointer shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50"
                          >
                            {slotContent}
                          </button>
                        );
                      }

                      return (
                        <div
                          key={slot.rank}
                          title={`อันดับ #${slot.rank}: ${slot.footageId || 'ว่าง'}`}
                          className="w-full min-w-0 flex flex-row sm:flex-col items-center sm:items-stretch gap-1.5 sm:gap-1 p-1 rounded-lg border bg-slate-50/70 border-slate-200/70 text-slate-400 cursor-default"
                        >
                          {slotContent}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Middle Row + Fixed Single-Line Bottom Footer */}
                <div className="space-y-2.5 min-w-0">
                  {/* Zone 2: Dedicated Tags & Media Status Strip (Consistent Symmetry for Few or Many Tags) */}
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 min-h-[28px]">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <TagPill tag={tagMap[ep.mainCategoryTagId]} />
                      {ep.targetSubcategoryId &&
                        tagMap[ep.targetSubcategoryId] && (
                          <TagPill tag={tagMap[ep.targetSubcategoryId]} />
                        )}
                    </div>

                    {(mediaAssets.voiceover.hasAsset ||
                      mediaAssets.intro.hasAsset ||
                      mediaAssets.masterVideo.hasAsset) && (
                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-semibold">
                        {mediaAssets.voiceover.hasAsset && (
                          <span
                            title={`มีไฟล์เสียงพากย์: ${
                              mediaAssets.voiceover.fileName || 'พร้อมรวมใน ZIP'
                            }`}
                            aria-label="มีไฟล์เสียงพากย์"
                            className="inline-flex items-center gap-1 text-sky-700 whitespace-nowrap"
                          >
                            <Mic className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                            <span>เสียง</span>
                          </span>
                        )}
                        {mediaAssets.intro.hasAsset && (
                          <span
                            title={`มีไฟล์ Intro: ${
                              mediaAssets.intro.fileName || 'พร้อมรวมใน ZIP'
                            }`}
                            aria-label="มีไฟล์ Intro MP4"
                            className="inline-flex items-center gap-1 text-pink-700 whitespace-nowrap"
                          >
                            <Clapperboard className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                            <span>Intro</span>
                          </span>
                        )}
                        {mediaAssets.masterVideo.hasAsset && (
                          <span
                            title={`มีคลิปหลังตัดเสร็จ: ${
                              mediaAssets.masterVideo.fileName || 'พร้อมเผยแพร่'
                            }${
                              mediaAssets.masterVideo.sizeBytes
                                ? ` (${formatMediaBytes(
                                    mediaAssets.masterVideo.sizeBytes
                                  )})`
                                : ''
                            }`}
                            aria-label="มีคลิปตัดเสร็จแล้ว"
                            className="inline-flex items-center gap-1 text-emerald-700 whitespace-nowrap"
                          >
                            <Video className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>ตัดเสร็จ</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Zone 3: Pinned Single-Row Action Footer (Compact on mobile, Always 1 Line) */}
                  <div
                    className={`pt-2 sm:pt-2.5 border-t flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap ${
                      isCompleteGreenCard
                        ? 'border-emerald-200/80'
                        : 'border-indigo-100/70'
                    }`}
                  >
                    <div className="mobile-compact-count flex items-center gap-1 sm:gap-1.5 text-[11px] font-mono tabular-nums whitespace-nowrap min-w-0 overflow-hidden">
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 text-sky-700 font-bold shrink-0">
                        <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-sky-600 shrink-0" />
                        <span>ใหม่ {mix.newCount}</span>
                      </span>
                      <span className="text-slate-300 shrink-0" aria-hidden="true">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 text-emerald-700 font-bold truncate">
                        <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600 shrink-0" />
                        <span>วนใช้ {mix.recycledCount}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      <EpisodePublishToggleButton episode={ep} variant="card" />
                      <EpisodeShareLinkButton episode={ep} variant="card" />
                      <EpisodeZipActionButton episode={ep} variant="card" />
                      <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 group-hover:text-indigo-700 transition-colors shrink-0" />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <PaginationBar
        currentPage={currentPage}
        totalItems={totalFilteredCount}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={[6, 12, 24, 48, 96]}
        itemLabel="EP"
      />
    </div>
  );
};


