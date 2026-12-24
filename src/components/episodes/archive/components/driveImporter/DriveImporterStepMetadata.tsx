import React, { useRef } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Clapperboard,
  CloudUpload,
  FileVideo,
  Info,
  Link2,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  EpisodeWorkflowStage,
  PublishSlot,
} from '../../../../../types/episode.types';
import type { CategoryTag } from '../../../../../types/tag.types';
import type { CoverChannelOption } from '../../../../../services/episodeCoverDriveService';
import type { EpisodeMediaUploadProgress } from '../../../../../services/episodeMediaDriveService';
import type { EpisodeValidationReport } from '../../../../../utils/collisionDetector';
import type { DriveEpisodeDuplicateCheckResult } from '../../../../../utils/driveEpisodeDuplicateCheck';
import { formatDriveFileSize } from '../../../../../utils/driveEpisodeImporterHelpers';
import type { SimilarSeriesSuggestion } from '../../../../../utils/episodeGuardEngine';
import { CollisionWarningBanner } from '../../../CollisionWarningBanner';
import {
  EpisodeServerConflictBanner,
  EpisodeServerSaveFeedback,
} from '../../../EpisodeServerConflictBanner';
import type { BuilderSeriesCatalogItem } from '../../../builder/builder.types';
import type { SeriesLookbackSlotViolation } from '../../../builder/seriesLookbackEngine';
import type { MissingDriveVaultSlot } from '../../hooks/useDriveImporterGuard';
import type { CategoryRankingItem } from '../../hooks/useMasterArchiveMetrics';
import type { DriveMasterAttachMode } from '../../hooks/useDriveEpisodeImporter';

interface DriveImporterStepMetadataProps {
  filledRanksCount: number;
  categoryRanking: CategoryRankingItem[];
  tier1Tags: CategoryTag[];
  selectedSeriesKey: string;
  onSelectSeriesKey: (key: string) => void;
  customSeriesName: string;
  onChangeCustomSeriesName: (name: string) => void;
  mainCategoryTagId: string;
  onChangeMainCategoryTagId: (tagId: string) => void;
  episodeNo: number;
  onChangeEpisodeNo: (epNo: number) => void;
  onPickSuggestedEpisodeNo: (epNo: number) => void;
  duplicateCheck: DriveEpisodeDuplicateCheckResult;
  title: string;
  onChangeTitle: (title: string) => void;
  publishDate: string;
  onChangePublishDate: (date: string) => void;
  publishSlot: PublishSlot;
  onChangePublishSlot: (slot: PublishSlot) => void;
  workflowStage: EpisodeWorkflowStage;
  onChangeWorkflowStage: (stage: EpisodeWorkflowStage) => void;
  // Master Video attachment / upload
  masterMode: DriveMasterAttachMode;
  onChangeMasterMode: (mode: DriveMasterAttachMode) => void;
  masterLocalFile: File | null;
  onChangeMasterLocalFile: (file: File | null) => void;
  masterDriveLinkInput: string;
  onChangeMasterDriveLinkInput: (val: string) => void;
  channelOptions: CoverChannelOption[];
  selectedChannelId: string;
  onChangeSelectedChannelId: (channelId: string) => void;
  isSaving: boolean;
  savePhaseLabel: string;
  uploadProgress: EpisodeMediaUploadProgress | null;
  saveFeedback: EpisodeServerSaveFeedback | null;
  onDismissSaveFeedback?: () => void;
  onCancelUpload: () => void;
  validationReport?: EpisodeValidationReport;
  lookbackViolations?: SeriesLookbackSlotViolation[];
  matchingExistingSeriesForNewName?: BuilderSeriesCatalogItem | null;
  similarExistingSeriesForNewName?: SimilarSeriesSuggestion[];
  missingSelectedVaultSlots?: MissingDriveVaultSlot[];
  onClearMissingVaultSlots?: () => void;
}

export const DriveImporterStepMetadata: React.FC<
  DriveImporterStepMetadataProps
