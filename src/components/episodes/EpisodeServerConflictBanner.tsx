import React from 'react';
import { AlertOctagon, ArrowRight, X } from 'lucide-react';
import {
  EpisodeIdentityConflictMeta,
  isCmsVersionConflictError,
} from '../../types/concurrency.types';

export interface EpisodeServerSaveFeedback {
  message: string;
  editorName?: string | null;
  identityConflict?: EpisodeIdentityConflictMeta | null;
}

export function toEpisodeSaveFeedback(
  err: unknown,
  fallbackMessage: string
): EpisodeServerSaveFeedback {
  if (isCmsVersionConflictError(err)) {
    return {
      message: err.message,
      editorName:
        err.conflict.serverUpdatedByName || err.conflict.serverUpdatedByEmail,
      identityConflict: err.conflict.episodeIdentityConflict || null,
    };
  }
  return {
    message: err instanceof Error ? err.message : fallbackMessage,
  };
}

interface EpisodeServerConflictBannerProps {
  feedback: EpisodeServerSaveFeedback | null;
  onApplySuggestedEpisodeNo?: (nextEpNo: number) => void;
  onDismiss?: () => void;
}

export const EpisodeServerConflictBanner: React.FC<
  EpisodeServerConflictBannerProps
> = ({ feedback, onApplySuggestedEpisodeNo, onDismiss }) => {
  if (!feedback) return null;

  const conflict = feedback.identityConflict;
  const suggestedEpNo = conflict?.suggestedNextEpisodeNo ?? null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-start justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900"
    >
      <div className="flex items-start gap-2 min-w-0 flex-1">
        <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-bold leading-snug break-words">{feedback.message}</p>
          {conflict && (
            <p className="text-[11px] text-rose-800/90 font-medium break-words">
              <span className="font-mono tabular-nums font-bold">
                {conflict.conflictingEpisodeId}
              </span>
              {conflict.conflictingEpisodeTitle ? (
                <>
                  {' '}
                  · <span>{conflict.conflictingEpisodeTitle}</span>
                </>
              ) : null}
              {feedback.editorName ? (
                <>
                  {' '}
                  · <span>โดย {feedback.editorName}</span>
                </>
              ) : null}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {suggestedEpNo !== null &&
          suggestedEpNo >= 1 &&
          onApplySuggestedEpisodeNo && (
            <button
              type="button"
              onClick={() => onApplySuggestedEpisodeNo(suggestedEpNo)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap font-mono tabular-nums"
            >
              <span>รับเลข EP.{suggestedEpNo} ทันที</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="ปิดข้อความแจ้งเตือน"
            title="ปิด"
            className="p-1 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-100/80 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
