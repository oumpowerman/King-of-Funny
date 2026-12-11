import React from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';
import {
  CategoryTag,
  CategoryTier,
  DEFAULT_UNCLASSIFIED_SUBCATEGORY,
} from '../../../types/tag.types';
import { getEntityIcon } from '../../ui/TagPill';

export interface StagingStudioTierColumnProps {
  tier: CategoryTier;
  groups: { subCategory: string; tags: CategoryTag[] }[];
  stagedTagIds: string[];
  dragOverTagId: string | null;
  clipCountByTagId: Record<string, number>;
  collapsedSubKeys: Record<string, boolean>;
  onToggleCollapse: (subKey: string) => void;
  onToggleTag: (tagId: string) => void;
  onDragOver: (e: React.DragEvent, tagId: string) => void;
  onDragLeave: (e: React.DragEvent, tagId: string) => void;
  onDrop: (e: React.DragEvent, targetTagId: string) => void;
  isSearching: boolean;
}

const PASTEL_TIER_CONFIGS: Record<
  CategoryTier,
  {
    badgeText: string;
    title: string;
    headerBg: string;
    headerBorder: string;
    badgeBg: string;
    accentText: string;
    selectedTagBg: string;
    selectedTagBorder: string;
  }
> = {
  1: {
    badgeText: 'TIER 1',
    title: 'มิติปลายทาง / หมวดกว้าง',
    headerBg: 'bg-sky-50/90',
    headerBorder: 'border-sky-200/80',
    badgeBg: 'bg-sky-600',
    accentText: 'text-sky-950',
    selectedTagBg: 'bg-sky-600',
    selectedTagBorder: 'border-sky-700',
  },
  2: {
    badgeText: 'TIER 2',
    title: 'บริบท / สไตล์คลิป',
    headerBg: 'bg-indigo-50/90',
    headerBorder: 'border-indigo-200/80',
    badgeBg: 'bg-indigo-600',
    accentText: 'text-indigo-950',
    selectedTagBg: 'bg-indigo-600',
    selectedTagBorder: 'border-indigo-700',
  },
  3: {
    badgeText: 'TIER 3',
    title: 'บุคคลเจาะจง / รายการ',
    headerBg: 'bg-pink-50/85',
    headerBorder: 'border-pink-200/80',
    badgeBg: 'bg-pink-600',
    accentText: 'text-pink-950',
    selectedTagBg: 'bg-pink-600',
    selectedTagBorder: 'border-pink-700',
  },
};

export const StagingStudioTierColumn: React.FC<StagingStudioTierColumnProps> = ({
  tier,
  groups,
  stagedTagIds,
  dragOverTagId,
  clipCountByTagId,
  collapsedSubKeys,
  onToggleCollapse,
  onToggleTag,
  onDragOver,
  onDragLeave,
  onDrop,
  isSearching,
}) => {
  const theme = PASTEL_TIER_CONFIGS[tier];
  const totalTags = groups.reduce((acc, g) => acc + g.tags.length, 0);

  return (
    <div className="flex flex-col rounded-2xl border border-indigo-100/90 ios-glass-card overflow-hidden h-full min-h-0">
      {/* Column Header */}
      <div
        className={`px-3 py-2 border-b ${theme.headerBorder} ${theme.headerBg} flex items-center justify-between gap-2 shrink-0`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold ${theme.badgeBg} text-white shrink-0`}
          >
            {theme.badgeText}
          </span>
          <span className={`text-xs font-bold ${theme.accentText} truncate`}>
            {theme.title}
          </span>
        </div>
        <span className="text-[11px] font-mono font-semibold text-slate-600 tabular-nums shrink-0">
          {totalTags}
        </span>
      </div>

      {/* Sub-categories and Tag List (Flat Single-Elevation Sections — No Nested Cards) */}
      <div className="flex-1 overflow-y-auto divide-y divide-indigo-100/70 bg-white/55 scrollbar-thin">
        {groups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            ไม่พบแท็กใน {theme.badgeText}
          </div>
        ) : (
          groups.map(({ subCategory, tags: subTags }) => {
            const subKey = `${tier}__${subCategory}`;
            const isCollapsed = !isSearching && Boolean(collapsedSubKeys[subKey]);
            const isUnclassified = subCategory === DEFAULT_UNCLASSIFIED_SUBCATEGORY;

            return (
              <div
                key={subKey}
                className={isUnclassified ? 'bg-amber-50/35' : 'bg-transparent'}
              >
                {/* Subcategory Accordion Header */}
                <button
                  type="button"
                  onClick={() => onToggleCollapse(subKey)}
                  className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-indigo-50/40 transition-colors"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${
                        isCollapsed ? '-rotate-90' : ''
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-700 truncate">
                      {subCategory}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                    {subTags.length}
                  </span>
                </button>

                {/* SubTags Grid */}
                {!isCollapsed && (
                  <div className="px-3 pb-3 pt-0.5">
                    {subTags.length === 0 ? (
                      <p className="text-[11px] text-slate-400 py-1">
                        ยังไม่มีแท็กในหมวดนี้
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {subTags.map((tag) => {
                          const isSelected = stagedTagIds.includes(tag.id);
                          const isDropHover = dragOverTagId === tag.id;
                          const clipCount = clipCountByTagId[tag.id] || 0;

                          return (
                            <button
                              key={tag.id}
                              type="button"
                              onClick={() => onToggleTag(tag.id)}
                              onDragOver={(e) => onDragOver(e, tag.id)}
                              onDragLeave={(e) => onDragLeave(e, tag.id)}
                              onDrop={(e) => onDrop(e, tag.id)}
                              className={`text-xs px-2.5 py-1 rounded-xl font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isDropHover
                                  ? 'bg-emerald-50 border border-emerald-400 text-emerald-900 shadow-xs'
                                  : isSelected
                                  ? `${theme.selectedTagBg} text-white font-semibold border ${theme.selectedTagBorder} shadow-2xs`
                                  : 'bg-white/90 hover:bg-indigo-50/75 text-slate-700 border border-indigo-100/90 hover:border-indigo-200'
                              }`}
                              title={
                                isSelected
                                  ? `เอาแท็ก #${tag.name} ออก`
                                  : `เลือกแท็ก #${tag.name} หรือลากคลิปมาวาง`
                              }
                            >
                              {isSelected ? (
                                <Check className="w-3 h-3 text-white shrink-0" />
                              ) : (
                                <span className="text-xs shrink-0">
                                  {getEntityIcon(tag) || (
                                    <Plus className="w-2.5 h-2.5 text-slate-400" />
                                  )}
                                </span>
                              )}
                              <span className="truncate max-w-[140px]">#{tag.name}</span>
                              <span
                                className={`text-[11px] font-mono tabular-nums ${
                                  isSelected ? 'text-white/80' : 'text-slate-400'
                                }`}
                              >
                                {clipCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
