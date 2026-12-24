import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Plus,
  Trash2,
  Clock,
  FileText,
  MessageSquareText,
  Scissors,
  Check,
  Copy,
  ArrowLeft,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { SplitClipDraft } from '../../../context/CMSContext';
import { generateStandardFileName } from '../../../utils/fileNameGenerator';

interface SourceStepClipsProps {
  clips: SplitClipDraft[];
  baseFootageIdNumber: number;
  initialShotOffset: number;
  isSaving?: boolean;
  onAddClip: () => void;
  onRemoveClip: (index: number) => void;
  onUpdateClip: (index: number, updates: Partial<SplitClipDraft>) => void;
  onBack: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const SourceStepClips: React.FC<SourceStepClipsProps> = ({
  clips,
  baseFootageIdNumber,
  initialShotOffset,
  isSaving = false,
  onAddClip,
  onRemoveClip,
  onUpdateClip,
  onBack,
  onSubmit,
}) => {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const validClipsCount = clips.filter((c) => c.title.trim() !== '').length;

  const handleCopyFileName = (filename: string, idx: number) => {
    navigator.clipboard?.writeText(filename);
    setCopiedIndex(idx);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800">2. รายการช็อตฮาที่หั่น</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ระบุช่วงเวลา Timestamp และชื่อมุก พร้อมแนบไฟล์ Drive สำหรับดาวน์โหลด
          </p>
        </div>

        <button
          type="button"
          onClick={onAddClip}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-all cursor-pointer shadow-2xs"
        >
          <Plus className="w-3.5 h-3.5 text-indigo-600" />
          <span>เพิ่มช็อต</span>
        </button>
      </div>

      {/* Split Clips Cards Stack */}
      <div className="space-y-3 max-h-[420px] overflow-y-auto scrollbar-thin pr-1">
        <AnimatePresence initial={false}>
          {clips.map((clip, idx) => {
            const previewFtId = `FT-${String(baseFootageIdNumber + idx + 1).padStart(4, '0')}`;
            const previewFile = generateStandardFileName(
              previewFtId,
              clip.title || `ช็อตที่_${idx + 1}`
            );
            const shotOrderNum = initialShotOffset + idx + 1;

            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="bg-sky-50/40 border border-indigo-100/90 rounded-2xl p-3.5 space-y-3 hover:border-indigo-300"
              >
                {/* Header row: Order, FT ID, Standard Filename, Remove */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-indigo-100/80">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      title="รหัส FT จริงจะออกอัตโนมัติจากฐานข้อมูลกลางตอนบันทึก"
                      className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 font-mono tabular-nums font-bold text-xs shrink-0 border border-indigo-200/90"
                    >
                      #{shotOrderNum} · ~{previewFtId}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleCopyFileName(previewFile, idx)}
                      title={`คัดลอก: ${previewFile}`}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-500 hover:text-slate-800 truncate cursor-pointer bg-white/90 px-2 py-0.5 rounded-md border border-indigo-100/90"
                    >
                      <span className="truncate max-w-[190px] sm:max-w-xs">{previewFile}</span>
                      {copiedIndex === idx ? (
                        <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400 shrink-0" />
                      )}
                    </button>
                  </div>

                  {clips.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveClip(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="ลบช็อตนี้"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Form fields: Timestamp, Title, Mascot Notes */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Timestamp *</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={clip.timestampRange}
                      onChange={(e) => onUpdateClip(idx, { timestampRange: e.target.value })}
                      placeholder="05:10 - 05:50"
                      className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border border-indigo-200/80 rounded-lg focus:outline-none focus:border-indigo-500 text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-5">
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>ชื่อช็อตฮา *</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={clip.title}
                      onChange={(e) => onUpdateClip(idx, { title: e.target.value })}
                      placeholder="เช่น จังหวะไมค์ดับ, วิ่งชนกรรมการ..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-indigo-200/80 rounded-lg focus:outline-none focus:border-indigo-500 text-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1">
                      <MessageSquareText className="w-3.5 h-3.5 text-pink-500 shrink-0" />
                      <span>โน้ตมุกมาสคอต</span>
                    </label>
                    <input
                      type="text"
                      value={clip.mascotNotes}
                      onChange={(e) => onUpdateClip(idx, { mascotNotes: e.target.value })}
                      placeholder="ประโยคตบมุก/โน้ต..."
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-indigo-200/80 rounded-lg focus:outline-none focus:border-indigo-500 text-slate-800"
                    />
                  </div>

                  {/* Per-Clip Drive Link Field */}
                  <div className="sm:col-span-12 pt-1.5 border-t border-indigo-100/70">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 shrink-0">
                        <HardDrive className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span>ลิงก์ไฟล์ Drive ของช็อตนี้ (ถ้ามี):</span>
                      </label>
                      <input
                        type="url"
                        value={clip.driveFileUrl || ''}
                        onChange={(e) => onUpdateClip(idx, { driveFileUrl: e.target.value })}
                        placeholder="https://drive.google.com/file/d/... (เว้นว่างไว้ก่อนได้)"
                        className="flex-1 px-2.5 py-1 text-xs font-mono bg-white border border-indigo-200/80 rounded-lg focus:outline-none focus:border-indigo-500 text-slate-800 placeholder:text-slate-400"
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-indigo-100/90">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-indigo-50/70 rounded-xl transition-all cursor-pointer self-start sm:self-auto"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ข้อมูลต้นฉบับ</span>
        </button>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onAddClip}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+1 ช็อต</span>
          </button>

          <motion.button
            type="button"
            disabled={validClipsCount === 0 || isSaving}
            onClick={onSubmit}
            whileHover={validClipsCount > 0 && !isSaving ? { scale: 1.01 } : undefined}
            whileTap={validClipsCount > 0 && !isSaving ? { scale: 0.98 } : undefined}
            className={`inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold rounded-xl shadow-xs cursor-pointer ${
              validClipsCount > 0 && !isSaving
                ? 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>กำลังออกรหัสและบันทึก...</span>
              </>
            ) : (
              <>
                <Scissors className="w-4 h-4" />
                <span>บันทึกการหั่น ({validClipsCount} ช็อต)</span>
                <Check className="w-3.5 h-3.5" />
              </>
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
};
