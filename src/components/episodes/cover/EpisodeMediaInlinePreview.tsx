import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertTriangle, ExternalLink, Loader2 } from 'lucide-react';
import { EpisodeMediaAssetKind } from '../../../services/episodeMediaDriveService';

interface EpisodeMediaInlinePreviewProps {
  isOpen: boolean;
  kind: EpisodeMediaAssetKind;
  isLoading: boolean;
  error: string | null;
  previewSrc: string | null;
  driveEmbedUrl: string | null;
  externalUrl: string | null;
  title: string;
}

export const EpisodeMediaInlinePreview: React.FC<
  EpisodeMediaInlinePreviewProps
> = ({
  isOpen,
  kind,
  isLoading,
  error,
  previewSrc,
  driveEmbedUrl,
  externalUrl,
  title,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="media-inline-preview"
          initial={
            prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
          }
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{ duration: 0.14 }}
          className="rounded-xl bg-slate-50/90 p-2"
        >
          {isLoading ? (
            <div className="py-2.5 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
              <span>กำลังโหลดไฟล์จาก Google Drive...</span>
            </div>
          ) : error ? (
            <div className="py-1.5 px-1 text-[11px] text-rose-600 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </span>
              {externalUrl && (
                <a
                  href={externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 font-semibold shrink-0"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>เปิดใน Drive</span>
                </a>
              )}
            </div>
          ) : previewSrc ? (
            kind === 'VOICEOVER' ? (
              <audio
                src={previewSrc}
                controls
                preload="metadata"
                className="w-full h-9"
              />
            ) : (
              <video
                src={previewSrc}
                controls
                preload="metadata"
                className="w-full max-h-48 rounded-lg bg-slate-950"
              />
            )
          ) : driveEmbedUrl ? (
            <div className="space-y-1.5">
              <iframe
                src={driveEmbedUrl}
                title={`พรีวิว ${title}`}
                allow="autoplay; fullscreen"
                className="w-full h-48 rounded-lg border border-indigo-100/80 bg-slate-950"
              />
              {externalUrl && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                  <span>สตรีมผ่าน Google Drive Preview (ไฟล์ขนาดใหญ่)</span>
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>เปิดเต็มจอใน Drive</span>
                  </a>
                </div>
              )}
            </div>
          ) : null}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
