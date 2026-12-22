import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  CheckSquare,
  Eraser,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { BatchDeleteFootageResult } from '../../context/cms/cms.types';
import { isStagingTagId } from '../../services/seedData';
import { getEntityIconNode } from '../ui/TagPill';
import { BatchDeleteFootageConfirmModal } from './BatchDeleteFootageConfirmModal';
import { hasSystemPlaceholderPunchlineToClear } from './vault/vaultPunchlineFilter';

export const BatchCategorizeFloatingBar: React.FC = () => {
  const {
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    setIsBatchAssignCategoryModalOpen,
    batchDeleteFootage,
    batchClearSystemPunchlines,
    computedFootageMap,
    tags,
    tagMap,
    quickAssignCategoryToFootage,
  } = useCMS();

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingBatch, setIsDeletingBatch] = useState(false);
  const [deleteProgressLabel, setDeleteProgressLabel] = useState<string>('');
  const [deleteResult, setDeleteResult] =
    useState<BatchDeleteFootageResult | null>(null);
  const [isClearingPunchlines, setIsClearingPunchlines] = useState(false);
  const [clearPunchlineProgress, setClearPunchlineProgress] = useState<string>('');
  const [clearedPunchlineCount, setClearedPunchlineCount] = useState<number | null>(
    null
  );
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const quickCategories = useMemo(() => {
    const realTags = tags.filter((t) => !isStagingTagId(t.id));
    const subTags = realTags.filter((t) => Boolean(t.parentId));
    const mainTags = realTags.filter((t) => !t.parentId);
    return [...mainTags, ...subTags].slice(0, 12);
  }, [tags]);

  const systemPunchlineEligibleIds = useMemo(
    () =>
      selectedFootageIdsForBatch.filter((id) =>
        hasSystemPlaceholderPunchlineToClear(computedFootageMap[id])
      ),
    [selectedFootageIdsForBatch, computedFootageMap]
  );

  const isBusy = isDeletingBatch || isClearingPunchlines;
  const showFloatingBar = selectedFootageIdsForBatch.length > 0 || isBusy;
  if (!showFloatingBar && !isDeleteModalOpen) return null;

  const count = selectedFootageIdsForBatch.length;

  const handleOpenBatchAssignModal = () => {
    if (isBusy) return;
    setIsBatchAssignCategoryModalOpen(true);
  };

  const handleClearSystemPunchlines = async () => {
    if (isBusy || systemPunchlineEligibleIds.length === 0) return;
    setIsClearingPunchlines(true);
    setClearedPunchlineCount(null);
    const total = systemPunchlineEligibleIds.length;
    setClearPunchlineProgress(`กำลังล้างคำสร้อยระบบ (0/${total.toLocaleString()})...`);
    try {
      const cleaned = await batchClearSystemPunchlines(
        systemPunchlineEligibleIds,
        (chunkProg) => {
          setClearPunchlineProgress(
            `กำลังล้างคำสร้อยระบบ (${chunkProg.completedOps.toLocaleString()}/${chunkProg.totalOps.toLocaleString()})...`
          );
        }
      );
      if (cleaned > 0) {
        setClearedPunchlineCount(cleaned);
        if (feedbackTimerRef.current !== null) {
          window.clearTimeout(feedbackTimerRef.current);
        }
        feedbackTimerRef.current = window.setTimeout(() => {
          setClearedPunchlineCount(null);
        }, 4200);
      }
    } finally {
      setIsClearingPunchlines(false);
      setClearPunchlineProgress('');
    }
  };

  const handleOpenDeleteConfirmModal = () => {
    if (isBusy || selectedFootageIdsForBatch.length === 0) return;
    setDeleteResult(null);
    setIsDeleteModalOpen(true);
  };

  const handleCloseDeleteModal = () => {
    if (isBusy) return;
    setIsDeleteModalOpen(false);
    setDeleteResult(null);
  };

  const handleConfirmBatchDelete = async (idsToDelete: string[]) => {
    if (isDeletingBatch || idsToDelete.length === 0) return;
    const uniqueIds = Array.from(new Set(idsToDelete));
    const deletedSet = new Set(uniqueIds);

    setIsDeletingBatch(true);
    const totalChunks = Math.max(1, Math.ceil(uniqueIds.length / 400));
    setDeleteProgressLabel(
      `กำลังลบออกจาก Cloud ก้อนที่ 1/${totalChunks} (0/${uniqueIds.length.toLocaleString()})...`
    );

    try {
      const result = await batchDeleteFootage(uniqueIds, (chunkProg) => {
        const nextChunk = Math.min(
          chunkProg.totalChunks,
          chunkProg.completedChunks + 1
        );
        setDeleteProgressLabel(
          `กำลังลบออกจาก Cloud ก้อนที่ ${nextChunk}/${chunkProg.totalChunks} (${chunkProg.completedOps.toLocaleString()}/${chunkProg.totalOps.toLocaleString()})...`
        );
      });
      setSelectedFootageIdsForBatch((prev) =>
        prev.filter((id) => !deletedSet.has(id))
      );
      setDeleteResult(result);
    } finally {
      setIsDeletingBatch(false);
      setDeleteProgressLabel('');
    }
  };

  const handleClearSelection = () => {
    if (isBusy) return;
    setClearedPunchlineCount(null);
    setSelectedFootageIdsForBatch([]);
  };

  return (
    <>
      <AnimatePresence>
        {showFloatingBar && (
          <motion.div
            key="batch-categorize-floating-bar"
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 350, damping: 25 }}
            className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 ios-glass-popover text-slate-900 px-3.5 py-2.5 rounded-2xl border border-white/95 flex flex-col gap-2 max-w-2xl w-[94%]"
          >
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white flex items-center justify-center text-indigo-600 shrink-0 shadow-2xs">
                  {isBusy ? (
                    <RefreshCw
                      className={`w-3.5 h-3.5 animate-spin ${
                        isDeletingBatch ? 'text-rose-600' : 'text-amber-600'
                      }`}
                    />
                  ) : clearedPunchlineCount !== null ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <CheckSquare className="w-3.5 h-3.5" />
                  )}
                </div>
                <span className="text-xs sm:text-sm font-extrabold text-slate-900 tabular-nums truncate">
                  {isDeletingBatch
                    ? deleteProgressLabel || 'กำลังลบข้อมูลออกจาก Cloud...'
                    : isClearingPunchlines
                    ? clearPunchlineProgress || 'กำลังล้างคำสร้อยระบบ...'
                    : clearedPunchlineCount !== null
                    ? `ล้างคำสร้อยระบบแล้ว ${clearedPunchlineCount.toLocaleString()} คลิป · คงหมายเหตุเดิมไว้`
                    : `เลือก ${count.toLocaleString()} คลิป`}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {systemPunchlineEligibleIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleClearSystemPunchlines()}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100/90 disabled:opacity-50 text-amber-950 border border-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap transition-colors"
                    title="ล้างเฉพาะคำสร้อยที่มาจากระบบ (เช่น ซิงค์จากชีท...) ให้เป็นค่าว่าง โดยเก็บหมายเหตุเดิมไว้ดูประวัติ"
                  >
                    <Eraser className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span className="hidden sm:inline">ล้างคำสร้อยระบบ</span>
                    <span className="sm:hidden">ล้างสร้อยระบบ</span>
                    <span className="font-mono tabular-nums">
                      ({systemPunchlineEligibleIds.length.toLocaleString()})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleOpenBatchAssignModal}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl ios-primary-btn disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>เลือกหมวด...</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenDeleteConfirmModal}
                  disabled={isBusy}
                  className="p-1.5 rounded-xl bg-white/80 hover:bg-rose-50 disabled:opacity-50 text-slate-500 hover:text-rose-600 border border-indigo-100/90 transition-colors cursor-pointer"
                  title="ลบคลิปที่เลือก"
                  aria-label="ลบคลิปที่เลือก"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={handleClearSelection}
                  disabled={isBusy}
                  className="p-1.5 rounded-xl bg-white/80 hover:bg-indigo-50 disabled:opacity-50 text-slate-500 hover:text-slate-800 border border-indigo-100/90 transition-colors cursor-pointer"
                  title="ยกเลิกการเลือก"
                  aria-label="ยกเลิกการเลือก"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 1-Click Quick Category Strip */}
            {quickCategories.length > 0 && (
              <div className="pt-1.5 border-t border-indigo-100/70 flex items-center gap-1.5 overflow-x-auto scrollbar-thin pb-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 shrink-0">
                  <Sparkles className="w-3 h-3 text-indigo-600" />
                  <span>ย้ายด่วน:</span>
                </span>
                {quickCategories.map((cat) => {
                  const parent = cat.parentId ? tagMap[cat.parentId] : null;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        quickAssignCategoryToFootage(
                          selectedFootageIdsForBatch,
                          cat.id
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 hover:bg-indigo-50/90 text-slate-700 hover:text-indigo-900 border border-indigo-100/80 hover:border-indigo-300 text-[11px] font-semibold transition-colors shrink-0 cursor-pointer"
                    >
                      {getEntityIconNode(cat)}
                      {parent && (
                        <span className="opacity-65 font-normal">
                          {parent.name} &rsaquo;
                        </span>
                      )}
                      <span>#{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Portal-rendered Light Pastel Confirmation Modal */}
      <BatchDeleteFootageConfirmModal
        isOpen={isDeleteModalOpen}
        selectedFootageIds={selectedFootageIdsForBatch}
        computedFootageMap={computedFootageMap}
        isDeleting={isDeletingBatch}
        deleteProgressLabel={deleteProgressLabel}
        deleteResult={deleteResult}
        onClose={handleCloseDeleteModal}
        onConfirmDelete={handleConfirmBatchDelete}
      />
    </>
  );
};
