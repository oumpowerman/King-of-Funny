import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ChevronDown,
  ExternalLink,
  Lock,
  MessageSquareQuote,
  Trophy,
} from 'lucide-react';
import {
  ParsedEpisodeGroup,
  ParsedSheetRow,
  TagTierAssignment,
} from './sheetImport.types';

const getSoftPastelTagStyle = (tier: 1 | 2 | 3) => {
  if (tier === 1) {
    return {
      chipClass: 'bg-sky-50 text-sky-700',
      dotClass: 'bg-sky-500',
    };
  }
  if (tier === 2) {
    return {
      chipClass: 'bg-amber-50 text-amber-700',
      dotClass: 'bg-amber-500',
    };
  }
  return {
    chipClass: 'bg-emerald-50 text-emerald-700',
    dotClass: 'bg-emerald-500',
  };
};

interface SheetFootageTableRowProps {
  row: ParsedSheetRow;
  cellPadClass: string;
  isSelected: boolean;
  isTagsExpanded: boolean;
  autoCreateMissingFootage: boolean;
  epGroup?: ParsedEpisodeGroup;
  syncEpisodesFromColD: boolean;
  lockFlags: {
    isRankLocked: boolean;
    isPunchlineLocked: boolean;
    isRankAndPunchlineAllLocked: boolean;
    isTier1Locked: boolean;
    isTier2Locked: boolean;
    isTier3Locked: boolean;
    isAllTagsLocked: boolean;
    isEpTitleLocked: boolean;
    isEpUrlLocked: boolean;
    isEpDateLocked: boolean;
    isAllEpColLocked: boolean;
  };
  onToggleRowSelection: (rowIndex: number) => void;
  onToggleExpandTags: (rowIndex: number) => void;
}

