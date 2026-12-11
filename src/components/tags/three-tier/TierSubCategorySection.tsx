import React from 'react';
import {
  ChevronDown,
  CornerDownRight,
  Edit2,
  Folder,
  Inbox,
  Plus,
  Trash2,
} from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { BatchTagMoveDestination } from '../../../context/cms/cms.types';
import {
  CategoryTag,
  CategoryTier,
  DEFAULT_UNCLASSIFIED_SUBCATEGORY,
} from '../../../types/tag.types';
import { TagDuplicateConflict } from '../../../utils/tagDeduplicator';
import { TierThemeConfig } from '../constants/tierThemeConfigs';
import { TierSubCategoryTagCard } from './TierSubCategoryTagCard';

interface TierSubCategorySectionProps {
  tier: CategoryTier;
  theme: TierThemeConfig;
  subCategory: string;
  subTags: CategoryTag[];
  isExpandedGrid: boolean;
  isSearchActive: boolean;
  isCollapsed: boolean;
  onToggleCollapse: (subCategory: string) => void;
  dragOverSubCat: string | null;
  setDragOverSubCat: (subCat: string | null) => void;
  onDropOnSubCategory: (e: React.DragEvent, targetSubCategory: string) => void;
  renamingSubCat: string | null;
  renamingSubCatValue: string;
  setRenamingSubCatValue: (val: string) => void;
  onStartRenameSubCat: (subCategory: string) => void;
  onCommitRenameSubCat: (oldName: string) => void;
  onCancelRenameSubCat: () => void;
  onDeleteSubCategory: (tier: CategoryTier, subCategoryName: string) => void;
  onOpenCreateTagInSub: (subCategory: string) => void;
  selectedTagIds: string[];
  draggingTagIds: string[];
  isBatchMovingTags: boolean;
  onToggleSelectAllVisible: (visibleIds: string[]) => void;
  onExecuteBatchMove: (
    tagIdsToMove: string[],
    destination: BatchTagMoveDestination
  ) => void;
  inlineEditingTagId: string | null;
  inlineEditingName: string;
  setInlineEditingName: (name: string) => void;
  inlineDuplicateConflict?: TagDuplicateConflict | null;
  statByTagId: Record<string, CategoryMatrixStat>;
  visibleOrderIds: string[];
  onStartDragTag: (tagId: string) => string[];
  onEndDragTag: () => void;
  onToggleSelectTag: (
    tagId: string,
    visibleOrderIds: string[],
    shiftKey?: boolean
  ) => void;
  onStartInlineRename: (tag: CategoryTag, e?: React.MouseEvent) => void;
  onCommitInlineRename: (tagId: string, trigger?: 'enter' | 'blur') => void;
  onCancelInlineRename: () => void;
  onOpenEditTag: (tag: CategoryTag, e: React.MouseEvent) => void;
  onRequestDeleteTag: (tagId: string) => void;
}

