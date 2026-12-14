import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileCode,
  Film,
  FolderCheck,
  Inbox,
  Link2,
  Mic,
  Quote,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import { TagSelectorInput } from '../../tags/TagSelectorInput';
import { TagPill } from '../../ui/TagPill';
import { useCMS } from '../../../context/CMSContext';
import {
  isFootageInStaging,
  isStagingTagId,
  STAGING_TAG_ID,
} from '../../../services/seedData';
import { extractDefaultRankFields } from '../../../utils/episodeScriptGenerator';
import { TraceabilityDetailsTabProps } from './traceability.types';

export const TraceabilityDetailsTab: React.FC<TraceabilityDetailsTabProps> = ({
  footage,
  copiedFileName,
  onCopyFileName,
  onUpdateTitle,
  onUpdatePunchlineNote,
  onUpdateMascotNotes,
  onUpdateOriginalUrl,
  onUpdateDriveFileUrl,
  onUpdateTags,
  onFlushDraft,
}) => {
  const { tagMap } = useCMS();
  const [isCategorySelectorOpen, setIsCategorySelectorOpen] = useState(false);

  const handleUrlPaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    handler: (url: string, immediate?: boolean) => void
  ) => {
    const pasted = e.clipboardData.getData('text').trim();
    if (/^https?:\/\/\S+/i.test(pasted)) {
      e.preventDefault();
      handler(pasted, true);
    }
  };

  const hasDriveUrl = Boolean(footage.driveFileUrl?.trim());
  const hasOriginalUrl = Boolean(footage.originalUrl?.trim());
  const inStaging = isFootageInStaging(footage.tags);
  const extractedFields = extractDefaultRankFields(footage);
  const currentPunchline =
    typeof footage.punchlineNote === 'string'
      ? footage.punchlineNote
      : extractedFields.punchlineNote;

  const handleRemoveSingleTag = (tagIdToRemove: string) => {
    const remaining = footage.tags.filter(
      (id) => id !== tagIdToRemove && !isStagingTagId(id)
    );
    onUpdateTags(remaining.length > 0 ? remaining : [STAGING_TAG_ID]);
  };

  return (
    <div className="space-y-3 sm:space-y-3.5">
      {/* Section 1: Title, Punchline & Voice Notes */}
      <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* 1. Clip Title */}
          <div className="md:col-span-6 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                <Film className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span>ชื่อคลิป</span>
              </label>

              <button
                type="button"
                onClick={onCopyFileName}
                aria-label={`คัดลอกชื่อไฟล์ ${footage.standardFileName}`}
                title={`คัดลอกชื่อไฟล์: ${footage.standardFileName}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/85 hover:bg-indigo-50 border border-indigo-100 text-[11px] font-semibold text-indigo-800 transition-colors cursor-pointer max-w-[190px] sm:max-w-[235px] min-w-0"
              >
                {copiedFileName ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span className="text-emerald-700 font-bold">คัดลอกแล้ว</span>
                  </>
                ) : (
                  <>
                    <FileCode className="w-3 h-3 text-indigo-400 shrink-0" />
                    <span className="font-mono truncate">
                      {footage.standardFileName}
                    </span>
                    <Copy className="w-3 h-3 text-indigo-400 shrink-0 ml-0.5" />
                  </>
                )}
              </button>
            </div>
            <input
              type="text"
              value={footage.title}
              onChange={(e) => onUpdateTitle(e.target.value)}
              onBlur={() => onFlushDraft?.()}
              placeholder="ตั้งชื่อคลิปสั้นๆ..."
              className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-900 placeholder:text-slate-400 transition-colors"
            />
          </div>

          {/* 2. Punchline (Synced Across All Episodes) */}
          <div className="md:col-span-6 space-y-1.5 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <label className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 shrink-0">
                <Quote className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>คำสร้อย</span>
              </label>

              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600/85 tabular-nums shrink-0">
                <RefreshCw className="w-3 h-3 text-sky-500 shrink-0" />
                <span>
                  {footage.usageHistory.length > 0
                    ? `ซิงก์ ${footage.usageHistory.length} EP`
                    : 'ซิงก์ทุก EP'}
                </span>
              </span>
            </div>
            <input
              type="text"
              value={currentPunchline}
              onChange={(e) => onUpdatePunchlineNote(e.target.value)}
              onBlur={() => onFlushDraft?.()}
              placeholder="พิมพ์คำสร้อยประจำคลิป..."
              className="w-full px-3 py-2 text-xs sm:text-sm font-semibold bg-sky-50/45 border border-indigo-200/85 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50 text-slate-900 placeholder:text-slate-400 transition-colors"
            />
          </div>

          {/* 3. Voice / Mascot Notes */}
          <div className="md:col-span-12 space-y-1.5 pt-0.5 min-w-0">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-violet-500 shrink-0" />
              <span>โน้ตพากย์</span>
            </label>
            <input
              type="text"
              value={footage.mascotNotes || ''}
              onChange={(e) => onUpdateMascotNotes(e.target.value)}
              onBlur={() => onFlushDraft?.()}
              placeholder="จังหวะขยี้มุกหรือโน้ตเสริม..."
              className="w-full px-3 py-1.5 text-xs bg-white/85 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Google Drive & Original Clip Links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
        {/* Google Drive Link */}
        <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FolderCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>Google Drive</span>
            </label>

            {hasDriveUrl ? (
              <a
                href={footage.driveFileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-[11px] font-bold transition-colors"
              >
                <ExternalLink className="w-3 h-3 text-emerald-600" />
                <span>เปิด Drive</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                <Clock className="w-3 h-3 text-amber-500" />
                <span>รออัปโหลด</span>
              </span>
            )}
          </div>

          <input
            type="url"
            value={footage.driveFileUrl || ''}
            onChange={(e) => onUpdateDriveFileUrl(e.target.value)}
            onPaste={(e) => handleUrlPaste(e, onUpdateDriveFileUrl)}
            onBlur={() => onFlushDraft?.()}
            placeholder="https://drive.google.com/file/d/..."
            className={`w-full px-3 py-2 text-xs font-mono rounded-xl border focus:outline-hidden transition-colors ${
              hasDriveUrl
                ? 'bg-white/95 border-emerald-200/90 text-emerald-950 focus:border-emerald-400 focus:ring-2 focus:ring-emerald-200/50'
                : 'bg-indigo-50/35 border-indigo-100 text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50'
            }`}
          />
        </div>

        {/* Original Clip Link */}
        <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-2 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-sky-500 shrink-0" />
              <span>คลิปต้นฉบับ</span>
            </label>

            {hasOriginalUrl ? (
              <a
                href={footage.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 hover:bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-[11px] font-bold transition-colors"
              >
                <ExternalLink className="w-3 h-3 text-sky-600" />
                <span>เปิดต้นฉบับ</span>
              </a>
            ) : (
              <span className="text-[11px] font-semibold text-slate-400">
                ไม่มีลิงก์
              </span>
            )}
          </div>

          <input
            type="url"
            value={footage.originalUrl || ''}
            onChange={(e) => onUpdateOriginalUrl(e.target.value)}
            onPaste={(e) => handleUrlPaste(e, onUpdateOriginalUrl)}
            onBlur={() => onFlushDraft?.()}
            placeholder="https://www.instagram.com/reel/..."
            className="w-full px-3 py-2 text-xs font-mono bg-white/90 border border-indigo-100 rounded-xl focus:outline-hidden focus:bg-white focus:border-indigo-300 focus:ring-2 focus:ring-indigo-200/50 text-slate-800 placeholder:text-slate-400 transition-colors"
          />
        </div>
      </div>

      {/* Section 3: Collapsible 3-Tier Category Management */}
      <div className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-2.5 sm:space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="text-xs font-bold text-slate-800 shrink-0">
              หมวดหมู่ 3 ชั้น
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              {footage.tags.map((tid) => (
                <TagPill
                  key={tid}
                  tag={tagMap[tid]}
                  onRemove={
                    !inStaging ? () => handleRemoveSingleTag(tid) : undefined
                  }
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-xs shrink-0">
            {!inStaging && (
              <button
                type="button"
                onClick={() => onUpdateTags([STAGING_TAG_ID])}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold bg-white/85 hover:bg-amber-50 text-slate-600 hover:text-amber-900 border border-indigo-100 hover:border-amber-200 transition-colors cursor-pointer text-xs"
                title="ล้างแท็กทั้งหมดและย้ายไปพื้นที่พัก"
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>ย้ายไปพื้นที่พัก</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCategorySelectorOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer text-xs ${
                isCategorySelectorOpen
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-2xs'
                  : 'bg-white/90 hover:bg-indigo-50 text-indigo-800 border border-indigo-200/80'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                {isCategorySelectorOpen
                  ? 'ซ่อนตัวเลือก'
                  : inStaging
                  ? 'เลือกหมวดหมู่'
                  : 'แก้ไขหมวดหมู่'}
              </span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isCategorySelectorOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden pt-2 border-t border-indigo-100/80"
            >
              <TagSelectorInput
                selectedTagIds={footage.tags}
                onChange={onUpdateTags}
                hideHeaderAndTray={true}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
