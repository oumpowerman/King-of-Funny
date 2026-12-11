import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  CornerDownRight,
  Loader2,
  Palette,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BatchTagMoveDestination,
  TagReorgUndoRecord,
} from '../../../context/cms/cms.types';
import {
  CategoryGroup,
  CategoryTag,
  CategoryTier,
  DEFAULT_TIER_SUBCATEGORIES,
  EntitySubtype,
  TierSubCategoriesConfig,
} from '../../../types/tag.types';
import { COLOR_OPTIONS } from '../constants/tagPastelPalette';

interface ThreeTierBatchMoveBarProps {
  categoryGroups: CategoryGroup[];
  tags: CategoryTag[];
  tierSubCategories?: TierSubCategoriesConfig;
  selectedTagIds: string[];
  isBatchMovingTags: boolean;
  batchMoveProgressText: string | null;
  lastTagReorgUndoRecord: TagReorgUndoRecord | null;
  onExecuteBatchMove: (
    tagIdsToMove: string[],
    destination: BatchTagMoveDestination
  ) => void;
  onExecuteBatchMetadataUpdate?: (
    tagIds: string[],
    updates: { color?: string; entityType?: EntitySubtype }
  ) => void;
  onRequestBatchDelete?: () => void;
  onClearSelectedTags: () => void;
  onUndoLastTagReorg: () => void;
  onDismissTagReorgUndoRecord: () => void;
}

