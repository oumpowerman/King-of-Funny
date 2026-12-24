import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Database,
  FolderSearch,
  GripVertical,
  History,
  Repeat,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ComputedFootage } from '../../../../../types/footage.types';
import {
  DriveCandidateClip,
  DriveRankSlotDraft,
  formatDriveFileSize,
  getCooldownStatusLabel,
  isRankSlotFilled,
} from '../../../../../utils/driveEpisodeImporterHelpers';
import { hasRealDriveLink } from '../../../../../utils/fileNameGenerator';
import type { RankNumber } from '../../../builder/builder.types';
import type { SeriesLookbackBlockedInfo } from '../../../builder/seriesLookbackEngine';
import type { DrivePickerSourceTab } from '../../hooks/useDriveRankSlots';
import {
  DriveImporterDragPayload,
  writeDriveImporterDragPayload,
} from './driveImporterDragPayload';

interface DriveRankSlotsColumnProps {
  rankSlots: DriveRankSlotDraft[];
  filledRanksCount: number;
  hasDriveCandidates: boolean;
  targetingSlotRank: RankNumber | null;
  activeDragPayload: DriveImporterDragPayload | null;
  onDragStartPayload: (payload: DriveImporterDragPayload) => void;
  onDragEndPayload: () => void;
  onAssignCandidateToRank: (
    candidate: DriveCandidateClip,
    targetRank: RankNumber
  ) => void;
  onAssignVaultFootageToRank: (
    footage: ComputedFootage,
    targetRank: RankNumber
  ) => void;
  onSwitchSlotToMatchedVault: (rank: RankNumber) => void;
  onStartTargetedSwap: (
    rank: RankNumber,
    preferredTab?: DrivePickerSourceTab
  ) => void;
  onClearRankSlot: (rank: RankNumber) => void;
  onSwapRankSlots: (fromRank: RankNumber, toRank: RankNumber) => void;
  onMoveRankStep: (rank: RankNumber, direction: 'UP' | 'DOWN') => void;
  onUpdateRankSlotField: (
    rank: RankNumber,
    field: 'rankTitle' | 'punchlineNote',
    value: string
  ) => void;
  seriesBlockedEpisodeMap?: Record<string, SeriesLookbackBlockedInfo>;
}

