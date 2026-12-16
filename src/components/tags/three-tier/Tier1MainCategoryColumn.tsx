import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  X,
  Edit2,
  Trash2,
  ChevronRight,
  Layers,
  MousePointerClick,
  Check,
  Search,
  GripVertical,
  CheckSquare,
  Square,
  CornerDownRight,
  ArrowDownToDot,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { BatchTagMoveDestination } from '../../../context/cms/cms.types';
import { CategoryGroup, CategoryTag } from '../../../types/tag.types';
import {
  COLOR_OPTIONS,
  getPastelColorConfig,
} from '../constants/tagPastelPalette';

interface Tier1MainCategoryColumnProps {
  activeGroup: CategoryGroup | null;
  mainCategoriesInActiveGroup: CategoryTag[];
  filteredMainCategoriesInActiveGroup: CategoryTag[];
  activeMainCat: CategoryTag | null;
  tags: CategoryTag[];
  categoryMatrix: CategoryMatrixStat[];
  tier1SearchQuery: string;
  setTier1SearchQuery: (val: string) => void;
  selectedTagIds: string[];
  draggingTagIds: string[];
  isBatchMovingTags: boolean;
  onToggleSelectTag: (
    tagId: string,
    visibleOrderIds: string[],
    shiftKey?: boolean
  ) => void;
  onToggleSelectAllVisible: (visibleIds: string[]) => void;
  onStartDragTag: (tagId: string) => string[];
  onEndDragTag: () => void;
  onExecuteBatchMove: (
    tagIdsToMove: string[],
    destination: BatchTagMoveDestination
  ) => void;
  // Inline Rename Props
  inlineEditingTagId?: string | null;
  inlineEditingName?: string;
  setInlineEditingName?: (val: string) => void;
  onStartInlineRename?: (tag: CategoryTag, e?: React.MouseEvent) => void;
  onCommitInlineRename?: (tagId: string) => void;
  onCancelInlineRename?: () => void;
  // Full Edit Form Props
  isEditingMainCat: boolean;
  setIsEditingMainCat: (val: boolean) => void;
  editingMainCatId: string | null;
  mainCatFormName: string;
  setMainCatFormName: (val: string) => void;
  mainCatFormColor: string;
  setMainCatFormColor: (val: string) => void;
  mainCatFormDesc: string;
  setMainCatFormDesc: (val: string) => void;
  onOpenAddMainCat: () => void;
  onOpenEditMainCat: (cat: CategoryTag, e: React.MouseEvent) => void;
  onSaveMainCat: (e: React.FormEvent) => void;
  onSelectMainCat: (catId: string) => void;
  onRequestDeleteTag: (tagId: string) => void;
  isExpandedGrid?: boolean;
  isCompactRail?: boolean;
  onToggleExpandColumn?: () => void;
}