export const TierSubCategorySection: React.FC<TierSubCategorySectionProps> = ({
  tier,
  theme,
  subCategory,
  subTags,
  isExpandedGrid,
  isSearchActive,
  isCollapsed,
  onToggleCollapse,
  dragOverSubCat,
  setDragOverSubCat,
  onDropOnSubCategory,
  renamingSubCat,
  renamingSubCatValue,
  setRenamingSubCatValue,
  onStartRenameSubCat,
  onCommitRenameSubCat,
  onCancelRenameSubCat,
  onDeleteSubCategory,
  onOpenCreateTagInSub,
  selectedTagIds,
  draggingTagIds,
  isBatchMovingTags,
  onToggleSelectAllVisible,
  onExecuteBatchMove,
  inlineEditingTagId,
  inlineEditingName,
  setInlineEditingName,
  inlineDuplicateConflict = null,
  statByTagId,
  visibleOrderIds,
  onStartDragTag,
  onEndDragTag,
  onToggleSelectTag,
  onStartInlineRename,
  onCommitInlineRename,
  onCancelInlineRename,
  onOpenEditTag,
  onRequestDeleteTag,
}) => {
  const isUnclassified = subCategory === DEFAULT_UNCLASSIFIED_SUBCATEGORY;
  const effectiveCollapsed = !isSearchActive && isCollapsed;
  const isDropHover = dragOverSubCat === subCategory;
  const subTagIds = subTags.map((t) => t.id);
  const allSubSelected =
    subTagIds.length > 0 &&
    subTagIds.every((id) => selectedTagIds.includes(id));

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverSubCat !== subCategory) setDragOverSubCat(subCategory);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        if (dragOverSubCat === subCategory) setDragOverSubCat(null);
      }}
      onDrop={(e) => onDropOnSubCategory(e, subCategory)}
      className={`transition-colors ${
        isDropHover
          ? 'bg-emerald-50/85 ring-2 ring-inset ring-emerald-400'
          : isUnclassified
          ? 'bg-amber-50/25'
          : 'bg-transparent'
      }`}
    >
      {/* Flat Sub-category Section Header */}
      <div
        className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 ${
          isUnclassified
            ? 'bg-amber-50/75 border-amber-200/70'
            : `${theme.subHeaderBg} ${theme.subHeaderBorder}`
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onToggleCollapse(subCategory)}
            aria-label={effectiveCollapsed ? 'กางหมวดย่อย' : 'พับหมวดย่อย'}
            className="p-0.5 rounded hover:bg-white/70 text-slate-500 cursor-pointer shrink-0"
            title={effectiveCollapsed ? 'กางหมวดย่อย' : 'พับหมวดย่อย'}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${
                effectiveCollapsed ? '-rotate-90' : ''
              }`}
            />
          </button>

          {isUnclassified ? (
            <Inbox className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : (
            <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}

          {renamingSubCat === subCategory ? (
            <input
              type="text"
              value={renamingSubCatValue}
              onChange={(e) => setRenamingSubCatValue(e.target.value)}
              onBlur={() => onCommitRenameSubCat(subCategory)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onCommitRenameSubCat(subCategory);
                } else if (e.key === 'Escape') {
                  onCancelRenameSubCat();
                }
              }}
              autoFocus
              className="px-2 py-0.5 text-xs font-bold bg-white border border-indigo-400 rounded text-slate-800 focus:outline-none"
            />
          ) : (
            <span
              onDoubleClick={() => {
                if (!isUnclassified) {
                  onStartRenameSubCat(subCategory);
                }
              }}
              className={`text-xs font-extrabold truncate ${
                isUnclassified ? 'text-amber-900' : theme.accentText
              }`}
              title={
                isUnclassified
                  ? 'ลากหรือเลือกแท็กเพื่อย้ายเข้าหมวดย่อยอื่นได้เลย'
                  : 'ดับเบิลคลิกเพื่อเปลี่ยนชื่อหมวดหมู่ย่อย'
              }
            >
              {subCategory}
            </span>
          )}

          <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums shrink-0">
            {subTags.length}
          </span>
        </div>

        {/* Sub-category Right Actions */}
        <div className="flex items-center gap-1 shrink-0">
          {selectedTagIds.length > 0 &&
            selectedTagIds.some((id) => !subTagIds.includes(id)) && (
              <button
                type="button"
                onClick={() =>
                  onExecuteBatchMove(selectedTagIds, {
                    mode: 'MOVE_TO_TIER_SUBCATEGORY',
                    targetTier: tier,
                    targetSubCategory: subCategory,
                  })
                }
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold text-white transition-colors cursor-pointer flex items-center gap-1 ${theme.accentBtnBg} ${theme.accentBtnHover}`}
                title={`ย้ายแท็กที่เลือก (${selectedTagIds.length} รายการ) เข้ามาไว้ในหมวด "${subCategory}"`}
              >
                <CornerDownRight className="w-3 h-3" />
                <span className="hidden sm:inline">
                  ย้ายมาหมวดนี้ ({selectedTagIds.length})
                </span>
                <span className="sm:hidden">
                  ย้ายมา ({selectedTagIds.length})
                </span>
              </button>
            )}

          {subTagIds.length > 0 && (
            <button
              type="button"
              onClick={() => onToggleSelectAllVisible(subTagIds)}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                allSubSelected
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white/85 hover:bg-white text-slate-600 border-indigo-200/70'
              }`}
            >
              <span className="hidden sm:inline">
                {allSubSelected ? '✓ เลือกทั้งหมวดแล้ว' : 'เลือกทั้งหมวด'}
              </span>
              <span className="sm:hidden">
                {allSubSelected ? '✓ เลือกแล้ว' : 'เลือกหมวด'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenCreateTagInSub(subCategory)}
            aria-label={`เพิ่มแท็กในหมวด ${subCategory}`}
            className="p-1 rounded-lg bg-white/85 hover:bg-white text-slate-600 hover:text-indigo-700 border border-indigo-200/70 cursor-pointer"
            title={`เพิ่มแท็กในหมวด "${subCategory}"`}
          >
            <Plus className="w-3 h-3" />
          </button>

          {!isUnclassified && (
            <>
              <button
                type="button"
                onClick={() => onStartRenameSubCat(subCategory)}
                aria-label={`เปลี่ยนชื่อหมวดย่อย ${subCategory}`}
                className="p-1 rounded-lg bg-white/85 hover:bg-white text-slate-500 hover:text-indigo-700 border border-indigo-200/70 cursor-pointer"
                title="เปลี่ยนชื่อหมวดย่อย"
              >
                <Edit2 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onDeleteSubCategory(tier, subCategory)}
                aria-label={`ลบหมวดย่อย ${subCategory}`}
                className="p-1 rounded-lg bg-white/85 hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-indigo-200/70 cursor-pointer"
                title="ลบหมวดย่อยนี้ (แท็กข้างในจะถูกย้ายกลับหมวดเริ่มต้น)"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Flattened Tags List or Expanded Grid */}
      {!effectiveCollapsed && (
        <div>
          {subTags.length === 0 ? (
            <div className="m-2.5 py-4 px-3 rounded-xl border border-dashed border-indigo-200/80 bg-white/60 text-center">
              <p className="text-[11px] text-slate-500">
                ยังไม่มีแท็ก — ลากมาวางหรือ{' '}
                <button
                  type="button"
                  onClick={() => onOpenCreateTagInSub(subCategory)}
                  className="font-bold text-indigo-700 hover:text-indigo-900 underline cursor-pointer"
                >
                  + เพิ่มแท็กใหม่
                </button>
              </p>
            </div>
          ) : (
            <div
              className={
                isExpandedGrid
                  ? 'p-2.5 grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-2'
                  : 'divide-y divide-indigo-100/60'
              }
            >
              {subTags.map((tag) => (
                <TierSubCategoryTagCard
                  key={tag.id}
                  tag={tag}
                  isExpandedGrid={isExpandedGrid}
                  isSelected={selectedTagIds.includes(tag.id)}
                  isDragging={draggingTagIds.includes(tag.id)}
                  isInlineEditing={inlineEditingTagId === tag.id}
                  isBatchMovingTags={isBatchMovingTags}
                  inlineEditingName={inlineEditingName}
                  setInlineEditingName={setInlineEditingName}
                  inlineDuplicateConflict={
                    inlineEditingTagId === tag.id
                      ? inlineDuplicateConflict
                      : null
                  }
                  stat={statByTagId[tag.id]}
                  visibleOrderIds={visibleOrderIds}
                  onStartDragTag={onStartDragTag}
                  onEndDragTag={onEndDragTag}
                  onToggleSelectTag={onToggleSelectTag}
                  onStartInlineRename={onStartInlineRename}
                  onCommitInlineRename={onCommitInlineRename}
                  onCancelInlineRename={onCancelInlineRename}
                  onOpenEditTag={onOpenEditTag}
                  onRequestDeleteTag={onRequestDeleteTag}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
