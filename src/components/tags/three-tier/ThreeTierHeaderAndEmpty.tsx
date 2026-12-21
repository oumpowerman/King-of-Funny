import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Trash2,
  RotateCcw,
  Sparkles,
  Plus,
  Info,
  Lightbulb,
  Maximize2,
  Minimize2,
  FolderTree,
  Sliders,
  Search,
  X,
  FolderX,
  Eraser,
  MoreHorizontal,
  BookOpen,
  GitMerge,
  Loader2,
} from 'lucide-react';
import { CategoryTier } from '../../../types/tag.types';

export type UnifiedTagStudioTab = 'STUDIO_3TIER' | 'COOLDOWN_RULES';

interface ThreeTierHeaderRightControlsProps {
  activeStudioTab: UnifiedTagStudioTab;
  onChangeActiveStudioTab: (tab: UnifiedTagStudioTab) => void;
  cooldownDays: number;
  greenReadyDays: number;
  showConceptBanner: boolean;
  onToggleConceptBanner: () => void;
  onRequestWipe: () => void;
  onRestoreDefaults: () => void;
  onRequestClearAllClips: () => void;
  isFullScreen: boolean;
  onToggleFullScreen: () => void;
  isBulkFocusMode?: boolean;
  onOpenJunkTagCleanup?: () => void;
  onOpenTagRulesDictionary?: () => void;
  duplicateGroupsCount?: number;
  isDeduplicatingTags?: boolean;
  onRunDeduplicateTags?: () => void;
  isAdmin?: boolean;
}

export const ThreeTierHeaderRightControls: React.FC<
  ThreeTierHeaderRightControlsProps
