import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  MessageSquare,
  Plus,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { isStagingTagId } from '../../../services/seedData';
import { ComputedFootage } from '../../../types/footage.types';
import {
  CategoryTag,
  CategoryTier,
  DEFAULT_TIER_SUBCATEGORIES,
  DEFAULT_UNCLASSIFIED_SUBCATEGORY,
} from '../../../types/tag.types';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';
import { VideoThumbnailPreview } from '../VideoThumbnailPreview';
import { StagingStudioTierColumn } from './StagingStudioTierColumn';

interface StagingStudioCategoryMatrixProps {
  activeFootage: ComputedFootage | null;
  activeFootageIndex: number;
  totalStagingCount: number;
  stagedTagIds: string[];
  onToggleTag: (tagId: string) => void;
  onClearStagedTags: () => void;
  onSaveAndAdvance: () => void;
  onQuickAssignCategory: (footageIds: string[], targetTagId: string) => void;
  onSkipNext: () => void;
  onSkipPrev: () => void;
  isAutoAdvanceEnabled: boolean;
  onToggleAutoAdvance: () => void;
}

export const StagingStudioCategoryMatrix: React.FC<StagingStudioCategoryMatrixProps> = ({
  activeFootage,
  activeFootageIndex,
  totalStagingCount,
  stagedTagIds,
  onToggleTag,
  onClearStagedTags,
  onSaveAndAdvance,
  onQuickAssignCategory,
  onSkipNext,
  onSkipPrev,
  isAutoAdvanceEnabled,
  onToggleAutoAdvance,
}) => {
  const {
    tags,
    computedFootage,
    selectedFootageIdsForBatch,
    activeDragFootageIds,
    tierSubCategories = DEFAULT_TIER_SUBCATEGORIES,
    setPreviewFootageId,
  } = useCMS();

  const [searchQuery, setSearchQuery] = useState('');
  const [dragOverTagId, setDragOverTagId] = useState<string | null>(null);
  const [collapsedSubKeys, setCollapsedSubKeys] = useState<Record<string, boolean>>(() => ({
    [`1__${DEFAULT_UNCLASSIFIED_SUBCATEGORY}`]: true,
  }));

  const selectedCount = selectedFootageIdsForBatch.length;

  const realTags = useMemo(() => {
    return tags.filter((t) => !isStagingTagId(t.id));
  }, [tags]);

  const tagMap = useMemo(() => {
    const map: Record<string, CategoryTag> = {};
    realTags.forEach((t) => {
      map[t.id] = t;
    });
    return map;
  }, [realTags]);

  // Compute how many clips have each tag
  const clipCountByTagId = useMemo(() => {
    const counts: Record<string, number> = {};
    computedFootage.forEach((ft) => {
      ft.tags.forEach((tid) => {
        counts[tid] = (counts[tid] || 0) + 1;
      });
    });
    return counts;
  }, [computedFootage]);

  // Dynamic Tag Suggestions: Match keywords from activeFootage title & mascotNotes
  const suggestedTags = useMemo(() => {
    if (!activeFootage) return [];
    const textToSearch = `${activeFootage.title} ${activeFootage.mascotNotes || ''}`.toLowerCase();
    const suggestions: CategoryTag[] = [];

    realTags.forEach((t) => {
      const name = t.name.toLowerCase();
      if (name.length >= 2 && textToSearch.includes(name)) {
        suggestions.push(t);
      }
    });

    return suggestions.slice(0, 8);
  }, [realTags, activeFootage]);

  const extractDraggedFootageIds = (e: React.DragEvent): string[] => {
    try {
      const raw = e.dataTransfer.getData('application/x-footage-ids');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback
    }
    return activeDragFootageIds;
  };

  const handleDragOver = (e: React.DragEvent, tagId: string) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTagId !== tagId) {
      setDragOverTagId(tagId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, tagId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (dragOverTagId === tagId) {
      setDragOverTagId(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetTagId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverTagId(null);
    const ids = extractDraggedFootageIds(e);
    if (ids.length > 0) {
      onQuickAssignCategory(ids, targetTagId);
    }
  };

  const handleToggleCollapse = (subKey: string) => {
    setCollapsedSubKeys((prev) => ({
      ...prev,
      [subKey]: !prev[subKey],
    }));
  };

  // Helper function to build tier groups for Tier 1, 2, 3
  const buildTierGroups = (tier: CategoryTier, subList: string[]) => {
    const q = searchQuery.trim().toLowerCase();
    const tierTags = realTags.filter((t) => {
      const tTier = t.tier === 2 || t.tier === 3 ? t.tier : 1;
      if (tTier !== tier) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.subCategory || '').toLowerCase().includes(q)
      );
    });

    const map: Record<string, CategoryTag[]> = {};
    subList.forEach((sc) => {
      map[sc] = [];
    });

    tierTags.forEach((t) => {
      const sub = (t.subCategory || DEFAULT_UNCLASSIFIED_SUBCATEGORY).trim();
      if (!map[sub]) {
        map[sub] = [];
      }
      map[sub].push(t);
    });

    const keys = Array.from(new Set([...subList, ...Object.keys(map)]));
    return keys
      .map((subCategory) => ({
        subCategory,
        tags: (map[subCategory] || []).sort((a, b) => {
          const countA = clipCountByTagId[a.id] || 0;
          const countB = clipCountByTagId[b.id] || 0;
          return countB - countA;
        }),
      }))
      .filter((g) => !q || g.tags.length > 0);
  };

  const tier1Groups = useMemo(
    () => buildTierGroups(1, tierSubCategories.tier1),
    [realTags, tierSubCategories.tier1, searchQuery, clipCountByTagId]
  );
  const tier2Groups = useMemo(
    () => buildTierGroups(2, tierSubCategories.tier2),
    [realTags, tierSubCategories.tier2, searchQuery, clipCountByTagId]
  );
  const tier3Groups = useMemo(
    () => buildTierGroups(3, tierSubCategories.tier3),
    [realTags, tierSubCategories.tier3, searchQuery, clipCountByTagId]
  );

  const hasDrive = activeFootage ? hasRealDriveLink(activeFootage.driveFileUrl) : false;
  const progressPercent =
    totalStagingCount > 0
      ? Math.round(((activeFootageIndex + 1) / totalStagingCount) * 100)
      : 100;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* 1. Active Footage Inspector & Queue Bar */}
      {activeFootage && (
        <div className="p-3 border-b border-indigo-100/80 ios-glass-shell shrink-0 space-y-2.5">
          {/* Top Status & Auto-Advance */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-800 font-mono tabular-nums">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  คลิปที่ {activeFootageIndex + 1} / {totalStagingCount}
                </span>
              </span>
              {selectedCount > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 font-mono tabular-nums">
                  เลือกไว้ {selectedCount} คลิป
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onToggleAutoAdvance}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer shrink-0 ${
                isAutoAdvanceEnabled
                  ? 'bg-emerald-50/90 text-emerald-800 border-emerald-200/90'
                  : 'bg-white/80 text-slate-600 border-slate-200'
              }`}
              title="เมื่อกดบันทึก จะเลื่อนไปคลิปถัดไปทันที"
            >
              <CheckCircle2
                className={`w-3 h-3 shrink-0 ${
                  isAutoAdvanceEnabled ? 'text-emerald-600' : 'text-slate-400'
                }`}
              />
              <span>เลื่อนต่ออัตโนมัติ: {isAutoAdvanceEnabled ? 'เปิด' : 'ปิด'}</span>
            </button>
          </div>

          {/* Slim Pastel Progress Line */}
          <div className="w-full bg-indigo-100/70 h-1 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Unified Compact Workspace Card */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 ios-glass-card p-2.5 rounded-2xl border border-white/90">
            {/* Left: Video Preview */}
            <div className="shrink-0 flex items-center justify-center">
              <VideoThumbnailPreview
                footage={activeFootage}
                size="md"
                onClick={() => setPreviewFootageId(activeFootage.id)}
              />
            </div>

            {/* Middle: Details & Staged Tag Chips */}
            <div className="min-w-0 flex-1 space-y-1.5">
              {/* Row 1: Code, Filename & Drive Link */}
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="font-mono text-xs font-bold px-1.5 py-0.5 rounded-md bg-indigo-50/80 text-indigo-800 border border-indigo-100 tabular-nums shrink-0">
                  {activeFootage.id}
                </span>
                <span
                  className="text-xs text-slate-500 font-mono truncate max-w-xs"
                  title={activeFootage.standardFileName}
                >
                  {activeFootage.standardFileName}
                </span>

                {hasDrive && (
                  <a
                    href={activeFootage.driveFileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50/90 hover:bg-emerald-100/80 px-2 py-0.5 rounded-lg border border-emerald-200/80 transition-colors shrink-0"
                  >
                    <GoogleDriveIcon className="w-3 h-3 shrink-0" />
                    <span>เปิด Drive</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </a>
                )}
              </div>

              {/* Title & Mascot Note */}
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <h3
                  className="text-sm font-extrabold text-slate-900 truncate max-w-md"
                  title={activeFootage.title}
                >
                  {activeFootage.title}
                </h3>
                {activeFootage.mascotNotes && (
                  <div
                    className="flex items-center gap-1 text-xs text-slate-600 max-w-xs truncate"
                    title={activeFootage.mascotNotes}
                  >
                    <MessageSquare className="w-3 h-3 text-indigo-500 shrink-0" />
                    <span className="truncate">{activeFootage.mascotNotes}</span>
                  </div>
                )}
              </div>

              {/* Row 2: Selected Tags Tray */}
              <div className="flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-indigo-100/70">
                <span className="text-xs font-bold text-slate-700 shrink-0 inline-flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>แท็กที่เลือก</span>
                  <span className="font-mono tabular-nums text-indigo-700">
                    ({stagedTagIds.length})
                  </span>
                </span>

                {stagedTagIds.length > 0 ? (
                  <div className="flex items-center gap-1 flex-wrap">
                    {Array.from(new Set(stagedTagIds)).map((tid) => {
                      const tagObj = tagMap[tid];
                      const name = tagObj ? tagObj.name : tid;
                      const tier = tagObj?.tier === 2 ? 2 : tagObj?.tier === 3 ? 3 : 1;
                      const badgeCls =
                        tier === 1
                          ? 'bg-sky-50 text-sky-900 border-sky-200'
                          : tier === 2
                          ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                          : 'bg-pink-50 text-pink-900 border-pink-200';

                      return (
                        <span
                          key={tid}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold border ${badgeCls}`}
                        >
                          <span className="text-[10px] opacity-70 font-mono">T{tier}</span>
                          <span>#{name}</span>
                          <button
                            type="button"
                            onClick={() => onToggleTag(tid)}
                            className="p-0.5 rounded hover:bg-black/10 text-current cursor-pointer transition-colors"
                            title="เอาแท็กนี้ออก"
                            aria-label={`เอาแท็ก ${name} ออก`}
                          >
                            <X className="w-2.5 h-2.5" />
                          </button>
                        </span>
                      );
                    })}
                    <button
                      type="button"
                      onClick={onClearStagedTags}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 cursor-pointer transition-colors px-1.5"
                    >
                      ล้าง
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">
                    ยังไม่ได้เลือกแท็ก
                  </span>
                )}
              </div>
            </div>

            {/* Right: Navigation & Primary Save CTA */}
            <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col items-end sm:items-center lg:items-end justify-between gap-2 pt-2 lg:pt-0 lg:pl-3 lg:border-l border-indigo-100/80">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onSkipPrev}
                  disabled={totalStagingCount <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-white/90 hover:bg-indigo-50/70 text-slate-700 border border-indigo-100/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="ย้อนกลับคลิปก่อนหน้า"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ก่อนหน้า</span>
                </button>
                <button
                  type="button"
                  onClick={onSkipNext}
                  disabled={totalStagingCount <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-white/90 hover:bg-indigo-50/70 text-slate-700 border border-indigo-100/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title="ข้ามคลิปนี้ไปก่อน"
                >
                  <span>ข้าม</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={onSaveAndAdvance}
                disabled={stagedTagIds.length === 0}
                className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                  stagedTagIds.length > 0
                    ? 'ios-primary-btn text-white'
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                }`}
                title={
                  stagedTagIds.length > 0
                    ? 'กด Enter เพื่อบันทึกและไปคลิปถัดไป'
                    : 'เลือกอย่างน้อย 1 แท็กก่อนบันทึก'
                }
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span className="font-mono tabular-nums">
                  {selectedCount > 0
                    ? `บันทึก ${stagedTagIds.length} แท็ก (${selectedCount} คลิป)`
                    : `บันทึก ${stagedTagIds.length} แท็ก & ถัดไป`}
                </span>
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono bg-white/20 text-white">
                  Enter
                </kbd>
              </button>
            </div>
          </div>

          {/* Compact Suggested Tags Row */}
          {suggestedTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-indigo-700 shrink-0">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>แนะนำ:</span>
              </span>
              {suggestedTags.map((tag) => {
                const isSelected = stagedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => onToggleTag(tag.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white border border-indigo-700'
                        : 'bg-white/90 hover:bg-indigo-50 text-indigo-800 border border-indigo-200/80'
                    }`}
                    title={isSelected ? `เอาแท็ก #${tag.name} ออก` : `เลือกแท็ก #${tag.name}`}
                  >
                    {isSelected ? (
                      <Check className="w-3 h-3 text-white shrink-0" />
                    ) : (
                      <Plus className="w-2.5 h-2.5 text-indigo-600 shrink-0" />
                    )}
                    <span>#{tag.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Global Search & 3-Tier Independent Header */}
      <div className="px-3.5 py-2.5 border-b border-indigo-100/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0 bg-white/60 backdrop-blur-xs">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white flex items-center justify-center shrink-0">
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <span className="font-extrabold text-xs sm:text-sm text-slate-800 truncate">
            ระบบแท็ก 3 ชั้น
          </span>
        </div>

        <div className="relative w-full sm:w-72 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาแท็กทั้ง 3 ชั้น..."
            className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-indigo-100/90 bg-white/90 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ล้างคำค้นหาแท็ก"
              title="ล้างคำค้นหา"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* 3. 3-Tier Independent Columns Grid */}
      <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 md:grid-cols-3 gap-3 min-h-0 scrollbar-thin">
        <StagingStudioTierColumn
          tier={1}
          groups={tier1Groups}
          stagedTagIds={stagedTagIds}
          dragOverTagId={dragOverTagId}
          clipCountByTagId={clipCountByTagId}
          collapsedSubKeys={collapsedSubKeys}
          onToggleCollapse={handleToggleCollapse}
          onToggleTag={onToggleTag}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          isSearching={Boolean(searchQuery.trim())}
        />

        <StagingStudioTierColumn
          tier={2}
          groups={tier2Groups}
          stagedTagIds={stagedTagIds}
          dragOverTagId={dragOverTagId}
          clipCountByTagId={clipCountByTagId}
          collapsedSubKeys={collapsedSubKeys}
          onToggleCollapse={handleToggleCollapse}
          onToggleTag={onToggleTag}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          isSearching={Boolean(searchQuery.trim())}
        />

        <StagingStudioTierColumn
          tier={3}
          groups={tier3Groups}
          stagedTagIds={stagedTagIds}
          dragOverTagId={dragOverTagId}
          clipCountByTagId={clipCountByTagId}
          collapsedSubKeys={collapsedSubKeys}
          onToggleCollapse={handleToggleCollapse}
          onToggleTag={onToggleTag}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          isSearching={Boolean(searchQuery.trim())}
        />
      </div>
    </div>
  );
};
