import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  ExternalLink,
  Eye,
  GitCompareArrows,
  Info,
} from 'lucide-react';
import { DuplicateMatch } from '../../utils/duplicateDetector';
import {
  SimilarFootageResult,
  SimilarityLevel,
} from '../../utils/footageSimilarityIndex';

interface DuplicateWarningBannerProps {
  match?: DuplicateMatch | null;
  similarResult?: SimilarFootageResult | null;
  onViewFootage?: (footageId: string) => void;
  onOpenCompare?: () => void;
  /** Suppresses inline CTA buttons when a side-by-side compare pane is already open */
  suppressActions?: boolean;
}

const LEVEL_STYLES: Record<
  SimilarityLevel,
  {
    container: string;
    icon: string;
    heading: string;
    meta: string;
    button: string;
  }
> = {
  EXACT_MEDIA: {
    container: 'bg-rose-50/95 border-rose-300/85 text-rose-950',
    icon: 'text-rose-600',
    heading: 'text-rose-900',
    meta: 'text-rose-800/80',
    button:
      'text-rose-900 bg-white/95 hover:bg-white border-rose-300/90',
  },
  HIGH_SIMILARITY: {
    container: 'bg-amber-50/95 border-amber-300/85 text-amber-950',
    icon: 'text-amber-700',
    heading: 'text-amber-900',
    meta: 'text-amber-800/80',
    button:
      'text-amber-900 bg-white/95 hover:bg-white border-amber-300/90',
  },
  MODERATE_SIMILARITY: {
    container: 'bg-sky-50/95 border-sky-200/90 text-sky-950',
    icon: 'text-sky-600',
    heading: 'text-sky-900',
    meta: 'text-sky-800/80',
    button:
      'text-sky-900 bg-white/95 hover:bg-white border-sky-300/90',
  },
};

export const DuplicateWarningBanner: React.FC<DuplicateWarningBannerProps> = ({
  match = null,
  similarResult = null,
  onViewFootage,
  onOpenCompare,
  suppressActions = false,
}) => {
  const candidates = similarResult?.candidates ?? [];
  const topCandidate = candidates[0] ?? null;

  const hasContent = Boolean(topCandidate || match);
  const level: SimilarityLevel = topCandidate
    ? topCandidate.level
    : match?.matchType === 'LINK_DRIVE' ||
      match?.matchType === 'LINK_ORIGINAL' ||
      match?.matchType === 'BOTH'
    ? 'EXACT_MEDIA'
    : 'HIGH_SIMILARITY';

  const palette = LEVEL_STYLES[level];
  const topFootage = topCandidate?.footage ?? match?.footage ?? null;
  const totalCount = candidates.length > 0 ? candidates.length : match ? 1 : 0;
  const extraCount = Math.max(0, totalCount - 1);

  const targetUrl =
    topFootage?.driveFileUrl || topFootage?.originalUrl || null;

  const headline = topCandidate
    ? topCandidate.level === 'EXACT_MEDIA'
      ? `พบลิงก์ซ้ำในคลัง · ${topCandidate.footage.id}`
      : topCandidate.level === 'HIGH_SIMILARITY'
      ? `พบคลิปคล้ายมาก ${topCandidate.score}% · ${topCandidate.footage.id}`
      : `พบคลิปใกล้เคียง ${topCandidate.score}% · ${topCandidate.footage.id}`
    : match?.message ?? '';

  const LevelIcon =
    level === 'EXACT_MEDIA'
      ? AlertOctagon
      : level === 'HIGH_SIMILARITY'
      ? AlertTriangle
      : Info;

  return (
    <AnimatePresence initial={false}>
      {hasContent && topFootage && (
        <motion.div
          key={`${topFootage.id}-${level}-${totalCount}`}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div
            role="status"
            className={`p-2.5 rounded-xl border text-xs shadow-2xs mt-1.5 ${palette.container}`}
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <LevelIcon className={`w-4 h-4 shrink-0 mt-0.5 ${palette.icon}`} />
                <div className="min-w-0 flex-1">
                  <div className={`font-bold leading-snug font-mono tabular-nums ${palette.heading}`}>
                    {headline}
                  </div>
                  <div className={`text-[11px] mt-0.5 flex items-center gap-1.5 min-w-0 ${palette.meta}`}>
                    <span className="truncate font-sans">{topFootage.title}</span>
                    {extraCount > 0 && (
                      <span className="shrink-0 font-mono tabular-nums font-semibold">
                        · +{extraCount} คลิป
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!suppressActions && (
                <div className="flex items-center gap-1 shrink-0">
                  {onOpenCompare ? (
                    <button
                      type="button"
                      onClick={onOpenCompare}
                      aria-label={`เปิดตารางเปรียบเทียบกับคลัง (${totalCount} รายการ)`}
                      title="เปิดตารางเปรียบเทียบกับคลิปที่มีอยู่ในคลัง"
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold border rounded-lg transition-colors cursor-pointer shadow-2xs whitespace-nowrap font-mono tabular-nums ${palette.button}`}
                    >
                      <GitCompareArrows className={`w-3.5 h-3.5 shrink-0 ${palette.icon}`} />
                      <span className="font-sans">ตารางเทียบ</span>
                      <span>({totalCount})</span>
                    </button>
                  ) : (
                    <>
                      {onViewFootage && (
                        <button
                          type="button"
                          onClick={() => onViewFootage(topFootage.id)}
                          aria-label={`ดูรายละเอียด ${topFootage.id}`}
                          title={`เปิดดูรายละเอียดและประวัติของ ${topFootage.id}`}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold border rounded-lg transition-colors cursor-pointer shadow-2xs ${palette.button}`}
                        >
                          <Eye className={`w-3 h-3 shrink-0 ${palette.icon}`} />
                          <span className="font-mono">{topFootage.id}</span>
                        </button>
                      )}

                      {targetUrl && (
                        <a
                          href={targetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="เปิดดูลิงก์ที่มีอยู่ในคลัง"
                          title="เปิดดูลิงก์ที่มีอยู่ในคลัง"
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold border rounded-lg transition-colors cursor-pointer ${palette.button}`}
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