export const SheetFootageTableRow: React.FC<SheetFootageTableRowProps> = ({
  row,
  cellPadClass,
  isSelected,
  isTagsExpanded,
  autoCreateMissingFootage,
  epGroup,
  syncEpisodesFromColD,
  lockFlags,
  onToggleRowSelection,
  onToggleExpandTags,
}) => {
  const isMatched = row.matchedFootage !== null;
  const isExpanded = isTagsExpanded;

  const {
    isRankLocked,
    isPunchlineLocked,
    isRankAndPunchlineAllLocked,
    isTier1Locked,
    isTier2Locked,
    isTier3Locked,
    isAllTagsLocked,
    isEpTitleLocked,
    isEpUrlLocked,
    isEpDateLocked,
    isAllEpColLocked,
  } = lockFlags;

  const combinedTagItems: TagTierAssignment[] = [];
  const seenLower = new Set<string>();

  row.resolvedTags.forEach((rt) => {
    seenLower.add(rt.name.toLowerCase());
    combinedTagItems.push(rt);
  });

  row.existingTags.forEach((et) => {
    const l = et.name.toLowerCase();
    if (!seenLower.has(l)) {
      seenLower.add(l);
      combinedTagItems.push({
        name: et.name,
        tier: et.tier || 1,
        isNew: false,
        existingTag: et,
      });
    }
  });

  const previewTags = combinedTagItems.slice(0, 2);
  const extraTagCount = Math.max(
    0,
    combinedTagItems.length - previewTags.length
  );

  const effectiveEpTitle = epGroup?.episodeTitle || row.episodeTitle;
  const effectivePublishDate = epGroup?.publishDate || row.publishDate;
  const effectivePublishTime = epGroup?.publishTime || row.publishTime;

  const summaryRankText = isRankAndPunchlineAllLocked
    ? 'ล็อกอันดับ/คำสร้อย'
    : row.rankTitle || row.punchlineNote
    ? `${row.rankTitle || 'อันดับ'}${
        row.punchlineNote ? ` · "${row.punchlineNote}"` : ''
      }`
    : null;

  return (
    <>
      <tr
        onClick={() => onToggleExpandTags(row.rowIndex)}
        className={`transition-colors cursor-pointer ${
          !isSelected
            ? 'bg-slate-50/70 opacity-55'
            : isExpanded
            ? 'bg-indigo-50/50'
            : isMatched
            ? 'bg-white hover:bg-sky-50/40'
            : 'bg-pink-50/20 hover:bg-pink-50/40'
        }`}
      >
        {/* 1. Selection Checkbox + Row Index */}
        <td
          className={`${cellPadClass} w-16 align-middle`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleRowSelection(row.rowIndex)}
              className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <span className="text-slate-400 font-mono tabular-nums text-[11px]">
              {row.rowIndex}
            </span>
          </div>
        </td>

        {/* 2. Col A: Footage Title & Match Status Badge */}
        <td className={`${cellPadClass} min-w-[240px] align-middle`}>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-bold text-[13px] text-slate-800 truncate max-w-[340px]"
              title={row.title}
            >
              {row.title}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap mt-0.5 text-[11px] tabular-nums">
            {isMatched ? (
              row.isFuzzyMatched ? (
                <span
                  className="inline-flex items-center gap-1.5 text-amber-700 font-semibold"
                  title={`จับคู่ใกล้เคียง (${row.matchSimilarityPercent}%): ในคลังชื่อ "${row.matchedFootage?.title}"`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span>
                    ใกล้เคียง{' '}
                    <span className="font-mono">{row.matchedFootage?.id}</span>{' '}
                    ({row.matchSimilarityPercent}%)
                  </span>
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold"
                  title={`ตรงกับไฟล์ในคลัง 100%: ${row.matchedFootage?.standardFileName}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>
                    คลัง{' '}
                    <span className="font-mono">{row.matchedFootage?.id}</span>{' '}
                    (ตรง 100%)
                  </span>
                </span>
              )
            ) : autoCreateMissingFootage ? (
              <span className="inline-flex items-center gap-1.5 text-indigo-700 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                <span>คลิปใหม่ (สร้างอัตโนมัติ)</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span>ไม่พบในคลัง (ข้าม)</span>
              </span>
            )}

            {row.isInStaging && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-amber-700 font-medium">ไร้หมวดหมู่</span>
              </>
            )}

            {row.occurrenceCountInSheet > 1 && (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-rose-700 font-medium">
                  ซ้ำในชีท {row.occurrenceCountInSheet} ครั้ง
                </span>
              </>
            )}
          </div>
        </td>

        {/* 3. Single-Line iOS Summary Pills (Rank/Punchline + Tags + EP + Chevron) */}
        <td className={`${cellPadClass} align-middle text-right`}>
          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
            {/* Rank & Punchline Summary Pill */}
            {summaryRankText && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium max-w-[210px] truncate ${
                  isRankAndPunchlineAllLocked
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : 'bg-sky-50/50 border-indigo-100/90 text-slate-700'
                }`}
                title={summaryRankText}
              >
                {isRankAndPunchlineAllLocked ? (
                  <Lock className="w-3 h-3 shrink-0" />
                ) : (
                  <Trophy className="w-3 h-3 text-amber-500 shrink-0" />
                )}
                <span className="truncate">{summaryRankText}</span>
              </span>
            )}

            {/* Compact Tags Summary Pill */}
            {isAllTagsLocked ? (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-400">
                <Lock className="w-3 h-3" />
                <span>ล็อกแท็ก</span>
              </span>
            ) : combinedTagItems.length > 0 ? (
              <div className="inline-flex items-center gap-1">
                {previewTags.map((tagItem) => {
                  const style = getSoftPastelTagStyle(tagItem.tier);
                  return (
                    <span
                      key={`${row.rowIndex}-${tagItem.tier}-${tagItem.name}`}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${style.chipClass}`}
                    >
                      {tagItem.isNew && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${style.dotClass}`}
                        />
                      )}
                      <span className="max-w-[95px] truncate">
                        #{tagItem.name}
                      </span>
                    </span>
                  );
                })}
                {extraTagCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-[10px] font-bold">
                    +{extraTagCount}
                  </span>
                )}
              </div>
            ) : null}

            {/* Episode & Date Summary Pill */}
            {effectiveEpTitle && (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold max-w-[210px] truncate ${
                  isAllEpColLocked
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : 'bg-indigo-50/80 border-indigo-200/80 text-indigo-700'
                }`}
                title={`${effectiveEpTitle}${
                  effectivePublishDate ? ` · ${effectivePublishDate}` : ''
                }`}
              >
                {isAllEpColLocked && <Lock className="w-3 h-3 shrink-0" />}
                <span className="truncate">{effectiveEpTitle}</span>
              </span>
            )}

            {/* Expand/Collapse Chevron */}
            <span
              className={`p-1 rounded-lg border transition-colors ${
                isExpanded
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-indigo-200/80 text-slate-500'
              }`}
              title="คลิกเพื่อกางดูรายละเอียดครบ 10 คอลัมน์"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </span>
          </div>
        </td>
      </tr>

      {/* Progressive Disclosure: Inline iOS Expandable Drawer showing full 10-Column details */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <tr className="bg-sky-50/40 border-b border-indigo-100/80">
            <td colSpan={3} className="px-4 sm:px-6 py-3">
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="rounded-2xl bg-white border border-indigo-100/90 p-3.5 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
              >
                {/* 1. Col C & D: Full Rank Title & Punchline */}
                <div className="p-2.5 rounded-xl bg-sky-50/40 border border-indigo-100/80 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                    <span>Col C–D: อันดับ &amp; คำสร้อย</span>
                    {(isRankLocked || isPunchlineLocked) && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700">
                        <Lock className="w-3 h-3" />
                        <span>ล็อกบางส่วน</span>
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{row.rankTitle || 'ไม่ได้ระบุชื่ออันดับ'}</span>
                  </div>
                  {row.punchlineNote && (
                    <div className="text-slate-600 italic flex items-start gap-1.5 pt-0.5">
                      <MessageSquareQuote className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                      <span>&ldquo;{row.punchlineNote}&rdquo;</span>
                    </div>
                  )}
                  {row.isFuzzyMatched && row.matchedFootage && (
                    <div className="text-[11px] text-amber-700 pt-1 border-t border-indigo-100/70">
                      ชื่อในคลัง: &ldquo;{row.matchedFootage.title}&rdquo;
                    </div>
                  )}
                </div>

                {/* 2. Col E–G: Full 3-Tier Tags */}
                <div className="p-2.5 rounded-xl bg-sky-50/40 border border-indigo-100/80 space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                    <span>
                      Col E–G: แท็กทั้งหมด ({combinedTagItems.length})
                    </span>
                    {(isTier1Locked || isTier2Locked || isTier3Locked) && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700">
                        <Lock className="w-3 h-3" />
                        <span>ล็อกบาง Tier</span>
                      </span>
                    )}
                  </div>
                  {combinedTagItems.length === 0 ? (
                    <span className="text-slate-400">ไม่มีแท็กในแถวนี้</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {combinedTagItems.map((tagItem) => {
                        const style = getSoftPastelTagStyle(tagItem.tier);
                        return (
                          <span
                            key={`full-${row.rowIndex}-${tagItem.tier}-${tagItem.name}`}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${style.chipClass}`}
                          >
                            {tagItem.isNew && (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${style.dotClass}`}
                              />
                            )}
                            <span>
                              T{tagItem.tier}: #{tagItem.name}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Col B, H, I, J: Full Episode Title, YouTube Link & Publish Date/Slot */}
                <div className="p-2.5 rounded-xl bg-sky-50/40 border border-indigo-100/80 space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between">
                    <span>Col B, H–J: คลิปหลัก EP &amp; วันลง</span>
                    {(isEpTitleLocked || isEpUrlLocked || isEpDateLocked) && (
                      <span className="inline-flex items-center gap-0.5 text-amber-700">
                        <Lock className="w-3 h-3" />
                        <span>ล็อกบางช่อง</span>
                      </span>
                    )}
                  </div>
                  <div className="font-bold text-slate-800">
                    {effectiveEpTitle || 'ไม่ได้ระบุคลิปหลัก EP'}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-0.5">
                    {effectivePublishDate && (
                      <span className="font-mono font-semibold text-indigo-700">
                        วันที่: {effectivePublishDate}{' '}
                        {effectivePublishTime ? `(${effectivePublishTime})` : ''}
                      </span>
                    )}
                    {row.episodeUrl && (
                      <a
                        href={row.episodeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-sky-600 hover:underline font-semibold"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>เปิดลิงก์ YouTube</span>
                      </a>
                    )}
                  </div>
                </div>
              </motion.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  );
};
