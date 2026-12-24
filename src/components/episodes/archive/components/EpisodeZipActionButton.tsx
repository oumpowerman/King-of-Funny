import React from 'react';
import { Check, FolderArchive, Loader2 } from 'lucide-react';
import { Episode } from '../../../../types/episode.types';
import { useEpisodeZipExport } from '../../../../context/EpisodeZipExportContext';

interface EpisodeZipActionButtonProps {
  episode: Episode;
  variant?: 'card' | 'table' | 'detail';
}

export const EpisodeZipActionButton: React.FC<EpisodeZipActionButtonProps> = ({
  episode,
  variant = 'card',
}) => {
  const { activeJob, startEpisodeZipExport } = useEpisodeZipExport();

  const isThisRunning =
    activeJob?.episodeId === episode.id && activeJob.status === 'RUNNING';
  const isThisDone =
    activeJob?.episodeId === episode.id && activeJob.status === 'DONE';
  const isAnotherRunning =
    Boolean(activeJob && activeJob.status === 'RUNNING' && activeJob.episodeId !== episode.id);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isThisRunning || isAnotherRunning) return;
    void startEpisodeZipExport(episode);
  };

  if (variant === 'table') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={isAnotherRunning}
        aria-label={`ดาวน์โหลดชุดไฟล์ ZIP ของ ${episode.id}`}
        title={
          isThisRunning
            ? activeJob.progress.statusLabel
            : isAnotherRunning
            ? 'มีรายการอื่นกำลังสร้างไฟล์ ZIP อยู่'
            : 'ดาวน์โหลด ZIP (5 ฟุต + สคริปต์ + ปก + เสียงพากย์ + Intro)'
        }
        className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold font-mono tabular-nums transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          isThisRunning
            ? 'bg-indigo-600 text-white border-indigo-600'
            : isThisDone
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
            : 'bg-white/90 hover:bg-indigo-50 text-indigo-700 border-indigo-200/80'
        }`}
      >
        {isThisRunning ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{activeJob.progress.percent}%</span>
          </>
        ) : isThisDone ? (
          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        ) : (
          <FolderArchive className="w-3.5 h-3.5 shrink-0" />
        )}
      </button>
    );
  }

  if (variant === 'detail') {
    return (
      <button
        type="button"
        onClick={handleClick}
        disabled={isAnotherRunning}
        aria-label={`ดาวน์โหลดแพ็กเกจ ZIP ของ ${episode.id}`}
        title="ดาวน์โหลด ZIP (5 คลิป + สคริปต์ + ปก + เสียงพากย์ + Intro)"
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
          isThisRunning
            ? 'bg-indigo-600 text-white border-indigo-600'
            : isThisDone
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white border-indigo-500/80'
        }`}
      >
        {isThisRunning ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span className="font-mono tabular-nums">
              ZIP {activeJob.progress.percent}%
            </span>
          </>
        ) : isThisDone ? (
          <>
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>โหลดแล้ว</span>
          </>
        ) : (
          <>
            <FolderArchive className="w-3.5 h-3.5 shrink-0" />
            <span>โหลด ZIP</span>
          </>
        )}
      </button>
    );
  }

  // Card variant
  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isAnotherRunning}
      aria-label={`ดาวน์โหลดชุดไฟล์ ZIP ของ ${episode.id}`}
      title={
        isThisRunning
          ? activeJob.progress.statusLabel
          : isAnotherRunning
          ? 'รอรายการอื่นโหลด ZIP เสร็จก่อน'
          : 'ดาวน์โหลด ZIP (5 คลิป + สคริปต์ + ปก + เสียงพากย์ + Intro)'
      }
      className={`mobile-compact-count inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
        isThisRunning
          ? 'bg-indigo-600 text-white border-indigo-600'
          : isThisDone
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
          : 'bg-white/90 hover:bg-indigo-50 text-indigo-700 border-indigo-200/80 hover:border-indigo-300'
      }`}
    >
      {isThisRunning ? (
        <>
          <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin shrink-0" />
          <span className="font-mono tabular-nums">
            {activeJob.progress.percent}%
          </span>
        </>
      ) : isThisDone ? (
        <>
          <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-600 shrink-0" />
          <span>โหลดแล้ว</span>
        </>
      ) : (
        <>
          <FolderArchive className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>ZIP</span>
        </>
      )}
    </button>
  );
};
