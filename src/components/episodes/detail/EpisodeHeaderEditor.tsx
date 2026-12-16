import React, { useState } from 'react';
import {
  Layers,
  Hash,
  AlertTriangle,
  Wand2,
  Link2,
  Unlink,
  Calendar,
  Sun,
  Moon,
  FileVideo,
} from 'lucide-react';
import {
  validateEpisodeStandard,
  deriveSeriesTitleFromEpisodeTitle,
} from '../../../utils/episodeValidator';
import {
  DEFAULT_TEMPLATE_OPTIONS,
  formatEpisodeToStandardTemplate,
} from '../../../utils/episodeTemplateStandardizer';
import {
  formatThaiDate,
  generateMasterEpisodeFileName,
} from '../../../utils/fileNameGenerator';
import type { Episode, PublishSlot } from '../../../types/episode.types';
import type { CategoryTag } from '../../../types/tag.types';

interface EpisodeHeaderEditorProps {
  title: string;
  onChangeTitle: (val: string) => void;
  seriesTitle: string;
  onChangeSeriesTitle: (val: string) => void;
  publishDate: string;
  onChangePublishDate: (val: string) => void;
  publishSlot: PublishSlot;
  onChangePublishSlot: (val: PublishSlot) => void;
  episode: Episode;
  mainTag: CategoryTag | undefined;
}

