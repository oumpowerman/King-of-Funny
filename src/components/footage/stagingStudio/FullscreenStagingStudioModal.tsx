import React, { useEffect, useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  CheckCircle2,
  Layers,
  Minimize2,
  RotateCcw,
  X,
  ArrowRight,
  FolderCheck,
  FileSpreadsheet,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { isStagingTagId, normalizeFootageTags } from '../../../services/seedData';
import { CleanPrefixedTitlesButton } from '../CleanPrefixedTitlesButton';
import {
  CategoryGroupOverviewItem,
  MainCategoryOverviewItem,
  QuickSortUndoRecord,
} from '../vault/vault.types';
import { StagingStudioCategoryMatrix } from './StagingStudioCategoryMatrix';
import { StagingStudioFootageList } from './StagingStudioFootageList';

interface FullscreenStagingStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  categoryGroupsOverview?: CategoryGroupOverviewItem[];
  mainCategoriesOverview?: MainCategoryOverviewItem[];
  lastUndoRecord: QuickSortUndoRecord | null;
  onQuickAssignCategory: (footageIds: string[], targetTagId: string) => void;
  onUndoLastQuickSort: () => void;
  onDismissUndoRecord: () => void;
  onStartDragFootage: (footageId: string) => string[];
  onEndDragFootage: () => void;
  onSelectWithRange: (footageId: string, shiftKey?: boolean) => void;
}

