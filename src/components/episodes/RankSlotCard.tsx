import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  History,
  Trash2,
  Video,
  Scissors,
  Star,
  Mic,
  RefreshCw,
  Lock,
  Unlock,
  UploadCloud,
  Check,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { EpisodeRankingSlot } from '../../types/episode.types';
import { ComputedFootage } from '../../types/footage.types';
import {
  buildFootageCatchphraseUpdate,
  resolveSlotScriptValues,
} from '../../utils/episodeScriptGenerator';
import { VideoThumbnailPreview } from '../footage/VideoThumbnailPreview';
import { StatusBadge } from '../ui/StatusBadge';
import { TagPill } from '../ui/TagPill';

interface RankSlotCardProps {
  slot: EpisodeRankingSlot;
  footage: ComputedFootage | null;
  isActivePickerSlot: boolean;
  onActivatePicker: () => void;
  onClearSlot: () => void;
  onMoveRank: (direction: 'UP' | 'DOWN') => void;
  onScriptChange: (script: string) => void;
  onRankFieldChange?: (
    field: 'rankTitle' | 'punchlineNote' | 'mascotScript' | 'isCustomOverride',
    value: string | boolean
  ) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isLocked?: boolean;
  onToggleLock?: () => void;
  onSlotDragStart: (rank: 1 | 2 | 3 | 4 | 5) => void;
  onDropItemOnSlot: (
    targetRank: 1 | 2 | 3 | 4 | 5,
    payload:
      | { type: 'SLOT'; fromRank: 1 | 2 | 3 | 4 | 5 }
      | { type: 'FOOTAGE'; footageId: string }
  ) => void;
}

