import React from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  GripVertical,
  Link2Off,
  Lock,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { STAGING_TAG_ID, isFootageInStaging } from '../../../services/seedData';
import { ComputedFootage } from '../../../types/footage.types';
import {
  DRIVE_LINK_ISSUE_META,
  DriveLinkAuditIssue,
} from '../../../types/driveLinkAudit.types';
import { CategoryTag, SystemSettings } from '../../../types/tag.types';
import {
  DuplicateMatchReason,
  getDuplicateReasonLabel,
} from '../../../utils/duplicateClusterScanner';
import { PaginationBar } from '../../ui/PaginationBar';
import type { FootageLibrarySortBy } from '../../ui/SearchFilterBar';
import { StatusBadge } from '../../ui/StatusBadge';
import { StudioMemberAvatar } from '../../ui/StudioMemberAvatar';
import { TagPill } from '../../ui/TagPill';
import { FootageCard } from '../FootageCard';
import { VideoThumbnailPreview } from '../VideoThumbnailPreview';
import { ActiveScopeDescription, VaultViewMode } from './vault.types';
import { resolveFootageRealTags } from './vaultTagCountFilter';

export interface VaultFootageResultsSectionProps {
  resultsTransitionKey: string;
  activeScopeDescription: ActiveScopeDescription;
  viewMode: VaultViewMode;
  filteredCount: number;
  paginatedFootage: ComputedFootage[];
  duplicateReasonsById?: Record<string, DuplicateMatchReason[]>;
  brokenDriveIssueById?: Record<string, DriveLinkAuditIssue>;
  tagMap: Record<string, CategoryTag>;
  settings: SystemSettings;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onSelectForTraceability: (id: string) => void;
  onQuickTagClick: (tagId: string) => void;
  onSelectWithRange: (footageId: string, shiftKey?: boolean) => void;
  onStartDragFootage: (footageId: string) => string[];
  onEndDragFootage: () => void;
  onResetFilters: () => void;
  onOpenDirectFootageModal: () => void;
  sortBy?: FootageLibrarySortBy;
  onSortByChange?: (sort: FootageLibrarySortBy) => void;
  isServerFetching?: boolean;
  isInitialServerLoading?: boolean;
  serverError?: string | null;
  onRetryServerQuery?: () => void;
}

