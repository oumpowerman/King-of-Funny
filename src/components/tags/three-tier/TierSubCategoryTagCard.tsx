import React from 'react';
import { AlertCircle, Check, Edit2, GripVertical, Trash2 } from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { CategoryTag } from '../../../types/tag.types';
import { TagDuplicateConflict } from '../../../utils/tagDeduplicator';
import { getEntityIcon } from '../../ui/TagPill';
import { getPastelColorConfig } from '../constants/tagPastelPalette';

interface TierSubCategoryTagCardProps {
  tag: CategoryTag;
  isExpandedGrid?: boolean;
  isSelected: boolean;
  isDragging: boolean;
  isInlineEditing: boolean;
  isBatchMovingTags: boolean;
  inlineEditingName: string;
  setInlineEditingName: (name: string) => void;
  inlineDuplicateConflict?: TagDuplicateConflict | null;
  stat?: CategoryMatrixStat;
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

export const TierSubCategoryTagCard: React.FC<TierSubCategoryTagCardProps> = ({
  tag,
  isExpandedGrid = false,
  isSelected,
  isDragging,
  isInlineEditing,
  isBatchMovingTags,
  inlineEditingName,
  setInlineEditingName,
  inlineDuplicateConflict = null,
  stat,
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
  const totalCount = stat?.totalCount || 0;
  const colorCfg = getPastelColorConfig(tag.color);
  const hasInlineConflict = Boolean(isInlineEditing && inlineDuplicateConflict);

  const surfaceCls = hasInlineConflict
    ? 'bg-rose-50 text-rose-900 ring-1 ring-inset ring-rose-300 z-20'
    : isDragging
    ? 'opacity-45 bg-sky-50/70'
    : isSelected
    ? 'bg-indigo-50/85'
    : isExpandedGrid
    ? 'bg-white/85 hover:bg-white border border-indigo-100/85 hover:border-indigo-200 rounded-xl shadow-2xs'
    : 'bg-white/55 hover:bg-white/95';

  const expandedSelectedCls =
    isExpandedGrid && isSelected && !hasInlineConflict
      ? 'border border-indigo-300 ring-1 ring-indigo-200 rounded-xl'
      : '';

  return (
    <div
      draggable={!isInlineEditing && !isBatchMovingTags}
      onDragStart={(e) => {
        const batch = onStartDragTag(tag.id);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/x-cms-tag-ids', JSON.stringify(batch));
        e.dataTransfer.setData('text/plain', JSON.stringify(batch));
      }}
      onDragEnd={onEndDragTag}
      onClick={(e) => {
        if (isInlineEditing) return;
        onToggleSelectTag(tag.id, visibleOrderIds, e.shiftKey);
      }}
      className={`group relative min-h-[38px] px-3 py-1.5 transition-colors select-none flex items-center justify-between gap-2 cursor-pointer ${surfaceCls} ${expandedSelectedCls}`}
    >
      {/* Left: Checkbox + Drag Grip + Color Dot + Tag Name */}
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <span
          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
            isSelected
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'bg-white border-indigo-200/90 group-hover:border-indigo-400'
          }`}
        >
          {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
        </span>

        <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-400 shrink-0 cursor-grab" />

        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${colorCfg.swatchBg}`} />

        <span className="text-xs shrink-0" title={tag.entityType}>
          {getEntityIcon(tag)}
        </span>

        {isInlineEditing ? (
          <input
            type="text"
            value={inlineEditingName}
            onChange={(e) => setInlineEditingName(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            onBlur={() => onCommitInlineRename(tag.id, 'blur')}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onCommitInlineRename(tag.id, 'enter');
              } else if (e.key === 'Escape') {
                onCancelInlineRename();
              }
            }}
            autoFocus
            aria-invalid={hasInlineConflict}
            className={`flex-1 min-w-0 px-1.5 py-0.5 text-xs font-bold bg-white border rounded focus:outline-none ${
              hasInlineConflict
                ? 'border-rose-500 text-rose-900'
                : 'border-indigo-500 text-slate-900'
            }`}
          />
        ) : (
          <span
            onDoubleClick={(e) => onStartInlineRename(tag, e)}
            className="text-xs font-bold text-slate-800 truncate min-w-0"
            title={`#${tag.name} (ดับเบิลคลิกเพื่อเปลี่ยนชื่อด่วน)`}
          >
            #{tag.name}
          </span>
        )}
      </div>

      {/* Right: Quick Edit/Delete + Unboxed Tabular Footage Count */}
      <div className="flex items-center gap-1.5 shrink-0">
        {!isInlineEditing && (
          <div className="flex items-center gap-0.5 shrink-0 [@media(hover:hover)]:hidden [@media(hover:hover)]:group-hover:flex [@media(hover:hover)]:group-focus-within:flex">
            <button
              type="button"
              onClick={(e) => onOpenEditTag(tag, e)}
              aria-label={`แก้ไขแท็ก #${tag.name}`}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
              title="แก้ไขรายละเอียดแท็ก"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestDeleteTag(tag.id);
              }}
              aria-label={`ลบแท็ก #${tag.name}`}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              title="ลบป้ายแท็กนี้"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <span
          className={`text-xs font-mono tabular-nums whitespace-nowrap ${
            totalCount > 0 ? 'text-slate-600 font-semibold' : 'text-slate-400'
          }`}
          title={`มีฟุตเทจที่ติดแท็กนี้ทั้งหมด ${totalCount} คลิป`}
        >
          {totalCount} ฟุต
        </span>
      </div>

      {/* Inline Rename Duplicate Warning Tooltip */}
      {hasInlineConflict && inlineDuplicateConflict && (
        <div
          role="alert"
          className="absolute left-0 right-0 top-full mt-1 z-40 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 shadow-md flex items-start gap-1.5 text-[11px] font-semibold text-rose-800"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
          <span className="leading-snug">
            {inlineDuplicateConflict.message} (กด Esc เพื่อยกเลิก)
          </span>
        </div>
      )}
    </div>
  );
};
