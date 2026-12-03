import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ListOrdered,
  X,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { EpisodeRankingSlot } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { SystemSettings } from '../../../types/tag.types';
import { VideoThumbnailPreview } from '../../footage/VideoThumbnailPreview';
import { StatusBadge } from '../../ui/StatusBadge';
import {
  RankNumber,
  RecipeShortfallNotice,
  SlotDropPayload,
} from './builder.types';
import { RecipeShortfallNoticeBanner } from './RecipeShortfallNoticeBanner';

interface BuilderStep2CompactRankRailProps {
  rankings: EpisodeRankingSlot[];
  computedFootageMap: Record<string, ComputedFootage>;
  selectedFootageIds: string[];
  activeSlotRank: RankNumber;
  settings: SystemSettings;
  onExpandToFormulaFocused: () => void;
  onActivatePickerSlot: (rank: RankNumber) => void;
  onDropItemOnSlot: (targetRank: RankNumber, payload: SlotDropPayload) => void;
  onMoveSlotByIndex: (index: number, direction: 'UP' | 'DOWN') => void;
  onClearSlotByRank: (rank: RankNumber) => void;
  recipeShortfallNotice: RecipeShortfallNotice | null;
  onDismissRecipeShortfall?: () => void;
  onSwitchToOrAndRefill?: () => void;
  onEnableCrossCategoryAndRefill?: () => void;
}

export const BuilderStep2CompactRankRail: React.FC<
  BuilderStep2CompactRankRailProps
> = ({
  rankings,
  computedFootageMap,
  selectedFootageIds,
  activeSlotRank,
  settings,
  onExpandToFormulaFocused,
  onActivatePickerSlot,
  onDropItemOnSlot,
  onMoveSlotByIndex,
  onClearSlotByRank,
  recipeShortfallNotice,
  onDismissRecipeShortfall,
  onSwitchToOrAndRefill,
  onEnableCrossCategoryAndRefill,
}) => {
  const { setPreviewFootageId } = useCMS();

  return (
    <div className="space-y-2.5 w-full">
      <RecipeShortfallNoticeBanner
        notice={recipeShortfallNotice}
        onDismiss={() => onDismissRecipeShortfall?.()}
        onOpenManualPool={() => {}}
        onSwitchToOrAndRefill={() => onSwitchToOrAndRefill?.()}
        onEnableCrossCategoryAndRefill={() =>
          onEnableCrossCategoryAndRefill?.()
        }
      />

      {/* Compact 5-Rank Summary Board with Single Mode Switch */}
      <div className="ios-glass-card border border-white/90 rounded-2xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-100/80">
          <div className="flex items-center gap-1.5 min-w-0">
            <ListOrdered className="w-4 h-4 text-indigo-500 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900 tabular-nums truncate">
              5 อันดับ ({selectedFootageIds.length}/5)
            </h3>
          </div>

          <button
            type="button"
            onClick={onExpandToFormulaFocused}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-indigo-700 bg-indigo-50/90 hover:bg-indigo-600 hover:text-white border border-indigo-200/90 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>กางบอร์ดเต็ม</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5">
          {rankings.map((slot, index) => {
            const footage = slot.footageId
              ? computedFootageMap[slot.footageId]
              : null;
            const isSlotActive = activeSlotRank === slot.rank;

            return (
              <div
                key={slot.rank}
                onClick={() => onActivatePickerSlot(slot.rank)}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const raw = e.dataTransfer.getData('application/json');
                  if (!raw) return;
                  try {
                    const payload = JSON.parse(raw) as SlotDropPayload;
                    onDropItemOnSlot(slot.rank, payload);
                  } catch {
                    // ignore malformed drop
                  }
                }}
                className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                  isSlotActive
                    ? slot.rank === 1
                      ? 'border-amber-300 bg-gradient-to-r from-amber-50/90 via-white/90 to-yellow-50/70 ring-1 ring-amber-300/60'
                      : 'border-indigo-400 bg-indigo-50/85 ring-1 ring-indigo-300/60'
                    : footage
                    ? slot.rank === 1
                      ? 'border-amber-300/85 bg-gradient-to-r from-amber-50/75 via-white/85 to-yellow-50/55'
                      : 'border-indigo-100/90 bg-white/85 hover:border-indigo-200/90'
                    : 'border-dashed border-indigo-200/80 bg-white/55 hover:bg-white/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center font-mono font-extrabold text-[11px] shrink-0 ${
                        slot.rank === 1
                          ? 'bg-gradient-to-br from-amber-200 via-amber-300 to-yellow-300 text-amber-950 shadow-2xs'
                          : footage
                          ? 'bg-gradient-to-br from-sky-500 to-indigo-500 text-white'
                          : 'bg-indigo-50/90 text-slate-500'
                      }`}
                    >
                      {slot.rank}
                    </span>

                    {footage ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <VideoThumbnailPreview
                          footage={footage}
                          size="xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewFootageId(footage.id);
                          }}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs text-slate-900">
                              {footage.id}
                            </span>
                            <StatusBadge
                              status={footage.cooldownStatus}
                              daysSinceLastUse={footage.daysSinceLastUsed}
                              cooldownDays={settings.cooldownDays}
                              greenReadyDays={settings.greenReadyDays}
                              usageLast90Days={footage.usageLast90Days}
                              totalUsageCount={footage.totalUsageCount}
                              maxTotalUsageCount={settings.maxTotalUsageCount}
                              compact
                            />
                          </div>
                          <p className="text-[11px] text-slate-500 truncate max-w-[130px]">
                            {footage.title}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-400">
                        ว่าง · กด [{slot.rank}]
                      </span>
                    )}
                  </div>

                  {footage && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSlotByIndex(index, 'UP');
                        }}
                        className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                        title="เลื่อนขึ้น"
                        aria-label="เลื่อนขึ้น"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={index === rankings.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSlotByIndex(index, 'DOWN');
                        }}
                        className="w-5 h-5 rounded flex items-center justify-center text-slate-400 hover:text-slate-800 disabled:opacity-20 cursor-pointer"
                        title="เลื่อนลง"
                        aria-label="เลื่อนลง"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onClearSlotByRank(slot.rank);
                        }}
                        className="w-5 h-5 rounded flex items-center justify-center text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="นำคลิปออก"
                        aria-label="นำคลิปออก"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
