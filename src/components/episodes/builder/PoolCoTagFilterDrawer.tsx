import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronDown,
  Filter,
  Layers,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CategoryTag } from '../../../types/tag.types';
import { BUILDER_TIER_THEME_CONFIGS } from './builderTierThemes';
import { BuilderScopeMatchMode, PoolCoTagChip } from './builder.types';

interface PoolCoTagFilterDrawerProps {
  poolCoTagChips: PoolCoTagChip[];
  selectedCoTagIds: string[];
  coTagMatchMode: BuilderScopeMatchMode;
  coTagAllCount: number;
  tagMap: Record<string, CategoryTag>;
  onToggleCoTag: (tagId: string) => void;
  onClearCoTags: () => void;
  onChangeCoTagMatchMode: (mode: BuilderScopeMatchMode) => void;
}

const SMOOTH_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const PoolCoTagFilterDrawer: React.FC<PoolCoTagFilterDrawerProps> = ({
  poolCoTagChips,
  selectedCoTagIds,
  coTagMatchMode,
  coTagAllCount,
  tagMap,
  onToggleCoTag,
  onClearCoTags,
  onChangeCoTagMatchMode,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(false);
  const [tagSearch, setTagSearch] = useState('');

  const selectedSet = useMemo(
    () => new Set(selectedCoTagIds),
    [selectedCoTagIds]
  );

  const { tier2All, tier3All } = useMemo(() => {
    const t2: PoolCoTagChip[] = [];
    const t3: PoolCoTagChip[] = [];
    for (const chip of poolCoTagChips) {
      if (chip.tag.tier === 2) t2.push(chip);
      else if (chip.tag.tier === 3) t3.push(chip);
    }
    return { tier2All: t2, tier3All: t3 };
  }, [poolCoTagChips]);

  const { filteredTier2, filteredTier3 } = useMemo(() => {
    const q = tagSearch.trim().toLowerCase();
    if (!q) {
      return { filteredTier2: tier2All, filteredTier3: tier3All };
    }
    const matchesQuery = (chip: PoolCoTagChip) =>
      chip.tag.name.toLowerCase().includes(q) ||
      (chip.tag.subCategory || '').toLowerCase().includes(q);
    return {
      filteredTier2: tier2All.filter(matchesQuery),
      filteredTier3: tier3All.filter(matchesQuery),
    };
  }, [tier2All, tier3All, tagSearch]);

  if (tier2All.length === 0 && tier3All.length === 0 && selectedCoTagIds.length === 0) {
    return null;
  }

  const tier2Theme = BUILDER_TIER_THEME_CONFIGS[2];
  const tier3Theme = BUILDER_TIER_THEME_CONFIGS[3];
  const hasSelection = selectedCoTagIds.length > 0;

  return (
    <div className="pt-2 border-t border-indigo-100/75">
      {/* Collapsed 1-Row Compact Bar (keeps candidate footage cards visible above the fold) */}
      <div
        className={`rounded-xl border transition-colors ${
          isExpanded || hasSelection
            ? 'bg-white/80 border-indigo-200/90'
            : 'bg-white/60 border-indigo-100/85 hover:border-indigo-200/90'
        }`}
      >
        <div className="px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-800 hover:text-indigo-700 cursor-pointer whitespace-nowrap shrink-0"
              aria-expanded={isExpanded}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span>กรองแท็กร่วม (Tier 2/3)</span>
            </button>

            {!hasSelection ? (
              <span className="text-[11px] text-slate-400 font-mono tabular-nums whitespace-nowrap">
                · T2 {tier2All.length} · T3 {tier3All.length}
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-1 min-w-0">
                {selectedCoTagIds.map((tid, idx) => {
                  const tag = tagMap[tid];
                  if (!tag) return null;
                  const isT2 = tag.tier === 2;
                  return (
                    <React.Fragment key={tid}>
                      {idx > 0 && (
                        <span className="text-[10px] font-mono font-bold text-fuchsia-600 px-0.5">
                          {coTagMatchMode === 'AND' ? '+' : 'หรือ'}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded-lg text-[11px] font-bold border whitespace-nowrap ${
                          isT2
                            ? 'bg-fuchsia-50/85 text-fuchsia-800 border-fuchsia-200/85'
                            : 'bg-sky-50/90 text-sky-800 border-sky-200/85'
                        }`}
                      >
                        <span className="text-[9px] font-mono opacity-80">
                          T{isT2 ? 2 : 3}
                        </span>
                        <span>{tag.name}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleCoTag(tid);
                          }}
                          className="p-0.5 rounded hover:bg-black/10 cursor-pointer"
                          title={`นำแท็ก ${tag.name} ออก`}
                          aria-label={`นำแท็ก ${tag.name} ออก`}
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    </React.Fragment>
                  );
                })}

                <button
                  type="button"
                  onClick={onClearCoTags}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg text-[10px] font-bold text-rose-600 bg-rose-50/85 hover:bg-rose-100/85 border border-rose-200/85 cursor-pointer whitespace-nowrap shrink-0"
                  title="ล้างแท็กร่วมทั้งหมด"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>ล้าง</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isExpanded
                ? 'ios-primary-btn text-white border-transparent'
                : 'bg-white/90 text-slate-600 border-indigo-100/90 hover:border-indigo-300 hover:text-indigo-700'
            }`}
          >
            <span>
              {isExpanded
                ? 'พับเก็บ'
                : hasSelection
                ? `ปรับเพิ่ม (${selectedCoTagIds.length})`
                : 'เลือกแท็กร่วม'}
            </span>
            <motion.span
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              className="inline-flex"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </motion.span>
          </button>
        </div>

        {/* Expanded 2-Section Drawer (Tier 2 | Tier 3) with Search + AND/OR Match Mode */}
        <AnimatePresence initial={false}>
          {isExpanded && (
            <motion.div
              key="pool-cotag-drawer-body"
              initial={
                prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { height: 'auto', opacity: 1 }
              }
              exit={
                prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
              }
              transition={{
                duration: prefersReducedMotion ? 0.08 : 0.22,
                ease: SMOOTH_EASE,
              }}
              className="overflow-hidden"
            >
              <div className="px-2.5 pb-2.5 pt-2 border-t border-indigo-100/80 space-y-2.5">
                {/* Drawer Top Toolbar: Tag Search + AND/OR Mode Toggle + Reset */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={tagSearch}
                      onChange={(e) => setTagSearch(e.target.value)}
                      placeholder="ค้นหาแท็ก Tier 2 / Tier 3..."
                      className="w-full pl-8 pr-7 py-1.5 rounded-lg bg-white/90 border border-indigo-100/90 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
                    />
                    {tagSearch && (
                      <button
                        type="button"
                        onClick={() => setTagSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label="ล้างคำค้นหาแท็ก"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-white/90 border border-indigo-100/90">
                      <button
                        type="button"
                        onClick={() => onChangeCoTagMatchMode('AND')}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          coTagMatchMode === 'AND'
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:bg-indigo-50/60'
                        }`}
                        title="เจาะเฉพาะคลิปที่มีครบทุกแท็กร่วมที่เลือก (เช่น Tier 2 + Tier 3)"
                      >
                        <Filter className="w-3 h-3" />
                        <span>ครบทุกแท็ก (AND)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeCoTagMatchMode('OR')}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          coTagMatchMode === 'OR'
                            ? 'bg-fuchsia-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:bg-indigo-50/60'
                        }`}
                        title="รวมคลิปที่มีแท็กร่วมตัวใดตัวหนึ่งที่เลือก"
                      >
                        <Layers className="w-3 h-3" />
                        <span>บางแท็ก (OR)</span>
                      </button>
                    </div>

                    {hasSelection && (
                      <button
                        type="button"
                        onClick={onClearCoTags}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-600 bg-rose-50/85 hover:bg-rose-100/85 border border-rose-200/85 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>ดูทั้งหมด ({coTagAllCount})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 2-Section Split: Tier 2 Box (Left) | Tier 3 Box (Right) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {/* Section 1: TIER 2 */}
                  <div className="rounded-xl border border-fuchsia-200/75 bg-white/85 overflow-hidden flex flex-col">
                    <div
                      className={`px-2.5 py-1.5 border-b ${tier2Theme.headerBorder} ${tier2Theme.headerBg} flex items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold whitespace-nowrap shrink-0 ${tier2Theme.badgeBg} ${tier2Theme.badgeTextCls}`}
                        >
                          {tier2Theme.badgeText}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold truncate ${tier2Theme.accentText}`}
                        >
                          {tier2Theme.title}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-white/90 text-fuchsia-700 border border-fuchsia-100 shrink-0">
                        {filteredTier2.length}
                      </span>
                    </div>

                    <div className="p-2 max-h-44 overflow-y-auto scrollbar-thin">
                      {filteredTier2.length === 0 ? (
                        <p className="text-[11px] text-slate-400 text-center py-4">
                          {tagSearch
                            ? 'ไม่พบแท็ก Tier 2 ตามคำค้นหา'
                            : 'ไม่มีแท็ก Tier 2 ร่วมในกรอบนี้'}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {filteredTier2.map((chip) => {
                            const isSelected = selectedSet.has(chip.tag.id);
                            return (
                              <button
                                key={chip.tag.id}
                                type="button"
                                onClick={() => onToggleCoTag(chip.tag.id)}
                                title={`#${chip.tag.name} — ตรงตัวกรองนี้ ${chip.count} คลิป (พร้อมใช้ ${chip.usableInPool} / ทั้งหมด ${chip.totalInPool} ในกรอบนี้)`}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-fuchsia-50/95 text-fuchsia-900 border-fuchsia-400 ring-1 ring-fuchsia-200/80'
                                    : 'bg-white/85 text-slate-700 border-indigo-100/90 hover:bg-fuchsia-50/60 hover:border-fuchsia-200'
                                }`}
                              >
                                {isSelected && (
                                  <Check className="w-3 h-3 text-fuchsia-600 shrink-0" />
                                )}
                                <span>{chip.tag.name}</span>
                                <span className="text-[10px] font-mono tabular-nums opacity-75">
                                  ({chip.count})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Section 2: TIER 3 */}
                  <div className="rounded-xl border border-sky-200/80 bg-white/85 overflow-hidden flex flex-col">
                    <div
                      className={`px-2.5 py-1.5 border-b ${tier3Theme.headerBorder} ${tier3Theme.headerBg} flex items-center justify-between gap-2`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-extrabold whitespace-nowrap shrink-0 ${tier3Theme.badgeBg} ${tier3Theme.badgeTextCls}`}
                        >
                          {tier3Theme.badgeText}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold truncate ${tier3Theme.accentText}`}
                        >
                          {tier3Theme.title}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded bg-white/90 text-sky-700 border border-sky-100 shrink-0">
                        {filteredTier3.length}
                      </span>
                    </div>

                    <div className="p-2 max-h-44 overflow-y-auto scrollbar-thin">
                      {filteredTier3.length === 0 ? (
                        <p className="text-[11px] text-slate-400 text-center py-4">
                          {tagSearch
                            ? 'ไม่พบแท็ก Tier 3 ตามคำค้นหา'
                            : 'ไม่มีแท็ก Tier 3 ร่วมในกรอบนี้'}
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {filteredTier3.map((chip) => {
                            const isSelected = selectedSet.has(chip.tag.id);
                            return (
                              <button
                                key={chip.tag.id}
                                type="button"
                                onClick={() => onToggleCoTag(chip.tag.id)}
                                title={`#${chip.tag.name} — ตรงตัวกรองนี้ ${chip.count} คลิป (พร้อมใช้ ${chip.usableInPool} / ทั้งหมด ${chip.totalInPool} ในกรอบนี้)`}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border whitespace-nowrap ${
                                  isSelected
                                    ? 'bg-sky-50/95 text-sky-900 border-sky-400 ring-1 ring-sky-200/80'
                                    : 'bg-white/85 text-slate-700 border-indigo-100/90 hover:bg-sky-50/60 hover:border-sky-200'
                                }`}
                              >
                                {isSelected && (
                                  <Check className="w-3 h-3 text-sky-600 shrink-0" />
                                )}
                                <span>{chip.tag.name}</span>
                                <span className="text-[10px] font-mono tabular-nums opacity-75">
                                  ({chip.count})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