> = ({
  activeStudioTab,
  onChangeActiveStudioTab,
  cooldownDays,
  greenReadyDays,
  showConceptBanner,
  onToggleConceptBanner,
  onRequestWipe,
  onRestoreDefaults,
  onRequestClearAllClips,
  isFullScreen,
  onToggleFullScreen,
  isBulkFocusMode = false,
  onOpenJunkTagCleanup,
  onOpenTagRulesDictionary,
  duplicateGroupsCount = 0,
  isDeduplicatingTags = false,
  onRunDeduplicateTags,
  isAdmin = false,
}) => {
  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const isExpandedView = isFullScreen || isBulkFocusMode;

  return (
    <div className="flex items-center gap-1.5 flex-nowrap">
      {!isExpandedView && (
        <>
          {/* Clean 2-Tab Segmented Control (No Overlapping Corner Badges) */}
          <div
            role="tablist"
            aria-label="สลับมุมมองสตูดิโอ"
            className="flex items-center gap-0.5 p-0.5 bg-indigo-50/80 rounded-xl border border-indigo-100/90"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeStudioTab === 'STUDIO_3TIER'}
              onClick={() => onChangeActiveStudioTab('STUDIO_3TIER')}
              title="สตูดิโอแท็ก 3 ชั้นอิสระ"
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeStudioTab === 'STUDIO_3TIER'
                  ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100/80'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              <FolderTree className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">แท็ก 3 ชั้น</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeStudioTab === 'COOLDOWN_RULES'}
              onClick={() => onChangeActiveStudioTab('COOLDOWN_RULES')}
              title={`ตั้งค่าเกณฑ์สีพักฟุต (${cooldownDays} / ${greenReadyDays} วัน)`}
              className={`h-7 px-2 sm:px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeStudioTab === 'COOLDOWN_RULES'
                  ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100/80'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">เกณฑ์สีพัก</span>
              <span className="text-[11px] font-mono tabular-nums opacity-75 hidden md:inline">
                {cooldownDays}/{greenReadyDays}d
              </span>
            </button>
          </div>

          {/* Primary CTA: Tag Rules & Data Dictionary */}
          {onOpenTagRulesDictionary && (
            <button
              type="button"
              onClick={onOpenTagRulesDictionary}
              className="hidden md:inline-flex h-8 px-2.5 rounded-xl bg-sky-50/90 hover:bg-sky-100/80 text-sky-800 border border-sky-200/80 text-xs font-bold items-center gap-1.5 cursor-pointer transition-colors shadow-2xs whitespace-nowrap"
              title="เปิดคู่มือกฎการติด Tag & Data Dictionary พร้อมจัดระเบียบอัตโนมัติ"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="hidden lg:inline">คู่มือกฎ Tag & Dictionary</span>
              <span className="lg:hidden">คู่มือกฎแท็ก</span>
            </button>
          )}

          {/* Conditional Duplicate Merge Alert Trigger (Prominent only when duplicates exist) */}
          {onRunDeduplicateTags && duplicateGroupsCount > 0 && (
            <button
              type="button"
              disabled={isDeduplicatingTags}
              onClick={onRunDeduplicateTags}
              aria-label={`ตรวจและรวมแท็กซ้ำ ${duplicateGroupsCount} กลุ่ม`}
              className="hidden md:inline-flex h-8 px-2.5 rounded-xl bg-amber-50 hover:bg-amber-100/80 text-amber-800 border border-amber-200 text-xs font-bold items-center gap-1.5 cursor-pointer transition-colors shadow-2xs disabled:opacity-60 whitespace-nowrap"
              title={`พบแท็กชื่อซ้ำ ${duplicateGroupsCount} กลุ่ม — คลิกเพื่อรวมเป็นแท็กเดียว`}
            >
              {isDeduplicatingTags ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <GitMerge className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              )}
              <span>รวมแท็กซ้ำ</span>
              <span className="font-mono font-extrabold tabular-nums text-amber-700">
                {duplicateGroupsCount}
              </span>
            </button>
          )}

          {/* Consolidated More Tools Overflow Menu (Desktop & Mobile) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsToolsMenuOpen((prev) => !prev)}
              aria-label="เครื่องมือเพิ่มเติม"
              aria-expanded={isToolsMenuOpen}
              title="เครื่องมือเพิ่มเติม"
              className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                isToolsMenuOpen
                  ? 'bg-indigo-100/90 text-indigo-800 border-indigo-200 shadow-2xs'
                  : 'bg-white/80 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border-indigo-100/90'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {isToolsMenuOpen && (
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsToolsMenuOpen(false)}
              />
            )}

            <AnimatePresence>
              {isToolsMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-2xl ios-glass-popover border border-indigo-100/90 p-1.5 space-y-0.5 text-xs"
                >
                  {onOpenTagRulesDictionary && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenTagRulesDictionary();
                        setIsToolsMenuOpen(false);
                      }}
                      className="md:hidden w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-sky-800 hover:bg-sky-50 font-bold cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-sky-600 shrink-0" />
                      <span>คู่มือกฎ Tag & Dictionary</span>
                    </button>
                  )}

                  {onRunDeduplicateTags && (
                    <button
                      type="button"
                      disabled={isDeduplicatingTags}
                      onClick={() => {
                        onRunDeduplicateTags();
                        setIsToolsMenuOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 font-semibold cursor-pointer disabled:opacity-60 ${
                        duplicateGroupsCount > 0
                          ? 'text-amber-800 bg-amber-50/80 hover:bg-amber-100/80 font-bold'
                          : 'text-slate-700 hover:bg-indigo-50/70'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {isDeduplicatingTags ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <GitMerge className="w-4 h-4 text-indigo-500 shrink-0" />
                        )}
                        <span>ตรวจและรวมแท็กซ้ำ</span>
                      </span>
                      {duplicateGroupsCount > 0 && (
                        <span className="font-mono font-bold text-amber-700 tabular-nums">
                          {duplicateGroupsCount}
                        </span>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onToggleConceptBanner();
                      setIsToolsMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-slate-700 hover:bg-indigo-50/70 font-semibold cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>
                      {showConceptBanner
                        ? 'ซ่อนแนวคิดระบบ 3 มิติ'
                        : 'ดูแนวคิดระบบ 3 มิติ'}
                    </span>
                  </button>

                  {onOpenJunkTagCleanup && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenJunkTagCleanup();
                        setIsToolsMenuOpen(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-slate-700 hover:bg-indigo-50/70 font-semibold cursor-pointer"
                    >
                      <Eraser className="w-4 h-4 text-pink-500 shrink-0" />
                      <span>สแกนและล้างแท็กขยะ</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onRestoreDefaults();
                      setIsToolsMenuOpen(false);
                    }}
                    className="w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-slate-700 hover:bg-sky-50/80 font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-sky-600 shrink-0" />
                    <span>คืนค่าหมวดหมู่เริ่มต้น</span>
                  </button>

                  {isAdmin && (
                    <>
                      <div className="border-t border-indigo-100/80 my-1" />

                      <button
                        type="button"
                        onClick={() => {
                          onRequestWipe();
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer"
                      >
                        <FolderX className="w-4 h-4 shrink-0" />
                        <span>ล้างโครงสร้างแท็กทั้งหมด</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onRequestClearAllClips();
                          setIsToolsMenuOpen(false);
                        }}
                        className="w-full px-2.5 py-2 rounded-xl text-left flex items-center gap-2 text-rose-700 hover:bg-rose-50 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>ล้างคลังคลิปทั้งหมด</span>
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Fullscreen Toggle (Desktop Only) */}
      <button
        type="button"
        onClick={onToggleFullScreen}
        aria-label={isExpandedView ? 'ย่อกลับขนาดหน้าต่างปกติ' : 'ขยายเต็มจอ'}
        title={isExpandedView ? 'ย่อกลับขนาดหน้าต่างปกติ' : 'ขยายเต็มจอ 100%'}
        className={`hidden md:inline-flex w-8 h-8 rounded-xl border items-center justify-center transition-colors cursor-pointer ${
          isExpandedView
            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
            : 'bg-white/80 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border-indigo-100/90'
        }`}
      >
        {isExpandedView ? (
          <Minimize2 className="w-4 h-4" />
        ) : (
          <Maximize2 className="w-4 h-4" />
        )}
      </button>
    </div>
  );
};

interface ThreeTierQuickSearchAndSummaryBarProps {
  globalSearchQuery: string;
  onGlobalSearchQueryChange: (q: string) => void;
  hasAnySearchActive: boolean;
  onClearAllSearches: () => void;
  totalCounts: {
    tier1: number;
    tier2: number;
    tier3: number;
  };
  matchCounts: {
    tier1: number;
    tier2: number;
    tier3: number;
  };
  onSelectTierTab?: (tier: CategoryTier) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const ThreeTierQuickSearchAndSummaryBar: React.FC<
  ThreeTierQuickSearchAndSummaryBarProps
> = ({
  globalSearchQuery,
  onGlobalSearchQueryChange,
  hasAnySearchActive,
  onClearAllSearches,
  totalCounts,
  matchCounts,
  onSelectTierTab,
  searchInputRef,
}) => {
  const totalAll = totalCounts.tier1 + totalCounts.tier2 + totalCounts.tier3;
  const totalMatched = matchCounts.tier1 + matchCounts.tier2 + matchCounts.tier3;

  return (
    <div className="bg-white/70 backdrop-blur-sm border-b border-indigo-100/80 px-3.5 sm:px-5 py-2 shrink-0">
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        {/* Unified Cross-Tier Search Input */}
        <div className="relative flex-1 min-w-[220px] max-w-2xl">
          <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={globalSearchQuery}
            onChange={(e) => onGlobalSearchQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && globalSearchQuery) {
                e.stopPropagation();
                onGlobalSearchQueryChange('');
              }
            }}
            placeholder="เสิร์ช TAG รวมทุก Tier พร้อมกัน (ชื่อแท็ก, หมวดย่อย, หรือ #...)"
            aria-label="เสิร์ช TAG รวมทุก Tier พร้อมกัน"
            className="w-full h-9 pl-9 pr-8 rounded-xl bg-white/90 border border-indigo-200/75 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 shadow-2xs"
          />
          {globalSearchQuery && (
            <button
              type="button"
              onClick={() => onGlobalSearchQueryChange('')}
              aria-label="ล้างคำค้นหารวม"
              title="ล้างคำค้นหารวม"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-indigo-50 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Canonical Single-Location Total / Live Search Match Summary */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
          {hasAnySearchActive ? (
            <>
              <span className="text-slate-700 font-semibold font-mono tabular-nums whitespace-nowrap">
                พบ {totalMatched} / {totalAll} แท็ก
              </span>
              <span aria-hidden="true" className="text-indigo-200 hidden sm:inline">
                ·
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-indigo-50/80 border border-indigo-100/90">
                {([
                  { tier: 1 as CategoryTier, label: 'T1', count: matchCounts.tier1 },
                  { tier: 2 as CategoryTier, label: 'T2', count: matchCounts.tier2 },
                  { tier: 3 as CategoryTier, label: 'T3', count: matchCounts.tier3 },
                ]).map((item) => (
                  <button
                    key={item.tier}
                    type="button"
                    onClick={() => onSelectTierTab?.(item.tier)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                      item.count > 0
                        ? 'bg-white text-indigo-700 shadow-2xs hover:bg-indigo-50'
                        : 'text-slate-400 hover:text-slate-600'
                    }`}
                    title={`ดูผลลัพธ์ใน Tier ${item.tier} (${item.count} แท็ก)`}
                  >
                    {item.label}: {item.count}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearAllSearches}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 hover:text-indigo-900 bg-white hover:bg-indigo-50 border border-indigo-200/80 transition-colors cursor-pointer whitespace-nowrap"
              >
                ล้างค้นหา
              </button>
            </>
          ) : (
            <span className="font-semibold text-slate-600 font-mono tabular-nums whitespace-nowrap">
              ทั้งหมด {totalAll} แท็ก
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

interface ThreeTierConceptBannerProps {
  isOpen: boolean;
  onOpenTagRulesDictionary?: () => void;
}

export const ThreeTierConceptBanner: React.FC<ThreeTierConceptBannerProps> = ({
  isOpen,
  onOpenTagRulesDictionary,
}) => {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeInOut' }}
          className="overflow-hidden"
        >
          <div className="p-3.5 rounded-2xl bg-white/80 border border-indigo-100/90 space-y-2.5 text-xs text-slate-600 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="font-extrabold text-slate-800">
                  ระบบ Tag 3 ชั้นอิสระ (3-Tier Independent Faceted Tags)
                </span>
              </div>
              {onOpenTagRulesDictionary && (
                <button
                  type="button"
                  onClick={onOpenTagRulesDictionary}
                  className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100/80 text-sky-800 border border-sky-200/80 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                  <span>เปิด Data Dictionary</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-0.5 text-[11px]">
              <div className="p-2 rounded-xl bg-sky-50/85 border border-sky-200/80 text-sky-950">
                <strong className="block font-bold mb-0.5">
                  Tier 1 · หมวดกว้าง (Topic)
                </strong>
                <span className="text-sky-800">
                  #คนมีชื่อเสียง #วิถีชาวบ้าน #สัตว์โลก #อาชีพ #สื่อและบันเทิง
                </span>
              </div>
              <div className="p-2 rounded-xl bg-indigo-50/85 border border-indigo-200/80 text-indigo-950">
                <strong className="block font-bold mb-0.5">
                  Tier 2 · บริบท/สไตล์ (Context)
                </strong>
                <span className="text-indigo-800">
                  #พูดผิด #ช็อตฟีล #น้ำท่วม #สัมภาษณ์ข่าว #ไลฟ์สด
                </span>
              </div>
              <div className="p-2 rounded-xl bg-pink-50/80 border border-pink-200/80 text-pink-950">
                <strong className="block font-bold mb-0.5">
                  Tier 3 · บุคคล/รายการ (Entity)
                </strong>
                <span className="text-pink-800">
                  #พี่เสก #แจ๊ส #เซียนหรั่ง #แก๊บโบ๋ #โหนกระแส
                </span>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface ThreeTierEmptyStateProps {
  onOpenAddGroup: () => void;
  onRestoreDefaults: () => void;
}

export const ThreeTierEmptyState: React.FC<ThreeTierEmptyStateProps> = ({
  onOpenAddGroup,
  onRestoreDefaults,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="flex-1 min-h-0 p-10 flex flex-col items-center justify-center text-center space-y-5 overflow-y-auto scrollbar-thin bg-white/40"
    >
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-100 via-indigo-100 to-pink-100 border border-white text-indigo-600 flex items-center justify-center shadow-2xs">
        <Sparkles className="w-8 h-8" />
      </div>
      <div className="max-w-lg space-y-1.5">
        <h3 className="text-lg font-bold text-slate-900">
          สตูดิโอยังไม่มีป้ายแท็ก พร้อมสร้างระบบแท็ก 3 ชั้นของคุณแล้ว
        </h3>
        <p className="text-sm text-slate-500">
          เริ่มสร้างป้ายแท็กใน Tier 1, Tier 2, หรือ Tier 3 หรือโหลดโครงสร้างตัวอย่างกลับมาใช้งาน
        </p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenAddGroup}
          className="px-4 py-2.5 ios-primary-btn text-white rounded-xl text-sm font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>เริ่มสร้างแท็กแรก</span>
        </button>
        <button
          type="button"
          onClick={onRestoreDefaults}
          className="px-4 py-2.5 bg-white/90 hover:bg-indigo-50 text-slate-700 border border-indigo-200/80 rounded-xl text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-4 h-4 text-indigo-500" />
          <span>โหลดโครงสร้างตัวอย่าง</span>
        </button>
      </div>
    </motion.div>
  );
};

interface ThreeTierModalFooterProps {
  onClose: () => void;
}

export const ThreeTierModalFooter: React.FC<ThreeTierModalFooterProps> = ({
  onClose,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-slate-500">
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 text-indigo-500 shrink-0" />
        <span>
          การย้ายแท็กข้าม Tier และหมวดหมู่ย่อยซิงก์ขึ้น Cloud ทันทีโดยไม่กระทบป้ายแท็กในคลิปฟุตเทจ
        </span>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="px-5 py-2 ios-primary-btn text-white font-bold rounded-xl text-xs sm:text-sm cursor-pointer"
      >
        เสร็จสิ้น
      </button>
    </div>
  );
};
