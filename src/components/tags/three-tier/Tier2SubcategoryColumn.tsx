import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  X,
  Edit2,
  Trash2,
  Tags,
  MousePointerClick,
  Search,
  GripVertical,
  Check,
  CheckSquare,
  Square,
  ArrowDownToDot,
  CornerDownRight,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { BatchTagMoveDestination } from '../../../context/cms/cms.types';
import { CategoryTag, EntitySubtype } from '../../../types/tag.types';
import { getEntityIconNode } from '../../ui/TagPill';

interface Tier2SubcategoryColumnProps {
  activeMainCat: CategoryTag | null;
  subcategoriesInActiveCat: CategoryTag[];
  filteredSubcategoriesInActiveCat: CategoryTag[];
  categoryMatrix: CategoryMatrixStat[];
  tier2SearchQuery: string;
  setTier2SearchQuery: (val: string) => void;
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
  isEditingSubCat: boolean;
  setIsEditingSubCat: (val: boolean) => void;
  editingSubCatId: string | null;
  subCatFormName: string;
  setSubCatFormName: (val: string) => void;
  subCatFormType: EntitySubtype;
  setSubCatFormType: (val: EntitySubtype) => void;
  subCatFormDesc: string;
  setSubCatFormDesc: (val: string) => void;
  onOpenAddSubCat: () => void;
  onOpenEditSubCat: (sub: CategoryTag, e: React.MouseEvent) => void;
  onSaveSubCat: (e: React.FormEvent) => void;
  onRequestDeleteTag: (tagId: string) => void;
  isExpandedGrid?: boolean;
  isCompactRail?: boolean;
  onToggleExpandColumn?: () => void;
}

