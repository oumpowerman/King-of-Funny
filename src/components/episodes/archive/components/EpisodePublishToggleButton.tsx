import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { useCMS } from '../../../../context/CMSContext';
import { getEpisodeAssetPresence } from '../../../../utils/episodeProductionReadiness';
import type { Episode } from '../../../../types/episode.types';

interface EpisodePublishToggleButtonProps {
  episode: Episode;
  variant?: 'card' | 'table' | 'detail';
  expectedVersion?: number | null;
}

function formatShortPublishDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const EpisodePublishToggleButton: React.FC<
  EpisodePublishToggleButtonProps
> = ({ episode, variant = 'card', expectedVersion }) => {
  const { toggleEpisodePublished } = useCMS();
  const hasMasterVideo = getEpisodeAssetPresence(episode).hasMasterVideo;
  const isManualOnly = Boolean(episode.isPublished) && !hasMasterVideo;
  const isPublished = hasMasterVideo || Boolean(episode.isPublished);

  const formattedAt = formatShortPublishDate(episode.publishedAt);
  const titleHint = hasMasterVideo
    ? 'อัปโหลดคลิปหลักแล้ว (ระบบนับเป็นลงแล้วอัตโนมัติ)'
    : isManualOnly
    ? `ลงแล้ว${episode.publishedByName ? ` โดย ${episode.publishedByName}` : ''}${
        formattedAt ? ` (${formattedAt})` : ''
      } — คลิกเพื่อเปลี่ยนกลับเป็นยังไม่ลง`
    : 'คลิกเพื่อติ๊กว่าลงคลิปนี้แล้ว (กรณีส่งด้วยระบบอื่น)';

  const handleToggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (hasMasterVideo) return;
    toggleEpisodePublished(episode.id, !episode.isPublished, {
      expectedVersion:
        expectedVersion !== undefined
          ? expectedVersion
          : typeof episode.version === 'number'
          ? episode.version
          : null,
    });
  };

  if (variant === 'detail') {
    return (
      <button
        type="button"
        onClick={handleToggle}
        aria-pressed={isPublished}
        aria-disabled={hasMasterVideo}
        aria-label={
          hasMasterVideo
            ? 'อัปโหลดคลิปหลักแล้ว'
            : isPublished
            ? 'เปลี่ยนสถานะเป็นยังไม่ลง'
            : 'ติ๊กว่าลงแล้ว'
        }
        title={titleHint}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-colors whitespace-nowrap shrink-0 ${
          hasMasterVideo
            ? 'bg-emerald-50 text-emerald-800 border-emerald-300/90 cursor-default'
            : isPublished
            ? 'bg-emerald-50 hover:bg-emerald-100/90 text-emerald-800 border-emerald-300/90 cursor-pointer'
            : 'bg-white/90 hover:bg-amber-50/80 text-slate-700 hover:text-amber-900 border-indigo-200/80 hover:border-amber-300/90 cursor-pointer'
        }`}
      >
        {isPublished ? (
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        )}
        <span>{isPublished ? 'ลงแล้ว' : 'ติ๊กลงแล้ว'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isPublished}
      aria-disabled={hasMasterVideo}
      aria-label={
        hasMasterVideo
          ? `${episode.id} อัปโหลดคลิปหลักแล้ว`
          : isPublished
          ? `เปลี่ยน ${episode.id} เป็นยังไม่ลง`
          : `ติ๊กว่า ${episode.id} ลงแล้ว`
      }
      title={titleHint}
      className={`mobile-compact-count inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 ${
        hasMasterVideo
          ? 'bg-emerald-50/95 text-emerald-800 border-emerald-300/90 cursor-default'
          : isPublished
          ? 'bg-emerald-50/95 hover:bg-emerald-100 text-emerald-800 border-emerald-300/90 cursor-pointer'
          : 'bg-white/85 hover:bg-amber-50 text-slate-600 hover:text-amber-900 border-indigo-100/90 hover:border-amber-300/90 cursor-pointer'
      }`}
    >
      {isPublished ? (
        <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600 shrink-0" />
      ) : (
        <Circle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
      )}
      <span>{isPublished ? 'ลงแล้ว' : 'ยังไม่ลง'}</span>
    </button>
  );
};
