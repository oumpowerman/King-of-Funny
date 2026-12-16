import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Film,
  Inbox,
  ListOrdered,
  MessageSquareQuote,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Sun,
  Tag,
  Trophy,
  X,
} from 'lucide-react';
import { PublishSlot } from '../../../types/episode.types';
import {
  EpisodeGroupFilterMode,
  ParsedEpisodeGroup,
  RankingOrderDirection,
  TableRowDensity,
} from './sheetImport.types';

interface SheetEpisodeGroupsPreviewProps {
  episodeGroups: ParsedEpisodeGroup[];
  rankingOrder: RankingOrderDirection;
  onChangeRankingOrder: (dir: RankingOrderDirection) => void;
  autoCreateMissingFootage: boolean;
  filterMode: EpisodeGroupFilterMode;
  onChangeFilterMode: (mode: EpisodeGroupFilterMode) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  excludedEpisodeKeys: Set<string>;
  onToggleEpisodeSelection: (groupKey: string) => void;
  onBatchSetEpisodeSelection: (groupKeys: string[], include: boolean) => void;
  excludedRowIndices: Set<number>;
  rowDensity: TableRowDensity;
  onChangeCustomGroupPublishDate?: (groupKey: string, dateIso: string) => void;
  onChangeCustomGroupPublishSlot?: (
    groupKey: string,
    slot: PublishSlot
  ) => void;
}

export const SheetEpisodeGroupsPreview: React.FC<
  SheetEpisodeGroupsPreviewProps