const CRISP_SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const VaultFootageResultsSection: React.FC<VaultFootageResultsSectionProps> = ({
  resultsTransitionKey,
  viewMode,
  filteredCount,
  paginatedFootage,
  duplicateReasonsById,
  brokenDriveIssueById,
  tagMap,
  settings,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onSelectForTraceability,
  onQuickTagClick,
  onSelectWithRange,
  onStartDragFootage,
  onEndDragFootage,
  onResetFilters,
  sortBy,
  onSortByChange,
  isServerFetching = false,
  isInitialServerLoading = false,
  serverError = null,
  onRetryServerQuery,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const {
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    setPreviewFootageId,
  } = useCMS();

  const isAllPaginatedSelected =
    paginatedFootage.length > 0 &&
    paginatedFootage.every((ft) => selectedFootageIdsForBatch.includes(ft.id));

  const handleToggleSelectAllPaginated = () => {
    if (isAllPaginatedSelected) {
      const pageIdSet = new Set(paginatedFootage.map((f) => f.id));
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const newSelected = Array.from(
        new Set([...selectedFootageIdsForBatch, ...paginatedFootage.map((f) => f.id)])
      );
      setSelectedFootageIdsForBatch(newSelected);
    }
  };

  const handleToggleSelectOne = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onSelectWithRange(id, e?.shiftKey);
  };

  const handleRowDragStart = (e: React.DragEvent<HTMLTableRowElement>, footageId: string) => {
    const batchIds = onStartDragFootage(footageId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-footage-ids', JSON.stringify(batchIds));
    e.dataTransfer.setData('text/plain', batchIds.join(','));
  };

  const handleSortColumn = (column: 'ID' | 'TITLE' | 'STATUS') => {
    if (!onSortByChange) return;
    if (column === 'ID') {
      onSortByChange(sortBy === 'ID_ASC' ? 'ID_DESC' : 'ID_ASC');
    } else if (column === 'TITLE') {
      onSortByChange(sortBy === 'TITLE_ASC' ? 'TITLE_DESC' : 'TITLE_ASC');
    } else if (column === 'STATUS') {
      onSortByChange(sortBy === 'REST_DAYS_DESC' ? 'REST_DAYS_ASC' : 'REST_DAYS_DESC');
    }
  };

  const renderSortIndicator = (column: 'ID' | 'TITLE' | 'STATUS') => {
    if (column === 'ID') {
      if (sortBy === 'ID_ASC') {
        return <ArrowUp className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
      if (sortBy === 'ID_DESC') {
        return <ArrowDown className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
    } else if (column === 'TITLE') {
      if (sortBy === 'TITLE_ASC') {
        return <ArrowUp className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
      if (sortBy === 'TITLE_DESC') {
        return <ArrowDown className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
    } else if (column === 'STATUS') {
      if (sortBy === 'REST_DAYS_DESC') {
        return <ArrowDown className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
      if (sortBy === 'REST_DAYS_ASC') {
        return <ArrowUp className="w-3.5 h-3.5 text-indigo-600 inline ml-1 shrink-0" />;
      }
    }
    return (
      <ArrowUpDown className="w-3 h-3 text-slate-300 group-hover:text-slate-500 inline ml-1 shrink-0 transition-colors" />
    );
  };

  const skeletonCount = Math.min(pageSize, 6);

  return (
    <div className="space-y-3">
      {serverError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-medium truncate">{serverError}</span>
          </div>
          {onRetryServerQuery && (
            <button
              type="button"
              onClick={onRetryServerQuery}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100/70 border border-rose-200 text-rose-800 font-semibold shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>ลองใหม่</span>
            </button>
          )}
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {isInitialServerLoading ? (
          <motion.div
            key={`skeleton-${viewMode}`}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            className={
              viewMode === 'GRID'
                ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5'
                : 'bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100'
            }
          >
            {Array.from({ length: skeletonCount }).map((_, idx) =>
              viewMode === 'GRID' ? (
                <div
                  key={idx}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 animate-pulse"
                >
                  <div className="h-32 rounded-xl bg-slate-100" />
                  <div className="h-4 w-3/4 rounded bg-slate-100" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              ) : (
                <div key={idx} className="px-4 py-3 flex items-center gap-4 animate-pulse">
                  <div className="h-10 w-16 rounded-lg bg-slate-100 shrink-0" />
                  <div className="h-4 w-20 rounded bg-slate-100 shrink-0" />
                  <div className="h-4 flex-1 rounded bg-slate-100" />
                  <div className="h-4 w-24 rounded bg-slate-100 shrink-0" />
                </div>
              )
            )}
          </motion.div>
        ) : filteredCount === 0 ? (
        <motion.div
          key={`empty-${resultsTransitionKey}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.2,
            ease: CRISP_SLIDE_EASE,
          }}
          className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2.5"
        >
          <p className="text-sm sm:text-base font-bold text-slate-900">
            ไม่พบคลิปที่ตรงกับตัวกรอง
          </p>
          <div className="pt-1 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onResetFilters}
              className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-xl hover:bg-slate-200 cursor-pointer"
            >
              ล้างตัวกรอง
            </button>
          </div>
        </motion.div>
      ) : viewMode === 'GRID' ? (
        <motion.div
          key={`grid-${resultsTransitionKey}`}
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: isServerFetching ? 0.68 : 1 }}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, transition: { duration: 0.1 } }
          }
          className="space-y-4"
        >
          <motion.div
            layout={!prefersReducedMotion}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5"
          >
            {paginatedFootage.map((ft, index) => (
              <motion.div
                key={ft.id}
                layout={prefersReducedMotion ? false : 'position'}
                initial={
                  prefersReducedMotion ? false : { opacity: 0, x: 16 }
                }
                animate={{ opacity: 1, x: 0 }}
                exit={
                  prefersReducedMotion ? undefined : { opacity: 0, x: -10 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.24,
                  delay: prefersReducedMotion
                    ? 0
                    : Math.min(index * 0.025, 0.18),
                  ease: CRISP_SLIDE_EASE,
                }}
              >
                <FootageCard
                  footage={ft}
                  duplicateReasons={duplicateReasonsById?.[ft.id]}
                  brokenDriveIssue={brokenDriveIssueById?.[ft.id]}
                  onSelectForTraceability={onSelectForTraceability}
                  onQuickTagClick={onQuickTagClick}
                  onSelectWithRange={onSelectWithRange}
                  onStartDragFootage={onStartDragFootage}
                  onEndDragFootage={onEndDragFootage}
                />
              </motion.div>
            ))}
          </motion.div>

          <PaginationBar
            currentPage={currentPage}
            totalItems={filteredCount}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            pageSizeOptions={[9, 18, 27, 45]}
            itemLabel="คลิป"
          />
        </motion.div>
      ) : (
        <motion.div
          key={`table-${resultsTransitionKey}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: isServerFetching ? 0.68 : 1, y: 0 }}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, y: -6, transition: { duration: 0.1 } }
          }
          transition={{
            duration: prefersReducedMotion ? 0 : 0.22,
            ease: CRISP_SLIDE_EASE,
          }}
          className="space-y-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-3 w-14 text-center">
                      <input
                        type="checkbox"
                        checked={isAllPaginatedSelected}
                        onChange={handleToggleSelectAllPaginated}
                        className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                        title="เลือกหน้านี้"
                      />
                    </th>
                    <th className="py-2.5 px-3 w-24">พรีวิว</th>
                    <th className="py-2.5 px-3 w-28">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('ID')}
                        className="group inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-700 cursor-pointer transition-colors"
                        title="คลิกเพื่อเรียงตามรหัส (น้อย➔มาก / มาก➔น้อย)"
                      >
                        <span>รหัส</span>
                        {renderSortIndicator('ID')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('TITLE')}
                        className="group inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-700 cursor-pointer transition-colors"
                        title="คลิกเพื่อเรียงตามชื่อคลิป (ก-ฮ / ฮ-ก)"
                      >
                        <span>ชื่อคลิป</span>
                        {renderSortIndicator('TITLE')}
                      </button>
                    </th>
                    <th className="py-2.5 px-4">หมวดหมู่</th>
                    <th className="py-2.5 px-4 w-40">
                      <button
                        type="button"
                        onClick={() => handleSortColumn('STATUS')}
                        className="group inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-indigo-700 cursor-pointer transition-colors"
                        title="คลิกเพื่อเรียงตามวันพัก (พักนานสุด / เพิ่งใช้ล่าสุด)"
                      >
                        <span>สถานะ (วันพัก)</span>
                        {renderSortIndicator('STATUS')}
                      </button>
                    </th>
                    <th className="py-2.5 px-3 w-12 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {paginatedFootage.map((ft, index) => {
                    const isSelected = selectedFootageIdsForBatch.includes(ft.id);
                    const isBeingDragged = activeDragFootageIds.includes(ft.id);
                    return (
                      <motion.tr
                        key={ft.id}
                        draggable
                        onDragStartCapture={(e) => handleRowDragStart(e, ft.id)}
                        onDragEndCapture={onEndDragFootage}
                        initial={
                          prefersReducedMotion ? false : { opacity: 0, x: 12 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0 : 0.2,
                          delay: prefersReducedMotion
                            ? 0
                            : Math.min(index * 0.02, 0.16),
                          ease: CRISP_SLIDE_EASE,
                        }}
                        onClick={(e) => {
                          if (e.shiftKey) {
                            handleToggleSelectOne(ft.id, e);
                            return;
                          }
                          onSelectForTraceability(ft.id);
                        }}
                        className={`cursor-pointer group ${
                          isBeingDragged
                            ? 'bg-indigo-100/80 opacity-65'
                            : isSelected
                            ? 'bg-indigo-50/70 hover:bg-indigo-100/60'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td
                          className="py-2.5 px-3 w-14 text-center"
                          onClick={(e) => handleToggleSelectOne(ft.id, e)}
                        >
                          <div className="inline-flex items-center gap-1">
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 cursor-grab shrink-0" />
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                              className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                            />
                          </div>
                        </td>
                        <td
                          className="py-2 px-3 w-24"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <VideoThumbnailPreview
                            footage={ft}
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewFootageId(ft.id);
                            }}
                          />
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-600 whitespace-nowrap tabular-nums">
                          {ft.id}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-slate-900 text-sm line-clamp-1">
                            {ft.title}
                          </div>
                          {ft.createdByName && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 min-w-0">
                              <StudioMemberAvatar
                                name={ft.createdByName}
                                avatarUrl={ft.createdByAvatarUrl}
                                size="xs"
                              />
                              <span className="truncate">
                                หาโดย{' '}
                                <span className="font-bold text-indigo-900">
                                  {ft.createdByName}
                                </span>
                              </span>
                            </div>
                          )}
                          {brokenDriveIssueById?.[ft.id] ? (
                            <div className="mt-1">
                              <span
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${
                                  DRIVE_LINK_ISSUE_META[
                                    brokenDriveIssueById[ft.id].status
                                  ].badgeClass
                                }`}
                                title={
                                  brokenDriveIssueById[ft.id].errorMessage ||
                                  DRIVE_LINK_ISSUE_META[
                                    brokenDriveIssueById[ft.id].status
                                  ].hint
                                }
                              >
                                {brokenDriveIssueById[ft.id].status === 'TRASHED' ? (
                                  <Trash2 className="w-3 h-3 shrink-0" />
                                ) : brokenDriveIssueById[ft.id].status === 'FORBIDDEN' ? (
                                  <Lock className="w-3 h-3 shrink-0" />
                                ) : brokenDriveIssueById[ft.id].status === 'INVALID_URL' ? (
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                ) : (
                                  <Link2Off className="w-3 h-3 shrink-0" />
                                )}
                                <span>
                                  {
                                    DRIVE_LINK_ISSUE_META[
                                      brokenDriveIssueById[ft.id].status
                                    ].shortLabel
                                  }
                                </span>
                              </span>
                            </div>
                          ) : null}
                          {duplicateReasonsById?.[ft.id]?.length ? (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {duplicateReasonsById[ft.id].map((reason) => (
                                <span
                                  key={reason}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#FEF3E6] border border-[#F2CEAE] text-[#8A4A18] text-[10px] font-bold"
                                >
                                  ซ้ำ: {getDuplicateReasonLabel(reason)}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </td>
                        <td className="py-2.5 px-4">
                          {(() => {
                            const resolvedTags = resolveFootageRealTags(ft, tagMap);
                            if (isFootageInStaging(ft.tags) || resolvedTags.length === 0) {
                              return tagMap[STAGING_TAG_ID] ? (
                                <TagPill tag={tagMap[STAGING_TAG_ID]} />
                              ) : (
                                <span className="text-[11px] font-medium text-slate-400">
                                  ไม่มีหมวดหมู่
                                </span>
                              );
                            }
                            return (
                              <div className="flex flex-wrap gap-1.5">
                                {resolvedTags.map((tagItem) => (
                                  <TagPill key={tagItem.id} tag={tagItem} />
                                ))}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <StatusBadge
                            status={ft.cooldownStatus}
                            daysSinceLastUse={ft.daysSinceLastUsed}
                            cooldownDays={settings.cooldownDays}
                            greenReadyDays={settings.greenReadyDays}
                            usageLast90Days={ft.usageLast90Days}
                            totalUsageCount={ft.totalUsageCount}
                            maxTotalUsageCount={settings.maxTotalUsageCount}
                            compact
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 inline-block" />
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <PaginationBar
            currentPage={currentPage}
            totalItems={filteredCount}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            pageSizeOptions={[10, 20, 30, 50]}
            itemLabel="ฟุตเทจ"
          />
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
};