export const RankSlotCard: React.FC<RankSlotCardProps> = ({
  slot,
  footage,
  isActivePickerSlot,
  onActivatePicker,
  onClearSlot,
  onMoveRank,
  onScriptChange,
  onRankFieldChange,
  canMoveUp,
  canMoveDown,
  isLocked = false,
  onToggleLock,
  onSlotDragStart,
  onDropItemOnSlot,
}) => {
  const {
    tagMap,
    settings,
    setTraceabilityFootageId,
    setPreviewFootageId,
    updateFootage,
  } = useCMS();
  const [isScriptExpanded, setIsScriptExpanded] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [syncedToFootageNotice, setSyncedToFootageNotice] = useState(false);
  const resolvedValues = resolveSlotScriptValues(slot, footage);
  const isCustomMode = resolvedValues.isCustomOverride;

  const handleFieldEdit = (
    field: 'rankTitle' | 'punchlineNote',
    nextValue: string
  ) => {
    onRankFieldChange?.(field, nextValue);
    if (!isCustomMode && footage) {
      const syncedUpdate = buildFootageCatchphraseUpdate(footage, {
        [field]: nextValue,
      });
      updateFootage(footage.id, syncedUpdate);
    }
  };

  const handlePushCustomToMasterFootage = () => {
    if (!footage) return;
    const syncedUpdate = buildFootageCatchphraseUpdate(footage, {
      rankTitle: resolvedValues.rankTitle,
      punchlineNote: resolvedValues.punchlineNote,
    });
    updateFootage(footage.id, syncedUpdate);
    onRankFieldChange?.('isCustomOverride', false);
    setSyncedToFootageNotice(true);
    setTimeout(() => setSyncedToFootageNotice(false), 2000);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(
      'application/json',
      JSON.stringify({ type: 'SLOT', fromRank: slot.rank })
    );
    e.dataTransfer.effectAllowed = 'move';
    onSlotDragStart(slot.rank);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    try {
      const raw = e.dataTransfer.getData('application/json');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.type === 'SLOT' && parsed.fromRank) {
        onDropItemOnSlot(slot.rank, { type: 'SLOT', fromRank: parsed.fromRank });
      } else if (parsed.type === 'FOOTAGE' && parsed.footageId) {
        onDropItemOnSlot(slot.rank, {
          type: 'FOOTAGE',
          footageId: parsed.footageId,
        });
      }
    } catch {
      // ignore invalid drag payload
    }
  };

  return (
    <motion.div
      layout
      draggable
      onDragStart={handleDragStart as unknown as undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={onActivatePicker}
      className={`rounded-2xl border p-3.5 cursor-pointer select-none ${
        isDragOver
          ? 'border-indigo-400 bg-indigo-50/90 ring-2 ring-indigo-300/60'
          : isActivePickerSlot
          ? slot.rank === 1
            ? 'bg-gradient-to-br from-amber-50/85 via-white/90 to-yellow-50/65 border-amber-300 ring-2 ring-amber-300/50 shadow-sm'
            : 'ios-glass-card border-indigo-400 ring-2 ring-indigo-300/50'
          : footage
          ? slot.rank === 1
            ? 'bg-gradient-to-br from-amber-50/80 via-white/85 to-yellow-50/60 border-amber-300/90 hover:border-amber-400 shadow-xs'
            : 'ios-glass-card border-white/90 hover:border-indigo-200/90'
          : slot.rank === 1
          ? 'bg-gradient-to-br from-amber-50/55 via-white/70 to-yellow-50/45 border-dashed border-amber-300/80 hover:border-amber-400/90'
          : 'bg-white/55 border-dashed border-indigo-200/80 hover:border-indigo-300/90 hover:bg-white/75'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        {/* Left: Drag Handle + Rank Badge + Thumbnail Preview + Footage Info */}
        <div className="flex items-start gap-2 sm:gap-2.5 flex-1 min-w-0">
          <div
            className="hidden sm:block pt-2 text-slate-400 hover:text-slate-600 cursor-grab active:cursor-grabbing shrink-0"
            title="ลากเพื่อสลับอันดับ"
          >
            <GripVertical className="w-4 h-4" />
          </div>

          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono border ${
              slot.rank === 1
                ? 'bg-gradient-to-br from-amber-100 via-yellow-50 to-amber-200/80 text-amber-900 border-amber-300/90 font-black shadow-2xs'
                : footage
                ? 'bg-gradient-to-br from-sky-50 to-indigo-100/80 text-indigo-800 border-indigo-200/90 font-extrabold'
                : 'bg-indigo-50/70 text-slate-500 border-indigo-100/90'
            }`}
          >
            <span className="text-[8px] sm:text-[9px] uppercase tracking-wider opacity-80 leading-none">
              อันดับ
            </span>
            <span className="text-sm sm:text-base font-extrabold tabular-nums leading-tight">
              {slot.rank}
            </span>
          </div>

          {footage ? (
            <>
              <VideoThumbnailPreview
                footage={footage}
                size="md"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreviewFootageId(footage.id);
                }}
              />

              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono">
                    <span className="font-extrabold text-slate-900">
                      {footage.id}
                    </span>
                    <span className="text-slate-300 hidden sm:inline">·</span>
                    <span className="text-slate-500 text-[11px] hidden sm:inline-flex items-center gap-1">
                      {footage.ingestionFlow === 'DIRECT_1_TO_1' ? (
                        <>
                          <Video className="w-3 h-3 text-sky-500" />
                          <span>1:1</span>
                        </>
                      ) : (
                        <>
                          <Scissors className="w-3 h-3 text-violet-500" />
                          <span>{footage.sourceId}</span>
                        </>
                      )}
                    </span>
                  </div>

                  <StatusBadge
                    status={footage.cooldownStatus}
                    daysSinceLastUse={footage.daysSinceLastUsed}
                    cooldownDays={settings.cooldownDays}
                    usageLast90Days={footage.usageLast90Days}
                    compact
                  />
                </div>

                <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1">
                  {footage.title}
                </h4>

                {slot.isCallbackSlot && (
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-violet-700 font-mono tabular-nums truncate">
                    <History className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      ดึงย้อนหลัง{slot.callbackSourceLabel ? ` · ${slot.callbackSourceLabel}` : ''} · เว้นเตือน
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1 pt-0.5">
                  {footage.tags.map((tid) => (
                    <TagPill key={tid} tag={tagMap[tid]} />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 py-0.5 sm:py-1 min-w-0">
              <div className="text-xs sm:text-sm font-bold text-slate-600 truncate">
                <span className="sm:hidden">ว่าง · แตะเพื่อเลือกคลิป</span>
                <span className="hidden sm:inline">
                  ว่าง · คลิกเปิดคลังเพื่อเลือกคลิป หรือลากมาวาง
                </span>
              </div>
              {slot.rank === 1 && (
                <p className="text-[11px] text-amber-700 mt-0.5 truncate inline-flex items-center gap-1">
                  <Star className="w-3 h-3 text-amber-500 shrink-0" />
                  <span>แนะนำช็อตพีคสุด</span>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Right Compact Controls (shown only when slot has a clip) */}
        {footage && (
          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={!canMoveUp}
              onClick={() => onMoveRank('UP')}
              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-indigo-50/80 rounded-lg disabled:opacity-30 cursor-pointer"
              title="เลื่อนขึ้น"
              aria-label="เลื่อนขึ้น"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canMoveDown}
              onClick={() => onMoveRank('DOWN')}
              className="p-1.5 text-slate-400 hover:text-slate-800 hover:bg-indigo-50/80 rounded-lg disabled:opacity-30 cursor-pointer"
              title="เลื่อนลง"
              aria-label="เลื่อนลง"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>

            {onToggleLock && (
              <button
                type="button"
                onClick={onToggleLock}
                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                  isLocked
                    ? 'bg-amber-500 text-white shadow-2xs'
                    : 'text-slate-400 hover:text-amber-600 hover:bg-amber-50/80'
                }`}
                title={
                  isLocked
                    ? 'ปลดล็อกอันดับนี้'
                    : 'ล็อกคลิปในอันดับนี้ไว้ไม่ให้เปลี่ยนตอนสุ่มสูตรใหม่'
                }
                aria-label={
                  isLocked
                    ? `ปลดล็อกอันดับ ${slot.rank}`
                    : `ล็อกอันดับ ${slot.rank}`
                }
              >
                {isLocked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsScriptExpanded((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-lg border transition-colors cursor-pointer ${
                isScriptExpanded || slot.mascotScript
                  ? 'bg-violet-50/90 text-violet-700 border-violet-200/90'
                  : 'bg-white/85 text-slate-600 border-indigo-100/90 hover:text-indigo-700 hover:border-indigo-200'
              }`}
              title="บทพากย์มาสคอต"
            >
              <Mic className="w-3 h-3" />
              <span>บทพากย์</span>
            </button>

            <button
              type="button"
              onClick={() => setTraceabilityFootageId(footage.id)}
              className="p-1.5 text-slate-400 hover:text-indigo-700 hover:bg-indigo-50/80 rounded-lg cursor-pointer"
              title="แก้ไขข้อมูลฟุตเทจหลัก"
              aria-label="แก้ไขข้อมูลฟุตเทจหลัก"
            >
              <History className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClearSlot}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50/90 rounded-lg cursor-pointer"
              title="นำคลิปออก"
              aria-label="นำคลิปออก"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Compact Editable Fields (ชื่อฟุต & คำสร้อย) + Mini Sync Switch */}
      {footage && (
        <div
          className="mt-2.5 pt-2 border-t border-indigo-100/75 space-y-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
            <div className="sm:col-span-5 min-w-0">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                ชื่อฟุต
              </label>
              <input
                type="text"
                value={resolvedValues.rankTitle}
                onChange={(e) => handleFieldEdit('rankTitle', e.target.value)}
                placeholder={footage.title || `ชื่อฟุตอันดับ ${slot.rank}`}
                className={`w-full px-2.5 py-1.5 text-xs border rounded-lg focus:outline-none text-slate-900 placeholder:text-slate-400 ${
                  isCustomMode
                    ? 'bg-violet-50/40 border-violet-200/90 focus:border-violet-400'
                    : 'bg-white/90 border-indigo-100/90 focus:border-indigo-400'
                }`}
              />
            </div>

            <div className="sm:col-span-5 min-w-0">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">
                คำสร้อย
              </label>
              <input
                type="text"
                value={resolvedValues.punchlineNote}
                onChange={(e) =>
                  handleFieldEdit('punchlineNote', e.target.value)
                }
                placeholder="คำสร้อยประจำอันดับ..."
                className={`w-full px-2.5 py-1.5 text-xs border rounded-lg focus:outline-none text-slate-900 placeholder:text-slate-400 ${
                  isCustomMode
                    ? 'bg-violet-50/40 border-violet-200/90 focus:border-violet-400'
                    : 'bg-white/90 border-indigo-100/90 focus:border-indigo-400'
                }`}
              />
            </div>

            {/* Compact Mini Sync Switch */}
            <div className="sm:col-span-2 flex items-center sm:justify-end gap-1">
              <div className="inline-flex items-center p-0.5 rounded-lg bg-indigo-50/60 border border-indigo-100/90">
                <button
                  type="button"
                  onClick={() => onRankFieldChange?.('isCustomOverride', false)}
                  className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    !isCustomMode
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/90 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="ซิงก์ชื่อฟุตและคำสร้อยกับฟุตเทจหลักทันที"
                >
                  <RefreshCw className="w-2.5 h-2.5 text-emerald-600" />
                  <span>ซิงก์</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRankFieldChange?.('isCustomOverride', true)}
                  className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isCustomMode
                      ? 'bg-violet-50 text-violet-800 border border-violet-200/90 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                  title="ปรับแก้เฉพาะ EP นี้"
                >
                  <Lock className="w-2.5 h-2.5 text-violet-600" />
                  <span>เฉพาะ EP</span>
                </button>
              </div>

              {isCustomMode && (
                <button
                  type="button"
                  onClick={handlePushCustomToMasterFootage}
                  className="p-1.5 rounded-lg bg-white/90 hover:bg-indigo-50 text-indigo-700 border border-indigo-200/90 transition-colors cursor-pointer shrink-0"
                  title="อัปเดตเข้าฟุตเทจหลักด้วย"
                  aria-label="อัปเดตเข้าฟุตเทจหลักด้วย"
                >
                  {syncedToFootageNotice ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <UploadCloud className="w-3.5 h-3.5 text-indigo-600" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Mascot Script Input */}
      <AnimatePresence initial={false}>
        {isScriptExpanded && footage && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mt-2 pt-2 border-t border-indigo-100/75">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 mb-1">
                <Mic className="w-3.5 h-3.5 text-violet-500" />
                <span>บทพากย์ ({settings.defaultMascotName})</span>
              </label>
              <input
                type="text"
                value={slot.mascotScript}
                onChange={(e) => onScriptChange(e.target.value)}
                placeholder={
                  footage.mascotNotes
                    ? `ไกด์มุก: ${footage.mascotNotes}`
                    : `บทพากย์อันดับ ${slot.rank}...`
                }
                className="w-full px-3 py-1.5 text-xs bg-white/85 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
