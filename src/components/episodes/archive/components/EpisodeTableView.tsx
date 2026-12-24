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
  Film,
  Play,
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
import { getFootageVideoPreviewInfo } from '../../../../utils/videoPreviewUtils';
import { EpisodeCoverImage } from '../../cover/EpisodeCoverImage';
import { EpisodeCompletenessBadge } from './EpisodeCompletenessBadge';
import { EpisodeReadinessTableBar } from './EpisodeReadinessIndicators';
import { EpisodeZipActionButton } from './EpisodeZipActionButton';
import { EpisodeShareLinkButton } from './EpisodeShareLinkButton';
import { EpisodePublishToggleButton } from './EpisodePublishToggleButton';
import type { Episode } from '../../../../types/episode.types';
import type { Footage } from '../../../../types/footage.types';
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

interface TableFootageThumbProps {
  footage: Pick<
    Footage,
    | 'id'
    | 'title'
    | 'driveFileUrl'
    | 'originalUrl'
    | 'thumbnailUrl'
    | 'timestampRange'
    | 'durationSec'
  >;
}

const TableFootageThumb: React.FC<TableFootageThumbProps> = ({ footage }) => {
  const preview = getFootageVideoPreviewInfo(footage);
  const [imgSrc, setImgSrc] = React.useState<string | null>(preview.thumbnailUrl);
  const [triedFallback, setTriedFallback] = React.useState(false);
  const [hasError, setHasError] = React.useState(false);

  React.useEffect(() => {
    setImgSrc(preview.thumbnailUrl);
    setTriedFallback(false);
    setHasError(false);
  }, [preview.thumbnailUrl]);

  const handleImageError = () => {
    if (
      !triedFallback &&
      preview.fallbackThumbnailUrl &&
      imgSrc !== preview.fallbackThumbnailUrl
    ) {
      setTriedFallback(true);
      setImgSrc(preview.fallbackThumbnailUrl);
    } else {
      setHasError(true);
    }
  };

  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden bg-gradient-to-br from-sky-50/75 via-white to-pink-50/60">
      {imgSrc && !hasError ? (
        <img
          src={imgSrc}
          alt={footage.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className="block w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-200"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-slate-400">
          <Film className="w-3.5 h-3.5" />
        </div>
      )}
      <div className="absolute inset-0 bg-slate-900/10 group-hover/thumb:bg-indigo-900/20 transition-colors flex items-center justify-center">
        <span className="w-4 h-4 rounded-full bg-white/90 text-indigo-600 border border-indigo-200/80 shadow-2xs flex items-center justify-center opacity-85 group-hover/thumb:opacity-100 group-hover/thumb:bg-indigo-600 group-hover/thumb:text-white group-hover/thumb:scale-110 transition-all">
          <Play className="w-2 h-2 fill-current ml-0.5" />
        </span>
      </div>
    </div>
  );
};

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
          <table className="w-full min-w-[1390px] text-left border-separate border-spacing-0">
            <thead>
              <tr className="bg-gradient-to-r from-sky-50/80 via-indigo-50/70 to-pink-50/70 text-xs font-extrabold text-slate-700">
                {/* 1. ID Column (Sticky Left) */}
                <th
                  onClick={() => onToggleSortColumn?.('ID')}
                  className="sticky left-0 z-10 py-3 px-3.5 w-[175px] min-w-[170px] bg-[#f1f5fe] wood:bg-[#efe6d7] border-b border-r border-indigo-100/80 shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] cursor-pointer select-none hover:bg-indigo-100/80 transition-colors group/th whitespace-nowrap"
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

                {/* 2. Main Title & 5-Rank Strip Column */}
                <th
                  onClick={() => onToggleSortColumn?.('TITLE')}
                  className="py-3 px-3.5 min-w-[510px] border-b border-indigo-100/80 cursor-pointer select-none hover:bg-indigo-100/45 transition-colors group/th whitespace-nowrap"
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
                <th className="py-3 px-3.5 w-[165px] min-w-[155px] border-b border-indigo-100/80 whitespace-nowrap">
                  หมวดหมู่
                </th>

                {/* 4. Completeness Status */}
                <th className="py-3 px-3.5 w-[175px] min-w-[165px] border-b border-indigo-100/80 whitespace-nowrap">
                  สถานะ
                </th>

                {/* 5. Footage Proportion */}
                <th className="py-3 px-3.5 w-[145px] min-w-[135px] border-b border-indigo-100/80 whitespace-nowrap">
                  สัดส่วนฟุต
                </th>

                {/* 6. Date Column */}
                <th
                  onClick={() => onToggleSortColumn?.('DATE')}
                  className="py-3 px-3.5 w-[130px] min-w-[125px] border-b border-indigo-100/80 cursor-pointer select-none hover:bg-indigo-100/45 transition-colors group/th whitespace-nowrap"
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
                <th className="py-3 px-3.5 w-[135px] min-w-[130px] border-b border-indigo-100/80 text-right whitespace-nowrap">
                  ส่งงาน
                </th>
              </tr>
            </thead>
            <tbody className="text-xs">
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
                  ? 'bg-rose-50/70 hover:bg-rose-100/65'
                  : seqIssue && seqIssue.skippedBeforeNos.length > 0
                  ? 'bg-amber-50/70 hover:bg-amber-100/65'
                  : readiness.isFullyComplete || isPublishedOrUploaded
                  ? 'bg-emerald-50/70 hover:bg-emerald-100/70'
                  : !completeness.isComplete
                  ? 'bg-amber-50/35 hover:bg-amber-50/75'
                  : 'bg-white/45 hover:bg-indigo-50/60';

                const stickyCellBgClass = seqIssue?.isDuplicate
                  ? 'bg-[#fff1f2] group-hover:bg-[#ffe4e6] wood:bg-[#f9e9e7]'
                  : seqIssue && seqIssue.skippedBeforeNos.length > 0
                  ? 'bg-[#fffbeb] group-hover:bg-[#fef3c7] wood:bg-[#f8efe0]'
                  : readiness.isFullyComplete || isPublishedOrUploaded
                  ? 'bg-[#ecfdf5] group-hover:bg-[#d1fae5] wood:bg-[#eaf2eb]'
                  : !completeness.isComplete
                  ? 'bg-[#fffcf2] group-hover:bg-[#fef6dc] wood:bg-[#f7f0e2]'
                  : 'bg-[#fbfcff] group-hover:bg-[#eef2ff] wood:bg-[#f9f4eb]';

                return (
                  <tr
                    key={ep.id}
                    onClick={() => onSelectEpisode(ep.id)}
                    className={`cursor-pointer transition-colors group ${rowClass}`}
                  >
                    <td
                      className={`sticky left-0 z-10 py-3 px-3.5 align-top border-b border-r border-indigo-100/70 shadow-[2px_0_6px_-3px_rgba(15,23,42,0.08)] transition-colors w-[175px] min-w-[170px] max-w-[200px] ${stickyCellBgClass}`}
                    >
                      <div className="font-mono font-bold text-indigo-700 tabular-nums whitespace-nowrap">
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

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 min-w-[510px]">
                      <div className="flex flex-col gap-2 min-w-0">
                        {/* Row 1: Cover + Title + Media Asset Icons */}
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-14 aspect-video rounded-md overflow-hidden shrink-0 border border-indigo-100/90 bg-slate-50">
                            <EpisodeCoverImage
                              masterVideoInfo={ep.masterVideoInfo}
                              alt={`ปกคลิป ${ep.title}`}
                              width={240}
                              emptyLabel=""
                            />
                          </div>
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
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
                                    ? ` (${formatMediaBytes(
                                        mediaAssets.masterVideo.sizeBytes
                                      )})`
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
                        </div>

                        {/* Row 2: Full-Width 5-Rank Strip (#5 -> #1) with readable FT-XXXX */}
                        <div className="grid grid-cols-5 gap-1.5 w-full">
                          {sortEpisodeRankingsDesc(ep.rankings).map((slot) => {
                            const ft = slot.footageId
                              ? computedFootageMap[slot.footageId]
                              : null;
                            const slotContent = (
                              <>
                                <div
                                  className={`relative w-full aspect-video rounded-md overflow-hidden border border-indigo-100/70 ${
                                    ft
                                      ? 'bg-slate-100'
                                      : 'bg-slate-100/80 flex items-center justify-center'
                                  }`}
                                >
                                  {ft ? (
                                    <TableFootageThumb footage={ft} />
                                  ) : (
                                    <Film className="w-3.5 h-3.5 text-slate-400" />
                                  )}
                                  <span className="absolute top-0.5 left-0.5 z-10 px-1 py-0.5 rounded bg-black/75 text-white font-mono font-black text-[7px] leading-none pointer-events-none tabular-nums">
                                    #{slot.rank}
                                  </span>
                                </div>
                                <span
                                  className={`min-w-0 font-mono text-[10px] font-bold tabular-nums leading-tight text-center whitespace-nowrap ${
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
                                  className="group/thumb w-full min-w-0 flex flex-col items-stretch gap-1 p-1 rounded-lg border transition-colors bg-white/90 hover:bg-indigo-50/90 border-indigo-100/90 hover:border-indigo-300 cursor-pointer shadow-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50"
                                >
                                  {slotContent}
                                </button>
                              );
                            }

                            return (
                              <div
                                key={slot.rank}
                                title={`อันดับ #${slot.rank}: ${slot.footageId || 'ว่าง'}`}
                                className="w-full min-w-0 flex flex-col items-stretch gap-1 p-1 rounded-lg border bg-slate-50/75 border-slate-200/75 text-slate-400 cursor-default"
                              >
                                {slotContent}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 w-[165px] min-w-[155px]">
                      <div className="flex flex-wrap gap-1.5">
                        <TagPill tag={tagMap[ep.mainCategoryTagId]} />
                        {ep.targetSubcategoryId &&
                          tagMap[ep.targetSubcategoryId] && (
                            <TagPill tag={tagMap[ep.targetSubcategoryId]} />
                          )}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 w-[175px] min-w-[165px] whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex items-center gap-1.5">
                          <EpisodePublishToggleButton episode={ep} variant="table" />
                          <EpisodeCompletenessBadge episode={ep} />
                        </div>
                        <EpisodeReadinessTableBar readiness={readiness} />
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 w-[145px] min-w-[135px] font-mono tabular-nums whitespace-nowrap text-[11px]">
                      <div className="flex flex-col items-start gap-0.5">
                        <span className="inline-flex items-center gap-1 text-sky-700 font-bold">
                          <Sparkles className="w-3 h-3 text-sky-600 shrink-0" />
                          <span>ใหม่ {mix.newCount}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>วนใช้ {mix.recycledCount}</span>
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 w-[130px] min-w-[125px] font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {ep.publishSlot === 'MORNING_0600' ? (
                          <Sun className="w-3 h-3 text-amber-500 shrink-0" />
                        ) : (
                          <Moon className="w-3 h-3 text-indigo-500 shrink-0" />
                        )}
                        <span>{formatThaiDate(ep.publishDate)}</span>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 align-top border-b border-indigo-100/60 w-[135px] min-w-[130px] text-right whitespace-nowrap">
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

