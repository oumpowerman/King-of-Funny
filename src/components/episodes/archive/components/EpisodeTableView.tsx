import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  CheckCircle2,
  ChevronRight,
  Sun,
  Moon,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Play,
  Film,
  Mic,
  Clapperboard,
  Video,
  AlertTriangle,
  Copy,
} from 'lucide-react';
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
  formatMediaBytes,
  getEpisodeMediaAssetsInfo,
} from '../../../../services/episodeMediaDriveService';
import { TagPill } from '../../../ui/TagPill';
import { PaginationBar } from '../../../ui/PaginationBar';
import { VideoThumbnailPreview } from '../../../footage/VideoThumbnailPreview';
import { EpisodeCoverImage } from '../../cover/EpisodeCoverImage';
import { EpisodeCompletenessBadge } from './EpisodeCompletenessBadge';
import { EpisodeReadinessTableBar } from './EpisodeReadinessIndicators';
import { EpisodeZipActionButton } from './EpisodeZipActionButton';
import { EpisodeShareLinkButton } from './EpisodeShareLinkButton';
import { EpisodePublishToggleButton } from './EpisodePublishToggleButton';
import type { Episode } from '../../../../types/episode.types';
import type { EpisodeFootageMix } from '../hooks/useMasterArchiveMetrics';
import type { SortOption } from '../hooks/useMasterArchiveFilter';

interface EpisodeTableViewProps {
  paginatedEpisodes: Episode[];
  totalFilteredCount: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  getEpisodeFootageMix: (ep: Episode) => EpisodeFootageMix;
  episodeSequenceIssueMap?: Record<string, EpisodeSequenceIssueInfo>;
  onSelectEpisode: (episodeId: string) => void;
  sortBy?: SortOption;
  onToggleSortColumn?: (column: 'TITLE' | 'ID' | 'DATE') => void;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const EpisodeTableView: React.FC<EpisodeTableViewProps> = ({
  paginatedEpisodes,
  totalFilteredCount,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  getEpisodeFootageMix,
  episodeSequenceIssueMap,
  onSelectEpisode,
  sortBy = 'DATE_DESC',
  onToggleSortColumn,
}) => {
  const { tagMap, computedFootageMap, setPreviewFootageId } = useCMS();
  const prefersReducedMotion = useReducedMotion();

  if (paginatedEpisodes.length === 0) {
    return (
      <div className="ios-glass-panel border border-white/90 rounded-2xl p-10 text-center space-y-2">
        <p className="text-sm font-bold text-slate-900">
          ไม่พบคลิปหลักที่ตรงกับเงื่อนไขการค้นหา
        </p>
        <p className="text-xs text-slate-500">
          ลองปรับตัวกรองหมวดหมู่ หมวดย่อย สถานะ หรือล้างคำค้นหา
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <motion.div
        key={`table-page-${currentPage}`}
        initial={prefersReducedMotion ? false : { opacity: 0, x: 10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 0.2, ease: SLIDE_EASE }
        }
        className="ios-glass-panel border border-white/90 rounded-2xl overflow-hidden"
      >
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-sky-50/75 via-indigo-50/65 to-pink-50/65 border-b border-indigo-100/80 text-xs font-extrabold text-slate-700">
                {/* 1. ID Column */}
                <th
                  onClick={() => onToggleSortColumn?.('ID')}
                  className="py-3 px-3.5 w-44 cursor-pointer select-none hover:bg-indigo-100/45 transition-colors group/th whitespace-nowrap"
                  title="สลับเรียงลำดับรหัส EP"
                >
                  <div className="flex items-center gap-1">
                    <span>รหัส &amp; ซีรีส์</span>
                    {sortBy === 'ID_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : sortBy === 'ID_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-50 group-hover/th:opacity-100 transition-opacity" />
                    )}
                  </div>
                </th>

                {/* 2. Main Title Column */}
                <th
                  onClick={() => onToggleSortColumn?.('TITLE')}
                  className="py-3 px-3.5 cursor-pointer select-none hover:bg-indigo-100/45 transition-colors group/th whitespace-nowrap"
                  title="สลับเรียงลำดับชื่อคลิป (ก-ฮ / ฮ-ก)"
                >
                  <div className="flex items-center gap-1">
                    <span>ชื่อคลิป &amp; 5 อันดับ</span>
                    {sortBy === 'TITLE_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-sky-600" />
                    ) : sortBy === 'TITLE_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-sky-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-50 group-hover/th:opacity-100 transition-opacity" />
                    )}
                  </div>
                </th>

                {/* 3. Category */}
                <th className="py-3 px-3.5 w-44 whitespace-nowrap">หมวดหมู่</th>

                {/* 4. Completeness Status */}
                <th className="py-3 px-3.5 w-40 whitespace-nowrap">สถานะ</th>

