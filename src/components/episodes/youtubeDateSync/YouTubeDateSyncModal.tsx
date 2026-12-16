import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Search,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  ArrowRight,
  RotateCcw,
  ClipboardPaste,
  Film,
  HelpCircle,
  X,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { firestoreService } from '../../../firebase/firestoreService';
import { Episode } from '../../../types/episode.types';
import { parseAndMatchYouTubeDateData } from './youtubeDateSyncParser';

type FilterTab = 'ALL' | 'MATCHED' | 'UNMATCHED';

interface SyncCompletionSummary {
  updatedEpisodesCount: number;
  updatedFootagesCreatedAtCount: number;
  recalculatedFootagesCount: number;
}

export interface YouTubeDateSyncTabContentProps {
  onClose: () => void;
  onSwitchToSheetTab?: () => void;
  onGoToMasterEpisodes?: () => void;
}

export const YouTubeDateSyncTabContent: React.FC<
  YouTubeDateSyncTabContentProps
> = ({ onClose, onGoToMasterEpisodes }) => {
  const {
    episodes,
    computedFootageMap,
    batchUpsertEpisodes,
    batchSyncFootageCreatedAtByMap,
  } = useCMS();

  const [pastedText, setPastedText] = useState<string>('');
  const [isPasteExpanded, setIsPasteExpanded] = useState<boolean>(true);
  const [isGuideExpanded, setIsGuideExpanded] = useState<boolean>(false);
  const [filterTab, setFilterTab] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [manualEpisodeIdByRowIndex, setManualEpisodeIdByRowIndex] = useState<
    Record<number, string | null>
  >({});
  const [customDateByRowIndex, setCustomDateByRowIndex] = useState<
    Record<number, string>
  >({});
  const [excludedRowIndices, setExcludedRowIndices] = useState<Set<number>>(
    new Set()
  );

  const [syncSubFootageCreatedAt, setSyncSubFootageCreatedAt] =
    useState<boolean>(true);

  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncStatusText, setSyncStatusText] = useState<string>('');
  const [completionSummary, setCompletionSummary] =
    useState<SyncCompletionSummary | null>(null);

  const { rows, stats } = useMemo(
    () =>
      parseAndMatchYouTubeDateData({
        pastedText,
        episodes,
        manualEpisodeIdByRowIndex,
        customDateByRowIndex,
      }),
    [pastedText, episodes, manualEpisodeIdByRowIndex, customDateByRowIndex]
  );

  const hasData = rows.length > 0;

  const handleChangePastedText = (nextText: string) => {
    const wasEmpty = !pastedText.trim();
    const isMajorPaste =
      nextText.trim().length > 0 &&
      Math.abs(nextText.length - pastedText.length) > 15;

    setPastedText(nextText);
    setManualEpisodeIdByRowIndex({});
    setCustomDateByRowIndex({});
    setExcludedRowIndices(new Set());
    setCompletionSummary(null);

    if (!nextText.trim()) {
      setIsPasteExpanded(true);
    } else if (wasEmpty || isMajorPaste) {
      setIsPasteExpanded(false);
    }
  };

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (filterTab === 'MATCHED' && !r.matchedEpisode) return false;
      if (filterTab === 'UNMATCHED' && r.matchedEpisode) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchRaw = r.rawYouTubeTitle.toLowerCase().includes(q);
        const matchEp =
          r.matchedEpisode?.title.toLowerCase().includes(q) ||
          r.matchedEpisode?.id.toLowerCase().includes(q);
        const matchDate =
          r.publishDate.includes(q) || r.rawDateTimeStr.includes(q);
        return Boolean(matchRaw || matchEp || matchDate);
      }
      return true;
    });
  }, [rows, filterTab, searchQuery]);

  const selectedMatchedRows = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.matchedEpisode !== null && !excludedRowIndices.has(r.rowIndex)
      ),
    [rows, excludedRowIndices]
  );

  const sortedEpisodesForDropdown = useMemo(
    () =>
      [...episodes].sort((a, b) =>
        a.title.localeCompare(b.title, 'th')
      ),
    [episodes]
  );

  const handleToggleRow = (rowIndex: number) => {
    setExcludedRowIndices((prev) => {
      const next = new Set(prev);
      if (next.has(rowIndex)) {
        next.delete(rowIndex);
      } else {
        next.add(rowIndex);
      }
      return next;
    });
  };

  const handleClearPaste = () => {
    handleChangePastedText('');
  };

  const handleManualSelectEpisode = (
    rowIndex: number,
    selectedEpId: string
  ) => {
    setManualEpisodeIdByRowIndex((prev) => ({
      ...prev,
      [rowIndex]: selectedEpId ? selectedEpId : null,
    }));
    if (selectedEpId) {
      setExcludedRowIndices((prev) => {
        const next = new Set(prev);
        next.delete(rowIndex);
        return next;
      });
    }
  };

  const handleExecuteDateSync = async () => {
    if (selectedMatchedRows.length === 0) return;

    setIsSyncing(true);
    setSyncStatusText('กำลังอัปเดตวันที่เผยแพร่ EP และคำนวณวันพักฟุตเทจใหม่...');

    try {
      await firestoreService.withBatchWriteLock(async () => {
        const updatedEpisodeMap = new Map<string, Episode>();
        const earliestDateByFootageId: Record<string, string> = {};
        const allRecalculatedFootageIds = new Set<string>();

        selectedMatchedRows.forEach((row) => {
          const ep = row.matchedEpisode;
          if (!ep) return;

          const baseEp = updatedEpisodeMap.get(ep.id) || ep;
          const updatedEp: Episode = {
            ...baseEp,
            publishDate: row.publishDate,
            publishSlot: row.publishSlot,
          };
          updatedEpisodeMap.set(ep.id, updatedEp);

          row.affectedFootageIds.forEach((fid) => {
            allRecalculatedFootageIds.add(fid);
            const currentFt = computedFootageMap[fid];
            const currentMinDate =
              earliestDateByFootageId[fid] || currentFt?.createdAt || '9999-12-31';
            if (row.publishDate < currentMinDate) {
              earliestDateByFootageId[fid] = row.publishDate;
            }
          });
        });

        const episodesToSave = Array.from(updatedEpisodeMap.values());
        await batchUpsertEpisodes(episodesToSave, (prog) => {
          setSyncStatusText(
            `กำลังบันทึกข้อมูล EP ขึ้น Cloud (${prog.completedOps}/${prog.totalOps})...`
          );
        });

        let updatedFootagesCreatedAtCount = 0;
        if (
          syncSubFootageCreatedAt &&
          Object.keys(earliestDateByFootageId).length > 0
        ) {
          setSyncStatusText(
            'กำลังปรับวันนำเข้าคลัง (createdAt) ของฟุตเทจย่อยให้สอดคล้องกับวันเผยแพร่จริง...'
          );
          updatedFootagesCreatedAtCount = await batchSyncFootageCreatedAtByMap(
            earliestDateByFootageId
          );
        }

        setCompletionSummary({
          updatedEpisodesCount: episodesToSave.length,
          updatedFootagesCreatedAtCount,
          recalculatedFootagesCount: allRecalculatedFootageIds.size,
        });
      });
    } catch (err) {
      console.error('YouTubeDateSyncTabContent execute error:', err);
    } finally {
      setIsSyncing(false);
      setSyncStatusText('');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25">
      {/* 1. Clean Full-Canvas Paste Section OR Collapsible Top Drawer */}
      <AnimatePresence initial={false}>
        {(!hasData || isPasteExpanded) && (
          <motion.div
            initial={hasData ? { opacity: 0, y: -10 } : { opacity: 1, y: 0 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className={
              hasData
                ? 'border-b border-indigo-100/90 bg-white/95 px-5 py-3.5 shadow-sm shrink-0 z-20'
                : 'flex-1 min-h-0 flex flex-col p-4 sm:p-5'
            }
          >
            <div
              className={
                hasData
                  ? 'space-y-2.5'
                  : 'flex-1 min-h-0 flex flex-col rounded-2xl bg-white/95 border border-indigo-100/90 p-4 shadow-2xs gap-3'
              }
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsGuideExpanded((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100/80 text-indigo-800 border border-indigo-200/80 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                    <span>วิธีเตรียมข้อมูล 2 คอลัมน์ (วันที่ + ชื่อคลิป EP)</span>
                    {isGuideExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-indigo-600" />
                    )}
                  </button>

                  <span className="text-xs text-slate-500 hidden sm:inline">
                    วางตาราง 2 คอลัมน์ (วันที่เผยแพร่ และ ชื่อคลิปหลัก EP) เพื่ออัปเดตวันลงจริง
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {pastedText && (
                    <button
                      type="button"
                      onClick={handleClearPaste}
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      ล้างข้อมูล
                    </button>
                  )}

                  {hasData && (
                    <button
                      type="button"
                      onClick={() => setIsPasteExpanded(false)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <span>ซ่อนช่องวางข้อมูล</span>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Collapsible Guide */}
              <AnimatePresence initial={false}>
                {isGuideExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: 'easeInOut' }}
                    className="overflow-hidden shrink-0"
                  >
                    <div className="p-3.5 rounded-xl bg-sky-50/45 border border-indigo-100/90 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-slate-600">
                      <div className="space-y-1">
                        <div className="font-bold text-indigo-800">
                          คอลัมน์ที่ 1: วันที่และเวลาเผยแพร่
                        </div>
                        <div className="text-[11px] text-slate-600 leading-relaxed">
                          · รองรับ <code className="bg-white px-1 py-0.5 rounded text-indigo-700 font-bold border border-indigo-100">DD/MM/YYYY HH:mm</code> หรือ <code className="bg-white px-1 py-0.5 rounded text-indigo-700 font-bold border border-indigo-100">YYYY-MM-DD</code><br />
                          · แปลงเวลาเป็นรอบเช้า (06:00) และรอบเย็น (18:00) อัตโนมัติ
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="font-bold text-sky-800">
                          คอลัมน์ที่ 2: ชื่อคลิปหลัก EP
                        </div>
                        <div className="text-[11px] text-slate-600 leading-relaxed">
                          · เช่น <code className="bg-white px-1 py-0.5 rounded text-sky-700 font-bold border border-sky-200">5 อันดับคลิปน้ำท่วมสุดฮา! EP.2 #ตลก</code><br />
                          · ตัด <code className="font-bold">#แฮชแท็ก</code> ท้ายชื่อและจับคู่กับ EP ในคลังอัตโนมัติ
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Paste Textarea */}
              <div
                className={
                  hasData
                    ? 'flex flex-col gap-1.5'
                    : 'flex-1 min-h-0 flex flex-col gap-1.5'
                }
              >
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5 shrink-0">
                  <ClipboardPaste className="w-3.5 h-3.5 text-indigo-600" />
                  <span>
                    วางข้อมูลวันที่และชื่อคลิปจาก YouTube หรือตารางวันที่ที่นี่ (Ctrl+V / Cmd+V):
                  </span>
                </label>

                <textarea
                  rows={hasData ? 4 : 10}
                  value={pastedText}
                  onChange={(e) => handleChangePastedText(e.target.value)}
                  placeholder={`ก๊อปปี้ตาราง วันที่เผยแพร่ + ชื่อคลิป มาวางที่นี่ได้เลย เช่น:\n29/09/2026 06:06\t5 อันดับคลิปน้ำท่วมสุดฮา! EP.2 #ตลก #มีม #ฮาๆ\n29/09/2026 18:05\t5 อันดับแก๊งน้ำตาลตกสุดฮา! EP.1 #ตลก #funny #ฮาๆ`}
                  className={`w-full p-3.5 rounded-xl border border-indigo-100/90 bg-slate-50/70 focus:bg-white text-xs font-mono text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300/40 focus:border-indigo-400 transition-colors leading-relaxed scrollbar-thin ${
                    hasData ? 'resize-y max-h-44' : 'flex-1 min-h-[200px] resize-none'
                  }`}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Summary KPI Strip + Interactive Preview Table */}
      {hasData && (
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-4 sm:p-5 space-y-4">
          {completionSummary && (
            <div className="p-4 rounded-2xl bg-emerald-50/90 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-950">
                    อัปเดตวันที่เผยแพร่จริงและคำนวณวันพัก (Cooldown) ใหม่สำเร็จ
                  </h4>
                  <p className="text-xs text-emerald-800 mt-0.5 font-mono tabular-nums">
                    อัปเดตคลิปหลัก {completionSummary.updatedEpisodesCount} ตอน · คำนวณวันพักใหม่ {completionSummary.recalculatedFootagesCount} ช็อต
                    {completionSummary.updatedFootagesCreatedAtCount > 0 &&
                      ` (ปรับวันนำเข้าย้อนหลัง ${completionSummary.updatedFootagesCreatedAtCount} ช็อต)`}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {onGoToMasterEpisodes && (
                  <button
                    type="button"
                    onClick={onGoToMasterEpisodes}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>เปิดดูคลังคลิปหลัก (EP)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCompletionSummary(null)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white hover:bg-emerald-100/70 text-emerald-800 border border-emerald-200 transition-colors cursor-pointer"
                >
                  รับทราบ
                </button>
              </div>
            </div>
          )}

          {/* Summary KPI Strip & Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white/95 p-3.5 rounded-2xl border border-indigo-100/90 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterTab('ALL')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  filterTab === 'ALL'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                ทั้งหมด ({stats.totalRows})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('MATCHED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  filterTab === 'MATCHED'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                จับคู่สำเร็จ ({stats.matchedRowsCount})
              </button>
              <button
                type="button"
                onClick={() => setFilterTab('UNMATCHED')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer tabular-nums ${
                  filterTab === 'UNMATCHED'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                ยังไม่พบคู่ ({stats.unmatchedRowsCount})
              </button>

              <span className="text-xs text-slate-500 ml-2">
                คำนวณพักใหม่{' '}
                <strong className="font-mono tabular-nums font-bold text-indigo-700">
                  {stats.uniqueAffectedFootagesCount} ช็อต
                </strong>
              </span>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setIsPasteExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80 transition-colors cursor-pointer shrink-0"
              >
                <ClipboardPaste className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isPasteExpanded ? 'ย่อช่องวาง' : 'แก้ไขข้อมูลที่วาง'}</span>
                {isPasteExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={handleClearPaste}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200 transition-colors cursor-pointer shrink-0"
                title="ล้างข้อมูลที่วางทั้งหมด"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>ล้าง</span>
              </button>

              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหาชื่อคลิป หรือ วันที่..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-50/80 border border-indigo-100/90 text-xs text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-400"
                />
              </div>
            </div>
          </div>

          {/* Interactive Preview Table */}
          <div className="bg-white/95 rounded-2xl border border-indigo-100/90 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-left border-collapse">
                <thead className="bg-indigo-50/55 text-[11px] font-bold text-slate-600 border-b border-indigo-100/90 sticky top-0 z-10">
                  <tr>
                    <th className="p-3 w-10 text-center">เลือก</th>
                    <th className="p-3 w-48">วันที่ & รอบเวลาจาก YouTube</th>
                    <th className="p-3 min-w-[230px]">ชื่อคลิปจาก YouTube</th>
                    <th className="p-3 min-w-[250px]">จับคู่กับ EP ในระบบ</th>
                    <th className="p-3 w-52">การอัปเดตวันที่ & ฟุตเทจย่อย</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-indigo-100/70 text-xs">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-8 text-center text-xs text-slate-400"
                      >
                        ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isMatched = row.matchedEpisode !== null;
                      const isChecked =
                        isMatched && !excludedRowIndices.has(row.rowIndex);

                      return (
                        <tr
                          key={row.rowIndex}
                          className={`transition-colors ${
                            isChecked
                              ? 'bg-sky-50/25 hover:bg-sky-50/55'
                              : 'bg-white hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="p-3 text-center align-top">
                            <input
                              type="checkbox"
                              disabled={!isMatched}
                              checked={isChecked}
                              onChange={() => handleToggleRow(row.rowIndex)}
                              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-400 border-indigo-200 cursor-pointer disabled:opacity-40"
                            />
                          </td>

                          <td className="p-3 align-top">
                            <div className="flex items-center gap-1.5">
                              <input
                                type="date"
                                value={row.publishDate}
                                onChange={(e) =>
                                  setCustomDateByRowIndex((prev) => ({
                                    ...prev,
                                    [row.rowIndex]: e.target.value,
                                  }))
                                }
                                className="px-2 py-1 rounded-lg border border-indigo-100/90 bg-white font-mono tabular-nums text-xs font-bold text-slate-800 focus:outline-none focus:border-indigo-400"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
                              {row.publishSlot === 'MORNING_0600' ? (
                                <>
                                  <Sun className="w-3 h-3 text-amber-500" />
                                  <span>{row.publishTime} น. (รอบเช้า)</span>
                                </>
                              ) : (
                                <>
                                  <Moon className="w-3 h-3 text-indigo-500" />
                                  <span>{row.publishTime} น. (รอบเย็น)</span>
                                </>
                              )}
                            </div>
                          </td>

                          <td className="p-3 align-top">
                            <div className="font-bold text-slate-900 leading-snug">
                              {row.cleanTitleNoHashtags}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate max-w-xs mt-0.5">
                              ต้นฉบับ: {row.rawYouTubeTitle}
                            </div>
                          </td>

                          <td className="p-3 align-top">
                            <select
                              value={row.matchedEpisode?.id || ''}
                              onChange={(e) =>
                                handleManualSelectEpisode(
                                  row.rowIndex,
                                  e.target.value
                                )
                              }
                              className={`w-full px-2.5 py-1.5 rounded-xl border text-xs font-semibold focus:outline-none ${
                                row.matchedEpisode
                                  ? 'bg-emerald-50/75 border-emerald-200 text-emerald-900'
                                  : 'bg-amber-50/80 border-amber-200 text-amber-900'
                              }`}
                            >
                              <option value="">
                                -- ยังไม่จับคู่ (คลิกเพื่อเลือก EP ในคลัง) --
                              </option>
                              {sortedEpisodesForDropdown.map((ep) => (
                                <option key={ep.id} value={ep.id}>
                                  [{ep.id}] {ep.title} (เดิม: {ep.publishDate})
                                </option>
                              ))}
                            </select>

                            <div className="mt-1 flex items-center gap-1.5 text-[10.5px]">
                              {row.matchConfidence === 'EXACT' && (
                                <span className="text-emerald-700 font-semibold">
                                  ✓ ชื่อตรงกัน 100%
                                </span>
                              )}
                              {row.matchConfidence === 'SERIES_EP' && (
                                <span className="text-emerald-700 font-semibold">
                                  ✓ จับคู่จากชื่อซีรีส์ + EP.{row.extractedEpNo}
                                </span>
                              )}
                              {row.matchConfidence === 'FUZZY_EP' && (
                                <span className="text-sky-700 font-semibold">
                                  ≈ จับคู่ใกล้เคียง + EP.{row.extractedEpNo}
                                </span>
                              )}
                              {row.matchConfidence === 'MANUAL' && (
                                <span className="text-indigo-700 font-semibold">
                                  ✎ เลือกจับคู่ด้วยตนเอง
                                </span>
                              )}
                              {row.matchConfidence === 'UNMATCHED' && (
                                <span className="text-amber-700 flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  <span>ไม่พบชื่อ EP นี้ในคลัง</span>
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="p-3 align-top">
                            {row.matchedEpisode ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px]">
                                  <span className="text-slate-400 line-through">
                                    {row.matchedEpisode.publishDate}
                                  </span>
                                  <ArrowRight className="w-3 h-3 text-indigo-500" />
                                  <span className="font-bold text-emerald-700">
                                    {row.publishDate}
                                  </span>
                                </div>
                                <div className="text-[10.5px] text-slate-500 flex items-center gap-1 font-mono tabular-nums">
                                  <Film className="w-3 h-3 text-indigo-500" />
                                  <span>
                                    Cooldown ใหม่ {row.affectedFootageIds.length} ช็อต
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Sticky Bottom Action Bar */}
      <div className="px-4 sm:px-6 py-3 bg-white/95 border-t border-indigo-100/90 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isSyncing}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            ยกเลิก
          </button>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={syncSubFootageCreatedAt}
              onChange={(e) => setSyncSubFootageCreatedAt(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-400 border-indigo-200 cursor-pointer"
            />
            <span>
              ปรับวันนำเข้าคลัง (<strong>createdAt</strong>) ของฟุตเทจย่อยให้ตรงกับวันเผยแพร่จริงด้วย
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {isSyncing && (
            <span className="text-xs font-bold text-indigo-700">
              {syncStatusText}
            </span>
          )}
          <button
            type="button"
            disabled={isSyncing || selectedMatchedRows.length === 0}
            onClick={() => void handleExecuteDateSync()}
            className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
              selectedMatchedRows.length > 0 && !isSyncing
                ? 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white shadow-2xs'
                : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="tabular-nums">
              {selectedMatchedRows.length > 0
                ? `ยืนยันอัปเดตวันที่ (${selectedMatchedRows.length} ตอน)`
                : 'กรุณาวางข้อมูลวันที่และชื่อคลิปเพื่อซิงค์'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
