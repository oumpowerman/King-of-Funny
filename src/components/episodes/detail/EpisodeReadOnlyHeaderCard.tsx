import React from 'react';
import {
  CheckCircle2,
  Copy,
  Moon,
  Repeat,
  Sparkles,
  Sun,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { CategoryTag } from '../../../types/tag.types';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { TagPill } from '../../ui/TagPill';

interface EpisodeReadOnlyHeaderCardProps {
  episode: Episode;
  mainTag: CategoryTag | undefined;
  newCountInEp: number;
  recycledCountInEp: number;
  multiUsedCount: number;
  filledCount: number;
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
}) => {
  return (
    <div className="bg-[#FAF7F2] border border-[#E8DFD3] rounded-2xl p-5 space-y-4 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5349]">
          <span className="font-mono font-bold text-sm text-[#6B4616] bg-[#F4EEE4] px-2 py-0.5 rounded-lg border border-[#E2D5C3]">
            {episode.id}
          </span>
          <span aria-hidden="true">·</span>
          <span className="px-2 py-0.5 rounded-lg bg-[#EBF3EB] text-[#244B2F] border border-[#BBD6B9] font-bold text-xs">
            {mainTag?.name || 'หมวด'} · EP.{episode.categoryEpisodeNo || 1}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {formatThaiDate(episode.publishDate)}
          </span>
          <span aria-hidden="true">·</span>
          {episode.publishSlot === 'MORNING_0600' ? (
            <span className="inline-flex items-center gap-1 text-[#8A5A22] font-medium">
              <Sun className="w-3.5 h-3.5" />
              <span>รอบเช้า 06:00 น.</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#23546E] font-medium">
              <Moon className="w-3.5 h-3.5" />
              <span>รอบเย็น 18:00 น.</span>
            </span>
          )}
          <span aria-hidden="true">·</span>
          <TagPill tag={mainTag} />
        </div>
      </div>

      <div>
        <h3 className="text-lg font-bold text-[#2D2926]">{episode.title}</h3>
        {episode.seriesTitle && (
          <p className="text-xs text-[#787066] mt-0.5">
            ซีรีส์:{' '}
            <strong className="text-[#6B4616]">{episode.seriesTitle}</strong>
          </p>
        )}
      </div>

      {/* Mix Composition Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-[#787066]">
            สัดส่วนการผสมฟุตเทจในคลิปนี้
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#2D2926] mt-1 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#23546E] bg-[#EDF5F8] px-1.5 py-0.5 rounded border border-[#C4DFED] text-xs">
              <Sparkles className="w-3 h-3 text-[#2E6B8A]" />
              <span>ใหม่ {newCountInEp}</span>
            </span>
            <span className="text-[#D5C7B4]">·</span>
            <span className="inline-flex items-center gap-1 text-[#244B2F] bg-[#EBF3EB] px-1.5 py-0.5 rounded border border-[#BBD6B9] text-xs">
              <CheckCircle2 className="w-3 h-3 text-[#386B46]" />
              <span>วนใช้ {recycledCountInEp}</span>
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 shadow-2xs">
          <div className="text-xs text-[#787066]">
            ความคุ้มค่าการใช้ซ้ำข้ามตอน
          </div>
          <div className="text-sm font-bold font-mono tabular-nums text-[#244B2F] mt-1 flex items-center gap-1.5">
            <Repeat className="w-3.5 h-3.5 text-[#386B46] shrink-0" />
            <span>
              ใช้ซ้ำหลาย EP {multiUsedCount}/{filledCount} ชิ้น
            </span>
          </div>
        </div>

        <div className="bg-white border border-[#E8DFD3] rounded-xl p-3 flex items-center justify-between gap-2 shadow-2xs">
          <div className="min-w-0">
            <div className="text-xs text-[#787066]">
              ชื่อไฟล์คลิปหลัก (Master File)
            </div>
            <div
              className="text-xs font-mono text-[#2D2926] truncate"
              title={episode.masterVideoInfo?.masterFileName}
            >
              {episode.masterVideoInfo?.masterFileName}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard?.writeText(
                episode.masterVideoInfo?.masterFileName || ''
              )
            }
            aria-label="คัดลอกชื่อไฟล์คลิปหลัก"
            className="p-1.5 text-[#787066] hover:text-[#6B4616] hover:bg-[#FAF2E1] rounded-lg cursor-pointer"
            title="คัดลอกชื่อไฟล์คลิปหลัก"
          >
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
