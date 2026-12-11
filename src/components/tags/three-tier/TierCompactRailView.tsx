import React from 'react';
import { CornerDownRight, FolderPlus, Maximize2 } from 'lucide-react';
import { BatchTagMoveDestination } from '../../../context/cms/cms.types';
import { CategoryTag, CategoryTier } from '../../../types/tag.types';
import { TierThemeConfig } from './IndependentTierColumn';

interface TierCompactRailViewProps {
  tier: CategoryTier;
  theme: TierThemeConfig;
  groupedBySubCategory: Array<{ subCategory: string; tags: CategoryTag[] }>;
  dragOverSubCat: string | null;
  setDragOverSubCat: (val: string | null) => void;
  onDropOnSubCategory: (e: React.DragEvent, targetSubCategory: string) => void;
  selectedTagIds: string[];
  onExecuteBatchMove: (
    tagIdsToMove: string[],
    destination: BatchTagMoveDestination
  ) => void;
  isAddingSubCat: boolean;
  setIsAddingSubCat: (val: boolean) => void;
  newSubCatName: string;
  setNewSubCatName: (val: string) => void;
  onSubmitNewSubCat: (e: React.FormEvent) => void;
  onToggleExpandColumn?: () => void;
}

export const TierCompactRailView: React.FC<TierCompactRailViewProps> = ({
  tier,
  theme,
  groupedBySubCategory,
  dragOverSubCat,
  setDragOverSubCat,
  onDropOnSubCategory,
  selectedTagIds,
  onExecuteBatchMove,
  isAddingSubCat,
  setIsAddingSubCat,
  newSubCatName,
  setNewSubCatName,
  onSubmitNewSubCat,
  onToggleExpandColumn,
}) => {
  return (
    <div className="flex flex-col h-full min-h-0 bg-white/55 overflow-hidden">
      <div
        className={`px-3 py-2.5 border-b ${theme.headerBorder} ${theme.headerBg} flex items-center justify-between gap-1.5 shrink-0`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-extrabold ${theme.badgeBg} ${theme.badgeTextCls} shrink-0`}
          >
            {theme.badgeText}
          </span>
          <span className={`text-xs font-extrabold ${theme.accentText} truncate`}>
            {theme.title}
          </span>
        </div>
        {onToggleExpandColumn && (
          <button
            type="button"
            onClick={onToggleExpandColumn}
            aria-label="กางคอลัมน์นี้เต็มพื้นที่"
            className="p-1 rounded-lg bg-white/85 hover:bg-white text-slate-600 border border-indigo-200/75 cursor-pointer shrink-0"
            title="กางคอลัมน์นี้เต็มพื้นที่"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin divide-y divide-indigo-100/75">
        {groupedBySubCategory.map(({ subCategory, tags: subTags }) => {
          const isDropHover = dragOverSubCat === subCategory;
          return (
            <div
              key={subCategory}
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
              className={`px-3 py-2.5 transition-colors ${
                isDropHover
                  ? 'bg-emerald-50/90 ring-2 ring-inset ring-emerald-400'
                  : 'bg-white/60 hover:bg-white/95'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-xs font-bold text-slate-800 truncate">
                  {subCategory}
                </span>
                <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums shrink-0">
                  {subTags.length}
                </span>
              </div>

              {selectedTagIds.length > 0 &&
                selectedTagIds.some((id) => !subTags.some((t) => t.id === id)) && (
                <button
                  type="button"
                  onClick={() =>
                    onExecuteBatchMove(selectedTagIds, {
                      mode: 'MOVE_TO_TIER_SUBCATEGORY',
                      targetTier: tier,
                      targetSubCategory: subCategory,
                    })
                  }
                  className={`mt-2 w-full py-1 px-2 rounded-lg text-[11px] font-bold text-white ${theme.accentBtnBg} ${theme.accentBtnHover} transition-colors cursor-pointer flex items-center justify-center gap-1`}
                >
                  <CornerDownRight className="w-3 h-3" />
                  <span>ย้าย {selectedTagIds.length} แท็กมาหมวดนี้</span>
                </button>
              )}
            </div>
          );
        })}

        {/* Quick Add Subcategory in Compact Rail */}
        <div className="p-2">
          {isAddingSubCat ? (
            <form
              onSubmit={onSubmitNewSubCat}
              className="p-2 bg-white/90 rounded-xl border border-indigo-200/80 space-y-1.5"
            >
              <input
                type="text"
                value={newSubCatName}
                onChange={(e) => setNewSubCatName(e.target.value)}
                placeholder="ชื่อหมวดย่อยใหม่..."
                autoFocus
                className="w-full px-2 py-1 text-xs rounded-lg border border-indigo-200/80 text-slate-800 focus:outline-none focus:border-indigo-400"
              />
              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => setIsAddingSubCat(false)}
                  className="px-2 py-0.5 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold text-white ${theme.accentBtnBg} ${theme.accentBtnHover} cursor-pointer`}
                >
                  สร้าง
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setIsAddingSubCat(true)}
              className="w-full py-1.5 px-2.5 rounded-xl border border-dashed border-indigo-200/80 text-xs font-bold text-slate-600 hover:bg-white hover:text-indigo-700 transition-colors cursor-pointer flex items-center justify-center gap-1"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>เพิ่มหมวดย่อย</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
