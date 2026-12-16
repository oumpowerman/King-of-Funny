import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Inbox,
  Layers,
  RefreshCw,
  Tag,
  X,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { isStagingTagId } from '../../services/seedData';
import { CascadeCategorySelector } from '../tags/CascadeCategorySelector';
import { BaseModal } from '../ui/BaseModal';
import { TagPill } from '../ui/TagPill';

export const BatchAssignCategoryModal: React.FC = () => {
  const {
    isBatchAssignCategoryModalOpen,
    setIsBatchAssignCategoryModalOpen,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    batchUpdateFootageTags,
    computedFootage,
    tagMap,
  } = useCMS();

  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [updateMode, setUpdateMode] = useState<'REPLACE' | 'APPEND'>('REPLACE');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [chunkProgressText, setChunkProgressText] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState(false);

  const targetFootages = useMemo(() => {
    const targetSet = new Set(selectedFootageIdsForBatch);
    return computedFootage.filter((f) => targetSet.has(f.id));
  }, [computedFootage, selectedFootageIdsForBatch]);

  const stagingCount = useMemo(() => {
    return targetFootages.filter((f) => f.tags.some((t) => isStagingTagId(t))).length;
  }, [targetFootages]);

  const handleClose = () => {
    if (isSubmitting) return;
    setIsBatchAssignCategoryModalOpen(false);
    setIsSuccess(false);
    setChunkProgressText('');
  };

  const handleRemoveOneFromBatch = (idToRemove: string) => {
    if (isSubmitting) return;
    setSelectedFootageIdsForBatch((prev) => prev.filter((id) => id !== idToRemove));
    if (selectedFootageIdsForBatch.length <= 1) {
      handleClose();
    }
  };

  const handleApplyBatchTags = async () => {
    if (selectedTagIds.length === 0 || selectedFootageIdsForBatch.length === 0) return;
    setIsSubmitting(true);
    const totalChunksEst = Math.max(1, Math.ceil(selectedFootageIdsForBatch.length / 400));
    setChunkProgressText(
      `กำลังบันทึกขึ้น Cloud ก้อนที่ 1/${totalChunksEst} (0/${selectedFootageIdsForBatch.length.toLocaleString()} คลิป)...`
    );

    try {
      const realTags = selectedTagIds.filter((t) => !isStagingTagId(t));
      const finalTags = realTags.length > 0 ? realTags : selectedTagIds;

      await batchUpdateFootageTags(
        selectedFootageIdsForBatch,
        finalTags,
        updateMode,
        (chunkProg) => {
          const nextChunk = Math.min(chunkProg.totalChunks, chunkProg.completedChunks + 1);
          if (chunkProg.completedChunks < chunkProg.totalChunks) {
            setChunkProgressText(
              `กำลังบันทึกขึ้น Cloud ก้อนที่ ${nextChunk}/${chunkProg.totalChunks} (${chunkProg.completedOps.toLocaleString()}/${chunkProg.totalOps.toLocaleString()} คลิป)...`
            );
          } else {
            setChunkProgressText(
              `บันทึกครบ ${chunkProg.totalChunks}/${chunkProg.totalChunks} ก้อน (${chunkProg.totalOps.toLocaleString()} คลิป)`
            );
          }
        }
      );

      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setSelectedFootageIdsForBatch([]);
        setSelectedTagIds([]);
        setChunkProgressText('');
        setIsBatchAssignCategoryModalOpen(false);
      }, 950);
    } catch (err) {
      console.error('Batch assign category error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasRealTagSelected = selectedTagIds.some((t) => !isStagingTagId(t));

  return (
    <BaseModal
      isOpen={isBatchAssignCategoryModalOpen && selectedFootageIdsForBatch.length > 0}
      onClose={handleClose}
      closeOnBackdropClick={!isSubmitting}
      closeOnEsc={!isSubmitting}
      maxWidthClass="max-w-3xl"
      heightClass="max-h-[90dvh]"
      icon={<Tag className="w-5 h-5" />}
      title="จัดแท็กแบบกลุ่ม (Batch Multi-Tagging)"
      subtitle={
        <span className="font-mono tabular-nums text-xs text-slate-500">
          เลือกไว้ {selectedFootageIdsForBatch.length.toLocaleString()} ฟุตเทจ
        </span>
      }
      bodyClassName="p-4 sm:p-5 bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25 overflow-y-auto scrollbar-thin space-y-4"
      footer={
        !isSuccess ? (
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <button
              type="button"
              onClick={handleClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
            >
              ยกเลิก
            </button>

            <button
              type="button"
              onClick={() => void handleApplyBatchTags()}
              disabled={
                isSubmitting || !hasRealTagSelected || selectedFootageIdsForBatch.length === 0
              }
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-2 shadow-2xs transition-colors cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-white" />
                  <span className="font-mono tabular-nums">
                    {chunkProgressText || 'กำลังบันทึกขึ้น Cloud...'}
                  </span>
                </>
              ) : (
                <>
                  <Tag className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    ยืนยันติดแท็ก {selectedFootageIdsForBatch.length.toLocaleString()} ฟุตเทจ
                  </span>
                </>
              )}
            </button>
          </div>
        ) : undefined
      }
    >
      {isSuccess ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="py-12 text-center space-y-3 bg-emerald-50/75 border border-emerald-200 rounded-2xl"
        >
          <div className="w-14 h-14 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h4 className="text-base font-bold text-emerald-950">
            จัดหมวดหมู่ให้ {selectedFootageIdsForBatch.length.toLocaleString()} ฟุตเทจขึ้น Cloud สำเร็จ
          </h4>
          <p className="text-xs text-emerald-700">
            ฟุตเทจถูกอัปเดตเข้าสู่หมวดหมู่ที่เลือกเรียบร้อยแล้ว
          </p>
        </motion.div>
      ) : (
        <>
          {/* Summary Strip of Selected Clips */}
          <div className="bg-white/95 border border-indigo-100/90 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-600" />
                <span>รายการคลิปที่เลือก ({targetFootages.length.toLocaleString()} รายการ)</span>
              </span>
              {stagingCount > 0 && (
                <span className="text-[11px] font-semibold text-amber-700 flex items-center gap-1 font-mono tabular-nums">
                  <Inbox className="w-3 h-3 text-amber-600" />
                  <span>{stagingCount.toLocaleString()} ในพื้นที่พัก</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto scrollbar-thin p-1.5 bg-sky-50/35 rounded-xl border border-indigo-100/80">
              {targetFootages.slice(0, 120).map((ft) => (
                <span
                  key={ft.id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-[11px] font-medium bg-white text-slate-800 border border-indigo-100/90 max-w-xs truncate"
                  title={ft.title}
                >
                  <span className="font-mono font-bold text-indigo-700 shrink-0">{ft.id}</span>
                  <span className="truncate">{ft.title}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveOneFromBatch(ft.id)}
                    aria-label={`เอา ${ft.id} ออกจากชุด`}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer ml-0.5"
                    title="เอาออกจากชุดนี้"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              {targetFootages.length > 120 && (
                <span className="px-2 py-0.5 rounded-lg text-[11px] font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                  +อีก {(targetFootages.length - 120).toLocaleString()} รายการ
                </span>
              )}
            </div>
          </div>

          {/* Mode Selection */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              วิธีการอัปเดตหมวดหมู่
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setUpdateMode('REPLACE')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  updateMode === 'REPLACE'
                    ? 'bg-indigo-50/90 border-indigo-300 ring-1 ring-indigo-200 font-bold text-indigo-950'
                    : 'bg-white/95 border-indigo-100/90 hover:bg-sky-50/40 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span>แทนที่หมวดเดิมทั้งหมด (แนะนำ)</span>
                  {updateMode === 'REPLACE' && <Check className="w-4 h-4 text-indigo-600" />}
                </div>
                <p className="text-[11px] font-normal text-slate-500 mt-1">
                  ย้ายออกจากพื้นที่พักทันที และใช้เฉพาะหมวดหมู่ใหม่ที่เลือก
                </p>
              </button>

              <button
                type="button"
                onClick={() => setUpdateMode('APPEND')}
                className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  updateMode === 'APPEND'
                    ? 'bg-sky-50/90 border-sky-300 ring-1 ring-sky-200 font-bold text-sky-950'
                    : 'bg-white/95 border-indigo-100/90 hover:bg-sky-50/40 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span>เพิ่มแท็กเหล่านี้เข้าไป (คงแท็กเดิมไว้)</span>
                  {updateMode === 'APPEND' && <Check className="w-4 h-4 text-sky-600" />}
                </div>
                <p className="text-[11px] font-normal text-slate-500 mt-1">
                  คงป้ายแท็กที่มีอยู่เดิมไว้ และเพิ่มแท็กใหม่เข้าไปพร้อมกัน
                </p>
              </button>
            </div>
          </div>

          {/* Cascade Category Selector */}
          <div className="border border-indigo-100/90 rounded-2xl p-4 bg-white/95 space-y-3">
            <CascadeCategorySelector
              selectedTagIds={selectedTagIds}
              onChange={setSelectedTagIds}
              label="เลือกป้ายแท็กที่จะกำหนดให้กับคลิปทั้งหมด (แท็กหลายมิติ)"
              helperText="เลือกกลุ่มแท็ก → แท็กหลัก → แท็กย่อย (เลือกได้หลายแท็กอิสระ)"
              allowMultipleSubcategories={true}
            />
          </div>

          {/* Selected Categories Preview */}
          {selectedTagIds.length > 0 && (
            <div className="bg-white/95 border border-indigo-100/90 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-bold text-slate-800">ป้ายแท็กที่จะได้รับ:</span>
                {selectedTagIds.map((tid) => {
                  const tag = tagMap[tid];
                  return (
                    <TagPill
                      key={tid}
                      tag={tag}
                      onRemove={() =>
                        setSelectedTagIds((prev) => prev.filter((id) => id !== tid))
                      }
                    />
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </BaseModal>
  );
};
