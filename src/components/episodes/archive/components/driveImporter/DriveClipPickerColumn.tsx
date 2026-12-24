import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Database,
  FolderSearch,
  GripVertical,
  History,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { ComputedFootage } from '../../../../../types/footage.types';
import type { CategoryTag } from '../../../../../types/tag.types';
import {
  DriveCandidateClip,
  DriveRankSlotDraft,
  formatDriveFileSize,
  getCooldownStatusLabel,
  RANK_DISPLAY_ORDER_5_TO_1,
} from '../../../../../utils/driveEpisodeImporterHelpers';
import { hasRealDriveLink } from '../../../../../utils/fileNameGenerator';
import type { RankNumber } from '../../../builder/builder.types';
import type { SeriesLookbackBlockedInfo } from '../../../builder/seriesLookbackEngine';
import type {
  DriveCandidateFilterMode,
  DrivePickerSourceTab,
  VaultReadinessFilterMode,
} from '../../hooks/useDriveRankSlots';
import {
  DriveImporterDragPayload,
  writeDriveImporterDragPayload,
} from './driveImporterDragPayload';
import { PickerClipThumbnail } from './PickerClipThumbnail';

interface DriveClipPickerColumnProps {
  pickerTab: DrivePickerSourceTab;
  onChangePickerTab: (tab: DrivePickerSourceTab) => void;
  targetingSlotRank: RankNumber | null;
  onCancelTargetedSwap: () => void;
  rankSlots: DriveRankSlotDraft[];
  filledRanksCount: number;
  // Drag callbacks for cross-panel Drop into left slots
  onDragStartPayload: (payload: DriveImporterDragPayload) => void;
  onDragEndPayload: () => void;
  // Direct assign to specific slot (used when 5/5 full or from title-match)
  onAssignCandidateToRank: (
    candidate: DriveCandidateClip,
    targetRank: RankNumber
  ) => void;
  onAssignVaultFootageToRank: (
    footage: ComputedFootage,
    targetRank: RankNumber
  ) => void;
  // Drive folder pool
  driveTotalCount: number;
  filteredCandidates: DriveCandidateClip[];
  selectedDriveFileIdsSet: Set<string>;
  candidateSearch: string;
  onChangeCandidateSearch: (q: string) => void;
  candidateFilter: DriveCandidateFilterMode;
  onChangeCandidateFilter: (mode: DriveCandidateFilterMode) => void;
  onToggleCandidateSelection: (candidate: DriveCandidateClip) => void;
  // System Vault pool
  vaultPoolTotal: number;
  filteredVaultFootages: ComputedFootage[];
  selectedVaultFootageIdsSet: Set<string>;
  tier1Tags: CategoryTag[];
  vaultSearch: string;
  onChangeVaultSearch: (q: string) => void;
  vaultTagFilter: string;
  onChangeVaultTagFilter: (tagId: string) => void;
  vaultReadinessFilter: VaultReadinessFilterMode;
  onChangeVaultReadinessFilter: (mode: VaultReadinessFilterMode) => void;
  onToggleVaultFootageSelection: (footage: ComputedFootage) => void;
  seriesBlockedEpisodeMap?: Record<string, SeriesLookbackBlockedInfo>;
}