> = ({
  filledRanksCount,
  categoryRanking,
  tier1Tags,
  selectedSeriesKey,
  onSelectSeriesKey,
  customSeriesName,
  onChangeCustomSeriesName,
  mainCategoryTagId,
  onChangeMainCategoryTagId,
  episodeNo,
  onChangeEpisodeNo,
  onPickSuggestedEpisodeNo,
  duplicateCheck,
  title,
  onChangeTitle,
  publishDate,
  onChangePublishDate,
  publishSlot,
  onChangePublishSlot,
  workflowStage,
  onChangeWorkflowStage,
  masterMode,
  onChangeMasterMode,
  masterLocalFile,
  onChangeMasterLocalFile,
  masterDriveLinkInput,
  onChangeMasterDriveLinkInput,
  channelOptions,
  selectedChannelId,
  onChangeSelectedChannelId,
  isSaving,
  savePhaseLabel,
  uploadProgress,
  saveFeedback,
  onDismissSaveFeedback,
  onCancelUpload,
  validationReport,
  lookbackViolations = [],
  matchingExistingSeriesForNewName = null,
  similarExistingSeriesForNewName = [],
  missingSelectedVaultSlots = [],
  onClearMissingVaultSlots,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="space-y-4">
      {filledRanksCount < 5 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/75 px-3.5 py-2 flex items-center gap-2 text-xs text-amber-950 font-medium">
          <Info className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            กำลังสร้าง EP ด้วย{' '}
            <span className="font-mono tabular-nums font-bold">
              {filledRanksCount}/5
            </span>{' '}
            อันดับ (ช่องที่เว้นว่างไว้จะถูกบันทึกเป็นช่องว่างและสามารถมาเติมเพิ่มภายหลังได้)
          </span>
        </div>
      )}

      {/* Live Collision & Series 5-EP Lookback Guard Banner */}
      {validationReport && (
        <CollisionWarningBanner
          report={validationReport}
          selectedCount={filledRanksCount}
          lookbackViolations={lookbackViolations}
          defaultComparisonExpanded={false}
        />
      )}

      {/* Ghost / Deleted Vault Footage Alert */}
      {missingSelectedVaultSlots.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold tabular-nums">
              พบฟุตเทจที่ถูกลบออกจากคลังแล้วใน{' '}
              {missingSelectedVaultSlots
                .map((s) => `อันดับ #${s.rank} (${s.footageId})`)
                .join(', ')}
            </span>
          </div>
          {onClearMissingVaultSlots && (
            <button
              type="button"
              onClick={onClearMissingVaultSlots}
              disabled={isSaving}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3 h-3" />
              <span>ล้างช่องที่ถูกลบ</span>
            </button>
          )}
        </div>
      )}
      {/* Section 1: Series, EP No, Title, Schedule */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-7 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            รายการ / ซีรีส์
          </label>
          <select
            value={selectedSeriesKey}
            onChange={(e) => onSelectSeriesKey(e.target.value)}
            disabled={isSaving}
            className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
          >
            <option value="__NEW__">+ สร้างชื่อรายการใหม่</option>
            {categoryRanking.map((series) => (
              <option key={series.seriesKey} value={series.seriesKey}>
                {series.fullSeriesTitle} ({series.episodeCount} ตอน)
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-5 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            หมวดหมู่หลัก (ใช้ติดแท็กฟุตใหม่)
          </label>
          <select
            value={mainCategoryTagId}
            onChange={(e) => onChangeMainCategoryTagId(e.target.value)}
            disabled={isSaving}
            className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
          >
            {tier1Tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
        </div>

        {selectedSeriesKey === '__NEW__' && (
          <div className="sm:col-span-12 space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              ชื่อรายการใหม่ (เช่น คนไทยเป็นคนตลก)
            </label>
            <input
              type="text"
              value={customSeriesName}
              onChange={(e) => onChangeCustomSeriesName(e.target.value)}
              disabled={isSaving}
              placeholder="กรอกชื่อรายการ..."
              className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
            />

            {matchingExistingSeriesForNewName && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-[11px] text-amber-900">
                <span className="min-w-0">
                  พบในคลัง:{' '}
                  <strong>
                    {matchingExistingSeriesForNewName.fullSeriesTitle}
                  </strong>{' '}
                  <span className="font-mono tabular-nums">
                    (ล่าสุด EP.{matchingExistingSeriesForNewName.maxEpisodeNo})
                  </span>
                </span>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() =>
                    onSelectSeriesKey(
                      matchingExistingSeriesForNewName.seriesKey
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  ใช้ซีรีส์นี้ → EP.
                  {matchingExistingSeriesForNewName.nextEpisodeNo}
                </button>
              </div>
            )}

            {!matchingExistingSeriesForNewName &&
              similarExistingSeriesForNewName.length > 0 && (
                <div className="px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-[11px] text-amber-900 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>ชื่อคล้ายซีรีส์เดิมในคลัง:</span>
                  </div>
                  <div className="space-y-1">
                    {similarExistingSeriesForNewName.map(
                      ({ item, similarityPercent }) => (
                        <div
                          key={item.seriesKey}
                          className="flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <strong className="truncate max-w-[260px]">
                              {item.fullSeriesTitle}
                            </strong>
                            <span className="font-mono tabular-nums text-amber-700 shrink-0">
                              ({similarityPercent}% · ล่าสุด EP.
                              {item.maxEpisodeNo})
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => onSelectSeriesKey(item.seriesKey)}
                            className="px-2.5 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            ใช้ซีรีส์นี้ → EP.{item.nextEpisodeNo}
                          </button>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
          </div>
        )}

        <div className="sm:col-span-3 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            เลขตอน (EP.)
          </label>
          <input
            type="number"
            min={1}
            value={episodeNo}
            onChange={(e) => onChangeEpisodeNo(Number(e.target.value))}
            disabled={isSaving}
            className={`w-full px-3 py-2 rounded-xl border text-xs font-mono tabular-nums font-bold text-slate-900 focus:outline-none min-h-[40px] ${
              duplicateCheck.isNumberDuplicate
                ? 'bg-rose-50/50 border-rose-400 focus:border-rose-500 text-rose-900'
                : 'bg-white border-indigo-200/90 focus:border-indigo-400'
            }`}
          />
        </div>

        <div className="sm:col-span-9 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            ชื่อตอน (Title)
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            disabled={isSaving}
            placeholder="5 อันดับ ... สุดฮา! EP.1"
            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold text-slate-900 focus:outline-none min-h-[40px] ${
              duplicateCheck.isTitleDuplicate
                ? 'bg-rose-50/50 border-rose-400 focus:border-rose-500 text-rose-900'
                : 'bg-white border-indigo-200/90 focus:border-indigo-400'
            }`}
          />
        </div>

        {/* Real-time EP Duplicate Guard & Missing Sequence Helper */}
        {(duplicateCheck.hasDuplicate ||
          duplicateCheck.seriesEpisodeCount > 0) && (
          <div className="sm:col-span-12 space-y-2">
            {duplicateCheck.hasDuplicate ? (
              <div className="rounded-xl border border-rose-300 bg-rose-50/85 px-3.5 py-2.5 space-y-1.5 text-xs text-rose-900">
                <div className="flex items-start gap-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div>
                      {duplicateCheck.duplicateMessage ||
                        'พบเลข EP หรือชื่อตอนซ้ำในซีรีส์นี้'}
                    </div>
                    <div className="text-[11px] font-medium text-rose-700">
                      ห้ามสร้าง EP ซ้ำ กรุณาเปลี่ยนเลขตอนหรือชื่อตอนให้ไม่ซ้ำก่อนบันทึก (สามารถข้ามเลขตอนได้)
                    </div>
                  </div>
                </div>

                {duplicateCheck.seriesEpisodeCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-6 pt-0.5">
                    <span className="text-[11px] font-semibold text-rose-800">
                      {duplicateCheck.audit.missingEpisodeNos.length > 0
                        ? 'เลือกเลขที่ขาดหรือถัดไป:'
                        : 'ใช้เลขถัดไป:'}
                    </span>
                    {duplicateCheck.audit.missingEpisodeNos
                      .slice(0, 8)
                      .map((missingNo) => (
                        <button
                          key={missingNo}
                          type="button"
                          onClick={() => onPickSuggestedEpisodeNo(missingNo)}
                          disabled={isSaving}
                          className="px-2 py-0.5 rounded-md bg-white hover:bg-indigo-50 text-indigo-700 border border-rose-200 font-mono tabular-nums text-[11px] font-bold cursor-pointer"
                        >
                          EP.{missingNo}
                        </button>
                      ))}
                    <button
                      type="button"
                      onClick={() =>
                        onPickSuggestedEpisodeNo(
                          duplicateCheck.audit.nextSequentialEpisodeNo
                        )
                      }
                      disabled={isSaving}
                      className="px-2 py-0.5 rounded-md bg-white hover:bg-indigo-50 text-slate-700 border border-rose-200 font-mono tabular-nums text-[11px] font-bold cursor-pointer"
                    >
                      ถัดไป EP.{duplicateCheck.audit.nextSequentialEpisodeNo}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-indigo-100/90 bg-slate-50/75 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-600">
                  <span className="font-mono tabular-nums font-semibold text-slate-700">
                    ซีรีส์นี้มีแล้ว {duplicateCheck.seriesEpisodeCount} ตอน (สูงสุด EP.
                    {duplicateCheck.audit.maxEpisodeNo})
                  </span>
                  {duplicateCheck.isSkippingNumber && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-indigo-700">
                        ข้ามไป EP.{episodeNo} (ยังไม่ซ้ำ · บันทึกได้)
                      </span>
                    </>
                  )}
                  {duplicateCheck.isFillingMissing && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-semibold text-emerald-700">
                        กำลังเติม EP.{episodeNo} ที่ขาดอยู่
                      </span>
                    </>
                  )}
                </div>

                {duplicateCheck.audit.missingEpisodeNos.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-slate-500 font-semibold">
                      เลขที่ขาด:
                    </span>
                    {duplicateCheck.audit.missingEpisodeNos
                      .slice(0, 6)
                      .map((missingNo) => (
                        <button
                          key={missingNo}
                          type="button"
                          onClick={() => onPickSuggestedEpisodeNo(missingNo)}
                          disabled={isSaving}
                          className={`px-2 py-0.5 rounded-md border font-mono tabular-nums font-bold cursor-pointer ${
                            episodeNo === missingNo
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white hover:bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          EP.{missingNo}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="sm:col-span-4 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            วันที่เผยแพร่
          </label>
          <input
            type="date"
            value={publishDate}
            onChange={(e) => onChangePublishDate(e.target.value)}
            disabled={isSaving}
            className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
          />
        </div>

        <div className="sm:col-span-4 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            รอบลงคลิป
          </label>
          <select
            value={publishSlot}
            onChange={(e) => onChangePublishSlot(e.target.value as PublishSlot)}
            disabled={isSaving}
            className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
          >
            <option value="MORNING_0600">รอบเช้า 06:00 น.</option>
            <option value="EVENING_1800">รอบเย็น 18:00 น.</option>
          </select>
        </div>

        <div className="sm:col-span-4 space-y-1">
          <label className="block text-xs font-bold text-slate-700">
            สถานะเริ่มต้น
          </label>
          <select
            value={workflowStage}
            onChange={(e) =>
              onChangeWorkflowStage(e.target.value as EpisodeWorkflowStage)
            }
            disabled={isSaving}
            className="w-full px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs font-semibold text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
          >
            <option value="3_VIDEO_EDITING">กำลังตัดต่อ / รอ Master</option>
            <option value="4_PUBLISHED">พร้อมเผยแพร่ (เสร็จสมบูรณ์)</option>
          </select>
        </div>
      </div>

      {/* Section 2: Master Edited Video (คลิปหลังตัดเสร็จ) */}
      <div className="pt-3 border-t border-indigo-100/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <Clapperboard className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>คลิปหลังตัดเสร็จ (Master MP4)</span>
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onChangeMasterMode('NONE')}
              disabled={isSaving}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                masterMode === 'NONE'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              ยังไม่แนบ
            </button>
            <button
              type="button"
              onClick={() => onChangeMasterMode('UPLOAD_FILE')}
              disabled={isSaving}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                masterMode === 'UPLOAD_FILE'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              อัปโหลดขึ้น Drive
            </button>
            <button
              type="button"
              onClick={() => onChangeMasterMode('DRIVE_LINK')}
              disabled={isSaving}
              className={`px-2.5 py-1 rounded-md cursor-pointer ${
                masterMode === 'DRIVE_LINK'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600'
              }`}
            >
              วางลิงก์ Drive
            </button>
          </div>
        </div>

        {masterMode === 'UPLOAD_FILE' && (
          <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <label className="text-[11px] font-bold text-slate-600 shrink-0">
                  ช่องปลายทาง:
                </label>
                <select
                  value={selectedChannelId}
                  onChange={(e) => onChangeSelectedChannelId(e.target.value)}
                  disabled={isSaving}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-slate-900 min-w-0"
                >
                  {channelOptions.map((ch) => (
                    <option key={ch.channelId} value={ch.channelId}>
                      {ch.channelName}
                    </option>
                  ))}
                </select>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.mkv,.webm"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  onChangeMasterLocalFile(file);
                }}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer shrink-0"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{masterLocalFile ? 'เปลี่ยนไฟล์ MP4' : 'เลือกไฟล์วิดีโอ'}</span>
              </button>
            </div>

            {masterLocalFile && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-white border border-indigo-100 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-2 min-w-0 font-semibold text-slate-800">
                  <FileVideo className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">{masterLocalFile.name}</span>
                </span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {formatDriveFileSize(masterLocalFile.size)}
                </span>
              </div>
            )}
          </div>
        )}

        {masterMode === 'DRIVE_LINK' && (
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={masterDriveLinkInput}
              onChange={(e) => onChangeMasterDriveLinkInput(e.target.value)}
              disabled={isSaving}
              placeholder="https://drive.google.com/file/d/..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-indigo-200/90 text-xs text-slate-900 focus:outline-none focus:border-indigo-400 min-h-[40px]"
            />
          </div>
        )}
      </div>

      {/* Progress / Error Feedback */}
      {isSaving && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-bold text-indigo-950">
            <span className="inline-flex items-center gap-2 min-w-0">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />
              <span className="truncate">{savePhaseLabel || 'กำลังบันทึก...'}</span>
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {uploadProgress && (
                <span className="font-mono tabular-nums text-indigo-700">
                  {uploadProgress.percent}%
                </span>
              )}
              {uploadProgress && (
                <button
                  type="button"
                  onClick={onCancelUpload}
                  className="p-1 rounded-md hover:bg-rose-100 text-rose-600 cursor-pointer"
                  aria-label="ยกเลิกการอัปโหลด"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          {uploadProgress && (
            <div className="h-1.5 w-full rounded-full bg-indigo-100 overflow-hidden">
              <div
                className="h-full bg-indigo-600"
                style={{ width: `${Math.min(100, uploadProgress.percent)}%` }}
              />
            </div>
          )}
        </div>
      )}

      <EpisodeServerConflictBanner
        feedback={saveFeedback}
        onApplySuggestedEpisodeNo={onPickSuggestedEpisodeNo}
        onDismiss={onDismissSaveFeedback}
      />
    </div>
  );
};