export const ThreeTierBatchMoveBar: React.FC<ThreeTierBatchMoveBarProps> = ({
  tierSubCategories = DEFAULT_TIER_SUBCATEGORIES,
  selectedTagIds,
  isBatchMovingTags,
  batchMoveProgressText,
  lastTagReorgUndoRecord,
  onExecuteBatchMove,
  onExecuteBatchMetadataUpdate,
  onRequestBatchDelete,
  onClearSelectedTags,
  onUndoLastTagReorg,
  onDismissTagReorgUndoRecord,
}) => {
  const [batchEditEntityType, setBatchEditEntityType] =
    useState<EntitySubtype>('PERSON');

  const selectedCount = selectedTagIds.length;
  const shouldShowBar =
    selectedCount > 0 || isBatchMovingTags || Boolean(lastTagReorgUndoRecord);

  if (!shouldShowBar) return null;

  const handleMoveToTierSub = (tier: CategoryTier, subCategory: string) => {
    onExecuteBatchMove(selectedTagIds, {
      mode: 'MOVE_TO_TIER_SUBCATEGORY',
      targetTier: tier,
      targetSubCategory: subCategory,
    });
  };

  return (
    <div className="border-t border-indigo-100/90 bg-white/85 backdrop-blur-md px-3 sm:px-4 py-2.5 shrink-0 space-y-2 shadow-sm">
      {/* 1. Undo Notification Strip */}
      <AnimatePresence initial={false}>
        {lastTagReorgUndoRecord && !isBatchMovingTags && (
          <motion.div
            key={lastTagReorgUndoRecord.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="px-3.5 py-2 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-950 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{lastTagReorgUndoRecord.summaryText}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onUndoLastTagReorg}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>เลิกทำ (Undo)</span>
              </button>
              <button
                type="button"
                onClick={onDismissTagReorgUndoRecord}
                aria-label="ปิดแจ้งเตือน"
                className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                title="ปิดแจ้งเตือน"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Active Batch Progress Indicator */}
      {isBatchMovingTags && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 flex items-center gap-2 text-xs font-bold">
          <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
          <span>
            {batchMoveProgressText || 'กำลังบันทึกและซิงก์หมวดหมู่ขึ้น Cloud...'}
          </span>
        </div>
      )}

      {/* 3. Multi-Select Bulk Action Studio */}
      {selectedCount > 0 && !isBatchMovingTags && (
        <div className="bg-white/95 border border-indigo-100/90 rounded-2xl p-2.5 shadow-2xs space-y-2">
          {/* Top Row: Selection Count + Batch Edit Color/Type + Batch Delete */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-indigo-100/80">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-extrabold tabular-nums">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>เลือก {selectedCount} แท็ก</span>
              </span>

              <button
                type="button"
                onClick={onClearSelectedTags}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-colors cursor-pointer whitespace-nowrap"
              >
                ยกเลิกที่เลือก
              </button>

              {/* Batch Edit Pastel Color Swatches */}
              {onExecuteBatchMetadataUpdate && (
                <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-indigo-100">
                  <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 whitespace-nowrap">
                    <Palette className="w-3.5 h-3.5 text-indigo-500" />
                    <span>สีพาสเทล:</span>
                  </span>
                  <div className="flex items-center gap-1 bg-slate-50/80 px-2 py-1 rounded-xl border border-indigo-100">
                    {COLOR_OPTIONS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() =>
                          onExecuteBatchMetadataUpdate(selectedTagIds, {
                            color: c.value,
                          })
                        }
                        title={`เปลี่ยนทั้ง ${selectedCount} แท็กเป็นสี ${c.label}`}
                        className="group relative w-5 h-5 rounded-full border border-black/10 flex items-center justify-center hover:scale-115 active:scale-95 transition-transform cursor-pointer"
                      >
                        <span
                          className={`w-3.5 h-3.5 rounded-full ${c.swatchBg}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Batch Edit Entity Type */}
              {onExecuteBatchMetadataUpdate && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-indigo-100">
                  <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">
                    สัญลักษณ์:
                  </span>
                  <select
                    value={batchEditEntityType}
                    onChange={(e) =>
                      setBatchEditEntityType(e.target.value as EntitySubtype)
                    }
                    className="bg-white border border-indigo-200/80 rounded-lg px-2 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:border-indigo-400"
                  >
                    <option value="TOPIC">🎯 หมวด/ประเด็น</option>
                    <option value="ACTION">⚡ สถานการณ์/สไตล์</option>
                    <option value="PERSON">👤 บุคคล/รายการ</option>
                    <option value="ANIMAL">🐾 สัตว์</option>
                    <option value="GENERAL">🏷️ ทั่วไป</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onExecuteBatchMetadataUpdate(selectedTagIds, {
                        entityType: batchEditEntityType,
                      })
                    }
                    className="px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-50 hover:bg-sky-600 text-sky-800 hover:text-white border border-sky-200 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    ใช้สัญลักษณ์นี้
                  </button>
                </div>
              )}
            </div>

            {/* Batch Delete Button */}
            {onRequestBatchDelete && (
              <button
                type="button"
                onClick={onRequestBatchDelete}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                title={`ลบแท็กที่เลือกทั้ง ${selectedCount} รายการออกจากคลังและ Cloud`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ลบที่เลือก ({selectedCount})</span>
              </button>
            )}
          </div>

          {/* Bottom Row: Instant 1-Click Move into Tier 1, Tier 2, or Tier 3 Sub-categories */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-2">
            {/* Tier 1 Destinations (Sky) */}
            <div className="flex flex-wrap items-center gap-1 bg-sky-50/75 px-2.5 py-1.5 rounded-xl border border-sky-200/75">
              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-sky-600 text-white shrink-0">
                ย้ายไป TIER 1
              </span>
              {tierSubCategories.tier1.map((sub) => (
                <button
                  key={`t1-${sub}`}
                  type="button"
                  onClick={() => handleMoveToTierSub(1, sub)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white hover:bg-sky-600 text-sky-900 hover:text-white border border-sky-200 transition-colors cursor-pointer"
                >
                  <CornerDownRight className="w-3 h-3" />
                  <span>{sub}</span>
                </button>
              ))}
            </div>

            {/* Tier 2 Destinations (Indigo) */}
            <div className="flex flex-wrap items-center gap-1 bg-indigo-50/75 px-2.5 py-1.5 rounded-xl border border-indigo-200/75">
              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                ย้ายไป TIER 2
              </span>
              {tierSubCategories.tier2.map((sub) => (
                <button
                  key={`t2-${sub}`}
                  type="button"
                  onClick={() => handleMoveToTierSub(2, sub)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white hover:bg-indigo-600 text-indigo-900 hover:text-white border border-indigo-200 transition-colors cursor-pointer"
                >
                  <CornerDownRight className="w-3 h-3" />
                  <span>{sub}</span>
                </button>
              ))}
            </div>

            {/* Tier 3 Destinations (Pink) */}
            <div className="flex flex-wrap items-center gap-1 bg-pink-50/70 px-2.5 py-1.5 rounded-xl border border-pink-200/75">
              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-pink-600 text-white shrink-0">
                ย้ายไป TIER 3
              </span>
              {tierSubCategories.tier3.map((sub) => (
                <button
                  key={`t3-${sub}`}
                  type="button"
                  onClick={() => handleMoveToTierSub(3, sub)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold bg-white hover:bg-pink-600 text-pink-900 hover:text-white border border-pink-200 transition-colors cursor-pointer"
                >
                  <CornerDownRight className="w-3 h-3" />
                  <span>{sub}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
