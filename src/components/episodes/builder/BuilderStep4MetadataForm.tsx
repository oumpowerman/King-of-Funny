import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  Check,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Folder,
  Loader2,
  Video,
  Mic,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { PublishSlot } from '../../../types/episode.types';
import { EpisodeIdentityDuplicateResult } from '../../../utils/episodeGuardEngine';
import {
  EpisodeServerConflictBanner,
  EpisodeServerSaveFeedback,
} from '../EpisodeServerConflictBanner';
import {
  BuilderSeriesCatalogItem,
  BuilderSeriesMode,
  RankNumber,
} from './builder.types';
import { BuilderSeriesSelectorBar } from './BuilderSeriesSelectorBar';
import { SeriesLookbackSlotViolation } from './seriesLookbackEngine';

interface BuilderStep4MetadataFormProps {
  isOpen: boolean;
  onToggle: () => void;
  nextEpisodeId: string;
  selectedCount: number;
  previewMasterFileName: string;
  title: string;
  onChangeTitle: (val: string) => void;
  isTitleManuallyEdited?: boolean;
  standardizedTitlePreview?: string;
  onResetTitleToStandard?: () => void;
  seriesCatalog: BuilderSeriesCatalogItem[];
  seriesMode: BuilderSeriesMode;
  activeExistingSeries: BuilderSeriesCatalogItem | null;
  customSeriesName: string;
  effectiveSeriesName: string;
  autoEpisodeNo: number;
  effectiveEpisodeNo: number;
  isManualEpisodeNo: boolean;
  isDuplicateEpisodeNo: boolean;
  identityDuplicate?: EpisodeIdentityDuplicateResult;
  lookbackViolations?: SeriesLookbackSlotViolation[];
  missingSelectedSlots?: Array<{ rank: RankNumber; footageId: string }>;
  onClearMissingSelectedSlots?: () => void;
  serverSaveFeedback?: EpisodeServerSaveFeedback | null;
  onDismissServerSaveFeedback?: () => void;
  onApplySuggestedNextEpisodeNo?: (nextEpNo: number) => void;
  isSavingEpisode?: boolean;
  existingSeriesEpisodesCount: number;
  latestSeriesEpisodeNo: number;
  matchingExistingSeriesForNewName: BuilderSeriesCatalogItem | null;
  onSelectExistingSeries: (seriesKey: string) => void;
  onSwitchToNewSeries: (initialName?: string) => void;
  onChangeCustomSeriesName: (val: string) => void;
  onChangeEpisodeNo: (epNo: number) => void;
  onResetAutoEpisodeNo: () => void;
  onJumpToStep1?: () => void;
  publishDate: string;
  onChangePublishDate: (val: string) => void;
  publishSlot: PublishSlot;
  onChangePublishSlot: (val: PublishSlot) => void;
  isOptionalMasterOpen: boolean;
  onToggleOptionalMaster: () => void;
  masterDriveUrl: string;
  onChangeMasterDriveUrl: (val: string) => void;
  youtubeUrl: string;
  onChangeYoutubeUrl: (val: string) => void;
  facebookUrl: string;
  onChangeFacebookUrl: (val: string) => void;
  tiktokUrl?: string;
  onChangeTiktokUrl?: (val: string) => void;
  instagramUrl?: string;
  onChangeInstagramUrl?: (val: string) => void;
  introMascotScript: string;
  onChangeIntroMascotScript: (val: string) => void;
  outroMascotScript: string;
  onChangeOutroMascotScript: (val: string) => void;
  onSubmitEpisode: (e: React.FormEvent) => void;
}

const SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const BuilderStep4MetadataForm: React.FC<
  BuilderStep4MetadataFormProps