> = ({
  episodeGroups,
  rankingOrder,
  onChangeRankingOrder,
  autoCreateMissingFootage,
  filterMode,
  onChangeFilterMode,
  searchQuery,
  onChangeSearchQuery,
  excludedEpisodeKeys,
  onToggleEpisodeSelection,
  onBatchSetEpisodeSelection,
  excludedRowIndices,
  rowDensity,
  onChangeCustomGroupPublishDate,
  onChangeCustomGroupPublishSlot,
}) => {
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<20 | 50 | 100>(20);

  const hasGroupIssue = (group: ParsedEpisodeGroup): boolean => {
    const activeRowsCount = group.rows.filter(
      (r) => !excludedRowIndices.has(r.rowIndex)
    ).length;
    if (activeRowsCount !== 5) return true;
    if (!autoCreateMissingFootage && group.missingFootageCount > 0) return true;
    if (group.hasDuplicateClipsInGroup) return true;
    return false;
  };

  const filterCounts = useMemo(() => {
    let issues = 0;
    let complete = 0;
    let newEp = 0;
    let updateEp = 0;

    episodeGroups.forEach((g) => {
      if (hasGroupIssue(g)) {
        issues += 1;
      } else {
        complete += 1;
      }
      if (g.existingEpisode) {
        updateEp += 1;
      } else {
        newEp += 1;
      }
    });

    return { issues, complete, newEp, updateEp };
  }, [episodeGroups, autoCreateMissingFootage, excludedRowIndices]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return episodeGroups.filter((g) => {
      const isIssue = hasGroupIssue(g);
      if (filterMode === 'ISSUES_ONLY' && !isIssue) return false;
      if (filterMode === 'COMPLETE_ONLY' && isIssue) return false;
      if (filterMode === 'NEW_EP_ONLY' && g.existingEpisode !== null)
        return false;
      if (filterMode === 'UPDATE_EP_ONLY' && g.existingEpisode === null)
        return false;

      if (!q) return true;

      const matchEpTitle = g.episodeTitle.toLowerCase().includes(q);
      const matchSeries = g.primaryTagName.toLowerCase().includes(q);
      const matchExistingId =
        g.existingEpisode?.id.toLowerCase().includes(q) || false;
      const matchClipInside = g.rows.some(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.rankTitle.toLowerCase().includes(q) ||
          r.punchlineNote.toLowerCase().includes(q) ||
          r.matchedFootage?.id.toLowerCase().includes(q)
      );

      return matchEpTitle || matchSeries || matchExistingId || matchClipInside;
    });
  }, [
    episodeGroups,
    filterMode,
    searchQuery,
    autoCreateMissingFootage,
    excludedRowIndices,
  ]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterMode, searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredGroups.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedGroups = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredGroups.slice(start, start + pageSize);
  }, [filteredGroups, safePage, pageSize]);

  const selectedCountInFiltered = useMemo(() => {
    let count = 0;
    filteredGroups.forEach((g) => {
      if (!excludedEpisodeKeys.has(g.groupKey)) {
        count += 1;
      }
    });
    return count;
  }, [filteredGroups, excludedEpisodeKeys]);

  const allFilteredSelected =
    filteredGroups.length > 0 &&
    selectedCountInFiltered === filteredGroups.length;

  const handleToggleAllFiltered = () => {
    const keys = filteredGroups.map((g) => g.groupKey);
    onBatchSetEpisodeSelection(keys, !allFilteredSelected);
  };

  const toggleExpandOne = (groupKey: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) {
        next.delete(groupKey);
      } else {
        next.add(groupKey);
      }
      return next;
    });
  };

  const allPageExpanded =
    paginatedGroups.length > 0 &&
    paginatedGroups.every((g) => expandedKeys.has(g.groupKey));

  const handleToggleExpandCurrentPage = () => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (allPageExpanded) {
        paginatedGroups.forEach((g) => next.delete(g.groupKey));
      } else {
        paginatedGroups.forEach((g) => next.add(g.groupKey));
      }
      return next;
    });
  };

  if (episodeGroups.length === 0) {
    return (
      <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-8 text-center bg-white space-y-2">
        <Film className="w-8 h-8 text-slate-400 mx-auto" />
        <p className="text-sm font-bold text-slate-800">
          ไม่พบข้อมูลคอลัมน์ B (ชื่อคลิปหลัก EP)
        </p>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          ก๊อปปี้ตาราง 10 คอลัมน์ (A–J) ที่มีคอลัมน์ B (ชื่อคลิป เช่น 5 อันดับพี่เสกสุดฮา EP.1) เพื่อให้ระบบจัดกลุ่ม 5 อันดับเข้าคลังคลิปหลักให้อัตโนมัติ
        </p>
      </div>
    );
  }

  const displayRanks =
    rankingOrder === 'RANK_5_TO_1'
      ? ([5, 4, 3, 2, 1] as const)
      : ([1, 2, 3, 4, 5] as const);

  const rowPadClass =
    rowDensity === 'COMPACT' ? 'px-4 py-1.5' : 'px-4 py-2.5';

  const transitionKey = `${filterMode}-${rankingOrder}-p${safePage}-s${pageSize}-${
    searchQuery.trim() ? 'q' : 'all'
  }`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex-1 min-h-0 flex flex-col bg-white overflow-hidden"
    >
      {/* Slim Sticky Table Header for Episode Groups */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2 bg-sky-50/60 border-b border-indigo-100/90 text-xs font-bold text-slate-600 shrink-0">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={allFilteredSelected}
            onChange={handleToggleAllFiltered}
            className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
          />
          <span>
            รายการคลิปหลัก EP ({selectedCountInFiltered.toLocaleString()}/
            {filteredGroups.length.toLocaleString()} เรื่อง)
          </span>
        </label>

        <button
          type="button"
          onClick={handleToggleExpandCurrentPage}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white hover:bg-indigo-50/70 text-slate-700 border border-indigo-200/80 transition-colors cursor-pointer whitespace-nowrap"
        >
          {allPageExpanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>พับหน้านี้</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>กางดู 5 อันดับทั้งหน้า</span>
            </>
          )}
        </button>
      </div>

      {/* Full-Bleed Accordion Episode List */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin">
        <AnimatePresence mode="wait">
          <motion.div
            key={transitionKey}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="divide-y divide-indigo-100/60"
          >
            {paginatedGroups.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-400">
                ไม่พบรายการ EP ที่ตรงกับตัวกรองหรือคำค้นหา
              </div>
            ) : (
              paginatedGroups.map((group, idx) => {
                const globalIndex = (safePage - 1) * pageSize + idx + 1;
                const isSelected = !excludedEpisodeKeys.has(group.groupKey);
                const isExpanded = expandedKeys.has(group.groupKey);
                const isUpdateExisting = group.existingEpisode !== null;
                const activeRows = group.rows.filter(
                  (r) => !excludedRowIndices.has(r.rowIndex)
                );
                const isIssue = hasGroupIssue(group);

                return (
                  <div
                    key={group.groupKey}
                    className={`transition-colors ${
                      !isSelected
                        ? 'bg-slate-50/70 opacity-55'
                        : isIssue
                        ? 'bg-amber-50/30'
                        : 'bg-white'
                    }`}
                  >
                    {/* 1-Line Compact Accordion Header with Inline Col I/J Date & Slot Controls */}
                    <div
                      className={`${rowPadClass} flex flex-wrap items-center justify-between gap-2.5 hover:bg-sky-50/40 transition-colors`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() =>
                            onToggleEpisodeSelection(group.groupKey)
                          }
                          className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                          title="เลือกซิงค์หรือข้าม EP นี้"
                        />

                        <span className="w-8 text-right font-mono text-xs text-slate-400 tabular-nums shrink-0">
                          #{globalIndex}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleExpandOne(group.groupKey)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                          title={`คลิกเพื่อดูรายละเอียด 5 อันดับของ ${group.episodeTitle}`}
                        >
                          <span className="font-extrabold text-xs sm:text-sm text-slate-800 truncate">
                            {group.episodeTitle}
                          </span>

                          {isUpdateExisting ? (
                            <span
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 shrink-0"
                              title={
                                group.epMatchMethod === 'FUZZY_TITLE'
                                  ? `จับคู่จากชื่อใกล้เคียง ${group.epMatchSimilarityPercent}% กับ "${group.existingEpisode?.title}"`
                                  : group.epMatchMethod === 'FOOTAGE_OVERLAP'
                                  ? `จับคู่จากชุดฟุตเทจ 5 อันดับตรงกัน (${group.epMatchSimilarityPercent}%) กับ "${group.existingEpisode?.title}"`
                                  : group.epMatchMethod === 'YOUTUBE_URL'
                                  ? `จับคู่จากลิงก์ YouTube ตรงกัน 100% กับ "${group.existingEpisode?.title}"`
                                  : `จับคู่จากชื่อคลิปตรงเป๊ะ 100%`
                              }
                            >
                              <RefreshCw className="w-3 h-3 text-sky-600" />
                              <span>อัปเดต {group.existingEpisode?.id}</span>
                              <span className="font-mono text-[10px] px-1 rounded bg-white/80 text-sky-700">
                                {group.epMatchSimilarityPercent}%
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                              <Plus className="w-3 h-3 text-indigo-600" />
                              <span>สร้าง EP ใหม่</span>
                            </span>
                          )}

                          <span className="hidden lg:inline-flex items-center gap-1 text-xs text-slate-500 shrink-0">
                            <Tag className="w-3 h-3 text-indigo-500" />
                            <span>#{group.primaryTagName}</span>
                          </span>
                        </button>
                      </div>

                      {/* Right: Inline Col I (วันที่) + Col J (เวลา/รอบ) + Status Badges */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {/* Inline Publish Date & Slot Picker (Col I & Col J) */}
                        <div
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50/50 border border-indigo-100/90"
                          onClick={(e) => e.stopPropagation()}
                          title="วันที่เผยแพร่จริง (Col I) และรอบเวลาลงคลิป (Col J) — แก้ไขได้โดยตรง"
                        >
                          <Calendar className="w-3 h-3 text-indigo-600 shrink-0" />
                          <input
                            type="date"
                            value={group.publishDate}
                            onChange={(e) =>
                              onChangeCustomGroupPublishDate?.(
                                group.groupKey,
                                e.target.value
                              )
                            }
                            className="bg-transparent font-mono text-[11px] font-bold text-slate-800 focus:outline-none cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onChangeCustomGroupPublishSlot?.(
                                group.groupKey,
                                group.publishSlot === 'MORNING_0600'
                                  ? 'EVENING_1800'
                                  : 'MORNING_0600'
                              )
                            }
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                              group.publishSlot === 'MORNING_0600'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            }`}
                            title="คลิกเพื่อสลับรอบเช้า (06:00) / รอบเย็น (18:00)"
                          >
                            {group.publishSlot === 'MORNING_0600' ? (
                              <>
                                <Sun className="w-2.5 h-2.5" />
                                <span>{group.publishTime || 'เช้า'}</span>
                              </>
                            ) : (
                              <>
                                <Moon className="w-2.5 h-2.5" />
                                <span>{group.publishTime || 'เย็น'}</span>
                              </>
                            )}
                          </button>
                        </div>

                        {activeRows.length === 5 && !isIssue ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>ครบ 5/5</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>
                              {activeRows.length !== 5
                                ? `${activeRows.length}/5 อันดับ`
                                : group.hasDuplicateClipsInGroup
                                ? 'คลิปซ้ำใน EP'
                                : `ไม่พบฟุต ${group.missingFootageCount}`}
                            </span>
                          </span>
                        )}

                        {group.youtubeUrl && (
                          <a
                            href={group.youtubeUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-lg bg-white hover:bg-indigo-50 text-slate-600 border border-indigo-200/80 transition-colors"
                            title={group.youtubeUrl}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleExpandOne(group.groupKey)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-white hover:bg-indigo-50/70 text-slate-700 border border-indigo-200/80 transition-colors cursor-pointer"
                        >
                          <span className="hidden sm:inline">
                            {isExpanded ? 'ซ่อน' : 'ดู 5 อันดับ'}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Framer Motion Animated 5-Rank Slots Detail */}
                    <AnimatePresence initial={false}>
                      {isExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2, ease: 'easeInOut' }}
                          className="overflow-hidden"
                        >
                          <div className="px-4 pb-3 pt-1.5 bg-sky-50/40 border-t border-indigo-100/80">
                            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                              {displayRanks.map((rankNum, slotIdx) => {
                                const rowItem = activeRows[slotIdx] || null;
                                const ft = rowItem?.matchedFootage || null;

                                return (
                                  <div
                                    key={rankNum}
                                    className={`p-2.5 rounded-xl border text-xs flex flex-col justify-between gap-1.5 ${
                                      rowItem
                                        ? 'bg-white border-indigo-100/90'
                                        : 'bg-amber-50/50 border-dashed border-amber-300'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="px-1.5 py-0.5 rounded font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-100">
                                        อันดับ {rankNum}
                                      </span>

                                      {rowItem && (
                                        <span className="font-mono text-[11px] text-slate-400">
                                          แถว #{rowItem.rowIndex}
                                        </span>
                                      )}
                                    </div>

                                    {rowItem ? (
                                      <div className="space-y-1">
                                        <div
                                          className="font-extrabold text-slate-800 line-clamp-2 leading-snug"
                                          title={rowItem.title}
                                        >
                                          {rowItem.title}
                                        </div>
                                        {rowItem.rankTitle && (
                                          <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 truncate">
                                            <Trophy className="w-2.5 h-2.5 shrink-0" />
                                            <span className="truncate">
                                              {rowItem.rankTitle}
                                            </span>
                                          </div>
                                        )}
                                        {rowItem.punchlineNote && (
                                          <div className="flex items-center gap-1 text-[11px] text-indigo-700 italic truncate">
                                            <MessageSquareQuote className="w-2.5 h-2.5 shrink-0" />
                                            <span className="truncate">
                                              "{rowItem.punchlineNote}"
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="italic text-amber-700 py-1">
                                        (ขาดฟุตเทจอันดับที่ {rankNum})
                                      </div>
                                    )}

                                    {rowItem && (
                                      <div className="flex items-center gap-1 flex-wrap pt-0.5">
                                        {ft ? (
                                          <>
                                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                              <Check className="w-2.5 h-2.5" />
                                              <span>{ft.id}</span>
                                            </span>
                                            {rowItem.isInStaging && (
                                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-50 text-amber-700 border border-amber-200 font-semibold">
                                                <Inbox className="w-2.5 h-2.5" />
                                                <span>พัก➔จัดหมวด</span>
                                              </span>
                                            )}
                                          </>
                                        ) : autoCreateMissingFootage ? (
                                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                            <Plus className="w-2.5 h-2.5" />
                                            <span>สร้างฟุตใหม่</span>
                                          </span>
                                        ) : (
                                          <span className="px-1.5 py-0.2 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                            ไม่พบฟุต
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            {activeRows.length > 5 && (
                              <div className="mt-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  พบฟุตเทจในกลุ่มชื่อเดียวกันนี้{' '}
                                  {activeRows.length} แถว (เกิน 5 อันดับ
                                  ระบบจะนำ 5 แถวแรกมาจัดลงอันดับ 5–1)
                                </span>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Pinned Pagination Footer Bar */}
      <div className="px-4 sm:px-5 py-2 bg-sky-50/40 border-t border-indigo-100/90 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600 shrink-0 mt-auto">
        <div className="flex items-center gap-3 flex-wrap">
          <span>
            แสดง EP ที่{' '}
            <strong className="font-mono text-slate-800">
              {filteredGroups.length === 0 ? 0 : (safePage - 1) * pageSize + 1}–
              {Math.min(safePage * pageSize, filteredGroups.length)}
            </strong>{' '}
            จาก{' '}
            <strong className="font-mono text-slate-800">
              {filteredGroups.length.toLocaleString()}
            </strong>{' '}
            ตอน (เลือกซิงค์{' '}
            <strong className="font-mono text-indigo-700">
              {selectedCountInFiltered.toLocaleString()}
            </strong>{' '}
            ตอน)
          </span>

          <div className="flex items-center gap-1.5">
            <span>แสดงหน้าละ:</span>
            <select
              value={pageSize}
              onChange={(e) =>
                setPageSize(Number(e.target.value) as 20 | 50 | 100)
              }
              className="px-2 py-0.5 rounded-lg bg-white border border-indigo-200/80 text-slate-800 font-mono font-bold focus:outline-none"
            >
              <option value={20}>20 ตอน</option>
              <option value={50}>50 ตอน</option>
              <option value={100}>100 ตอน</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="p-1.5 rounded-lg bg-white hover:bg-indigo-50/70 disabled:opacity-40 border border-indigo-200/80 text-slate-700 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <span className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200/80 font-mono font-bold text-slate-800">
            หน้า {safePage} / {totalPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="p-1.5 rounded-lg bg-white hover:bg-indigo-50/70 disabled:opacity-40 border border-indigo-200/80 text-slate-700 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};