export const Tier1MainCategoryColumn: React.FC<Tier1MainCategoryColumnProps> = ({
  activeGroup,
  mainCategoriesInActiveGroup,
  filteredMainCategoriesInActiveGroup,
  activeMainCat,
  tags,
  categoryMatrix,
  tier1SearchQuery,
  setTier1SearchQuery,
  selectedTagIds,
  draggingTagIds,
  isBatchMovingTags,
  onToggleSelectTag,
  onToggleSelectAllVisible,
  onStartDragTag,
  onEndDragTag,
  onExecuteBatchMove,
  inlineEditingTagId,
  inlineEditingName = '',
  setInlineEditingName,
  onStartInlineRename,
  onCommitInlineRename,
  onCancelInlineRename,
  isEditingMainCat,
  setIsEditingMainCat,
  editingMainCatId,
  mainCatFormName,
  setMainCatFormName,
  mainCatFormColor,
  setMainCatFormColor,
  mainCatFormDesc,
  setMainCatFormDesc,
  onOpenAddMainCat,
  onOpenEditMainCat,
  onSaveMainCat,
  onSelectMainCat,
  onRequestDeleteTag,
  isExpandedGrid = false,
  isCompactRail = false,
  onToggleExpandColumn,
}) => {
  const [dragOverCatId, setDragOverCatId] = useState<string | null>(null);

  const visibleOrderIds = useMemo(
    () => filteredMainCategoriesInActiveGroup.map((c) => c.id),
    [filteredMainCategoriesInActiveGroup]
  );

  const isAllVisibleSelected =
    visibleOrderIds.length > 0 &&
    visibleOrderIds.every((id) => selectedTagIds.includes(id));

  const selectedInVisibleCount = useMemo(
    () => visibleOrderIds.filter((id) => selectedTagIds.includes(id)).length,
    [visibleOrderIds, selectedTagIds]
  );

  const extractDraggedTagIds = (e: React.DragEvent): string[] => {
    try {
      const raw = e.dataTransfer.getData('application/x-cms-tag-ids');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore parse errors
    }
    return draggingTagIds;
  };

  const handleRowDragStart = (e: React.DragEvent, catId: string) => {
    if (inlineEditingTagId === catId) {
      e.preventDefault();
      return;
    }
    const batch = onStartDragTag(catId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-cms-tag-ids', JSON.stringify(batch));
    e.dataTransfer.setData('text/plain', batch.join(','));
  };

  const handleDragOverCat = (e: React.DragEvent, targetCatId: string) => {
    if (draggingTagIds.includes(targetCatId)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCatId !== targetCatId) {
      setDragOverCatId(targetCatId);
    }
  };

  const handleDragLeaveCat = (e: React.DragEvent, targetCatId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverCatId === targetCatId) {
      setDragOverCatId(null);
    }
  };

  const handleDropOnCat = (e: React.DragEvent, targetCatId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverCatId(null);
    const idsToMove = extractDraggedTagIds(e).filter((id) => id !== targetCatId);
    if (idsToMove.length > 0) {
      onExecuteBatchMove(idsToMove, {
        mode: 'MOVE_TO_PARENT_TAG',
        targetParentTagId: targetCatId,
      });
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-sky-50/35 overflow-hidden">
      {/* Column Header */}
      <div className="p-2.5 sm:p-3 border-b border-indigo-100/90 flex flex-wrap items-center justify-between bg-white shrink-0 gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-5 h-5 rounded-md bg-sky-100 text-sky-700 text-[11px] font-bold flex items-center justify-center shrink-0">
            2
          </span>
          <span className="text-xs font-bold text-slate-800 truncate">
            {isCompactRail ? (
              'แท็กหลัก'
            ) : (
              <>
                ป้ายแท็กหลักใน:{' '}
                <span className="text-sky-700">
                  {activeGroup?.name || 'มิตินี้'}
                </span>
              </>
            )}
          </span>
          <span className="text-[10px] font-mono bg-sky-50 text-sky-700 px-1.5 py-0.2 rounded-full shrink-0 tabular-nums">
            {mainCategoriesInActiveGroup.length}
          </span>
          {isExpandedGrid && (
            <span className="hidden lg:inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded-md shrink-0">
              โหมดตารางอ่านชื่อเต็ม — ดับเบิลคลิกชื่อเพื่อแก้ด่วน หรือติ๊กเลือกจัดการเป็นกลุ่ม
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeGroup && !isCompactRail && (
            <button
              type="button"
              onClick={onOpenAddMainCat}
              className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>เพิ่มแท็กหลัก</span>
            </button>
          )}

          {activeGroup && onToggleExpandColumn && (
            <button
              type="button"
              onClick={onToggleExpandColumn}
              className={`text-[11px] font-bold px-2.5 py-1 rounded-md border transition-colors flex items-center gap-1 cursor-pointer ${
                isExpandedGrid
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
              }`}
              title={
                isExpandedGrid
                  ? 'ย่อคอลัมน์นี้กลับเป็นขนาดปกติ'
                  : 'กางคอลัมน์ป้ายแท็กหลักเป็นตารางหลายคอลัมน์เพื่ออ่านชื่อเต็มและจัดการหลายรายการ'
              }
            >
              {isExpandedGrid ? (
                <>
                  <Minimize2 className="w-3 h-3" />
                  <span>ย่อกลับ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3 h-3" />
                  <span>{isCompactRail ? 'กาง' : 'ขยายเต็มพื้นที่'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Column 2 Search Filter & Multi-Select Toolbar */}
      {activeGroup && mainCategoriesInActiveGroup.length > 0 && (
        <div className="px-2.5 py-2 bg-white/90 border-b border-indigo-100/80 flex flex-wrap items-center gap-1.5 shrink-0">
          {!isCompactRail && (
            <button
              type="button"
              onClick={() => onToggleSelectAllVisible(visibleOrderIds)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors flex items-center gap-1 cursor-pointer shrink-0 ${
                isAllVisibleSelected
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : selectedInVisibleCount > 0
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white hover:bg-indigo-50/70 text-slate-600 border-indigo-100'
              }`}
              title="เลือกหรือยกเลิกการเลือกแท็กหลักทั้งหมดที่แสดงในคอลัมน์นี้ (รองรับกด Shift+คลิก เพื่อเลือกเป็นช่วง)"
            >
              {isAllVisibleSelected ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>
                {isAllVisibleSelected
                  ? `ยกเลิก (${visibleOrderIds.length})`
                  : `เลือกทั้งหมด (${visibleOrderIds.length})`}
              </span>
            </button>
          )}

          <div className="relative flex-1 min-w-[120px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tier1SearchQuery}
              onChange={(e) => setTier1SearchQuery(e.target.value)}
              placeholder={
                isCompactRail
                  ? 'กรองแท็กหลัก...'
                  : `ค้นหาแท็กใน ${activeGroup.name} (${mainCategoriesInActiveGroup.length})...`
              }
              className="w-full pl-7 pr-6 py-1 rounded-lg bg-white border border-indigo-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-sky-500"
            />
            {tier1SearchQuery && (
              <button
                type="button"
                onClick={() => setTier1SearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Main Cat Inline Form (Available in both Standard and Expanded Grid modes!) */}
      <AnimatePresence>
        {isEditingMainCat && !isCompactRail && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={onSaveMainCat}
            className="p-3 bg-sky-50/70 border-b border-sky-200/80 space-y-2.5 shrink-0 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-900">
                {editingMainCatId
                  ? 'แก้ไขป้ายแท็กหลัก & โทนสีพาสเทล'
                  : `เพิ่มป้ายแท็กหลักใต้ ${activeGroup?.name}`}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingMainCat(false)}
                className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                  ชื่อป้ายแท็กหลัก (เช่น ดาราฮาๆ, แกล้งสุดฮา, สัมภาษณ์ฮาๆ):
                </label>
                <input
                  type="text"
                  value={mainCatFormName}
                  onChange={(e) => setMainCatFormName(e.target.value)}
                  placeholder="ชื่อป้ายแท็กหลัก..."
                  autoFocus
                  className="w-full bg-white border border-sky-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-sky-400"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                  คำอธิบายแท็ก (ไม่บังคับ):
                </label>
                <input
                  type="text"
                  value={mainCatFormDesc}
                  onChange={(e) => setMainCatFormDesc(e.target.value)}
                  placeholder="รายละเอียดสั้นๆ..."
                  className="w-full bg-white border border-sky-200 rounded-md px-2.5 py-1.5 text-xs text-slate-800 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Pastel Color Swatch Picker */}
            <div>
              <label className="text-[10px] font-semibold text-slate-600 block mb-1">
                เลือกโทนสีพาสเทลประจำป้าย (Pastel Color Swatch):
              </label>
              <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/95 rounded-xl border border-sky-200">
                {COLOR_OPTIONS.map((c) => {
                  const isColorSelected = mainCatFormColor === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setMainCatFormColor(c.value)}
                      title={c.label}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                        isColorSelected
                          ? `${c.badgeBg} ring-2 ${c.ringColor} shadow-2xs`
                          : 'bg-sky-50/40 border-indigo-100 text-slate-600 hover:bg-white'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${c.swatchBg}`}
                      />
                      <span>{c.shortLabel.split(' ')[0]}</span>
                      {isColorSelected && <Check className="w-2.5 h-2.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="submit"
                disabled={!mainCatFormName.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors"
              >
                บันทึกแท็กหลัก
              </button>
              <button
                type="button"
                onClick={() => setIsEditingMainCat(false)}
                className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Categories List */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2 sm:p-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeGroup?.id || 'no-group'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={
              isExpandedGrid &&
              activeGroup &&
              filteredMainCategoriesInActiveGroup.length > 0
                ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 content-start'
                : 'h-full space-y-2'
            }
          >
            {!activeGroup ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-3">
                  <MousePointerClick className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-700 mb-1">
                  ยังไม่ได้เลือกมิติกลุ่มแท็ก
                </p>
                <p className="text-[11px] text-slate-500 max-w-[210px] leading-relaxed">
                  กรุณาเลือกมิติในคอลัมน์ที่ 1 เพื่อดูหรือจัดการป้ายแท็กหลัก
                </p>
              </div>
            ) : mainCategoriesInActiveGroup.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center">
                <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center mb-3">
                  <Layers className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-700 mb-1">
                  ยังไม่มีแท็กหลักในมิติ &quot;{activeGroup.name}&quot;
                </p>
                <p className="text-[11px] text-slate-500 max-w-[220px] leading-relaxed mb-3.5">
                  สร้างป้ายแท็กหลักเพื่อใช้จัดกลุ่มเนื้อหาและเชื่อมโยงไปยังป้ายแท็กย่อย / คุณลักษณะ
                </p>
                {!isEditingMainCat && (
                  <button
                    type="button"
                    onClick={onOpenAddMainCat}
                    className="text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มป้ายแท็กหลักรายการแรก</span>
                  </button>
                )}
              </div>
            ) : filteredMainCategoriesInActiveGroup.length === 0 ? (
              <div className="p-6 text-center space-y-2 col-span-full">
                <p className="text-xs font-bold text-slate-700">
                  ไม่พบแท็กหลักที่ตรงกับ &ldquo;{tier1SearchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setTier1SearchQuery('')}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-indigo-50 text-slate-600 border border-indigo-200 cursor-pointer"
                >
                  ล้างคำค้นหา
                </button>
              </div>
            ) : (
              filteredMainCategoriesInActiveGroup.map((cat) => {
                const isSelected = activeMainCat?.id === cat.id;
                const isChecked = selectedTagIds.includes(cat.id);
                const isBeingDragged = draggingTagIds.includes(cat.id);
                const isDragOver =
                  dragOverCatId === cat.id && !draggingTagIds.includes(cat.id);
                const isInlineEditing = inlineEditingTagId === cat.id;

                const subCount = tags.filter(
                  (t) => t.tier === 2 && t.parentId === cat.id
                ).length;
                const stat = categoryMatrix.find((m) => m.tag.id === cat.id);
                const usableCount = stat?.usableCount || 0;
                const totalCount = stat?.totalCount || 0;
                const epCount = stat?.producibleEpisodesCount || 0;
                const colorCfg = getPastelColorConfig(cat.color);

                const canNestSelectedHere =
                  selectedTagIds.length > 0 && !selectedTagIds.includes(cat.id);

                // SLIM DROP RAIL MODE (Only when Column 3 is expanded)
                if (isCompactRail) {
                  return (
                    <div
                      key={cat.id}
                      draggable={!isInlineEditing}
                      onDragStart={(e) => handleRowDragStart(e, cat.id)}
                      onDragEnd={onEndDragTag}
                      onDragOver={(e) => handleDragOverCat(e, cat.id)}
                      onDragLeave={(e) => handleDragLeaveCat(e, cat.id)}
                      onDrop={(e) => handleDropOnCat(e, cat.id)}
                      onClick={() => onSelectMainCat(cat.id)}
                      className={`group p-2 rounded-xl border transition-all cursor-pointer flex flex-col gap-1 ${
                        isDragOver
                          ? 'bg-emerald-50 text-emerald-800 border-2 border-emerald-500 ring-2 ring-emerald-200 shadow-sm'
                          : isSelected
                          ? 'bg-sky-50 text-sky-900 border-sky-300 font-semibold'
                          : 'bg-white hover:bg-sky-50/40 border-indigo-100/80 text-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 mt-1 ${colorCfg.swatchBg}`}
                        />
                        <span className="text-xs font-bold leading-snug line-clamp-2 break-words flex-1">
                          #{cat.name}
                        </span>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded shrink-0 tabular-nums">
                          {totalCount}
                        </span>
                      </div>
                    </div>
                  );
                }

                // UNIFIED TWO-DECK READABLE CARD (Works seamlessly in both Expanded Grid and Standard Column!)
                return (
                  <div
                    key={cat.id}
                    draggable={!isInlineEditing}
                    onDragStart={(e) => handleRowDragStart(e, cat.id)}
                    onDragEnd={onEndDragTag}
                    onDragOver={(e) => handleDragOverCat(e, cat.id)}
                    onDragLeave={(e) => handleDragLeaveCat(e, cat.id)}
                    onDrop={(e) => handleDropOnCat(e, cat.id)}
                    onClick={() => {
                      if (!isInlineEditing) {
                        onSelectMainCat(cat.id);
                      }
                    }}
                    className={`group p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isDragOver
                        ? 'bg-emerald-50 text-emerald-800 border-2 border-emerald-500 ring-2 ring-emerald-200 shadow-sm scale-[1.01]'
                        : isBeingDragged
                        ? 'opacity-50 bg-sky-50 border-dashed border-sky-400'
                        : isChecked
                        ? 'bg-indigo-50 text-indigo-900 border-indigo-400 ring-1 ring-indigo-200 shadow-2xs'
                        : isSelected
                        ? 'bg-sky-50 text-sky-900 border-sky-300 shadow-2xs ring-1 ring-sky-200'
                        : 'bg-white hover:bg-sky-50/40 border-indigo-100/80 text-slate-800'
                    }`}
                  >
                    {/* DECK 1: Drag Handle + Checkbox + Pastel Dot + Full 2-Line Tag Name (or Inline Rename Input) */}
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                        <span
                          className="text-slate-300 group-hover:text-slate-500 cursor-grab active:cursor-grabbing"
                          title="คลิกค้างเพื่อลากไปวางที่มิติอื่น (คอลัมน์ 1) หรือวางทับแท็กหลักอื่นเพื่อแปลงเป็นแท็กย่อย"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelectTag(
                              cat.id,
                              visibleOrderIds,
                              e.shiftKey
                            );
                          }}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-colors cursor-pointer ${
                            isChecked
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white border border-slate-300 hover:border-indigo-500 text-transparent'
                          }`}
                          title="ติ๊กเลือกเพื่อแก้ไข/ย้าย/ลบหลายรายการพร้อมกัน (กด Shift+คลิก เพื่อเลือกเป็นช่วง)"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </button>

                        <span
                          className={`w-3 h-3 rounded-full shrink-0 border border-black/10 ${colorCfg.swatchBg}`}
                          title={`โทนสี: ${colorCfg.shortLabel}`}
                        />
                      </div>

                      {/* Tag Name or Inline Input */}
                      <div className="min-w-0 flex-1">
                        {isInlineEditing &&
                        setInlineEditingName &&
                        onCommitInlineRename &&
                        onCancelInlineRename ? (
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={inlineEditingName}
                              onChange={(e) =>
                                setInlineEditingName(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onCommitInlineRename(cat.id);
                                } else if (e.key === 'Escape') {
                                  e.preventDefault();
                                  onCancelInlineRename();
                                }
                              }}
                              autoFocus
                              className="w-full bg-white border border-indigo-400 rounded-md px-2 py-0.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                            />
                            <button
                              type="button"
                              onClick={() => onCommitInlineRename(cat.id)}
                              className="p-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer shrink-0"
                              title="บันทึกชื่อใหม่ (Enter)"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={onCancelInlineRename}
                              className="p-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 cursor-pointer shrink-0"
                              title="ยกเลิก (Esc)"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div
                            onDoubleClick={(e) => {
                              if (onStartInlineRename) {
                                onStartInlineRename(cat, e);
                              }
                            }}
                            title={`#${cat.name} (ดับเบิลคลิกเพื่อแก้ไขชื่อด่วน)`}
                            className="text-[13px] font-extrabold leading-snug text-slate-800 line-clamp-2 break-words"
                          >
                            #{cat.name}
                          </div>
                        )}

                        {cat.description && !isExpandedGrid && (
                          <p
                            className={`text-[10px] mt-0.5 line-clamp-1 ${
                              isSelected ? 'text-sky-700' : 'text-slate-400'
                            }`}
                          >
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* DECK 2: Statistics + Direct Action Buttons (Rename, Edit Color/Details, Nest, Delete) */}
                    <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-indigo-50">
                      {/* Left: Unboxed / Clean Tabular Metrics */}
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums text-slate-500">
                        <span
                          className={
                            totalCount > 0
                              ? 'font-bold text-indigo-700'
                              : 'text-slate-400'
                          }
                        >
                          {totalCount} คลิป
                        </span>
                        {!isExpandedGrid && totalCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>พร้อม {usableCount}</span>
                          </>
                        )}
                        {subCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-700 font-semibold">
                              {subCount} ย่อย
                            </span>
                          </>
                        )}
                        {epCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-bold">
                              {epCount} EP
                            </span>
                          </>
                        )}
                      </div>

                      {/* Right: Direct Card Actions (Always visible & accessible!) */}
                      <div className="flex items-center gap-1 shrink-0">
                        {canNestSelectedHere && (
                          <button
                            type="button"
                            disabled={isBatchMovingTags}
                            onClick={(e) => {
                              e.stopPropagation();
                              onExecuteBatchMove(selectedTagIds, {
                                mode: 'MOVE_TO_PARENT_TAG',
                                targetParentTagId: cat.id,
                              });
                            }}
                            className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 transition-colors flex items-center gap-0.5 cursor-pointer"
                            title={`แปลง/ย้าย ${selectedTagIds.length} แท็กที่เลือกให้มาเป็นแท็กย่อย (Tier 2) ใต้ #${cat.name}`}
                          >
                            <CornerDownRight className="w-2.5 h-2.5" />
                            <span>ใส่ย่อย</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => onOpenEditMainCat(cat, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="แก้ไขชื่อ โทนสีพาสเทล และรายละเอียดแท็ก (หรือดับเบิลคลิกที่ชื่อเพื่อแก้ชื่อด่วน)"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestDeleteTag(cat.id);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="ลบแท็กนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        {!isExpandedGrid && (
                          <ChevronRight
                            className={`w-3.5 h-3.5 transition-transform ${
                              isSelected
                                ? 'text-sky-600 translate-x-0.5'
                                : 'text-slate-300'
                            }`}
                          />
                        )}
                      </div>
                    </div>

                    {isDragOver && (
                      <div className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center gap-1">
                        <ArrowDownToDot className="w-3 h-3" />
                        <span className="truncate">
                          ปล่อยเพื่อแปลงเป็นแท็กย่อยใต้ &ldquo;#{cat.name}&rdquo;
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
