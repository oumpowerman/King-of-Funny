import React, { useEffect, useRef, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import type { Episode } from '../../../../types/episode.types';
import {
  buildEpisodeShareUrl,
  copyTextToClipboard,
} from '../../../../utils/episodeShareUrl';

interface EpisodeShareLinkButtonProps {
  episode: Pick<Episode, 'id' | 'title'>;
  variant?: 'card' | 'table' | 'detail';
}

export const EpisodeShareLinkButton: React.FC<EpisodeShareLinkButtonProps> = ({
  episode,
  variant = 'card',
}) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyLink = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const shareUrl = buildEpisodeShareUrl(episode.id);
    const ok = await copyTextToClipboard(shareUrl);
    if (!ok) return;

    setCopied(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2200);
  };

  if (variant === 'detail') {
    return (
      <button
        type="button"
        onClick={(e) => void handleCopyLink(e)}
        aria-label={`คัดลอกลิงก์ตอน ${episode.id} ส่งให้ตัดต่อ`}
        title={
          copied
            ? 'คัดลอกลิงก์แล้ว — ส่งให้ทีมตัดต่อเปิดโหลดไฟล์ต่อได้ทันที'
            : 'คัดลอกลิงก์เปิดตอนนี้โดยตรงเพื่อส่งให้ทีมตัดต่อ'
        }
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border shadow-2xs transition-colors cursor-pointer whitespace-nowrap ${
          copied
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-white/90 hover:bg-indigo-50 text-indigo-700 border-indigo-200/80 hover:border-indigo-300'
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>คัดลอกแล้ว</span>
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>ส่งลิงก์</span>
          </>
        )}
      </button>
    );
  }

  if (variant === 'table') {
    return (
      <button
        type="button"
        onClick={(e) => void handleCopyLink(e)}
        aria-label={`คัดลอกลิงก์ตอน ${episode.id} ส่งให้ตัดต่อ`}
        title={
          copied
            ? 'คัดลอกลิงก์แล้ว'
            : `คัดลอกลิงก์ ${episode.id} ส่งให้ตัดต่อเปิดโหลดไฟล์`
        }
        className={`inline-flex items-center justify-center p-1.5 rounded-lg border transition-colors cursor-pointer ${
          copied
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-white/90 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border-slate-200/90 hover:border-indigo-200'
        }`}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Link2 className="w-3.5 h-3.5 shrink-0" />
        )}
      </button>
    );
  }

  // Card variant: crisp icon-only button beside ZIP
  return (
    <button
      type="button"
      onClick={(e) => void handleCopyLink(e)}
      aria-label={`คัดลอกลิงก์ตอน ${episode.id} ส่งให้ตัดต่อ`}
      title={
        copied
          ? 'คัดลอกลิงก์แล้ว'
          : `คัดลอกลิงก์ ${episode.id} ส่งให้ตัดต่อเปิดโหลดไฟล์`
      }
      className={`inline-flex items-center justify-center p-1 sm:p-1.5 rounded-lg sm:rounded-xl border transition-colors cursor-pointer ${
        copied
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
          : 'bg-white/90 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border-indigo-200/70 hover:border-indigo-300'
      }`}
    >
      {copied ? (
        <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
      ) : (
        <Link2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
      )}
    </button>
  );
};
