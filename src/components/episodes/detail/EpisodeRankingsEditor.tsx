import React, { useState } from 'react';
import {
  Film,
  RefreshCw,
  ArrowUpDown,
  Lock,
  UploadCloud,
  Unlink,
} from 'lucide-react';
import { VideoThumbnailPreview } from '../../footage/VideoThumbnailPreview';
import { StatusBadge } from '../../ui/StatusBadge';
import { useCMS } from '../../../context/CMSContext';
import {
  buildFootageCatchphraseUpdate,
  resolveSlotScriptValues,
} from '../../../utils/episodeScriptGenerator';
import { sortEpisodeRankingsDesc } from '../../../utils/episodeValidator';
import type { EpisodeRankingSlot } from '../../../types/episode.types';
import type { RankNumber } from '../builder/builder.types';

interface EpisodeRankingsEditorProps {
  rankings: EpisodeRankingSlot[];
  onChangeSlot: (
    rank: RankNumber,
    field:
      | 'rankTitle'
      | 'punchlineNote'
      | 'mascotScript'
      | 'snapshotNote'
      | 'isCustomOverride',
    value: string | boolean
  ) => void;
  onOpenFootagePicker: (rank: RankNumber) => void;
  onSwapRanks: (rankA: RankNumber, rankB: RankNumber) => void;
  onRemoveSlotFootage: (rank: RankNumber) => void;
}