export const DriveClipPickerColumn: React.FC<DriveClipPickerColumnProps> = ({
  pickerTab,
  onChangePickerTab,
  targetingSlotRank,
  onCancelTargetedSwap,
  rankSlots,
  filledRanksCount,
  onDragStartPayload,
  onDragEndPayload,
  onAssignCandidateToRank,
  onAssignVaultFootageToRank,
  driveTotalCount,
  filteredCandidates,
  selectedDriveFileIdsSet,
  candidateSearch,
  onChangeCandidateSearch,
  candidateFilter,
  onChangeCandidateFilter,
  onToggleCandidateSelection,
  vaultPoolTotal,
  filteredVaultFootages,
  selectedVaultFootageIdsSet,
  tier1Tags,
  vaultSearch,
  onChangeVaultSearch,
  vaultTagFilter,
  onChangeVaultTagFilter,
  vaultReadinessFilter,
  onChangeVaultReadinessFilter,
  onToggleVaultFootageSelection,
  seriesBlockedEpisodeMap = {},
}) => {
  const driveSearchRef = useRef<HTMLInputElement | null>(null);
  const vaultSearchRef = useRef<HTMLInputElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [quickAssignKey, setQuickAssignKey] = useState<string | null>(null);

  useEffect(() => {
    if (targetingSlotRank !== null || filledRanksCount < 5) {
      setQuickAssignKey(null);
    }
  }, [targetingSlotRank, filledRanksCount]);

  useEffect(() => {
    if (targetingSlotRank === null) return;
    const targetInput =
      pickerTab === 'SYSTEM_VAULT'
        ? vaultSearchRef.current
        : driveSearchRef.current;
    if (targetInput) {
      targetInput.focus({ preventScroll: true });
    }
    containerRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  }, [targetingSlotRank, pickerTab]);

  return (
    <div ref={containerRef} className="lg:col-span-5 space-y-2 min-w-0">
      {/* Segmented Switcher: Drive Folder vs System Vault */}
      <div
        role="tablist"
        aria-label="แหล่งที่มาของคลิป"
        className="grid grid-cols-2 gap-1 p-1 bg-slate-100/90 border border-slate-200/80 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={pickerTab === 'DRIVE_FOLDER'}
          onClick={() => onChangePickerTab('DRIVE_FOLDER')}
          className={`relative px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            pickerTab === 'DRIVE_FOLDER'
              ? 'text-indigo-950'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {pickerTab === 'DRIVE_FOLDER' && (
            <motion.span
              layoutId="drive-picker-source-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 bg-white border border-indigo-200/80 rounded-lg shadow-2xs"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <FolderSearch className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>ในโฟลเดอร์ Drive</span>
            <span className="font-mono tabular-nums text-[11px] text-indigo-700">
              ({driveTotalCount})
            </span>
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={pickerTab === 'SYSTEM_VAULT'}
          onClick={() => onChangePickerTab('SYSTEM_VAULT')}
          className={`relative px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            pickerTab === 'SYSTEM_VAULT'
              ? 'text-indigo-950'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {pickerTab === 'SYSTEM_VAULT' && (
            <motion.span
              layoutId="drive-picker-source-tab-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="absolute inset-0 bg-white border border-indigo-200/80 rounded-lg shadow-2xs"
            />
          )}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            <Database className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>คลังฟุตในระบบ</span>
            <span className="font-mono tabular-nums text-[11px] text-indigo-700">
              ({vaultPoolTotal})
            </span>
          </span>
        </button>
      </div>

      {/* Targeted Slot Assignment Banner */}
      {targetingSlotRank !== null ? (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/85 px-3 py-2 flex items-center justify-between gap-2 text-xs text-indigo-950">
          <span className="font-bold min-w-0 truncate">
            กำลังเลือกฟุตใส่ในอันดับ #{targetingSlotRank} · คลิกหรือลากไปวาง
          </span>
          <button
            type="button"
            onClick={onCancelTargetedSwap}
            aria-label="ยกเลิกโหมดเปลี่ยนฟุตเฉพาะสล็อต"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
            <span>ยกเลิก</span>
          </button>
        </div>
      ) : (
        <div className="text-[11px] text-slate-500 px-0.5">
          ลากคลิปไปวางทับอันดับฝั่งซ้าย หรือกดคลิกเพื่อเลือกเข้าสล็อตได้ทันที
        </div>
      )}

      {pickerTab === 'DRIVE_FOLDER' ? (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={driveSearchRef}
                type="text"
                value={candidateSearch}
                onChange={(e) => onChangeCandidateSearch(e.target.value)}
                placeholder="ค้นหาชื่อไฟล์หรือรหัส FT-..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs text-slate-900 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('ALL')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('NEW_ONLY')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'NEW_ONLY'
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ใหม่
              </button>
              <button
                type="button"
                onClick={() => onChangeCandidateFilter('EXISTING_ONLY')}
                className={`px-2 py-1 rounded-md cursor-pointer ${
                  candidateFilter === 'EXISTING_ONLY'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-600'
                }`}
              >
                ซ้ำ
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100/90 bg-white divide-y divide-indigo-100/60 max-h-[372px] overflow-y-auto scrollbar-thin">
            {driveTotalCount === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <p className="text-xs text-slate-500">
                  ยังไม่มีไฟล์ที่สแกนจากโฟลเดอร์ Drive
                </p>
                <button
                  type="button"
                  onClick={() => onChangePickerTab('SYSTEM_VAULT')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>ไปเลือกจากคลังฟุตในระบบ</span>
                </button>
              </div>
            ) : filteredCandidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ไม่พบไฟล์วิดีโอที่ตรงกับเงื่อนไข
              </div>
            ) : (
              filteredCandidates.map((cand) => {
                const assignedSlot = rankSlots.find(
                  (s) =>
                    (s.sourceType === 'DRIVE' &&
                      s.candidate?.driveFileId === cand.driveFileId) ||
                    (Boolean(cand.matchedFootage) &&
                      s.sourceType === 'VAULT' &&
                      s.vaultFootage?.id === cand.matchedFootage?.id)
                );
                const isSelected =
                  selectedDriveFileIdsSet.has(cand.driveFileId) ||
                  Boolean(assignedSlot);
                const itemKey = `DRIVE:${cand.driveFileId}`;
                const isQuickAssignOpen = quickAssignKey === itemKey;

                const handleCardClick = () => {
                  if (targetingSlotRank !== null || isSelected || filledRanksCount < 5) {
                    setQuickAssignKey(null);
                    onToggleCandidateSelection(cand);
                  } else {
                    setQuickAssignKey((prev) =>
                      prev === itemKey ? null : itemKey
                    );
                  }
                };

                return (
                  <div
                    key={cand.driveFileId}
                    draggable
                    role="button"
                    tabIndex={0}
                    onDragStart={(e) => {
                      const payload: DriveImporterDragPayload = {
                        type: 'DRIVE_CANDIDATE',
                        candidate: cand,
                      };
                      writeDriveImporterDragPayload(e, payload);
                      onDragStartPayload(payload);
                    }}
                    onDragEnd={onDragEndPayload}
                    onClick={handleCardClick}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleCardClick();
                      }
                    }}
                    className={`w-full text-left p-2.5 transition-colors cursor-grab active:cursor-grabbing select-none ${
                      isSelected
                        ? 'bg-indigo-50/75 hover:bg-indigo-50'
                        : !cand.matchedFootage && cand.titleMatchedFootage
                        ? 'bg-amber-50/45 hover:bg-amber-50/75'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <PickerClipThumbnail
                        title={cand.cleanTitle}
                        thumbnailUrl={cand.thumbnailUrl}
                        driveFileUrl={cand.webViewLink}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {cand.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] mt-0.5">
                          {cand.matchedFootage ? (
                            <span className="text-amber-800 font-semibold truncate">
                              {cand.matchedFootage.id} ·{' '}
                              {cand.usageCount > 0
                                ? `เคยลง ${cand.usageCount} ครั้ง`
                                : 'มีในคลังแล้ว'}
                            </span>
                          ) : cand.titleMatchedFootage ? (
                            <span className="inline-flex items-center gap-1 text-amber-800 font-bold min-w-0 max-w-full">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              <span className="truncate">
                                พบชื่อตรงคลัง{' '}
                                <span className="font-mono tabular-nums">
                                  {cand.titleMatchedFootage.id}
                                </span>{' '}
                                ·{' '}
                                {getCooldownStatusLabel(
                                  cand.titleMatchedFootage
                                )}
                              </span>
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">
                              คลิปใหม่
                            </span>
                          )}
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {formatDriveFileSize(cand.sizeBytes)}
                          </span>
                          {(() => {
                            const lbId =
                              cand.matchedFootage?.id ||
                              cand.titleMatchedFootage?.id;
                            const lbInfo = lbId
                              ? seriesBlockedEpisodeMap[lbId]
                              : undefined;
                            if (!lbInfo) return null;
                            return (
                              <>
                                <span
                                  aria-hidden="true"
                                  className="text-slate-300"
                                >
                                  ·
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-amber-800 font-bold">
                                  <History className="w-3 h-3 text-amber-600 shrink-0" />
                                  <span className="font-mono tabular-nums">
                                    ซ้ำ EP.{lbInfo.episodeNo} (5 ล่าสุด)
                                  </span>
                                </span>
                              </>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isSelected && assignedSlot ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 text-white font-mono tabular-nums text-[11px] font-bold">
                            <Check className="w-3 h-3" />
                            <span>#{assignedSlot.rank}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    {isQuickAssignOpen && (
                      <div
                        className="mt-2 pt-2 border-t border-indigo-100 flex items-center justify-between gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] font-semibold text-slate-600">
                          วางทับอันดับ:
                        </span>
                        <div className="flex items-center gap-1">
                          {RANK_DISPLAY_ORDER_5_TO_1.map((rank) => (
                            <button
                              key={rank}
                              type="button"
                              onClick={() => {
                                onAssignCandidateToRank(cand, rank);
                                setQuickAssignKey(null);
                              }}
                              className="px-2 py-1 rounded-md bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 font-mono tabular-nums text-[11px] font-bold cursor-pointer"
                            >
                              #{rank}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={vaultSearchRef}
                type="text"
                value={vaultSearch}
                onChange={(e) => onChangeVaultSearch(e.target.value)}
                placeholder="ค้นหารหัส FT-..., ชื่อคลิป หรือคำสร้อย..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-indigo-100 text-xs text-slate-900 focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <select
                value={vaultTagFilter}
                onChange={(e) => onChangeVaultTagFilter(e.target.value)}
                aria-label="กรองฟุตในคลังตามหมวดหมู่"
                className="flex-1 min-w-[120px] px-2.5 py-1.5 rounded-lg bg-white border border-indigo-100 text-[11px] font-semibold text-slate-700 focus:outline-none focus:border-indigo-400"
              >
                <option value="ALL">ทุกหมวดหมู่</option>
                {tier1Tags.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name}
                  </option>
                ))}
              </select>

              <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg text-[11px] font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeVaultReadinessFilter('ALL')}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    vaultReadinessFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  ทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVaultReadinessFilter('READY')}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    vaultReadinessFilter === 'READY'
                      ? 'bg-white text-emerald-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  พร้อมวนใช้
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVaultReadinessFilter('UNUSED')}
                  className={`px-2 py-1 rounded-md cursor-pointer ${
                    vaultReadinessFilter === 'UNUSED'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  ยังไม่เคยลง
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-indigo-100/90 bg-white divide-y divide-indigo-100/60 max-h-[340px] overflow-y-auto scrollbar-thin">
            {filteredVaultFootages.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ไม่พบฟุตเทจในระบบที่ตรงกับคำค้นหาหรือตัวกรอง
              </div>
            ) : (
              filteredVaultFootages.slice(0, 120).map((ft) => {
                const assignedSlot = rankSlots.find(
                  (s) =>
                    (s.sourceType === 'VAULT' && s.vaultFootage?.id === ft.id) ||
                    (s.sourceType === 'DRIVE' &&
                      s.candidate?.matchedFootage?.id === ft.id)
                );
                const isSelected =
                  selectedVaultFootageIdsSet.has(ft.id) || Boolean(assignedSlot);
                const hasDriveFile = hasRealDriveLink(ft.driveFileUrl);
                const itemKey = `VAULT:${ft.id}`;
                const isQuickAssignOpen = quickAssignKey === itemKey;

                const handleVaultClick = () => {
                  if (targetingSlotRank !== null || isSelected || filledRanksCount < 5) {
                    setQuickAssignKey(null);
                    onToggleVaultFootageSelection(ft);
                  } else {
                    setQuickAssignKey((prev) =>
                      prev === itemKey ? null : itemKey
                    );
                  }
                };

                return (
                  <div
                    key={ft.id}
                    draggable
                    role="button"
                    tabIndex={0}
                    onDragStart={(e) => {
                      const payload: DriveImporterDragPayload = {
                        type: 'VAULT_FOOTAGE',
                        footage: ft,
                      };
                      writeDriveImporterDragPayload(e, payload);
                      onDragStartPayload(payload);
                    }}
                    onDragEnd={onDragEndPayload}
                    onClick={handleVaultClick}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleVaultClick();
                      }
                    }}
                    className={`w-full text-left p-2.5 transition-colors cursor-grab active:cursor-grabbing select-none ${
                      isSelected
                        ? 'bg-indigo-50/75 hover:bg-indigo-50'
                        : seriesBlockedEpisodeMap[ft.id]
                        ? 'bg-amber-50/40 hover:bg-amber-50/75'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <GripVertical className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      <PickerClipThumbnail
                        title={ft.title}
                        thumbnailUrl={ft.thumbnailUrl}
                        driveFileUrl={ft.driveFileUrl}
                        originalUrl={ft.originalUrl}
                      />

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {ft.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] mt-0.5">
                          <span className="font-mono tabular-nums font-bold text-indigo-700">
                            {ft.id}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={
                              ft.cooldownStatus === 'NEW_UNTOUCHED' ||
                              ft.cooldownStatus === 'READY_FRESH'
                                ? 'text-emerald-700 font-semibold'
                                : 'text-amber-800 font-semibold'
                            }
                          >
                            {getCooldownStatusLabel(ft)}
                          </span>
                          {!hasDriveFile && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>ไม่มีไฟล์ Drive</span>
                              </span>
                            </>
                          )}
                          {seriesBlockedEpisodeMap[ft.id] && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-amber-800 font-bold">
                                <History className="w-3 h-3 text-amber-600 shrink-0" />
                                <span className="font-mono tabular-nums">
                                  ซ้ำ EP.
                                  {seriesBlockedEpisodeMap[ft.id].episodeNo} (5
                                  ล่าสุด)
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isSelected && assignedSlot ? (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 text-white font-mono tabular-nums text-[11px] font-bold">
                            <Check className="w-3 h-3" />
                            <span>#{assignedSlot.rank}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-slate-100 text-slate-600 border border-slate-200">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>

                    {isQuickAssignOpen && (
                      <div
                        className="mt-2 pt-2 border-t border-indigo-100 flex items-center justify-between gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[11px] font-semibold text-slate-600">
                          วางทับอันดับ:
                        </span>
                        <div className="flex items-center gap-1">
                          {RANK_DISPLAY_ORDER_5_TO_1.map((rank) => (
                            <button
                              key={rank}
                              type="button"
                              onClick={() => {
                                onAssignVaultFootageToRank(ft, rank);
                                setQuickAssignKey(null);
                              }}
                              className="px-2 py-1 rounded-md bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 font-mono tabular-nums text-[11px] font-bold cursor-pointer"
                            >
                              #{rank}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            {filteredVaultFootages.length > 120 && (
              <div className="px-3 py-2 text-center text-[11px] text-slate-500 bg-slate-50/70">
                แสดงสูงสุด 120 รายการแรก · พิมพ์ค้นหาเพิ่มเติมเพื่อกรองให้แม่นยำขึ้น
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
