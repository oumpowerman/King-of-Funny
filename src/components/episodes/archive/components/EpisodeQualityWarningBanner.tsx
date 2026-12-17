import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Wand2,
  X,
} from 'lucide-react';

export interface Non5RankFixPreviewItem {
  id: string;
  beforeTitle: string;
  afterTitle: string;
  afterSeriesTitle: string;
}

interface EpisodeQualityWarningBannerProps {
  non5RankPreviews: Non5RankFixPreviewItem[];
  onBatchFixNon5Rank: () => Promise<void>;
  isBatchFixing?: boolean;
  batchFixResultCount?: number | null;
}

export const EpisodeQualityWarningBanner: React.FC<
  EpisodeQualityWarningBannerProps
> = ({
  non5RankPreviews,
  onBatchFixNon5Rank,
  isBatchFixing = false,
  batchFixResultCount = null,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  if (non5RankPreviews.length === 0 && batchFixResultCount === null) {
    return null;
  }

  return (
    <div className="space-y-2">
      {/* Concise Success Banner right after Batch Fix */}
      {batchFixResultCount !== null && batchFixResultCount > 0 && (
        <div className="rounded-2xl px-3.5 py-2.5 backdrop-blur-md bg-emerald-50/85 border border-emerald-200/90 text-emerald-800 flex items-center gap-2 text-xs font-bold shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="tabular-nums">
            ปรับชื่อเป็น &ldquo;5 อันดับ&rdquo; สำเร็จ {batchFixResultCount} ตอน
          </span>
        </div>
      )}

      {non5RankPreviews.length > 0 && (
        <div className="rounded-2xl px-3.5 py-2.5 border border-amber-200/90 backdrop-blur-md bg-gradient-to-r from-amber-50/90 via-white/85 to-rose-50/70 shadow-2xs space-y-2.5">
          {/* Compact Single-Row Action Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-bold text-slate-800 tabular-nums truncate">
                พบ {non5RankPreviews.length} ตอนที่ชื่อยังไม่เป็น &ldquo;5 อันดับ&rdquo;
              </span>
            </div>

            <button
              type="button"
              disabled={isBatchFixing}
              onClick={() => setIsConfirmOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-50 text-white shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
            >
              {isBatchFixing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Wand2 className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>แก้เป็น 5 อันดับ ({non5RankPreviews.length})</span>
            </button>
          </div>

          {/* Inline Preview & Confirmation Box */}
          <AnimatePresence initial={false}>
            {isConfirmOpen && (
              <motion.div
                key="batch-fix-preview"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { height: 0, opacity: 0, y: -6 }
                }
                animate={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { height: 'auto', opacity: 1, y: 0 }
                }
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { height: 0, opacity: 0, y: -6 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.08 : 0.22,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="overflow-hidden"
              >
                <div className="pt-2.5 border-t border-amber-200/75 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700 tabular-nums">
                      ตัวอย่างที่จะอัปเดต {non5RankPreviews.length} ตอน:
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBatchFixing}
                        onClick={() => setIsConfirmOpen(false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-indigo-50/70 border border-indigo-100/90 text-slate-600 hover:text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>ยกเลิก</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBatchFixing}
                        onClick={async () => {
                          await onBatchFixNon5Rank();
                          setIsConfirmOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs tabular-nums"
                      >
                        {isBatchFixing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        <span>ยืนยัน ({non5RankPreviews.length})</span>
                      </button>
                    </div>
                  </div>

                  <div className="max-h-44 overflow-y-auto scrollbar-ultraslim bg-white/90 rounded-xl border border-indigo-100/90 divide-y divide-indigo-50">
                    {non5RankPreviews.slice(0, 10).map((item) => (
                      <div
                        key={item.id}
                        className="px-3 py-1.5 text-xs flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2.5"
                      >
                        <span className="font-mono font-bold text-indigo-700 shrink-0 tabular-nums">
                          {item.id}
                        </span>
                        <span className="text-rose-600/85 line-through truncate max-w-xs">
                          {item.beforeTitle || '(ไม่มีชื่อ)'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-emerald-600 shrink-0 hidden sm:inline" />
                        <span className="font-bold text-emerald-800 truncate">
                          {item.afterTitle}
                        </span>
                        <span className="text-[11px] text-slate-500 sm:ml-auto shrink-0">
                          {item.afterSeriesTitle}
                        </span>
                      </div>
                    ))}
                    {non5RankPreviews.length > 10 && (
                      <div className="px-3 py-1 text-[11px] text-slate-500 text-center bg-indigo-50/45 tabular-nums">
                        และอีก {non5RankPreviews.length - 10} ตอน
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
