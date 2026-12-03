import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Copy,
  Check,
  ArrowRight,
  RotateCw,
  Archive,
  Sparkles,
  Calendar,
  Clock,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import { resolveSlotScriptValues } from '../../../utils/episodeScriptGenerator';
import { Modal } from '../../ui/Modal';
import { EpisodeScriptExporterPanel } from '../detail/EpisodeScriptExporterPanel';

interface EpisodeCreatedSuccessModalProps {
  episode: Episode | null;
  isOpen: boolean;
  onClose: () => void;
  onContinueSameCategory: () => void;
  onOpenArchive: () => void;
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
}

export const EpisodeCreatedSuccessModal: React.FC<
  EpisodeCreatedSuccessModalProps
> = ({
  episode,
  isOpen,
  onClose,
  onContinueSameCategory,
  onOpenArchive,
  computedFootageMap,
  tagMap,
}) => {
  const [copiedFileName, setCopiedFileName] = useState(false);

  if (!episode) return null;

  const mainTag = tagMap[episode.mainCategoryTagId];
  const categoryEpNo = episode.categoryEpisodeNo || 1;
  const fileName = episode.masterVideoInfo.masterFileName;

  const handleCopyFileName = () => {
    navigator.clipboard?.writeText(fileName);
    setCopiedFileName(true);
    setTimeout(() => setCopiedFileName(false), 1600);
  };

  // Sort rankings 5 -> 1 for preview consistency with exported scripts
  const sortedRankings5To1 = [...episode.rankings].sort(
    (a, b) => b.rank - a.rank
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="สร้างตอน 5 อันดับสำเร็จแล้ว!"
      subtitle="บันทึกเข้าสู่ระบบเรียบร้อย พร้อมส่งออกสคริปต์สำหรับทีมตัดต่อและเจนเสียงทันที"
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Banner Hero Card in iOS Pastel Glass */}
        <div className="bg-gradient-to-br from-indigo-50/80 via-white/90 to-sky-50/75 border border-indigo-100/90 rounded-2xl p-4 sm:p-5 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-indigo-100/80">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-indigo-100/90 text-indigo-900 border border-indigo-200/90 font-mono font-bold text-sm shadow-2xs">
                {episode.id}
              </span>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  {episode.seriesTitle || mainTag?.name || 'หมวดหมู่'} · EP.{categoryEpNo}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{episode.publishDate}</span>
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {episode.publishSlot === 'MORNING_0600'
                    ? 'เช้า 06:00'
                    : 'เย็น 18:00'}
                </span>
              </span>
            </div>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
            {episode.title}
          </h3>

          {/* Master File Name for Video Editor */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              ชื่อไฟล์มาตรฐานสำหรับส่งให้ทีมตัดต่อ (Google Drive):
            </label>
            <div className="flex items-center gap-2 p-2 px-3 bg-white/90 border border-indigo-100/90 rounded-xl">
              <span
                className="font-mono text-xs text-slate-800 font-semibold truncate flex-1"
                title={fileName}
              >
                {fileName}
              </span>
              <button
                type="button"
                onClick={handleCopyFileName}
                className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-indigo-50/80 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200/80 flex items-center gap-1 shrink-0 transition-colors cursor-pointer shadow-2xs"
              >
                {copiedFileName ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-indigo-500" />
                    <span>คัดลอกชื่อไฟล์</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* 2-Template Script Exporter Panel (Editor Script & Voiceover TTS Script) */}
        <EpisodeScriptExporterPanel
          episode={episode}
          computedFootageMap={computedFootageMap}
          tagMap={tagMap}
          compact
        />

        {/* 5-Rank Footage Breakdown Preview */}
        <div className="bg-white/85 border border-indigo-100/90 rounded-2xl p-4 space-y-2.5">
          <h4 className="text-xs font-bold text-slate-800 flex items-center justify-between">
            <span>รายการฟุตเทจที่จัดเรียงในตอนนี้ (5 อันดับ)</span>
            <span className="font-normal text-slate-400">เรียงจาก 5 ➔ 1</span>
          </h4>

          <div className="space-y-1.5">
            {sortedRankings5To1.map((slot) => {
              const ft = slot.footageId
                ? computedFootageMap[slot.footageId]
                : null;
              const { rankTitle, punchlineNote } = resolveSlotScriptValues(
                slot,
                ft
              );
              return (
                <div
                  key={slot.rank}
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs ${
                    slot.rank === 1
                      ? 'bg-gradient-to-r from-amber-50/80 via-white/90 to-yellow-50/60 border-amber-300/85'
                      : 'bg-indigo-50/40 border-indigo-100/80'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 h-5 rounded-full font-mono font-bold text-[11px] flex items-center justify-center shrink-0 ${
                        slot.rank === 1
                          ? 'bg-gradient-to-br from-amber-300 to-yellow-400 text-amber-950'
                          : 'bg-gradient-to-br from-sky-500 to-indigo-500 text-white'
                      }`}
                    >
                      {slot.rank}
                    </span>
                    <span className="font-mono font-bold text-slate-900 shrink-0">
                      {slot.footageId || '-'}
                    </span>
                    <span className="font-semibold text-slate-800 truncate">
                      {rankTitle || ft?.title || 'ไม่มีชื่อคลิป'}
                    </span>
                    {punchlineNote && (
                      <span className="text-slate-500 truncate">
                        · &ldquo;{punchlineNote}&rdquo;
                      </span>
                    )}
                  </div>

                  {slot.snapshotNote && (
                    <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md shrink-0">
                      {slot.snapshotNote}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-2.5 border-t border-indigo-100/80">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-indigo-50/70 rounded-xl transition-colors cursor-pointer"
          >
            ปิดหน้าต่างนี้
          </button>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row items-center gap-2">
            <button
              type="button"
              onClick={onOpenArchive}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 rounded-xl transition-colors cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>เปิดดูคลังคลิปหลัก</span>
            </button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={onContinueSameCategory}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-bold text-white ios-primary-btn rounded-xl cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>ทำตอนต่อไปในซีรีส์นี้ทันที (EP.{categoryEpNo + 1})</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