                {/* 5. Footage Proportion */}
                <th className="py-3 px-3.5 w-36 whitespace-nowrap">สัดส่วนฟุต</th>

                {/* 6. Date Column */}
                <th
                  onClick={() => onToggleSortColumn?.('DATE')}
                  className="py-3 px-3.5 w-32 cursor-pointer select-none hover:bg-indigo-100/45 transition-colors group/th whitespace-nowrap"
                  title="สลับเรียงลำดับวันที่สร้าง"
                >
                  <div className="flex items-center gap-1">
                    <span>วันที่สร้าง</span>
                    {sortBy === 'DATE_DESC' ? (
                      <ArrowDown className="w-3.5 h-3.5 text-indigo-600" />
                    ) : sortBy === 'DATE_ASC' ? (
                      <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-50 group-hover/th:opacity-100 transition-opacity" />
                    )}
                  </div>
                </th>

                {/* 7. Action */}
                <th className="py-3 px-3 w-28 text-right whitespace-nowrap">ส่งงาน</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-100/60 text-xs">
              {paginatedEpisodes.map((ep) => {
                const mix = getEpisodeFootageMix(ep);
                const seriesInfo = extractEpisodeSeriesInfo(ep, tagMap);
                const completeness = evaluateEpisodeCompleteness(ep);
                const readiness = evaluateEpisodeProductionReadiness(
                  ep,
                  computedFootageMap
                );
                const mediaAssets = getEpisodeMediaAssetsInfo(ep.masterVideoInfo);
                const seqIssue = episodeSequenceIssueMap?.[ep.id];

                const isPublishedOrUploaded = isEpisodePublishedOrUploaded(ep);
                const rowClass = seqIssue?.isDuplicate
                  ? 'bg-rose-50/70 hover:bg-rose-100/65 ring-1 ring-inset ring-rose-200/70'
                  : seqIssue && seqIssue.skippedBeforeNos.length > 0
                  ? 'bg-amber-50/70 hover:bg-amber-100/65 ring-1 ring-inset ring-amber-200/70'
                  : readiness.isFullyComplete || isPublishedOrUploaded
                  ? 'bg-emerald-50/70 hover:bg-emerald-100/70 ring-1 ring-inset ring-emerald-200/80'
                  : !completeness.isComplete
                  ? 'bg-amber-50/35 hover:bg-amber-50/75'
                  : 'bg-white/45 hover:bg-indigo-50/60';

                return (
                  <tr
                    key={ep.id}
                    onClick={() => onSelectEpisode(ep.id)}
                    className={`cursor-pointer transition-colors group ${rowClass}`}
                  >
                    <td className="py-3 px-3.5 whitespace-nowrap max-w-[215px]">
                      <div className="font-mono font-bold text-indigo-700 tabular-nums">
                        {ep.id}
                      </div>
                      <div className="text-[11px] font-semibold text-emerald-700 truncate mt-0.5">
                        {seriesInfo.seriesName} · EP.{seriesInfo.parsedEpisodeNo}
                      </div>
                      {seqIssue?.hasIssue && (
                        <div
                          title={formatEpisodeSequenceIssueTooltip(seqIssue)}
                          className="flex flex-wrap items-center gap-1 mt-1 font-mono tabular-nums text-[10px]"
                        >
                          {seqIssue.isDuplicate && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-rose-100/90 text-rose-800 border border-rose-200 font-bold">
                              <Copy className="w-2.5 h-2.5 text-rose-600 shrink-0" />
                              <span>
                                ซ้ำ EP.{seqIssue.episodeNo} ×
                                {seqIssue.duplicateCount}
                              </span>
                            </span>
                          )}
                          {seqIssue.skippedBeforeNos.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100/90 text-amber-900 border border-amber-200 font-bold">
                              <AlertTriangle className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                              <span>
                                {formatEpisodeSkippedBeforeLabel(
                                  seqIssue.skippedBeforeNos
                                )}
                              </span>
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3.5 min-w-[330px] max-w-[500px]">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-16 aspect-video rounded-lg overflow-hidden shrink-0 border border-indigo-100/90 bg-slate-50">
                          <EpisodeCoverImage
                            masterVideoInfo={ep.masterVideoInfo}
                            alt={`ปกคลิป ${ep.title}`}
                            width={240}
                            emptyLabel=""
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm truncate group-hover:text-indigo-700 transition-colors">
                              {ep.title}
                            </span>
                            {mediaAssets.voiceover.hasAsset && (
                              <span
                                title={`เสียงพากย์: ${mediaAssets.voiceover.fileName || 'พร้อมรวมใน ZIP'}`}
                                aria-label="มีไฟล์เสียงพากย์"
                                className="inline-flex items-center text-sky-500 shrink-0"
                              >
                                <Mic className="w-3.5 h-3.5" />
                              </span>
                            )}
                            {mediaAssets.intro.hasAsset && (
                              <span
                                title={`Intro: ${mediaAssets.intro.fileName || 'พร้อมรวมใน ZIP'}`}
                                aria-label="มีไฟล์ Intro MP4"
                                className="inline-flex items-center text-pink-500 shrink-0"
                              >
                                <Clapperboard className="w-3.5 h-3.5" />
                              </span>
                            )}
                            {mediaAssets.masterVideo.hasAsset && (
                              <span
                                title={`มีคลิปหลังตัดเสร็จ: ${
                                  mediaAssets.masterVideo.fileName || 'พร้อมเผยแพร่'
                                }${
                                  mediaAssets.masterVideo.sizeBytes
                                    ? ` (${formatMediaBytes(mediaAssets.masterVideo.sizeBytes)})`
                                    : ''
                                }`}
                                aria-label="มีคลิปตัดเสร็จแล้ว"
                                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-emerald-600 shrink-0"
                              >
                                <Video className="w-3.5 h-3.5" />
                                <span>ตัดเสร็จ</span>
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 mt-2">
                            {sortEpisodeRankingsDesc(ep.rankings).map((slot) => {
                              const ft = slot.footageId
                                ? computedFootageMap[slot.footageId]
                                : null;
                              return (
                                <div
                                  key={slot.rank}
                                  onClick={(e) => {
                                    if (ft) {
                                      e.stopPropagation();
                                      setPreviewFootageId(ft.id);
                                    }
                                  }}
                                  title={
                                    ft
                                      ? `อันดับ #${slot.rank}: ${ft.id} — ${ft.title} (คลิกดูวิดีโอ)`
                                      : `อันดับ #${slot.rank}: ${slot.footageId || 'ว่าง'}`
                                  }
                                  className={`group/thumb min-w-0 flex flex-row sm:flex-col items-center sm:items-stretch gap-1 p-1 rounded-lg border transition-colors ${
                                    ft
                                      ? 'bg-white/85 hover:bg-indigo-50/85 border-indigo-100/90 hover:border-indigo-300 cursor-pointer shadow-2xs'
                                      : 'bg-slate-50/75 border-slate-200/75 text-slate-400 cursor-default'
                                  }`}
                                >
                                  <div className="relative w-8 h-5 sm:w-full sm:h-auto sm:aspect-video rounded overflow-hidden bg-slate-900/10 shrink-0 border border-black/5 flex items-center justify-center">
                                    {ft ? (
                                      <>
                                        <VideoThumbnailPreview footage={ft} size="xs" />
                                        <div className="absolute inset-0 bg-black/15 group-hover/thumb:bg-black/0 transition-colors flex items-center justify-center pointer-events-none">
                                          <Play className="w-2 h-2 text-white drop-shadow-xs opacity-75 group-hover/thumb:opacity-100" />
                                        </div>
                                      </>
                                    ) : (
                                      <Film className="w-2.5 h-2.5 text-slate-400" />
                                    )}
                                    <span className="absolute top-0.2 left-0.2 px-0.5 rounded bg-black/75 text-white font-mono font-black text-[7px] leading-none pointer-events-none tabular-nums">
                                      #{slot.rank}
                                    </span>
                                  </div>
                                  <span className="min-w-0 truncate font-mono text-[10px] font-bold text-indigo-700 tabular-nums sm:text-center">
                                    {slot.footageId || '—'}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <TagPill tag={tagMap[ep.mainCategoryTagId]} />
                        {ep.targetSubcategoryId &&
                          tagMap[ep.targetSubcategoryId] && (
                            <TagPill tag={tagMap[ep.targetSubcategoryId]} />
                          )}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex items-center gap-1.5">
                          <EpisodePublishToggleButton episode={ep} variant="table" />
                          <EpisodeCompletenessBadge episode={ep} />
                        </div>
                        <EpisodeReadinessTableBar readiness={readiness} />
                      </div>
                    </td>

                    <td className="py-3 px-3.5 font-mono tabular-nums whitespace-nowrap text-[11px]">
                      <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                        <Sparkles className="w-2.5 h-2.5 text-sky-600" />
                        <span>ใหม่ {mix.newCount}</span>
                      </span>
                      <span className="text-slate-300 mx-1">·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                        <span>วนใช้ {mix.recycledCount}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3.5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {ep.publishSlot === 'MORNING_0600' ? (
                          <Sun className="w-3 h-3 text-amber-500" />
                        ) : (
                          <Moon className="w-3 h-3 text-indigo-500" />
                        )}
                        <span>{formatThaiDate(ep.publishDate)}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <EpisodeShareLinkButton episode={ep} variant="table" />
                        <EpisodeZipActionButton episode={ep} variant="table" />
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-700 inline-block transition-colors" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </motion.div>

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

