import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  AlertOctagon,
  GitMerge,
  History,
  ChevronDown,
  ChevronUp,
  Layers,
  Sparkles,
} from 'lucide-react';
import { EpisodeValidationReport } from '../../utils/collisionDetector';
import type { SeriesLookbackSlotViolation } from './builder/seriesLookbackEngine';

interface CollisionWarningBannerProps {
  report: EpisodeValidationReport;
  selectedCount: number;
  lookbackViolations?: SeriesLookbackSlotViolation[];
  defaultComparisonExpanded?: boolean;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const CollisionWarningBanner: React.FC<CollisionWarningBannerProps> = ({
  report,
  selectedCount,
  lookbackViolations = [],
  defaultComparisonExpanded = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isComparisonExpanded, setIsComparisonExpanded] = useState(
    defaultComparisonExpanded
  );

  const topMatch = report.topSimilarityMatch;
  const hasCriticalSimilarity = Boolean(
    topMatch && topMatch.similarityPercentage >= 60
  );
  const topScattered = report.topScatteredOverlap;
  const hasScatteredOverlap = Boolean(topScattered);
  const hasLookbackViolations = lookbackViolations.length > 0;
  const additionalCriticalCount = report.similarityMatches.filter(
    (m, idx) => idx > 0 && m.similarityPercentage >= 60
  ).length;

  const hasIssues =
    selectedCount > 0 &&
    (report.cooldownViolations.length > 0 ||
      report.pairwiseCollisions.length > 0 ||
      report.velocityWarnings.length > 0 ||
      hasCriticalSimilarity ||
      hasScatteredOverlap ||
      hasLookbackViolations);

  return (
    <AnimatePresence initial={false}>
      {hasIssues && (
        <motion.div
          key="collision-warning-banner"
          initial={prefersReducedMotion ? false : { height: 0, opacity: 0, y: -6 }}
          animate={{ height: 'auto', opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { height: 0, opacity: 0, y: -6 }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: SLIDE_EASE }}
          className="overflow-hidden"
        >
          <div className="space-y-3">
            {/* 1. Episode Similarity Card */}
            {topMatch && topMatch.similarityPercentage >= 60 && (
              <div
                className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${
                  topMatch.severity === 'EXACT_DUPLICATE_100'
                    ? 'bg-rose-50/95 border-rose-300'
                    : 'bg-amber-50/90 border-amber-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-xl font-bold ${
                        topMatch.severity === 'EXACT_DUPLICATE_100'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : topMatch.severity === 'REORDERED_DUPLICATE_100'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {topMatch.severity === 'EXACT_DUPLICATE_100' ? (
                        <AlertOctagon className="w-5 h-5 text-white" />
                      ) : topMatch.severity === 'REORDERED_DUPLICATE_100' ? (
                        <AlertTriangle className="w-5 h-5 text-white" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-amber-700" />
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4
                          className={`text-sm font-bold tracking-tight ${
                            topMatch.severity === 'EXACT_DUPLICATE_100'
                              ? 'text-rose-950'
                              : topMatch.severity === 'REORDERED_DUPLICATE_100'
                              ? 'text-amber-950'
                              : 'text-amber-900'
                          }`}
                        >
                          {topMatch.severity === 'EXACT_DUPLICATE_100' &&
                            'ซ้ำซ้อน 100% ทุกอันดับ'}
                          {topMatch.severity === 'REORDERED_DUPLICATE_100' &&
                            'ซ้ำ 100% แบบสลับอันดับ'}
                          {topMatch.severity === 'HIGH_SIMILARITY' &&
                            `คล้ายตอนเดิม ${topMatch.similarityPercentage}%`}
                        </h4>

                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                            topMatch.severity === 'EXACT_DUPLICATE_100'
                              ? 'bg-rose-200 text-rose-900'
                              : 'bg-amber-200 text-amber-900'
                          }`}
                        >
                          คล้าย {topMatch.similarityPercentage}% (
                          {topMatch.sharedCount}/5 คลิป)
                        </span>
                      </div>

                      <p
                        className={`text-xs mt-1 leading-relaxed ${
                          topMatch.severity === 'EXACT_DUPLICATE_100'
                            ? 'text-rose-900'
                            : topMatch.severity === 'REORDERED_DUPLICATE_100'
                            ? 'text-amber-900'
                            : 'text-amber-800'
                        }`}
                      >
                        ตรงกับตอน{' '}
                        <span className="font-bold underline">
                          {topMatch.matchedEpisode.id}: &ldquo;
                          {topMatch.matchedEpisode.title}&rdquo;
                        </span>{' '}
                        <span className="font-mono tabular-nums">
                          ({topMatch.matchedEpisode.publishDate})
                        </span>
                        {additionalCriticalCount > 0 && (
                          <span className="font-mono tabular-nums font-semibold">
                            {' '}
                            · และชนอีก {additionalCriticalCount} ตอน
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsComparisonExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-white/80 hover:bg-white text-slate-700 border border-slate-200/80 transition-colors shrink-0 shadow-2xs cursor-pointer"
                  >
                    <span>
                      {isComparisonExpanded ? 'ซ่อนตารางเทียบ' : 'ดูตารางเทียบ'}
                    </span>
                    {isComparisonExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {/* Side-by-Side Rank Comparison Table */}
                <AnimatePresence initial={false}>
                  {isComparisonExpanded && (
                    <motion.div
                      key="comparison-table"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: SLIDE_EASE }}
                      className="overflow-hidden"
                    >
                      <div className="mt-3.5 pt-3 border-t border-slate-200/60 overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="text-[11px] font-bold text-slate-500 border-b border-slate-200/80 pb-1">
                              <th className="py-1 px-2 w-20">อันดับนี้</th>
                              <th className="py-1 px-2">ฟุตเทจ</th>
                              <th className="py-1 px-2 w-48 text-right">
                                เทียบกับ {topMatch.matchedEpisode.id}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/50">
                            {[...topMatch.rankComparisons]
                              .sort((a, b) => b.currentRank - a.currentRank)
                              .map((row) => (
                              <tr
                                key={row.currentRank}
                                className="hover:bg-black/[0.02]"
                              >
                                <td className="py-1.5 px-2 font-mono font-bold text-slate-800 tabular-nums">
                                  อันดับ {row.currentRank}
                                </td>
                                <td className="py-1.5 px-2 text-slate-800 truncate max-w-[280px]">
                                  <span className="font-mono text-slate-500 mr-1.5">
                                    [{row.footageId}]
                                  </span>
                                  <span className="font-medium">
                                    {row.footageTitle}
                                  </span>
                                </td>
                                <td className="py-1.5 px-2 text-right">
                                  {row.status === 'EXACT_RANK' && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-md text-[11px]">
                                      <span>
                                        อันดับ {row.matchedRankInOriginal} เดิม
                                        (ตรงกัน)
                                      </span>
                                    </span>
                                  )}
                                  {row.status === 'SWAPPED_RANK' && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-md text-[11px]">
                                      <span>
                                        ย้ายจากอันดับ{' '}
                                        {row.matchedRankInOriginal} เดิม
                                      </span>
                                    </span>
                                  )}
                                  {row.status === 'NEW_CLIP' && (
                                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md text-[11px]">
                                      <Sparkles className="w-3 h-3 text-emerald-600" />
                                      <span>คลิปใหม่</span>
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        {report.similarityMatches.length > 1 && (
                          <div className="mt-2.5 text-[11px] text-slate-600 flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              คล้ายกับตอนอื่นอีก{' '}
                              {report.similarityMatches.length - 1} ตอน:{' '}
                              {report.similarityMatches
                                .slice(1, 4)
                                .map(
                                  (m) =>
                                    `${m.matchedEpisode.id} (${m.similarityPercentage}%)`
                                )
                                .join(', ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* 1B. Scattered 2-Episode Overlap (>= 4/5 clips combined) */}
            {topScattered && (
              <div className="bg-amber-50/90 border border-amber-300 rounded-xl p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-amber-950">
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      ซ้ำกระจายข้าม 2 ตอน รวม {topScattered.combinedSharedCount}/5
                      คลิป ({topScattered.combinedPercentage}%)
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] bg-amber-200/90 text-amber-900 px-2 py-0.5 rounded-md">
                    {topScattered.episodeA.sharedCount}+
                    {topScattered.episodeB.sharedCount} ฟุต
                  </span>
                </div>
                <div className="text-xs text-amber-900 space-y-0.5 pl-5.5">
                  <div className="truncate">
                    <span className="font-mono font-bold">
                      {topScattered.episodeA.episode.id}
                    </span>{' '}
                    ({topScattered.episodeA.sharedFootageIds.join(', ')}) ·{' '}
                    {topScattered.episodeA.episode.title}
                  </div>
                  <div className="truncate">
                    <span className="font-mono font-bold">
                      {topScattered.episodeB.episode.id}
                    </span>{' '}
                    ({topScattered.episodeB.sharedFootageIds.join(', ')}) ·{' '}
                    {topScattered.episodeB.episode.title}
                  </div>
                </div>
              </div>
            )}

            {/* 1C. Series Union 5-EP Lookback Violations */}
            {hasLookbackViolations && (
              <div className="bg-rose-50/85 border border-rose-200 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-950">
                  <History className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    ซ้ำกับ 5 คลิปล่าสุดในซีรีส์ ({lookbackViolations.length}{' '}
                    อันดับ)
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-rose-800 pl-6 list-disc">
                  {lookbackViolations.map((v) => (
                    <li key={`${v.rank}-${v.footage.id}`}>
                      <span className="font-mono font-bold">
                        อันดับ {v.rank} ({v.footage.id})
                      </span>{' '}
                      &ldquo;{v.footage.title}&rdquo; — เพิ่งใช้ใน{' '}
                      <span className="font-mono font-semibold">
                        EP.{v.episodeNo} (#{v.matchedRank})
                      </span>
                      {v.sourceReason === 'LATEST_CREATED'
                        ? ' · เพิ่งสร้างล่าสุด'
                        : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 2. Cooldown Violations */}
            {report.cooldownViolations.length > 0 && (
              <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-900">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>
                    ใช้ซ้ำในระยะพัก 14 วัน ({report.cooldownViolations.length}{' '}
                    รายการ)
                  </span>
                </div>
                <ul className="space-y-1 text-xs text-rose-800 pl-6 list-disc">
                  {report.cooldownViolations.map((v) => (
                    <li key={`${v.rank}-${v.footage.id}`}>
                      <span className="font-mono font-bold">
                        อันดับ {v.rank} ({v.footage.id})
                      </span>{' '}
                      &ldquo;{v.footage.title}&rdquo; — เพิ่งใช้ใน{' '}
                      <span className="font-mono font-semibold">
                        {v.lastEpisodeId}
                      </span>{' '}
                      ({v.daysSinceLastUsed} วันก่อน)
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 3. Pairwise Collision Alerts */}
            {report.pairwiseCollisions.length > 0 &&
              (!topMatch || topMatch.similarityPercentage < 100) && (
                <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                    <GitMerge className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      คู่คลิปเคยอยู่ EP เดียวกัน ({report.pairwiseCollisions.length}{' '}
                      คู่)
                    </span>
                  </div>
                  <ul className="space-y-1 text-xs text-amber-900 pl-6 list-disc">
                    {report.pairwiseCollisions.slice(0, 5).map((col, idx) => (
                      <li key={idx}>
                        <span className="font-mono font-bold">
                          อันดับ {col.rankA} ({col.footageA.id})
                        </span>{' '}
                        และ{' '}
                        <span className="font-mono font-bold">
                          อันดับ {col.rankB} ({col.footageB.id})
                        </span>{' '}
                        เคยคู่กันใน{' '}
                        <span className="font-mono font-semibold">
                          {col.sharedEpisodes
                            .map((e) => `${e.episodeId} (${e.publishDate})`)
                            .join(', ')}
                        </span>
                      </li>
                    ))}
                    {report.pairwiseCollisions.length > 5 && (
                      <li className="list-none text-slate-500 font-medium">
                        ...และอีก {report.pairwiseCollisions.length - 5} คู่
                      </li>
                    )}
                  </ul>
                </div>
              )}

            {/* 4. High Velocity Warnings */}
            {report.velocityWarnings.length > 0 && (
              <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">ใช้ถี่เกินเกณฑ์ 90 วัน: </span>
                  {report.velocityWarnings.map((vw, idx) => (
                    <span key={vw.footage.id}>
                      {idx > 0 ? ', ' : ''}
                      อันดับ {vw.rank} ({vw.footage.id}) ใช้แล้ว{' '}
                      {vw.usageLast90Days} ครั้ง (ทุก{' '}
                      {vw.averageDaysBetweenUses} วัน)
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