export const EpisodeRankingsEditor: React.FC<EpisodeRankingsEditorProps> = ({
  rankings,
  onChangeSlot,
  onOpenFootagePicker,
  onSwapRanks,
  onRemoveSlotFootage,
}) => {
  const { computedFootageMap, settings, setPreviewFootageId, updateFootage } =
    useCMS();
  const [syncedRankNotice, setSyncedRankNotice] = useState<number | null>(null);

  const orderedRankings = sortEpisodeRankingsDesc(rankings);

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Film className="w-4 h-4 text-indigo-600" />
        <h4 className="text-xs font-bold text-slate-800">
          ส่วนผสม 5 อันดับ (Rank 5 &rarr; 1)
        </h4>
      </div>

      <div className="space-y-2.5">
        {orderedRankings.map((slot, index) => {
          const rankNum = slot.rank as RankNumber;
          const footage = slot.footageId
            ? computedFootageMap[slot.footageId] || null
            : null;
          const resolvedValues = resolveSlotScriptValues(slot, footage);
          const isCustomMode = resolvedValues.isCustomOverride;
          const hasAnySlotData = Boolean(
            slot.footageId ||
              resolvedValues.rankTitle ||
              resolvedValues.punchlineNote ||
              slot.mascotScript ||
              slot.snapshotNote
          );

          const handleFieldEdit = (
            field: 'rankTitle' | 'punchlineNote',
            nextValue: string
          ) => {
            onChangeSlot(rankNum, field, nextValue);
            if (!isCustomMode && footage) {
              const syncedUpdate = buildFootageCatchphraseUpdate(footage, {
                [field]: nextValue,
              });
              updateFootage(footage.id, syncedUpdate);
            }
          };

          const handlePushCustomToFootage = () => {
            if (!footage) return;
            const syncedUpdate = buildFootageCatchphraseUpdate(footage, {
              rankTitle: resolvedValues.rankTitle,
              punchlineNote: resolvedValues.punchlineNote,
            });
            updateFootage(footage.id, syncedUpdate);
            onChangeSlot(rankNum, 'isCustomOverride', false);
            setSyncedRankNotice(rankNum);
            setTimeout(() => setSyncedRankNotice(null), 2000);
          };

          return (
            <div
              key={slot.rank}
              className="bg-white/95 border border-indigo-100/90 hover:border-indigo-200 rounded-2xl p-3.5 shadow-2xs space-y-3 transition-colors"
            >
              {/* Row Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-indigo-100/70">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-50 to-indigo-100/80 text-indigo-700 border border-indigo-200/80 font-mono font-extrabold text-xs flex items-center justify-center shrink-0 tabular-nums">
                    #{slot.rank}
                  </span>

                  {footage ? (
                    <button
                      type="button"
                      onClick={() => setPreviewFootageId(footage.id)}
                      className="group/thumb relative rounded-xl overflow-hidden border border-indigo-100 hover:border-indigo-300 w-20 aspect-video shrink-0 cursor-pointer bg-slate-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50"
                      title="เปิดดูวิดีโอ"
                      aria-label={`เปิดดูวิดีโออันดับ ${slot.rank} ${footage.id}`}
                    >
                      <VideoThumbnailPreview
                        footage={footage}
                        size="xs"
                        fill
                        hideProviderBadge
                        asDiv
                      />
                    </button>
                  ) : (
                    <div className="w-20 aspect-video rounded-xl border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[10px] text-slate-400 shrink-0 font-mono">
                      ว่าง
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-xs text-indigo-700 tabular-nums">
                        {slot.footageId || '—'}
                      </span>
                      {footage && (
                        <StatusBadge
                          status={footage.cooldownStatus}
                          daysSinceLastUse={footage.daysSinceLastUsed}
                          cooldownDays={settings.cooldownDays}
                          usageLast90Days={footage.usageLast90Days}
                          compact
                        />
                      )}
                    </div>
                    <div className="text-xs font-bold text-slate-900 truncate max-w-sm sm:max-w-md mt-0.5">
                      {footage
                        ? footage.title
                        : slot.footageId
                        ? 'ไม่พบข้อมูลฟุตเทจในคลัง'
                        : 'ยังไม่ได้เลือกฟุตเทจ'}
                    </div>
                  </div>
                </div>

                {/* Slot Action Controls */}
                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                  {index > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onSwapRanks(
                          rankNum,
                          orderedRankings[index - 1].rank as RankNumber
                        )
                      }
                      aria-label={`สลับกับอันดับ #${orderedRankings[index - 1].rank}`}
                      title={`สลับกับอันดับ #${orderedRankings[index - 1].rank}`}
                      className="p-1.5 rounded-xl bg-white border border-indigo-100/90 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 transition-colors cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenFootagePicker(rankNum)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{slot.footageId ? 'เปลี่ยนฟุต' : 'เลือกฟุต'}</span>
                  </button>

                  {hasAnySlotData && (
                    <button
                      type="button"
                      onClick={() => onRemoveSlotFootage(rankNum)}
                      aria-label={`ถอดฟุตเทจอันดับ #${slot.rank}`}
                      title="ถอดฟุตเทจออกจากอันดับนี้ (ไม่ลบออกจากคลัง)"
                      className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/90 hover:border-rose-200 transition-colors cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sync Mode Bar */}
              {footage && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-100/90 border border-indigo-100/80">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeSlot(rankNum, 'isCustomOverride', false)
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        !isCustomMode
                          ? 'bg-white text-emerald-700 shadow-2xs border border-emerald-100'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Realtime</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeSlot(rankNum, 'isCustomOverride', true)
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                        isCustomMode
                          ? 'bg-white text-amber-700 shadow-2xs border border-amber-200/80'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      <span>เฉพาะ EP นี้</span>
                    </button>
                  </div>

                  {isCustomMode ? (
                    <button
                      type="button"
                      onClick={handlePushCustomToFootage}
                      title="อัปเดตชื่ออันดับและคำสร้อยนี้กลับไปที่ตัวฟุตเทจหลัก"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>อัปเดตเข้าฟุตหลัก</span>
                    </button>
                  ) : (
                    syncedRankNotice === rankNum && (
                      <span className="text-[11px] text-emerald-700 font-bold">
                        อัปเดตเข้าฟุตหลักแล้ว
                      </span>
                    )
                  )}
                </div>
              )}

              {/* Slot Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">
                    ชื่ออันดับ
                  </label>
                  <input
                    type="text"
                    value={resolvedValues.rankTitle}
                    onChange={(e) =>
                      handleFieldEdit('rankTitle', e.target.value)
                    }
                    placeholder="ชื่อช็อตในอันดับนี้..."
                    className={`w-full px-3 py-1.5 text-xs border rounded-xl focus:outline-hidden text-slate-900 ${
                      isCustomMode
                        ? 'bg-amber-50/35 border-amber-200/90 focus:border-amber-400'
                        : 'bg-slate-50/70 focus:bg-white border-indigo-100/90 focus:border-indigo-400'
                    }`}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600">
                    คำสร้อย
                  </label>
                  <input
                    type="text"
                    value={resolvedValues.punchlineNote}
                    onChange={(e) =>
                      handleFieldEdit('punchlineNote', e.target.value)
                    }
                    placeholder="คำสร้อย / มุกตลก..."
                    className={`w-full px-3 py-1.5 text-xs border rounded-xl focus:outline-hidden text-slate-900 ${
                      isCustomMode
                        ? 'bg-amber-50/35 border-amber-200/90 focus:border-amber-400'
                        : 'bg-slate-50/70 focus:bg-white border-indigo-100/90 focus:border-indigo-400'
                    }`}
                  />
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600">
                    บทพากย์มาสคอต
                  </label>
                  <textarea
                    rows={2}
                    value={slot.mascotScript || ''}
                    onChange={(e) =>
                      onChangeSlot(rankNum, 'mascotScript', e.target.value)
                    }
                    placeholder="บทพูดมาสคอตประจำอันดับนี้..."
                    className="w-full px-3 py-2 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 text-slate-900 resize-y"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