export const DriveRankSlotsColumn: React.FC<DriveRankSlotsColumnProps> = ({
  rankSlots,
  filledRanksCount,
  hasDriveCandidates,
  targetingSlotRank,
  activeDragPayload,
  onDragStartPayload,
  onDragEndPayload,
  onAssignCandidateToRank,
  onAssignVaultFootageToRank,
  onSwitchSlotToMatchedVault,
  onStartTargetedSwap,
  onClearRankSlot,
  onSwapRankSlots,
  onMoveRankStep,
  onUpdateRankSlotField,
  seriesBlockedEpisodeMap = {},
}) => {
  const [dragOverRank, setDragOverRank] = useState<RankNumber | null>(null);

  const draggedFromRank =
    activeDragPayload?.type === 'SLOT_SWAP' ? activeDragPayload.fromRank : null;
  const isDraggingPickerClip =
    activeDragPayload?.type === 'DRIVE_CANDIDATE' ||
    activeDragPayload?.type === 'VAULT_FOOTAGE';

  const handleDragStart = (
    rank: RankNumber,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    const targetTag = (e.target as HTMLElement | null)?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') {
      e.preventDefault();
      return;
    }
    const payload: DriveImporterDragPayload = {
      type: 'SLOT_SWAP',
      fromRank: rank,
    };
    writeDriveImporterDragPayload(e, payload);
    onDragStartPayload(payload);
  };

  const handleDragOver = (
    rank: RankNumber,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    if (!activeDragPayload) return;
    if (draggedFromRank !== null && draggedFromRank === rank) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = isDraggingPickerClip ? 'copy' : 'move';
    if (dragOverRank !== rank) {
      setDragOverRank(rank);
    }
  };

  const handleDrop = (
    targetRank: RankNumber,
    e: React.DragEvent<HTMLDivElement>
  ) => {
    e.preventDefault();
    const payload = activeDragPayload;
    setDragOverRank(null);
    onDragEndPayload();

    if (payload) {
      if (payload.type === 'SLOT_SWAP') {
        if (payload.fromRank !== targetRank) {
          onSwapRankSlots(payload.fromRank, targetRank);
        }
        return;
      }
      if (payload.type === 'DRIVE_CANDIDATE') {
        onAssignCandidateToRank(payload.candidate, targetRank);
        return;
      }
      if (payload.type === 'VAULT_FOOTAGE') {
        onAssignVaultFootageToRank(payload.footage, targetRank);
        return;
      }
    }

    const raw = e.dataTransfer.getData('text/plain');
    if (raw.startsWith('SLOT:')) {
      const parsed = Number(raw.slice(5)) as RankNumber;
      if ([1, 2, 3, 4, 5].includes(parsed) && parsed !== targetRank) {
        onSwapRankSlots(parsed, targetRank);
      }
    }
  };

  const handleDragEnd = () => {
    setDragOverRank(null);
    onDragEndPayload();
  };

  return (
    <div className="lg:col-span-7 space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-extrabold text-slate-800">
          สล็อตอันดับของ EP (ลากสลับหรือลากจากฝั่งขวามาวางได้ · 1–5 ช่อง)
        </span>
        <span
          className={`font-mono tabular-nums font-bold shrink-0 ${
            filledRanksCount >= 1 ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          เลือกแล้ว {filledRanksCount}/5 ช่อง
        </span>
      </div>

      <div className="rounded-xl border border-indigo-100/90 bg-white divide-y divide-indigo-100/70">
        {rankSlots.map((slot, idx) => {
          const isFilled = isRankSlotFilled(slot);
          const cand = slot.sourceType === 'DRIVE' ? slot.candidate : null;
          const vaultFt =
            slot.sourceType === 'VAULT' ? slot.vaultFootage : null;
          const isFirst = idx === 0;
          const isLast = idx === rankSlots.length - 1;
          const isTargeting = targetingSlotRank === slot.rank;
          const isDropTarget =
            dragOverRank === slot.rank &&
            (isDraggingPickerClip ||
              (draggedFromRank !== null && draggedFromRank !== slot.rank));
          const isDragging = draggedFromRank === slot.rank;

          return (
            <div
              key={slot.rank}
              draggable={isFilled}
              onDragStart={(e) => isFilled && handleDragStart(slot.rank, e)}
              onDragOver={(e) => handleDragOver(slot.rank, e)}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  if (dragOverRank === slot.rank) setDragOverRank(null);
                }
              }}
              onDrop={(e) => handleDrop(slot.rank, e)}
              onDragEnd={handleDragEnd}
              className={`p-2.5 sm:p-3 flex items-start gap-2 transition-colors ${
                isDropTarget
                  ? 'bg-indigo-50 ring-2 ring-inset ring-indigo-400'
                  : isTargeting
                  ? 'bg-indigo-50/75 ring-1 ring-inset ring-indigo-300'
                  : isFilled
                  ? 'bg-white'
                  : 'bg-slate-50/65'
              } ${isDragging ? 'opacity-50' : ''}`}
            >
              {/* Drag Handle + Rank Number */}
              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                <span
                  aria-label={`ลากสลับอันดับ ${slot.rank}`}
                  title={isFilled ? 'ลากจับเพื่อสลับตำแหน่งกับอันดับอื่น' : undefined}
                  className={`w-5 h-7 flex items-center justify-center rounded text-slate-400 ${
                    isFilled
                      ? 'cursor-grab active:cursor-grabbing hover:text-indigo-600'
                      : 'opacity-30'
                  }`}
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </span>
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono tabular-nums text-xs font-extrabold shrink-0 border ${
                    slot.rank === 1
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  }`}
                >
                  #{slot.rank}
                </div>
              </div>

              {cand ? (
                <div className="flex-1 min-w-0 space-y-1.5">
                  {isDropTarget && isDraggingPickerClip && (
                    <div className="text-[11px] font-bold text-indigo-700">
                      ปล่อยเพื่อแทนที่อันดับ #{slot.rank}
                    </div>
                  )}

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
                            <span>คลิปใหม่จาก Drive · เพิ่มเข้าคลังอัตโนมัติ</span>
                          </span>
                        )}
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {formatDriveFileSize(cand.sizeBytes)}
                        </span>
                        {(() => {
                          const lbId =
                            cand.matchedFootage?.id ||
                            cand.titleMatchedFootage?.id;
                          const lbInfo = lbId
                            ? seriesBlockedEpisodeMap[lbId]
                            : undefined;
                          if (!lbInfo) return null;
                          return (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                                <History className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  ซ้ำ EP.{lbInfo.episodeNo} (5 ล่าสุด)
                                </span>
                              </span>
                            </>
                          );
                        })()}
                      </div>

                      {!cand.matchedFootage && cand.titleMatchedFootage && (
                        <div className="mt-1.5 rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-extrabold text-amber-950">
                                พบชื่อตรงคลัง{' '}
                                <span className="font-mono tabular-nums">
                                  {cand.titleMatchedFootage.id}
                                </span>
                              </div>
                              <div className="text-[11px] font-semibold text-amber-800 truncate">
                                {getCooldownStatusLabel(cand.titleMatchedFootage)}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSwitchSlotToMatchedVault(slot.rank)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer shadow-2xs shrink-0"
                          >
                            <Database className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              ใช้ {cand.titleMatchedFootage.id} แทน
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onStartTargetedSwap(slot.rank, 'SYSTEM_VAULT')
                        }
                        aria-label={`เปลี่ยนฟุตอันดับ ${slot.rank}`}
                        title="เปลี่ยนเป็นฟุตจากคลังระบบหรือไฟล์อื่น"
                        className={`h-7 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          isTargeting
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        <ArrowLeftRight className="w-3 h-3 shrink-0" />
                        <span className="hidden sm:inline">เปลี่ยนฟุต</span>
                      </button>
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
                        aria-label={`ถอดคลิปออกจากอันดับ ${slot.rank}`}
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
                      onMouseDown={(e) => e.stopPropagation()}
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
                      onMouseDown={(e) => e.stopPropagation()}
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
              ) : vaultFt ? (
                <div className="flex-1 min-w-0 space-y-1.5">
                  {isDropTarget && isDraggingPickerClip && (
                    <div className="text-[11px] font-bold text-indigo-700">
                      ปล่อยเพื่อแทนที่อันดับ #{slot.rank}
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {vaultFt.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] mt-0.5">
                        <span className="inline-flex items-center gap-1 text-indigo-700 font-semibold">
                          <Database className="w-3 h-3 shrink-0" />
                          <span className="font-mono tabular-nums">
                            {vaultFt.id}
                          </span>
                          <span>· คลังในระบบ</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-600">
                          {getCooldownStatusLabel(vaultFt)}
                        </span>
                        {!hasRealDriveLink(vaultFt.driveFileUrl) && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>ไม่มีไฟล์ Drive</span>
                            </span>
                          </>
                        )}
                        {seriesBlockedEpisodeMap[vaultFt.id] && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-amber-800 font-bold">
                              <History className="w-3 h-3 text-amber-600 shrink-0" />
                              <span className="font-mono tabular-nums">
                                ซ้ำ EP.
                                {seriesBlockedEpisodeMap[vaultFt.id].episodeNo}{' '}
                                (5 ล่าสุด)
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onStartTargetedSwap(slot.rank, 'SYSTEM_VAULT')
                        }
                        aria-label={`เปลี่ยนฟุตอันดับ ${slot.rank}`}
                        title="เปลี่ยนฟุตในสล็อตนี้"
                        className={`h-7 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                          isTargeting
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}
                      >
                        <ArrowLeftRight className="w-3 h-3 shrink-0" />
                        <span className="hidden sm:inline">เปลี่ยนฟุต</span>
                      </button>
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
                        aria-label={`ถอดคลิปออกจากอันดับ ${slot.rank}`}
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
                      onMouseDown={(e) => e.stopPropagation()}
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
                      onMouseDown={(e) => e.stopPropagation()}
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
                <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 py-0.5">
                  <span
                    className={`text-xs ${
                      isDropTarget
                        ? 'font-bold text-indigo-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {isDropTarget
                      ? isDraggingPickerClip
                        ? `ปล่อยเพื่อใส่ในอันดับ #${slot.rank}`
                        : `วางเพื่อย้ายคลิปมาที่อันดับ #${slot.rank}`
                      : `เว้นว่างอันดับ #${slot.rank} (ลากคลิปมาวางหรือเลือกจากคลัง)`}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onStartTargetedSwap(slot.rank, 'SYSTEM_VAULT')
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                        isTargeting
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                      }`}
                    >
                      <Database className="w-3 h-3 shrink-0" />
                      <span>เลือกจากคลังระบบ</span>
                    </button>

                    {hasDriveCandidates && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartTargetedSwap(slot.rank, 'DRIVE_FOLDER')
                        }
                        aria-label={`เลือกไฟล์ Drive ใส่อันดับ ${slot.rank}`}
                        title="เลือกไฟล์จากโฟลเดอร์ Drive ที่สแกน"
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 text-[11px] font-semibold cursor-pointer"
                      >
                        <FolderSearch className="w-3 h-3 shrink-0" />
                        <span className="hidden sm:inline">จาก Drive</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