export const EpisodeHeaderEditor: React.FC<EpisodeHeaderEditorProps> = ({
  title,
  onChangeTitle,
  seriesTitle,
  onChangeSeriesTitle,
  publishDate,
  onChangePublishDate,
  publishSlot,
  onChangePublishSlot,
  episode,
  mainTag,
}) => {
  const [isManualSeriesOverride, setIsManualSeriesOverride] = useState(false);

  const effectivePublishDate =
    /^\d{4}-\d{2}-\d{2}$/.test(publishDate) ? publishDate : episode.publishDate;

  const currentEpMock: Episode = {
    ...episode,
    title,
    seriesTitle,
    publishDate: effectivePublishDate,
    publishSlot,
  };
  const validation = validateEpisodeStandard(currentEpMock);
  const previewMasterFileName = generateMasterEpisodeFileName(
    episode.id,
    effectivePublishDate,
    publishSlot,
    title.trim() || episode.title
  );
  const hasDateOrSlotChanged =
    effectivePublishDate !== episode.publishDate ||
    publishSlot !== episode.publishSlot;

  const handleTitleInputChange = (nextTitle: string) => {
    onChangeTitle(nextTitle);
    if (!isManualSeriesOverride) {
      const derived = deriveSeriesTitleFromEpisodeTitle(nextTitle, seriesTitle);
      onChangeSeriesTitle(derived);
    }
  };

  const templatePreview = formatEpisodeToStandardTemplate(
    currentEpMock,
    DEFAULT_TEMPLATE_OPTIONS
  );

  const handleAutoFormatTitle = () => {
    const formattedTitle = validation.suggestedTitle;
    onChangeTitle(formattedTitle);
    const derivedSeries = deriveSeriesTitleFromEpisodeTitle(formattedTitle);
    onChangeSeriesTitle(derivedSeries);
    setIsManualSeriesOverride(false);
  };

  const handleApplyStandardTemplate = () => {
    onChangeTitle(templatePreview.afterTitle);
    onChangeSeriesTitle(templatePreview.afterSeriesTitle);
    setIsManualSeriesOverride(false);
  };

  const handleToggleAutoSync = () => {
    if (isManualSeriesOverride) {
      const derived = deriveSeriesTitleFromEpisodeTitle(title, seriesTitle);
      onChangeSeriesTitle(derived);
      setIsManualSeriesOverride(false);
    } else {
      setIsManualSeriesOverride(true);
    }
  };

  return (
    <div className="bg-gradient-to-br from-sky-50/55 via-white/95 to-pink-50/50 border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-2xs">
      {/* Unboxed Identity Line */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
        <span className="font-mono font-bold text-indigo-700 tabular-nums">
          {episode.id}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="font-semibold text-emerald-700">
          {mainTag?.name || 'หมวด'} EP.{episode.categoryEpisodeNo || 1}
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="font-mono tabular-nums text-slate-600">
          {formatThaiDate(effectivePublishDate)} (
          {publishSlot === 'MORNING_0600' ? '06:00' : '18:00'})
        </span>
      </div>

      {/* Validation Alert */}
      {!validation.isStandard && (
        <div className="p-2.5 rounded-xl bg-amber-50/90 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {validation.hasMissingTitle && 'ยังไม่ได้ตั้งชื่อ · '}
              {validation.hasNon5Rank && 'ขาดคำว่า "5 อันดับ" · '}
              {validation.hasIncompleteSlots &&
                `ฟุต ${validation.filledSlotCount}/5`}
            </span>
          </div>

          {(validation.hasMissingTitle || validation.hasNon5Rank) && (
            <button
              type="button"
              onClick={handleAutoFormatTitle}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-100/70 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer shrink-0"
              title="เติมคำว่า '5 อันดับ' นำหน้าชื่ออัตโนมัติ"
            >
              <Wand2 className="w-3.5 h-3.5 text-amber-600" />
              <span>เติม &ldquo;5 อันดับ&rdquo;</span>
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {/* Episode Title */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5 text-indigo-500" />
              <span>ชื่อคลิปหลัก</span>
            </label>

            {templatePreview.needsUpdate && (
              <button
                type="button"
                onClick={handleApplyStandardTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-[11px] font-bold transition-colors cursor-pointer"
                title={`ปรับเป็น: ${templatePreview.afterTitle}`}
              >
                <Wand2 className="w-3 h-3" />
                <span>จัดรูปแบบ EP.n</span>
              </button>
            )}
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleInputChange(e.target.value)}
            placeholder="5 อันดับ ... สุดฮา! EP.1"
            className="w-full px-3.5 py-2 text-xs sm:text-sm font-bold bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-900"
          />
        </div>

        {/* Series Title */}
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>ชื่อซีรีส์</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
                {isManualSeriesOverride ? (
                  <>
                    <Unlink className="w-3 h-3 text-amber-500" />
                    <span>กำหนดเอง</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3 h-3 text-emerald-500" />
                    <span>ซิงก์อัตโนมัติ</span>
                  </>
                )}
              </span>
            </label>

            <button
              type="button"
              onClick={handleToggleAutoSync}
              className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
            >
              {isManualSeriesOverride ? 'ซิงก์ตามชื่อคลิป' : 'แก้แยกเอง'}
            </button>
          </div>

          <input
            type="text"
            value={seriesTitle}
            disabled={!isManualSeriesOverride}
            onChange={(e) => onChangeSeriesTitle(e.target.value)}
            placeholder="5 อันดับ ..."
            className={`w-full px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-colors ${
              isManualSeriesOverride
                ? 'bg-white border-indigo-100/90 focus:outline-hidden focus:border-indigo-400 text-slate-900'
                : 'bg-slate-100/80 border-slate-200/80 text-slate-500 cursor-not-allowed'
            }`}
          />
        </div>

        {/* Publish Date & Slot */}
        <div className="pt-2 border-t border-indigo-100/70 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                <span>วันที่เผยแพร่</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-indigo-600 font-semibold">
                {publishDate ? formatThaiDate(publishDate) : '—'}
              </span>
            </div>
            <input
              type="date"
              value={publishDate}
              onChange={(e) => onChangePublishDate(e.target.value)}
              className="w-full px-3.5 py-2 text-xs sm:text-sm font-mono tabular-nums font-bold bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-900"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>รอบเวลา</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangePublishSlot('MORNING_0600')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  publishSlot === 'MORNING_0600'
                    ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-2xs'
                    : 'bg-white text-slate-600 border-indigo-100/90 hover:bg-slate-50'
                }`}
              >
                <Sun className="w-3.5 h-3.5 text-amber-500" />
                <span>เช้า 06:00</span>
              </button>

              <button
                type="button"
                onClick={() => onChangePublishSlot('EVENING_1800')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  publishSlot === 'EVENING_1800'
                    ? 'bg-sky-50 text-sky-800 border-sky-300 shadow-2xs'
                    : 'bg-white text-slate-600 border-indigo-100/90 hover:bg-slate-50'
                }`}
              >
                <Moon className="w-3.5 h-3.5 text-indigo-500" />
                <span>เย็น 18:00</span>
              </button>
            </div>
          </div>

          {/* Master Filename Preview */}
          <div
            className={`md:col-span-2 rounded-xl border px-3 py-2 text-[11px] flex items-center gap-2 min-w-0 ${
              hasDateOrSlotChanged
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                : 'bg-white/90 border-indigo-100/80 text-slate-500'
            }`}
          >
            <FileVideo className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            <span
              className="font-mono truncate font-semibold text-slate-700"
              title={previewMasterFileName}
            >
              {previewMasterFileName}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
