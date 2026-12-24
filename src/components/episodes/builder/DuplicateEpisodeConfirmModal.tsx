import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  Calendar,
  History,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EpisodeSimilarityMatch,
  ScatteredEpisodeOverlapMatch,
} from '../../../utils/collisionDetector';
import { SeriesLookbackSlotViolation } from './seriesLookbackEngine';

interface DuplicateEpisodeConfirmModalProps {
  isOpen: boolean;
  topSimilarityMatch: EpisodeSimilarityMatch | null;
  similarityMatches?: EpisodeSimilarityMatch[];
  scatteredOverlaps?: ScatteredEpisodeOverlapMatch[];
  lookbackViolations?: SeriesLookbackSlotViolation[];
  zIndexClass?: string;
  confirmLabel?: string;
  actionHint?: string;
  onClose: () => void;
  onConfirmSave: () => void;
}

export const DuplicateEpisodeConfirmModal: React.FC<
  DuplicateEpisodeConfirmModalProps
> = ({
  isOpen,
  topSimilarityMatch,
  similarityMatches,
  scatteredOverlaps = [],
  lookbackViolations = [],
  zIndexClass = 'z-50',
  confirmLabel = 'ยืนยันบันทึกตอนนี้',
  actionHint = 'คุณต้องการยืนยันบันทึกตอนนี้ต่อ หรือย้อนกลับไปเปลี่ยนฟุตเทจบางอันดับ?',
  onClose,
  onConfirmSave,
}) => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const hasSingleMatch = Boolean(
    topSimilarityMatch && topSimilarityMatch.similarityPercentage >= 60
  );
  const topScattered = scatteredOverlaps[0] || null;
  const hasScattered = Boolean(topScattered);
  const hasLookback = lookbackViolations.length > 0;
  const hasAnyWarning = hasSingleMatch || hasScattered || hasLookback;

  const isExact100 =
    hasSingleMatch && topSimilarityMatch?.severity === 'EXACT_DUPLICATE_100';
  const isReordered100 =
    hasSingleMatch &&
    topSimilarityMatch?.severity === 'REORDERED_DUPLICATE_100';

  const otherCriticalMatches = (similarityMatches || []).filter(
    (m, idx) => idx > 0 && m.similarityPercentage >= 60
  );

  const sortedComparisons =
    hasSingleMatch && topSimilarityMatch
      ? [...topSimilarityMatch.rankComparisons].sort(
          (a, b) => b.currentRank - a.currentRank
        )
      : [];

  const headerTitle = isExact100
    ? 'ตรวจพบเนื้อหาและอันดับซ้ำ 100% เป๊ะ!'
    : isReordered100
    ? 'ตรวจพบฟุตเทจชุดเดิมซ้ำ 100% (สลับอันดับ)'
    : hasSingleMatch && topSimilarityMatch
    ? `ตรวจพบฟุตเทจซ้ำกับตอนเดิม ${topSimilarityMatch.sharedCount}/5 คลิป (${topSimilarityMatch.similarityPercentage}%)`
    : hasScattered && topScattered
    ? `ตรวจพบฟุตซ้ำกระจายข้าม 2 ตอน รวม ${topScattered.combinedSharedCount}/5 คลิป (${topScattered.combinedPercentage}%)`
    : `ตรวจพบฟุตจาก 5 คลิปล่าสุดในซีรีส์ (${lookbackViolations.length} อันดับ)`;

  const headerSubtitle = isExact100
    ? 'ทั้ง 5 ฟุตเทจและลำดับอันดับ 1–5 ตรงกับตอนเดิมในคลังทุกประการ'
    : isReordered100
    ? 'ฟุตเทจทั้ง 5 ชิ้นตรงกับตอนเดิมครบ 100% เพียงสลับตำแหน่งอันดับ'
    : hasSingleMatch && topSimilarityMatch
    ? `มีฟุตเทจ ${topSimilarityMatch.sharedCount} จาก 5 อันดับตรงกับตอนเดิมที่บันทึกไว้ในคลังแล้ว`
    : hasScattered && topScattered
    ? 'รวมฟุตที่ซ้ำจาก 2 ตอนในคลังแล้วเกินเกณฑ์ 4 ใน 5 คลิป'
    : 'มีฟุตเทจที่เพิ่งถูกใช้ใน 5 เลข EP ล่าสุด หรือ 5 คลิปที่สร้างล่าสุดของซีรีส์นี้';

  return (
    <AnimatePresence>
      {isOpen && hasAnyWarning && (
        <div
          className={`fixed inset-0 ${zIndexClass} flex items-center justify-center p-4 bg-slate-900/25 backdrop-blur-md`}
        >
          <motion.div
            initial={
              prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 10 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, scale: 0.96, y: 10 }
            }
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="duplicate-ep-confirm-title"
            className="w-full max-w-xl ios-glass-modal rounded-3xl border border-white/90 overflow-hidden max-h-[90dvh] flex flex-col"
          >
            {/* Modal Header */}
            <div
              className={`p-4 sm:p-5 flex items-start gap-3.5 border-b shrink-0 ${
                isExact100
                  ? 'bg-rose-50/90 border-rose-200/80 text-rose-950'
                  : 'bg-amber-50/90 border-amber-200/80 text-amber-950'
              }`}
            >
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  isExact100
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {isExact100 ? (
                  <AlertOctagon className="w-5 h-5 text-white" />
                ) : isReordered100 || hasScattered ? (
                  <AlertTriangle className="w-5 h-5 text-white" />
                ) : hasLookback && !hasSingleMatch ? (
                  <History className="w-5 h-5 text-white" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-white" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h3
                  id="duplicate-ep-confirm-title"
                  className="text-base font-extrabold tracking-tight"
                >
                  {headerTitle}
                </h3>
                <p className="text-xs mt-1 leading-relaxed opacity-90">
                  {headerSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่างยืนยัน"
                title="ปิด"
                className="p-1.5 rounded-xl bg-white/80 hover:bg-white text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto min-h-0">
              {/* Section 1: Single-Episode High Similarity (>= 60%) */}
              {hasSingleMatch && topSimilarityMatch && (
                <>
                  <div className="bg-white/85 border border-slate-200/80 rounded-2xl p-3.5 space-y-1.5 text-xs">
                    <div className="text-slate-500 font-semibold">
                      ตอนเดิมในคลังที่ซ้ำสูงสุด
                    </div>
                    <div className="font-bold text-slate-900 text-sm truncate">
                      <span className="font-mono">
                        {topSimilarityMatch.matchedEpisode.id}
                      </span>
                      {' · '}
                      {topSimilarityMatch.matchedEpisode.title}
                    </div>
                    <div className="text-slate-600 flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          {topSimilarityMatch.matchedEpisode.publishDate}
                        </span>
                      </span>
                      <span>·</span>
                      <span
                        className={`font-bold ${
                          isExact100 ? 'text-rose-600' : 'text-amber-700'
                        }`}
                      >
                        ซ้ำ {topSimilarityMatch.sharedCount}/5 คลิป (
                        {topSimilarityMatch.similarityPercentage}%)
                      </span>
                    </div>

                    {otherCriticalMatches.length > 0 && (
                      <div className="pt-1 text-[11px] text-slate-600 font-mono tabular-nums">
                        และชนกับตอนอื่นอีก {otherCriticalMatches.length} ตอน:{' '}
                        {otherCriticalMatches
                          .slice(0, 3)
                          .map(
                            (m) =>
                              `${m.matchedEpisode.id} (${m.sharedCount}/5 · ${m.similarityPercentage}%)`
                          )
                          .join(', ')}
                      </div>
                    )}
                  </div>

                  {sortedComparisons.length > 0 && (
                    <div className="border border-slate-200/80 rounded-2xl overflow-hidden bg-white/85">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="text-[11px] font-bold text-slate-500 bg-slate-50/80 border-b border-slate-200/80">
                            <th className="py-1.5 px-2.5 w-16">อันดับ</th>
                            <th className="py-1.5 px-2">ฟุตเทจ</th>
                            <th className="py-1.5 px-2.5 text-right w-40">
                              เทียบกับ {topSimilarityMatch.matchedEpisode.id}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60">
                          {sortedComparisons.map((row) => (
                            <tr key={row.currentRank}>
                              <td className="py-1.5 px-2.5 font-mono font-bold text-slate-800 tabular-nums">
                                #{row.currentRank}
                              </td>
                              <td className="py-1.5 px-2 text-slate-800 truncate max-w-[230px]">
                                <span className="font-mono text-slate-500 mr-1.5">
                                  {row.footageId}
                                </span>
                                <span className="font-medium">
                                  {row.footageTitle}
                                </span>
                              </td>
                              <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                                {row.status === 'EXACT_RANK' && (
                                  <span className="font-semibold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums">
                                    อันดับ #{row.matchedRankInOriginal} เดิม
                                  </span>
                                )}
                                {row.status === 'SWAPPED_RANK' && (
                                  <span className="font-semibold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-md text-[11px] font-mono tabular-nums">
                                    ย้ายจาก #{row.matchedRankInOriginal} เดิม
                                  </span>
                                )}
                                {row.status === 'NEW_CLIP' && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md text-[11px]">
                                    <Sparkles className="w-3 h-3 text-emerald-600" />
                                    <span>ไม่ซ้ำ</span>
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}

              {/* Section 2: Scattered 2-Episode Overlap (>= 4/5 combined) */}
              {hasScattered && topScattered && (
                <div className="bg-amber-50/75 border border-amber-200/90 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-950">
                      <Layers className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        ซ้ำกระจายข้าม 2 ตอนรวม {topScattered.combinedSharedCount}/5
                        คลิป ({topScattered.combinedPercentage}%)
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] font-bold text-amber-800">
                      {topScattered.episodeA.sharedCount}+
                      {topScattered.episodeB.sharedCount} ฟุต
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] text-amber-900">
                    <div className="bg-white/80 rounded-xl px-2.5 py-1.5 border border-amber-200/60">
                      <div className="font-bold text-slate-900 truncate">
                        <span className="font-mono text-amber-800">
                          {topScattered.episodeA.episode.id}
                        </span>
                        {' · '}
                        {topScattered.episodeA.episode.title}
                      </div>
                      <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                        ซ้ำ {topScattered.episodeA.sharedCount} ฟุต:{' '}
                        {topScattered.episodeA.sharedFootageIds.join(', ')}
                      </div>
                    </div>
                    <div className="bg-white/80 rounded-xl px-2.5 py-1.5 border border-amber-200/60">
                      <div className="font-bold text-slate-900 truncate">
                        <span className="font-mono text-amber-800">
                          {topScattered.episodeB.episode.id}
                        </span>
                        {' · '}
                        {topScattered.episodeB.episode.title}
                      </div>
                      <div className="font-mono tabular-nums text-slate-600 mt-0.5">
                        ซ้ำ {topScattered.episodeB.sharedCount} ฟุต:{' '}
                        {topScattered.episodeB.sharedFootageIds.join(', ')}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Section 3: Series Union 5-EP Lookback Violations */}
              {hasLookback && (
                <div className="bg-rose-50/75 border border-rose-200/90 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-rose-950">
                    <History className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>
                      ฟุตที่เพิ่งใช้ใน 5 คลิปล่าสุดของซีรีส์ (
                      {lookbackViolations.length} อันดับ)
                    </span>
                  </div>
                  <ul className="space-y-1 text-[11px] text-rose-900">
                    {lookbackViolations.map((v) => (
                      <li
                        key={`${v.rank}-${v.footage.id}`}
                        className="flex flex-wrap items-center justify-between gap-1.5 bg-white/80 rounded-lg px-2.5 py-1.5 border border-rose-200/60"
                      >
                        <span className="truncate min-w-0">
                          <span className="font-mono font-bold text-rose-700 mr-1">
                            #{v.rank}
                          </span>
                          <span className="font-mono text-slate-500 mr-1">
                            {v.footage.id}
                          </span>
                          <span className="font-medium text-slate-900">
                            {v.footage.title}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-rose-700 font-semibold shrink-0">
                          EP.{v.episodeNo} · #{v.matchedRank}
                          {v.sourceReason === 'LATEST_CREATED'
                            ? ' (เพิ่งสร้างล่าสุด)'
                            : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                {actionHint}
              </p>
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 bg-white/75 border-t border-slate-200/75 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                ย้อนกลับไปแก้ไขคลิป
              </button>

              <button
                type="button"
                onClick={onConfirmSave}
                className={`px-4 py-2 text-xs font-extrabold text-white rounded-xl transition-colors cursor-pointer ${
                  isExact100
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