export const Tier2SubcategoryColumn: React.FC<Tier2SubcategoryColumnProps> = ({
  activeMainCat,
  subcategoriesInActiveCat,
  filteredSubcategoriesInActiveCat,
  categoryMatrix,
  tier2SearchQuery,
  setTier2SearchQuery,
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
  isEditingSubCat,
  setIsEditingSubCat,
  editingSubCatId,
  subCatFormName,
  setSubCatFormName,
  subCatFormType,
  setSubCatFormType,
  subCatFormDesc,
  setSubCatFormDesc,
  onOpenAddSubCat,
  onOpenEditSubCat,
  onSaveSubCat,
  onRequestDeleteTag,
  isExpandedGrid = false,
  isCompactRail = false,
  onToggleExpandColumn,
}) => {
  const [isDragOverColumn, setIsDragOverColumn] = useState(false);

  const visibleOrderIds = useMemo(
    () => filteredSubcategoriesInActiveCat.map((s) => s.id),
    [filteredSubcategoriesInActiveCat]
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

  const handleRowDragStart = (e: React.DragEvent, subId: string) => {
    if (inlineEditingTagId === subId) {
      e.preventDefault();
      return;
    }
    const batch = onStartDragTag(subId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-cms-tag-ids', JSON.stringify(batch));
    e.dataTransfer.setData('text/plain', batch.join(','));
  };

  const handleColumnDragOver = (e: React.DragEvent) => {
    if (!activeMainCat || draggingTagIds.includes(activeMainCat.id)) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOverColumn) {
      setIsDragOverColumn(true);
    }
  };

  const handleColumnDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverColumn(false);
  };

  const handleColumnDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverColumn(false);
    if (!activeMainCat) return;
    const idsToMove = extractDraggedTagIds(e).filter(
      (id) => id !== activeMainCat.id
    );
    if (idsToMove.length > 0) {
      onExecuteBatchMove(idsToMove, {
        mode: 'MOVE_TO_PARENT_TAG',
        targetParentTagId: activeMainCat.id,
      });
    }
  };

  const canNestSelectedInActiveMain =
    Boolean(activeMainCat) &&
    selectedTagIds.length > 0 &&
    !selectedTagIds.includes(activeMainCat!.id) &&
    !selectedTagIds.every((id) =>
      subcategoriesInActiveCat.some((s) => s.id === id)
    );

  return (
    <div
      onDragOver={handleColumnDragOver}
      onDragLeave={handleColumnDragLeave}
      onDrop={handleColumnDrop}
      className={`flex flex-col h-full min-h-0 overflow-hidden transition-colors ${
        isDragOverColumn ? 'bg-emerald-50/70' : 'bg-sky-50/35'
      }`}
    >
      {/* Column Header */}
      <div className="p-2.5 sm:p-3 border-b border-indigo-100/90 flex flex-wrap items-center justify-between bg-white shrink-0 gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-5 h-5 rounded-md bg-pink-100 text-pink-700 text-[11px] font-bold flex items-center justify-center shrink-0">
            3
          </span>
          <span className="text-xs font-bold text-slate-800 truncate">
            {isCompactRail ? (
              <span className="text-pink-700">
                ย่อยใต้ #{activeMainCat?.name || '-'}
              </span>
            ) : (
              <>
                ป้ายแท็กย่อยใต้:{' '}
                <span className="text-pink-700">
                  #{activeMainCat?.name || 'แท็กนี้'}
                </span>
              </>
            )}
          </span>
          <span className="text-[10px] font-mono bg-pink-50 text-pink-700 px-1.5 py-0.2 rounded-full shrink-0 tabular-nums">
            {subcategoriesInActiveCat.length}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canNestSelectedInActiveMain && activeMainCat && (
            <button
              type="button"
              disabled={isBatchMovingTags}
              onClick={() =>
                onExecuteBatchMove(selectedTagIds, {
                  mode: 'MOVE_TO_PARENT_TAG',
                  targetParentTagId: activeMainCat.id,
                })
              }
              className="text-[10px] font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 px-2 py-1 rounded-md transition-colors flex items-center gap-0.5 cursor-pointer"
              title={`ย้าย ${selectedTagIds.length} แท็กที่เลือกมาเป็นแท็กย่อยใต้ #${activeMainCat.name}`}
            >
              <CornerDownRight className="w-3 h-3" />
              <span>
                {isCompactRail
                  ? `ใส่ย่อย (${selectedTagIds.length})`
                  : `ย้ายมาเป็นย่อย (${selectedTagIds.length})`}
              </span>
            </button>
          )}

          {activeMainCat && (
            <button
              type="button"
              onClick={onOpenAddSubCat}
              className="text-[11px] font-semibold text-pink-700 hover:text-pink-900 bg-pink-50 hover:bg-pink-100 border border-pink-200 px-2 py-1 rounded-md transition-colors flex items-center gap-0.5 shrink-0 cursor-pointer"
              title="เพิ่มป้ายแท็กย่อยใหม่"
            >
              <Plus className="w-3 h-3" />
              <span>{isCompactRail ? 'เพิ่ม' : 'เพิ่มแท็กย่อย'}</span>
            </button>
          )}

          {activeMainCat && onToggleExpandColumn && (
            <button
              type="button"
              onClick={onToggleExpandColumn}
              className={`text-[11px] font-bold px-2 py-1 rounded-md border transition-colors flex items-center gap-1 cursor-pointer ${
                isExpandedGrid
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
              }`}
              title={
                isExpandedGrid
                  ? 'ย่อคอลัมน์นี้กลับเป็นขนาดปกติ'
                  : 'กางคอลัมน์ป้ายแท็กย่อยเป็นตารางหลายคอลัมน์'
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
                  <span>{isCompactRail ? 'กาง' : 'ขยาย'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Column 3 Search Filter & Multi-Select Toolbar */}
      {activeMainCat && subcategoriesInActiveCat.length > 0 && (
        <div className="px-2.5 py-2 bg-white/90 border-b border-indigo-100/80 flex flex-wrap items-center gap-1.5 shrink-0">
          {!isCompactRail && (
            <button
              type="button"
              onClick={() => onToggleSelectAllVisible(visibleOrderIds)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors flex items-center gap-1 cursor-pointer shrink-0 ${
                isAllVisibleSelected
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : selectedInVisibleCount > 0
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : 'bg-white hover:bg-indigo-50/70 text-slate-600 border-indigo-100'
              }`}
              title="เลือกหรือยกเลิกการเลือกแท็กย่อยทั้งหมดในรายการนี้"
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

          <div className="relative flex-1 min-w-[110px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={tier2SearchQuery}
              onChange={(e) => setTier2SearchQuery(e.target.value)}
              placeholder={
                isCompactRail
                  ? 'กรองแท็กย่อย...'
                  : `กรองแท็กย่อยใต้ #${activeMainCat.name}...`
              }
              className="w-full pl-7 pr-6 py-1 rounded-lg bg-white border border-indigo-200/80 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-pink-400"
            />
            {tier2SearchQuery && (
              <button
                type="button"
                onClick={() => setTier2SearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Drop Zone Indicator Banner when dragging over Column 3 */}
      {isDragOverColumn && activeMainCat && (
        <div className="mx-2 mt-2 px-2.5 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-xs shrink-0">
          <ArrowDownToDot className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            ปล่อยที่นี่เพื่อย้ายเป็นย่อยใต้ &ldquo;#{activeMainCat.name}&rdquo;
          </span>
        </div>
      )}

      {/* Add / Edit Sub Cat Inline Form (Available in all modes!) */}
      <AnimatePresence>
        {isEditingSubCat && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={onSaveSubCat}
            className="p-3 bg-pink-50/50 border-b border-pink-200/80 space-y-2.5 shrink-0 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-pink-900">
                {editingSubCatId
                  ? 'แก้ไขป้ายแท็กย่อย & ประเภท'
                  : `เพิ่มป้ายแท็กย่อยใต้ #${activeMainCat?.name}`}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingSubCat(false)}
                className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                ชื่อบุคคล / คุณลักษณะ (เช่น พี่แจ๊ส, เอก HRK, คอร์กี้, หมูกระทะ):
              </label>
              <input
                type="text"
                value={subCatFormName}
                onChange={(e) => setSubCatFormName(e.target.value)}
                placeholder="ชื่อบุคคลหรือคุณลักษณะ..."
                autoFocus
                className="w-full bg-white border border-pink-200 rounded-md px-2.5 py-1 text-xs text-slate-800 focus:outline-hidden focus:ring-1 focus:ring-pink-400"
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                ประเภทข้อมูล (Entity Type):
              </label>
              <select
                value={subCatFormType}
                onChange={(e) =>
                  setSubCatFormType(e.target.value as EntitySubtype)
                }
                className="w-full bg-white border border-pink-200 rounded-md px-2 py-1 text-xs text-slate-800 focus:outline-hidden"
              >
                <option value="PERSON">บุคคล / สตรีมเมอร์ / ดารา</option>
                <option value="ANIMAL">สัตว์</option>
                <option value="TOPIC">หัวข้อ / เกม / คอนเซ็ปต์</option>
                <option value="ACTION">กิริยา / มุก / ท่าทาง</option>
                <option value="GENERAL">ทั่วไป</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-600 block mb-0.5">
                คำอธิบาย (ไม่บังคับ):
              </label>
              <input
                type="text"
                value={subCatFormDesc}
                onChange={(e) => setSubCatFormDesc(e.target.value)}
                placeholder="สไตล์มุกหรือจุดเด่น..."
                className="w-full bg-white border border-pink-200 rounded-md px-2.5 py-1 text-xs text-slate-800 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button
                type="submit"
                disabled={!subCatFormName.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer transition-colors"
              >
                บันทึกแท็กย่อย
              </button>
              <button
                type="button"
                onClick={() => setIsEditingSubCat(false)}
                className="text-xs text-slate-500 hover:text-slate-700 px-2 py-1 cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Subcategories List */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-2 sm:p-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeMainCat?.id || 'no-main-cat'}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={
              isExpandedGrid &&
              activeMainCat &&
              filteredSubcategoriesInActiveCat.length > 0
                ? 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5 content-start'
                : 'h-full space-y-2'
            }
          >
            {!activeMainCat ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center mb-2">
                  <MousePointerClick className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-slate-700 mb-1">
                  ยังไม่ได้เลือกป้ายแท็กหลัก
                </p>
                <p className="text-[11px] text-slate-500 max-w-[200px] leading-relaxed">
                  คลิกป้ายแท็กหลักเพื่อดูหรือลากแท็กอื่นมาวางเป็นแท็กย่อยที่นี่
                </p>
              </div>
            ) : subcategoriesInActiveCat.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-4 text-center">
                <div className="w-10 h-10 rounded-2xl bg-pink-50 border border-pink-200 text-pink-600 flex items-center justify-center mb-2">
                  <Tags className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-slate-700 mb-1">
                  ยังไม่มีแท็กย่อยใต้ &quot;#{activeMainCat.name}&quot;
                </p>
                <p className="text-[11px] text-slate-500 max-w-[210px] leading-relaxed mb-3">
                  ลากแท็กหลักมาวางในช่องนี้เพื่อแปลงเป็นแท็กย่อยใต้ #{activeMainCat.name} ได้ทันที
                </p>
                {!isEditingSubCat && (
                  <button
                    type="button"
                    onClick={onOpenAddSubCat}
                    className="text-xs font-semibold text-pink-700 bg-pink-50 hover:bg-pink-100 border border-pink-200 px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>เพิ่มป้ายแท็กย่อยรายการแรก</span>
                  </button>
                )}
              </div>
            ) : filteredSubcategoriesInActiveCat.length === 0 ? (
              <div className="p-6 text-center space-y-2 col-span-full">
                <p className="text-xs font-bold text-slate-700">
                  ไม่พบแท็กย่อยที่ตรงกับ &ldquo;{tier2SearchQuery}&rdquo;
                </p>
                <button
                  type="button"
                  onClick={() => setTier2SearchQuery('')}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-white hover:bg-indigo-50 text-slate-600 border border-indigo-200 cursor-pointer"
                >
                  ล้างคำค้นหา
                </button>
              </div>
            ) : (
              filteredSubcategoriesInActiveCat.map((sub) => {
                const isChecked = selectedTagIds.includes(sub.id);
                const isBeingDragged = draggingTagIds.includes(sub.id);
                const isInlineEditing = inlineEditingTagId === sub.id;
                const subStat = categoryMatrix.find((m) => m.tag.id === sub.id);
                const subTotal = subStat?.totalCount || 0;
                const subUsable = subStat?.usableCount || 0;
                const canSoloEp = subUsable >= 5;

                // UNIFIED TWO-DECK READABLE CARD (Displays full 2-line name & edit/delete controls in all modes!)
                return (
                  <div
                    key={sub.id}
                    draggable={!isInlineEditing}
                    onDragStart={(e) => handleRowDragStart(e, sub.id)}
                    onDragEnd={onEndDragTag}
                    onClick={(e) => {
                      if (!isInlineEditing) {
                        onToggleSelectTag(sub.id, visibleOrderIds, e.shiftKey);
                      }
                    }}
                    className={`group p-2.5 sm:p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                      isBeingDragged
                        ? 'opacity-50 bg-indigo-50 border-dashed border-indigo-400'
                        : isChecked
                        ? 'bg-indigo-50 text-indigo-900 border-indigo-400 ring-1 ring-indigo-200 shadow-2xs'
                        : 'border-indigo-100/80 bg-white hover:bg-sky-50/40 text-slate-800'
                    }`}
                  >
                    {/* DECK 1: Drag + Checkbox + Entity Icon + Full 2-Line Tag Name (or Inline Rename Input) */}
                    <div className="flex items-start gap-2 min-w-0">
                      <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                        <span
                          className="text-slate-300 group-hover:text-slate-500 cursor-grab active:cursor-grabbing"
                          title="คลิกค้างเพื่อลากไปวางที่มิติในคอลัมน์ 1 (เพื่อเลื่อนขั้นเป็นแท็กหลัก) หรือวางที่แท็กหลักอื่น"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSelectTag(
                              sub.id,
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

                        <span className="text-xs shrink-0">
                          {getEntityIconNode(sub)}
                        </span>
                      </div>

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
                                  onCommitInlineRename(sub.id);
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
                              onClick={() => onCommitInlineRename(sub.id)}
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
                                onStartInlineRename(sub, e);
                              }
                            }}
                            title={`#${sub.name} (ดับเบิลคลิกเพื่อแก้ไขชื่อด่วน)`}
                            className="text-[13px] font-extrabold leading-snug text-slate-800 line-clamp-2 break-words"
                          >
                            #{sub.name}
                          </div>
                        )}

                        {sub.description && !isCompactRail && (
                          <p className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
                            {sub.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* DECK 2: Statistics + Direct Action Buttons (Rename, Edit Type/Details, Delete) */}
                    <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-indigo-50">
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-mono tabular-nums text-slate-500">
                        <span
                          className={
                            subTotal > 0
                              ? 'font-bold text-indigo-700'
                              : 'text-slate-400'
                          }
                        >
                          {subTotal} คลิป
                        </span>
                        {!isCompactRail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>พร้อม {subUsable}/5</span>
                          </>
                        )}
                        {canSoloEp && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-bold">
                              Solo EP พร้อม!
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => onOpenEditSubCat(sub, e)}
                          className="p-1 rounded-md text-slate-400 hover:text-indigo-700 hover:bg-indigo-50 transition-colors cursor-pointer"
                          title="แก้ไขชื่อ ประเภท และรายละเอียดแท็กย่อย (หรือดับเบิลคลิกที่ชื่อเพื่อแก้ชื่อด่วน)"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestDeleteTag(sub.id);
                          }}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="ลบแท็กย่อยนี้"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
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
