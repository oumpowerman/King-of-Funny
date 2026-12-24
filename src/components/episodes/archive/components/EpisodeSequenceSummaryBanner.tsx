import React from 'react';
import {
  AlertTriangle,
  Copy,
  Filter,
  Layers,
  Plus,
} from 'lucide-react';
import type { CategoryRankingItem } from '../hooks/useMasterArchiveMetrics';

interface EpisodeSequenceSummaryBannerProps {
  selectedSeriesItem: CategoryRankingItem | null;
  archiveIssuesSeriesCount: number;
  sequenceIssueEpisodeCount: number;
  onlySequenceIssues: boolean;
  onToggleOnlySequenceIssues: () => void;
  onJumpToShelfIssues: () => void;
  onFillMissingEpisode: (seriesItem: CategoryRankingItem) => void;
}

export const EpisodeSequenceSummaryBanner: React.FC<
  EpisodeSequenceSummaryBannerProps
> = ({
  selectedSeriesItem,
  archiveIssuesSeriesCount,
  sequenceIssueEpisodeCount,
  onlySequenceIssues,
  onToggleOnlySequenceIssues,
  onJumpToShelfIssues,
  onFillMissingEpisode,
}) => {
  // Mode 1: Filtered to a specific series (e.g. clicked from Shelf View)
  if (selectedSeriesItem) {
    const audit = selectedSeriesItem.sequenceAudit;
    if (!audit?.hasIssue) return null;

    const missingPreview = audit.missingEpisodeNos
      .slice(0, 6)
      .map((n) => `EP.${n}`)
      .join(', ');
    const missingExtra =
      audit.missingEpisodeNos.length > 6
        ? ` และอีก ${audit.missingEpisodeNos.length - 6} ตอน`
        : '';

    const dupSummary = audit.duplicateEpisodes
      .slice(0, 3)
      .map((d) => `EP.${d.episodeNo} (${d.episodeIds.join(', ')})`)
      .join(' · ');

    const isMissingPrimary = audit.hasMissing;

    return (
      <div
        className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs ${
          isMissingPrimary
            ? 'bg-gradient-to-r from-amber-50/90 via-white/95 to-orange-50/70 border-amber-200/90'
            : 'bg-gradient-to-r from-rose-50/90 via-white/95 to-pink-50/75 border-rose-200/90'
        }`}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0 text-xs">
          <div className="inline-flex items-center gap-1.5 font-bold text-slate-900 min-w-0">
            {isMissingPrimary ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="truncate">
              ตรวจลำดับตอน: 5 อันดับ {selectedSeriesItem.seriesName}
            </span>
          </div>

          {audit.hasMissing && (
            <span className="inline-flex items-center gap-1 text-amber-900 font-mono tabular-nums font-semibold">
              <span>
                ขาด {audit.missingEpisodeNos.length} ตอน ({missingPreview}
                {missingExtra})
              </span>
            </span>
          )}

          {audit.hasDuplicate && (
            <span className="inline-flex items-center gap-1 text-rose-800 font-mono tabular-nums font-semibold">
              <span>ซ้ำ {dupSummary}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {sequenceIssueEpisodeCount > 0 && (
            <button
              type="button"
              onClick={onToggleOnlySequenceIssues}
              className={`mobile-compact-btn inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer font-mono tabular-nums ${
                onlySequenceIssues
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white/90 hover:bg-rose-50 text-slate-700 border-indigo-100'
              }`}
            >
              <Filter className="hidden sm:block w-3 h-3 shrink-0" />
              <span>
                {onlySequenceIssues
                  ? 'แสดงทุกตอนในเรื่อง'
                  : `เฉพาะตอนมีปัญหา (${sequenceIssueEpisodeCount})`}
              </span>
            </button>
          )}

          {audit.isFillingMissing && (
            <button
              type="button"
              onClick={() => onFillMissingEpisode(selectedSeriesItem)}
              className="mobile-compact-btn inline-flex items-center gap-1 px-2 sm:px-3 py-0.5 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-amber-100 hover:bg-amber-200/80 text-amber-950 border border-amber-300 transition-colors cursor-pointer font-mono tabular-nums shadow-2xs"
            >
              <Plus className="hidden sm:block w-3.5 h-3.5 shrink-0" />
              <span>สร้าง EP.{audit.recommendedNextEpisodeNo} (ขาด)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // Mode 2: Viewing ALL series -> compact 1-line summary bar if any sequence issues exist
  if (archiveIssuesSeriesCount === 0 && !onlySequenceIssues) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50/70 via-white/90 to-amber-50/70 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-2xs">
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span className="font-semibold text-slate-800 truncate font-mono tabular-nums">
          พบเลข EP ข้ามหรือซ้ำ {archiveIssuesSeriesCount} รายการ
          {sequenceIssueEpisodeCount > 0
            ? ` · ${sequenceIssueEpisodeCount} ตอนที่ไฮไลต์ในมุมมองนี้`
            : ''}
        </span>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 max-w-full overflow-x-auto no-scrollbar sm:overflow-visible shrink-0">
        {(sequenceIssueEpisodeCount > 0 || onlySequenceIssues) && (
          <button
            type="button"
            onClick={onToggleOnlySequenceIssues}
            className={`mobile-compact-btn inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer font-mono tabular-nums whitespace-nowrap shrink-0 ${
              onlySequenceIssues
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white/90 hover:bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <Filter className="hidden sm:block w-3 h-3 shrink-0" />
            <span>
              {onlySequenceIssues
                ? 'แสดงทั้งหมด'
                : `เฉพาะตอนซ้ำ/ข้าม (${sequenceIssueEpisodeCount})`}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onJumpToShelfIssues}
          className="mobile-compact-btn inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-xl text-[11px] font-bold bg-white/90 hover:bg-amber-50 text-amber-900 border border-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Layers className="hidden sm:block w-3 h-3 text-amber-600 shrink-0" />
          <span>ดูรายเรื่องที่ชั้นวาง</span>
        </button>
      </div>
    </div>
  );
};