> = ({
  isOpen,
  onToggle,
  nextEpisodeId,
  selectedCount,
  previewMasterFileName,
  title,
  onChangeTitle,
  isTitleManuallyEdited = false,
  standardizedTitlePreview = '',
  onResetTitleToStandard,
  seriesCatalog,
  seriesMode,
  activeExistingSeries,
  customSeriesName,
  effectiveSeriesName,
  autoEpisodeNo,
  effectiveEpisodeNo,
  isManualEpisodeNo,
  isDuplicateEpisodeNo,
  identityDuplicate,
  lookbackViolations = [],
  missingSelectedSlots = [],
  onClearMissingSelectedSlots,
  serverSaveFeedback = null,
  onDismissServerSaveFeedback,
  onApplySuggestedNextEpisodeNo,
  isSavingEpisode = false,
  existingSeriesEpisodesCount,
  latestSeriesEpisodeNo,
  matchingExistingSeriesForNewName,
  onSelectExistingSeries,
  onSwitchToNewSeries,
  onChangeCustomSeriesName,
  onChangeEpisodeNo,
  onResetAutoEpisodeNo,
  onJumpToStep1,
  publishDate,
  onChangePublishDate,
  publishSlot,
  onChangePublishSlot,
  isOptionalMasterOpen,
  onToggleOptionalMaster,
  masterDriveUrl,
  onChangeMasterDriveUrl,
  youtubeUrl,
  onChangeYoutubeUrl,
  facebookUrl,
  onChangeFacebookUrl,
  tiktokUrl = '',
  onChangeTiktokUrl,
  instagramUrl = '',
  onChangeInstagramUrl,
  introMascotScript,
  onChangeIntroMascotScript,
  outroMascotScript,
  onChangeOutroMascotScript,
  onSubmitEpisode,
}) => {
  const isHardBlocked = Boolean(identityDuplicate?.hasDuplicate);
  const isTitleHardBlocked = Boolean(identityDuplicate?.isTitleDuplicate);
  const hasMissingSlots = missingSelectedSlots.length > 0;
  const canSubmit =
    selectedCount === 5 &&
    !isHardBlocked &&
    !hasMissingSlots &&
    !isSavingEpisode;

  return (
    <motion.form
      layout="position"
      transition={{ duration: 0.28, ease: SLIDE_EASE }}
      onSubmit={onSubmitEpisode}
      className={`ios-glass-panel rounded-2xl border p-4 sm:p-5 ${
        isOpen
          ? 'border-indigo-200/90'
          : 'border-white/90 hover:border-indigo-200/80'
      }`}
    >
      {/* Persistent Accordion Header Bar */}
      <div
        onClick={!isOpen ? onToggle : undefined}
        role={!isOpen ? 'button' : undefined}
        tabIndex={!isOpen ? 0 : undefined}
        onKeyDown={
          !isOpen
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggle();
                }
              }
            : undefined
        }
        className={`flex flex-wrap items-center justify-between gap-2 ${
          !isOpen ? 'cursor-pointer' : ''
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs min-w-0">
          <span
            className={`px-2.5 py-1 rounded-lg font-bold shrink-0 ${
              isOpen
                ? 'ios-primary-btn text-white'
                : 'bg-indigo-50/90 text-indigo-700 border border-indigo-200/70'
            }`}
          >
            ขั้นที่ 3
          </span>

          {isOpen ? (
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900">
                ข้อมูลตอน &amp; บันทึก
              </h2>
              <p className="text-[11px] font-mono text-slate-500 truncate">
                {previewMasterFileName}
              </p>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-wrap items-center gap-2 min-w-0"
            >
              <span className="font-bold text-slate-900 truncate max-w-md">
                {title || 'ยังไม่ระบุชื่อคลิป'}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                {publishDate} ({publishSlot === 'MORNING_0600' ? '06:00' : '18:00'})
              </span>
            </motion.div>
          )}
        </div>

        {isOpen ? (
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onToggleOptionalMaster}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-slate-700 bg-white/85 hover:bg-indigo-50/80 rounded-xl cursor-pointer border border-indigo-100/90"
          >
            {isOptionalMasterOpen ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>ซ่อนลิงก์/บทพากย์</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" />
                <span>ลิงก์ &amp; บทพากย์</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </motion.button>
        ) : (
          <ChevronDown
            className="w-4 h-4 text-slate-400 shrink-0"
            aria-hidden="true"
          />
        )}
      </div>

      {/* Animated Slide Up / Down Accordion Body */}
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            key="step4-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: SLIDE_EASE }}
            className="overflow-hidden"
          >
            <motion.div
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -10, opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
              className="pt-4 space-y-4"
            >
              {/* Compact Series Summary + Editable EP Stepper */}
              <BuilderSeriesSelectorBar
                variant="step3"
                seriesCatalog={seriesCatalog}
                seriesMode={seriesMode}
                activeExistingSeries={activeExistingSeries}
                customSeriesName={customSeriesName}
                effectiveSeriesName={effectiveSeriesName}
                autoEpisodeNo={autoEpisodeNo}
                effectiveEpisodeNo={effectiveEpisodeNo}
                isManualEpisodeNo={isManualEpisodeNo}
                isDuplicateEpisodeNo={isDuplicateEpisodeNo}
                identityDuplicate={identityDuplicate}
                lookbackViolationsCount={lookbackViolations.length}
                existingSeriesEpisodesCount={existingSeriesEpisodesCount}
                latestSeriesEpisodeNo={latestSeriesEpisodeNo}
                matchingExistingSeriesForNewName={matchingExistingSeriesForNewName}
                nextEpisodeId={nextEpisodeId}
                onSelectExistingSeries={onSelectExistingSeries}
                onSwitchToNewSeries={onSwitchToNewSeries}
                onChangeCustomSeriesName={onChangeCustomSeriesName}
                onChangeEpisodeNo={onChangeEpisodeNo}
                onResetAutoEpisodeNo={onResetAutoEpisodeNo}
                onJumpToStep1={onJumpToStep1}
              />

              {/* Core Required Episode Fields */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 bg-white/75 border border-indigo-100/85 rounded-xl p-4">
                <div className="md:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-bold text-slate-800">
                      ชื่อคลิป *
                    </label>
                    {isTitleManuallyEdited &&
                      standardizedTitlePreview &&
                      title.trim() !== standardizedTitlePreview.trim() &&
                      onResetTitleToStandard && (
                        <button
                          type="button"
                          onClick={onResetTitleToStandard}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                          title={standardizedTitlePreview}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ใช้ชื่อมาตรฐาน (EP.{effectiveEpisodeNo})</span>
                        </button>
                      )}
                  </div>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => onChangeTitle(e.target.value)}
                    placeholder="เช่น 5 อันดับ คนไทยเป็นคนตลก EP.12"
                    className={`w-full px-3 py-2 text-xs sm:text-sm font-semibold border rounded-xl focus:outline-none text-slate-900 placeholder:text-slate-400 ${
                      isTitleHardBlocked
                        ? 'bg-rose-50/80 border-rose-300 text-rose-900 focus:border-rose-400'
                        : 'bg-white/90 border-indigo-100/90 focus:bg-white focus:border-indigo-400'
                    }`}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    วันที่โพสต์
                  </label>
                  <input
                    type="date"
                    value={publishDate}
                    onChange={(e) => onChangePublishDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white/90 border border-indigo-100/90 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900"
                  />
                </div>

                <div className="md:col-span-3">
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    รอบเวลา
                  </label>
                  <select
                    value={publishSlot}
                    onChange={(e) =>
                      onChangePublishSlot(e.target.value as PublishSlot)
                    }
                    className="w-full px-3 py-2 text-xs font-semibold bg-white/90 border border-indigo-100/90 rounded-xl focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 cursor-pointer"
                  >
                    <option value="MORNING_0600">รอบเช้า 06:00 น.</option>
                    <option value="EVENING_1800">รอบเย็น 18:00 น.</option>
                  </select>
                </div>
              </div>

              {/* Hard-Block Title Duplicate Alert */}
              {isTitleHardBlocked && identityDuplicate?.duplicateMessage && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold">
                      {identityDuplicate.duplicateMessage}
                    </span>
                  </div>
                  {onResetTitleToStandard &&
                    standardizedTitlePreview &&
                    title.trim() !== standardizedTitlePreview.trim() && (
                      <button
                        type="button"
                        onClick={onResetTitleToStandard}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        ใช้ชื่อมาตรฐาน
                      </button>
                    )}
                </div>
              )}

              {/* Ghost / Deleted Footage Slot Alert */}
              {hasMissingSlots && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold tabular-nums">
                      พบฟุตเทจที่ถูกลบออกจากคลังแล้วใน{' '}
                      {missingSelectedSlots
                        .map((s) => `อันดับ #${s.rank} (${s.footageId})`)
                        .join(', ')}
                    </span>
                  </div>
                  {onClearMissingSelectedSlots && (
                    <button
                      type="button"
                      onClick={onClearMissingSelectedSlots}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>ล้างช่องที่ถูกลบ</span>
                    </button>
                  )}
                </div>
              )}

              {/* Collapsible Optional Links & Mascot Scripts */}
              <AnimatePresence initial={false}>
                {isOptionalMasterOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: SLIDE_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="bg-white/75 border border-indigo-100/85 rounded-xl p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Folder className="w-3.5 h-3.5 text-sky-500" />
                            <span>Google Drive</span>
                          </label>
                          <input
                            type="url"
                            value={masterDriveUrl}
                            onChange={(e) =>
                              onChangeMasterDriveUrl(e.target.value)
                            }
                            placeholder="https://drive.google.com/..."
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Video className="w-3.5 h-3.5 text-rose-500" />
                            <span>YouTube</span>
                          </label>
                          <input
                            type="url"
                            value={youtubeUrl}
                            onChange={(e) => onChangeYoutubeUrl(e.target.value)}
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Video className="w-3.5 h-3.5 text-blue-600" />
                            <span>Facebook</span>
                          </label>
                          <input
                            type="url"
                            value={facebookUrl}
                            onChange={(e) =>
                              onChangeFacebookUrl(e.target.value)
                            }
                            placeholder="https://www.facebook.com/..."
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Video className="w-3.5 h-3.5 text-indigo-600" />
                            <span>TikTok</span>
                          </label>
                          <input
                            type="url"
                            value={tiktokUrl}
                            onChange={(e) =>
                              onChangeTiktokUrl && onChangeTiktokUrl(e.target.value)
                            }
                            placeholder="https://www.tiktok.com/..."
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Video className="w-3.5 h-3.5 text-fuchsia-500" />
                            <span>Instagram</span>
                          </label>
                          <input
                            type="url"
                            value={instagramUrl}
                            onChange={(e) =>
                              onChangeInstagramUrl && onChangeInstagramUrl(e.target.value)
                            }
                            placeholder="https://www.instagram.com/reel/..."
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900 placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-indigo-100/75">
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Mic className="w-3.5 h-3.5 text-violet-500" />
                            <span>บทเปิด (Intro)</span>
                          </label>
                          <input
                            type="text"
                            value={introMascotScript}
                            onChange={(e) =>
                              onChangeIntroMascotScript(e.target.value)
                            }
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1">
                            <Mic className="w-3.5 h-3.5 text-violet-500" />
                            <span>บทปิด (Outro)</span>
                          </label>
                          <input
                            type="text"
                            value={outroMascotScript}
                            onChange={(e) =>
                              onChangeOutroMascotScript(e.target.value)
                            }
                            className="w-full px-3 py-1.5 text-xs bg-white/90 border border-indigo-100/90 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-400 text-slate-900"
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Server-Side Concurrency Conflict / Fail-Closed Error Recovery Banner */}
              <EpisodeServerConflictBanner
                feedback={serverSaveFeedback}
                onApplySuggestedEpisodeNo={onApplySuggestedNextEpisodeNo}
                onDismiss={onDismissServerSaveFeedback}
              />

              {/* Submit Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3 pt-1">
                <div className="text-xs font-semibold">
                  {hasMissingSlots ? (
                    <span className="text-rose-600 font-mono tabular-nums">
                      มี {missingSelectedSlots.length} อันดับที่ถูกลบออกจากคลัง
                    </span>
                  ) : selectedCount < 5 ? (
                    <span className="text-rose-600 font-mono tabular-nums">
                      ขาดอีก {5 - selectedCount} อันดับ
                    </span>
                  ) : isHardBlocked ? (
                    <span className="text-rose-600 inline-flex items-center gap-1">
                      <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                      <span>ชื่อคลิปหรือเลข EP ซ้ำ</span>
                    </span>
                  ) : (
                    <span className="text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>ครบ 5 อันดับ</span>
                    </span>
                  )}
                </div>

                <motion.button
                  type="submit"
                  whileHover={{ scale: canSubmit ? 1.02 : 1 }}
                  whileTap={{ scale: canSubmit ? 0.97 : 1 }}
                  disabled={!canSubmit}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold text-white ios-primary-btn disabled:opacity-40 disabled:cursor-not-allowed rounded-xl whitespace-nowrap cursor-pointer"
                >
                  {isSavingEpisode ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>กำลังบันทึก...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>บันทึกคลิป ({nextEpisodeId})</span>
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.form>
  );
};
