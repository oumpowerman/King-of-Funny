import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Film,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  DriveCandidateClip,
  DriveRankSlotDraft,
  formatDriveFileSize,
} from '../../../../../utils/driveEpisodeImporterHelpers';
import type { RankNumber } from '../../../builder/builder.types';
import type { DriveCandidateFilterMode } from '../../hooks/useDriveEpisodeImporter';

interface DriveImporterStepRankProps {
  scannedFolderName: string;
  vaultBreakdown: {
    total: number;
    newCount: number;
    existingCount: number;
    usedCount: number;
  };
  rankSlots: DriveRankSlotDraft[];
  filledRanksCount: number;
  filteredCandidates: DriveCandidateClip[];
  selectedCandidateIdsSet: Set<string>;
  candidateSearch: string;
  onChangeCandidateSearch: (q: string) => void;
  candidateFilter: DriveCandidateFilterMode;
  onChangeCandidateFilter: (mode: DriveCandidateFilterMode) => void;
  onToggleCandidateSelection: (candidate: DriveCandidateClip) => void;
  onClearRankSlot: (rank: RankNumber) => void;
  onMoveRankStep: (rank: RankNumber, direction: 'UP' | 'DOWN') => void;
  onAutoArrangeRanks: () => void;
  onUpdateRankSlotField: (
    rank: RankNumber,
    field: 'rankTitle' | 'punchlineNote',
    value: string
  ) => void;
}