export const FullscreenStagingStudioModal: React.FC<FullscreenStagingStudioModalProps> = ({
  isOpen,
  onClose,
  lastUndoRecord,
  onQuickAssignCategory,
  onUndoLastQuickSort,
  onDismissUndoRecord,
  onStartDragFootage,
  onEndDragFootage,
  onSelectWithRange,
}) => {
  const {
    untaggedFootages,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    tags,
    tagMap,
    batchUpdateFootageTags,
    setIsSheetTagImportModalOpen,
  } = useCMS();

  const [activeFootageId, setActiveFootageId] = useState<string | null>(null);
  const [stagedTagIds, setStagedTagIds] = useState<string[]>([]);
  const [isAutoAdvanceEnabled, setIsAutoAdvanceEnabled] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Sync activeFootageId with untagged list
  useEffect(() => {
    if (!isOpen) return;

    if (untaggedFootages.length > 0) {
      if (!activeFootageId || !untaggedFootages.some((f) => f.id === activeFootageId)) {
        setActiveFootageId(untaggedFootages[0].id);
      }
    } else {
      setActiveFootageId(null);
    }
  }, [isOpen, untaggedFootages, activeFootageId]);

  // Active footage and index calculation
  const activeFootage = useMemo(() => {
    if (!activeFootageId) return untaggedFootages[0] || null;
    return untaggedFootages.find((f) => f.id === activeFootageId) || untaggedFootages[0] || null;
  }, [activeFootageId, untaggedFootages]);

  const activeFootageIndex = useMemo(() => {
    if (!activeFootage) return 0;
    const idx = untaggedFootages.findIndex((f) => f.id === activeFootage.id);
    return idx >= 0 ? idx : 0;
  }, [activeFootage, untaggedFootages]);

  // Initialize staged tags when active footage changes
  useEffect(() => {
    if (activeFootage) {
      const initialTags = activeFootage.tags.filter((t) => !isStagingTagId(t));
      setStagedTagIds(initialTags);
    } else {
      setStagedTagIds([]);
    }
  }, [activeFootage?.id]);

  const handleToggleTag = (tagId: string) => {
    if (isStagingTagId(tagId)) return;
    setStagedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleClearStagedTags = () => {
    setStagedTagIds([]);
  };

  const handleSaveAndAdvance = () => {
    if (stagedTagIds.length === 0) return;

    const targetIds =
      selectedFootageIdsForBatch.length > 0
        ? [...selectedFootageIdsForBatch]
        : activeFootage
        ? [activeFootage.id]
        : [];

    if (targetIds.length === 0) return;

    // In 3-tier independent faceted taxonomy, tags are saved directly and normalized
    const finalTags = normalizeFootageTags(stagedTagIds);

    // Calculate next footage before state update
    if (isAutoAdvanceEnabled) {
      const remaining = untaggedFootages.filter((f) => !targetIds.includes(f.id));
      if (remaining.length > 0) {
        const nextIndex = Math.min(activeFootageIndex, remaining.length - 1);
        setActiveFootageId(remaining[nextIndex].id);
      } else {
        setActiveFootageId(null);
      }
    }

    // Save multiple tags to footage
    batchUpdateFootageTags(targetIds, finalTags, 'REPLACE');

    // Deselect from batch if applied to batch
    if (selectedFootageIdsForBatch.length > 0) {
      setSelectedFootageIdsForBatch([]);
    }

    // Friendly auto-dismiss toast
    const firstTagName = tags.find((t) => t.id === stagedTagIds[0])?.name || '';
    const moreCount = stagedTagIds.length - 1;
    const tagDisplay = moreCount > 0 ? `#${firstTagName} +${moreCount} แท็ก` : `#${firstTagName}`;
    setToastMessage(`บันทึก ${targetIds.length} คลิป ➔ ${tagDisplay} เรียบร้อยแล้ว`);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  const handleSkipNext = () => {
    if (untaggedFootages.length <= 1) return;
    const nextIdx = (activeFootageIndex + 1) % untaggedFootages.length;
    setActiveFootageId(untaggedFootages[nextIdx].id);
  };

  const handleSkipPrev = () => {
    if (untaggedFootages.length <= 1) return;
    const prevIdx = (activeFootageIndex - 1 + untaggedFootages.length) % untaggedFootages.length;
    setActiveFootageId(untaggedFootages[prevIdx].id);
  };

  // Keyboard shortcut: Esc to close, Enter/Ctrl+Enter to save & advance
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }

      if (e.key === 'Enter') {
        const target = e.target as HTMLElement | null;
        const isInput =
          target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

        // Allow Enter if not typing in text input, or if Ctrl+Enter is used anywhere
        if ((!isInput || e.ctrlKey || e.metaKey) && stagedTagIds.length > 0) {
          e.preventDefault();
          handleSaveAndAdvance();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, stagedTagIds, handleSaveAndAdvance]);

  if (!isOpen || typeof document === 'undefined') return null;

  const stagingCount = untaggedFootages.length;

  return createPortal(
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 bg-indigo-950/25 backdrop-blur-xs flex flex-col overflow-hidden"
        >
          <motion.div
            initial={{ scale: 0.99, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.99, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="w-full h-dvh flex flex-col overflow-hidden bg-[linear-gradient(155deg,#F4F9FF_0%,#F7F5FF_48%,#FDF5FA_100%)]"
          >
            {/* Header - iOS Pastel Frosted Glass (Canonical Staging Count Displayed Once Here) */}
            <header className="px-4 py-2.5 ios-glass-shell border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 text-indigo-600 border border-white/90 flex items-center justify-center shrink-0 shadow-2xs">
                  <Layers className="w-4 h-4" />
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    สตูดิโอคัดแยกแท็กฟุตเทจ
                  </h2>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs font-mono font-bold text-indigo-700 tabular-nums whitespace-nowrap shrink-0">
                    รอจัดระเบียบ {stagingCount.toLocaleString('th-TH')} คลิป
                  </span>
                </div>
              </div>

              {/* Middle Action Feedback / Toast Message */}
              {toastMessage && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50/95 border border-emerald-200/90 text-emerald-900 text-xs font-bold shadow-2xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{toastMessage}</span>
                </motion.div>
              )}

              {/* Right Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <CleanPrefixedTitlesButton compact />

                {lastUndoRecord && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-emerald-50/90 border border-emerald-200 text-emerald-900 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="font-mono tabular-nums">
                      ย้าย {lastUndoRecord.movedCount} คลิป ➔{' '}
                      <strong className="text-emerald-950 font-sans">
                        #{lastUndoRecord.targetTagName}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={onUndoLastQuickSort}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>เลิกทำ</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDismissUndoRecord}
                      aria-label="ปิดการแจ้งเตือนเลิกทำ"
                      title="ปิด"
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsSheetTagImportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/85 hover:bg-indigo-50/80 text-slate-700 border border-indigo-100/90 transition-colors cursor-pointer shadow-2xs"
                  title="จับคู่แท็กและจัดอันดับ EP ย้อนหลังจาก Google Sheets"
                  aria-label="จับคู่แท็กจาก Google Sheets"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="hidden sm:inline">จับคู่จาก Sheet</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/85 hover:bg-pink-50/80 text-slate-700 border border-indigo-100/90 transition-colors cursor-pointer shadow-2xs"
                  title="ย่อกลับ (Esc)"
                  aria-label="ปิดสตูดิโอ (Esc)"
                >
                  <Minimize2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>ย่อกลับ</span>
                </button>
              </div>
            </header>

            {/* Body Content */}
            {stagingCount === 0 ? (
              /* All-Clear View in Pastel Frosted Glass */
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <div className="max-w-md p-8 rounded-3xl ios-glass-card border border-white/90 space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600">
                    <FolderCheck className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xl font-extrabold text-slate-900">
                      พื้นที่พักว่างเรียบร้อยแล้ว
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      จัดระเบียบและติดแท็กฟุตเทจครบทุกคลิปแล้ว
                    </p>
                  </div>
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold ios-primary-btn text-white cursor-pointer"
                    >
                      <span>กลับไปยังคลังคลิปหลัก</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Split Dual-Pane Viewport */
              <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
                {/* Left Pane: Staging Queue List */}
                <div className="w-full md:w-[42%] lg:w-[38%] h-2/5 md:h-full flex flex-col min-w-0 overflow-hidden">
                  <StagingStudioFootageList
                    activeFootageId={activeFootageId}
                    onSetActiveFootageId={setActiveFootageId}
                    onStartDragFootage={onStartDragFootage}
                    onEndDragFootage={onEndDragFootage}
                    onSelectWithRange={onSelectWithRange}
                  />
                </div>

                {/* Right Pane: Active Footage Inspector & Fast Tagging Matrix */}
                <div className="flex-1 h-3/5 md:h-full flex flex-col min-w-0 overflow-hidden">
                  <StagingStudioCategoryMatrix
                    activeFootage={activeFootage}
                    activeFootageIndex={activeFootageIndex}
                    totalStagingCount={stagingCount}
                    stagedTagIds={stagedTagIds}
                    onToggleTag={handleToggleTag}
                    onClearStagedTags={handleClearStagedTags}
                    onSaveAndAdvance={handleSaveAndAdvance}
                    onQuickAssignCategory={onQuickAssignCategory}
                    onSkipNext={handleSkipNext}
                    onSkipPrev={handleSkipPrev}
                    isAutoAdvanceEnabled={isAutoAdvanceEnabled}
                    onToggleAutoAdvance={() => setIsAutoAdvanceEnabled((prev) => !prev)}
                  />
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </MotionConfig>,
    document.body
  );
};
