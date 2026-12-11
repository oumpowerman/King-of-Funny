import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  CheckSquare,
  FileVideo,
  GripVertical,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { ComputedFootage } from '../../../types/footage.types';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';
import { PaginationBar } from '../../ui/PaginationBar';
import { VideoThumbnailPreview } from '../VideoThumbnailPreview';

type StagingSortOrder = 'NEWEST' | 'OLDEST' | 'ID';

interface StagingStudioFootageListProps {
  activeFootageId: string | null;
  onSetActiveFootageId: (id: string) => void;
  onStartDragFootage: (footageId: string) => string[];
  onEndDragFootage: () => void;
  onSelectWithRange: (footageId: string, shiftKey?: boolean) => void;
}

export const StagingStudioFootageList: React.FC<StagingStudioFootageListProps> = ({
  activeFootageId,
  onSetActiveFootageId,
  onStartDragFootage,
  onEndDragFootage,
  onSelectWithRange,
}) => {
  const {
    untaggedFootages,
    selectedFootageIdsForBatch,
    setSelectedFootageIdsForBatch,
    activeDragFootageIds,
    setPreviewFootageId,
  } = useCMS();

  const [searchQuery, setSearchQuery] = useState('');
  const [driveFilter, setDriveFilter] = useState<'ALL' | 'HAS_DRIVE' | 'NO_DRIVE'>('ALL');
  const [sortBy, setSortBy] = useState<StagingSortOrder>('NEWEST');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const filteredFootages = useMemo(() => {
    let list = untaggedFootages;

    if (searchQuery.trim() !== '') {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (f) =>
          f.title.toLowerCase().includes(q) ||
          f.id.toLowerCase().includes(q) ||
          f.standardFileName.toLowerCase().includes(q) ||
          (f.mascotNotes && f.mascotNotes.toLowerCase().includes(q))
      );
    }

    if (driveFilter === 'HAS_DRIVE') {
      list = list.filter((f) => hasRealDriveLink(f.driveFileUrl));
    } else if (driveFilter === 'NO_DRIVE') {
      list = list.filter((f) => !hasRealDriveLink(f.driveFileUrl));
    }

    return [...list].sort((a, b) => {
      if (sortBy === 'NEWEST') {
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      }
      if (sortBy === 'OLDEST') {
        return (a.createdAt || '').localeCompare(b.createdAt || '');
      }
      return a.id.localeCompare(b.id);
    });
  }, [untaggedFootages, searchQuery, driveFilter, sortBy]);

  const paginatedList = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredFootages.slice(start, start + pageSize);
  }, [filteredFootages, currentPage, pageSize]);

  const isAllPageSelected =
    paginatedList.length > 0 &&
    paginatedList.every((f) => selectedFootageIdsForBatch.includes(f.id));

  const isAllFilteredSelected =
    filteredFootages.length > 0 &&
    filteredFootages.every((f) => selectedFootageIdsForBatch.includes(f.id));

  const handleToggleSelectPage = () => {
    if (isAllPageSelected) {
      const pageIdSet = new Set(paginatedList.map((f) => f.id));
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const newIds = Array.from(
        new Set([...selectedFootageIdsForBatch, ...paginatedList.map((f) => f.id)])
      );
      setSelectedFootageIdsForBatch(newIds);
    }
  };

  const handleToggleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      const filteredIdSet = new Set(filteredFootages.map((f) => f.id));
      setSelectedFootageIdsForBatch((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const newIds = Array.from(
        new Set([...selectedFootageIdsForBatch, ...filteredFootages.map((f) => f.id)])
      );
      setSelectedFootageIdsForBatch(newIds);
    }
  };

  const handleClearSelection = () => {
    setSelectedFootageIdsForBatch([]);
  };

  const handleDragStart = (e: React.DragEvent, ft: ComputedFootage) => {
    const batchIds = onStartDragFootage(ft.id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-footage-ids', JSON.stringify(batchIds));
    e.dataTransfer.setData('text/plain', batchIds.join(','));
  };

  const handleSortChange = (value: string) => {
    if (value === 'NEWEST' || value === 'OLDEST' || value === 'ID') {
      setSortBy(value);
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden ios-glass-panel border-r border-indigo-100/80">
      {/* Top Controls Header — Single-Focus Title (No Duplicate Count Pill) */}
      <div className="p-3 border-b border-indigo-100/80 space-y-2.5 shrink-0 bg-white/70">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
              <FileVideo className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <span className="font-extrabold text-xs sm:text-sm text-slate-800 truncate">
              คิวรอจัดแท็ก
            </span>
          </div>

          <select
            aria-label="เรียงลำดับคลิป"
            value={sortBy}
            onChange={(e) => handleSortChange(e.target.value)}
            className="text-xs font-semibold px-2.5 py-1 rounded-xl border border-indigo-100/90 bg-white/90 text-slate-700 cursor-pointer focus:outline-none focus:border-indigo-400"
          >
            <option value="NEWEST">เพิ่มล่าสุด</option>
            <option value="OLDEST">เก่าสุด</option>
            <option value="ID">ตามรหัส</option>
          </select>
        </div>

        {/* Search Bar + Drive Status Filter */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ค้นหาชื่อ หรือรหัสคลิป..."
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-indigo-100/90 bg-white/90 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                title="ล้างคำค้นหา"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0 bg-indigo-50/75 p-0.5 rounded-xl border border-indigo-100/80">
            <button
              type="button"
              onClick={() => {
                setDriveFilter('ALL');
                setCurrentPage(1);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                driveFilter === 'ALL'
                  ? 'bg-white text-slate-900 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => {
                setDriveFilter('HAS_DRIVE');
                setCurrentPage(1);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                driveFilter === 'HAS_DRIVE'
                  ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              มี Drive
            </button>
            <button
              type="button"
              onClick={() => {
                setDriveFilter('NO_DRIVE');
                setCurrentPage(1);
              }}
              className={`px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer ${
                driveFilter === 'NO_DRIVE'
                  ? 'bg-white text-amber-700 shadow-2xs font-bold'
                  : 'text-slate-600 hover:text-amber-700'
              }`}
            >
              รอลิงก์
            </button>
          </div>
        </div>

        {/* Selection Strip Toolbar */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-indigo-100/70 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleToggleSelectPage}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer font-mono tabular-nums ${
                isAllPageSelected
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white/90 hover:bg-indigo-50/70 text-slate-700 border-indigo-100/90'
              }`}
            >
              {isAllPageSelected ? (
                <CheckSquare className="w-3 h-3 shrink-0" />
              ) : (
                <Square className="w-3 h-3 text-slate-400 shrink-0" />
              )}
              <span>เลือกหน้านี้ ({paginatedList.length})</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSelectAllFiltered}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer font-mono tabular-nums ${
                isAllFilteredSelected
                  ? 'bg-sky-600 text-white border-sky-600'
                  : 'bg-sky-50/80 hover:bg-sky-100/75 text-sky-900 border-sky-200/80'
              }`}
            >
              <CheckSquare className="w-3 h-3 shrink-0" />
              <span>เลือกทั้งหมด ({filteredFootages.length})</span>
            </button>
          </div>

          {selectedFootageIdsForBatch.length > 0 && (
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer font-mono tabular-nums shrink-0"
            >
              ล้าง ({selectedFootageIdsForBatch.length})
            </button>
          )}
        </div>
      </div>

      {/* Footage Rows List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 scrollbar-thin">
        {paginatedList.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 bg-white/80 rounded-2xl border border-dashed border-indigo-200">
            <p className="font-semibold text-slate-700">ไม่พบคลิปในเงื่อนไขที่เลือก</p>
          </div>
        ) : (
          paginatedList.map((ft) => {
            const isSelected = selectedFootageIdsForBatch.includes(ft.id);
            const isActive = ft.id === activeFootageId;
            const isBeingDragged = activeDragFootageIds.includes(ft.id);
            const hasDrive = hasRealDriveLink(ft.driveFileUrl);

            return (
              <div
                key={ft.id}
                draggable
                onDragStart={(e) => handleDragStart(e, ft)}
                onDragEnd={onEndDragFootage}
                onClick={() => {
                  onSetActiveFootageId(ft.id);
                }}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2.5 group ${
                  isBeingDragged
                    ? 'bg-indigo-50/80 border-indigo-300 opacity-60 border-dashed'
                    : isActive
                    ? 'bg-gradient-to-r from-sky-50/90 via-indigo-50/80 to-pink-50/60 border-indigo-300 shadow-2xs'
                    : isSelected
                    ? 'bg-amber-50/80 border-amber-300'
                    : 'bg-white/85 hover:bg-white border-indigo-100/80 hover:border-indigo-200'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    className="p-1 -ml-1 text-slate-400 group-hover:text-indigo-600 hover:bg-indigo-50 rounded-md cursor-grab active:cursor-grabbing shrink-0 transition-colors"
                    title="ลากไปวางบนแท็กฝั่งขวา"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </span>

                  <input
                    type="checkbox"
                    checked={isSelected}
                    aria-label={`เลือก ${ft.id}`}
                    onChange={(e) => {
                      e.stopPropagation();
                      onSelectWithRange(ft.id, (e.nativeEvent as MouseEvent).shiftKey);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-300 cursor-pointer accent-indigo-600 shrink-0"
                  />

                  <VideoThumbnailPreview
                    footage={ft}
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPreviewFootageId(ft.id);
                    }}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums shrink-0">
                        {ft.id}
                      </span>
                      {isActive && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-indigo-600 text-white">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>กำลังจัด</span>
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold text-slate-800 group-hover:text-indigo-700 truncate">
                      {ft.title}
                    </h4>
                    {ft.mascotNotes && (
                      <p className="text-[11px] text-slate-500 truncate">
                        {ft.mascotNotes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1.5">
                  {hasDrive ? (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-emerald-50/90 text-emerald-800 border border-emerald-200/80"
                      title="มีลิงก์ Google Drive"
                    >
                      <GoogleDriveIcon className="w-3 h-3 shrink-0" />
                      <span>Drive</span>
                    </span>
                  ) : (
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-amber-50/90 text-amber-800 border border-amber-200/80"
                      title="ยังไม่มีลิงก์ Google Drive"
                    >
                      <Bookmark className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>รอลิงก์</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Footer */}
      <div className="p-2 border-t border-indigo-100/80 bg-white/75 shrink-0">
        <PaginationBar
          currentPage={currentPage}
          totalItems={filteredFootages.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          pageSizeOptions={[20, 50, 100]}
          itemLabel="คลิป"
        />
      </div>
    </div>
  );
};