export const DriveImporterStepRank: React.FC<DriveImporterStepRankProps> = ({
  scannedFolderName,
  vaultBreakdown,
  rankSlots,
  filledRanksCount,
  filteredCandidates,
  selectedCandidateIdsSet,
  candidateSearch,
  onChangeCandidateSearch,
  candidateFilter,
  onChangeCandidateFilter,
  onToggleCandidateSelection,
  onClearRankSlot,
  onMoveRankStep,
  onAutoArrangeRanks,
  onUpdateRankSlotField,
}) => {
  return (
    <div className="space-y-4">
      {/* Compact Folder & Vault Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-indigo-100/80">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs min-w-0">
          <span className="font-extrabold text-slate-900 truncate max-w-[260px]">
            {scannedFolderName || 'โฟลเดอร์ Google Drive'}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-600">
            พบ {vaultBreakdown.total} วิดีโอ
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-emerald-700 font-semibold">
            ใหม่ {vaultBreakdown.newCount}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-amber-700 font-semibold">
            มีในคลังแล้ว {vaultBreakdown.existingCount}
            {vaultBreakdown.usedCount > 0
              ? ` (เคยลงแล้ว ${vaultBreakdown.usedCount})`
              : ''}
          </span>
        </div>

        <button
          type="button"
          onClick={onAutoArrangeRanks}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer shrink-0"
          title="จัดเรียง 5 อันดับอัตโนมัติตามเลขในชื่อไฟล์"
        >
          <Wand2 className="w-3.5 h-3.5" />
          <span>เรียง 5→1 อัตโนมัติ</span>
        </button>
      </div>

      {/* 2-Column Workspace: Left = 5 Rank Slots | Right = Scanned Drive Clips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: 5 Ranking Slots (5 -> 1) */}
        <div className="lg:col-span-7 space-y-2 min-w-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-slate-800">
              สล็อต 5 อันดับของ EP
            </span>
            <span
              className={`font-mono tabular-nums font-bold ${
                filledRanksCount === 5 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              เลือกแล้ว {filledRanksCount}/5 ช่อง
            </span>
          </div>

          <div className="rounded-xl border border-indigo-100/90 bg-white divide-y divide-indigo-100/70">
            {rankSlots.map((slot, idx) => {
              const cand = slot.candidate;
              const isFirst = idx === 0;
              const isLast = idx === rankSlots.length - 1;

              return (
                <div
                  key={slot.rank}
                  className={`p-2.5 sm:p-3 flex items-start gap-2.5 ${
                    cand ? 'bg-white' : 'bg-slate-50/70'
                  }`}
                >
                  {/* Rank Number Indicator */}
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono tabular-nums text-xs font-extrabold shrink-0 border ${
                      slot.rank === 1
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    }`}
                  >
                    #{slot.rank}
                  </div>

                  {cand ? (
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {cand.name}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mt-0.5">
                            {cand.matchedFootage ? (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                                <Repeat className="w-3 h-3 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  {cand.matchedFootage.id}
                                </span>
                                <span>· {cand.cooldownStatusLabel}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                <Sparkles className="w-3 h-3 shrink-0" />
                                <span>คลิปใหม่ · เพิ่มเข้าคลังอัตโนมัติ</span>
                              </span>
                            )}
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-mono tabular-nums text-slate-500">
                              {formatDriveFileSize(cand.sizeBytes)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onMoveRankStep(slot.rank, 'UP')}
                            disabled={isFirst}
                            aria-label={`เลื่อนอันดับ ${slot.rank} ขึ้น`}
                            title="เลื่อนขึ้น"
                            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-indigo-50 disabled:opacity-35 text-slate-600 border border-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveRankStep(slot.rank, 'DOWN')}
                            disabled={isLast}
                            aria-label={`เลื่อนอันดับ ${slot.rank} ลง`}
                            title="เลื่อนลง"
                            className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-indigo-50 disabled:opacity-35 text-slate-600 border border-slate-200 flex items-center justify-center cursor-pointer disabled:cursor-not-allowed"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onClearRankSlot(slot.rank)}
                            aria-label={`ล้างสล็อตอันดับ ${slot.rank}`}
                            title="ถอดออกจากสล็อต"
                            className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={slot.rankTitle}
                          onChange={(e) =>
                            onUpdateRankSlotField(
                              slot.rank,
                              'rankTitle',
                              e.target.value
                            )
                          }
                          placeholder={`ชื่ออันดับ ${slot.rank}`}
                          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-400 focus:bg-white"
                        />
                        <input
                          type="text"
                          value={slot.punchlineNote}
                          onChange={(e) =>
                            onUpdateRankSlotField(
                              slot.rank,
                              'punchlineNote',
                              e.target.value
                            )
                          }
                          placeholder="คำสร้อย / มุก (ถ้ามี)"
                          className="w-full min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-400 focus:bg-white"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 min-w-0 py-1.5 text-xs text-slate-400">
                      คลิกเลือกคลิปจากรายการฝั่งขวาเพื่อใส่ในอันดับ {slot.rank}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Scanned Drive Clips Picker */}
        <div className="lg:col-span-5 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-800">
              คลิปที่พบในโฟลเดอร์
            </span>
            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold">
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('ALL')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('NEW_ONLY')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'NEW_ONLY'
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ใหม่
              </button>
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('EXISTING_ONLY')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'EXISTING_ONLY'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ซ้ำ/เคยลง
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={candidateSearch}
              onChange={(e) => onChangeCandidateSearch(e.target.value)}
              placeholder="ค้นหาชื่อไฟล์หรือรหัส FT-..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs text-slate-900 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="rounded-xl border border-indigo-100/90 bg-white divide-y divide-indigo-100/60 max-h-[380px] overflow-y-auto scrollbar-thin">
            {filteredCandidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ไม่พบไฟล์วิดีโอที่ตรงกับเงื่อนไข
              </div>
            ) : (
              filteredCandidates.map((cand) => {
                const isSelected = selectedCandidateIdsSet.has(cand.driveFileId);
                const assignedSlot = rankSlots.find(
                  (s) => s.candidate?.driveFileId === cand.driveFileId
                );
                const isFullAndUnselected = !isSelected && filledRanksCount >= 5;

                return (
                  <button
                    key={cand.driveFileId}
                    type="button"
                    onClick={() => onToggleCandidateSelection(cand)}
                    disabled={isFullAndUnselected}
                    className={`w-full text-left p-2.5 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-indigo-50/75 hover:bg-indigo-50'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="w-12 h-8 rounded-lg bg-slate-100 border border-slate-200/80 overflow-hidden flex items-center justify-center shrink-0">
                      {cand.thumbnailUrl ? (
                        <img
                          src={cand.thumbnailUrl}
                          alt={cand.cleanTitle}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Film className="w-4 h-4 text-slate-400" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {cand.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] mt-0.5">
                        {cand.matchedFootage ? (
                          <span className="text-amber-800 font-semibold truncate">
                            {cand.matchedFootage.id} ·{' '}
                            {cand.usageCount > 0
                              ? `เคยลง ${cand.usageCount} ครั้ง`
                              : 'มีในคลังแล้ว'}
                          </span>
                        ) : (
                          <span className="text-emerald-700 font-semibold">
                            คลิปใหม่
                          </span>
                        )}
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {formatDriveFileSize(cand.sizeBytes)}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isSelected && assignedSlot ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 text-white font-mono tabular-nums text-[11px] font-bold">
                          <Check className="w-3 h-3" />
                          <span>#{assignedSlot.rank}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
