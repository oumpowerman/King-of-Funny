import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Bookmark,
  Check,
  LayoutGrid,
  Search,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  BuiltInMixPreset,
  MixPresetCategoryId,
  SavedMixPreset,
  SlotMixRule,
} from '../../../types/mixPreset.types';
import {
  BUILT_IN_MIX_PRESETS,
  getSlotRuleTone,
  MIX_PRESET_CATEGORIES,
  MIX_PRESET_MIN_LOOKBACK_GUARD,
  SlotRuleTone,
} from '../../../constants/mixPresetCatalog';
import { BaseModal } from '../../ui/BaseModal';
import {
  MixPresetPreviewPanel,
  SelectedMixPresetItem,
} from './MixPresetPreviewPanel';

type LibraryTabId = 'ALL' | MixPresetCategoryId | 'SAVED';

interface MixPresetLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSeriesLookbackCount: number;
  seriesEpisodesCount: number;
  activeCustomPresetId?: string | null;
  savedMixPresets: SavedMixPreset[];
  onApplyBuiltInPreset: (preset: BuiltInMixPreset) => void;
  onApplySavedPreset: (preset: SavedMixPreset, enforceMin5: boolean) => void;
  onDeleteSavedPreset?: (presetId: string) => void;
}

const RANK_ORDER_5_TO_1: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];
const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;
const TAB_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};
const ROW_HIGHLIGHT_SPRING = {
  type: 'spring' as const,
  stiffness: 480,
  damping: 38,
  mass: 0.7,
};

const listPaneVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 18 : -18,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.2,
      ease: SMOOTH_EASE,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -14 : 14,
    transition: {
      duration: 0.13,
      ease: [0.4, 0, 1, 1] as const,
    },
  }),
};

const BAR_TONE_CLASSES: Record<SlotRuleTone, string> = {
  sky: 'bg-sky-400',
  emerald: 'bg-emerald-400',
  amber: 'bg-amber-400',
  violet: 'bg-violet-400',
  slate: 'bg-slate-300',
};

const LEGEND_ITEMS: Array<{ label: string; dotClass: string }> = [
  { label: 'ใหม่', dotClass: 'bg-sky-400' },
  { label: 'พักสด', dotClass: 'bg-emerald-400' },
  { label: 'ย้อนยุค', dotClass: 'bg-amber-400' },
  { label: 'ประวัติซีรีส์', dotClass: 'bg-violet-400' },
  { label: 'อิสระ', dotClass: 'bg-slate-300' },
];

const SlotColorBars: React.FC<{ slotRules: SlotMixRule[] }> = ({
  slotRules,
}) => (
  <span className="inline-flex items-center gap-0.5 shrink-0" aria-hidden="true">
    {RANK_ORDER_5_TO_1.map((rankNum) => {
      const rule = slotRules.find((r) => r.rank === rankNum);
      const tone: SlotRuleTone = rule ? getSlotRuleTone(rule) : 'slate';
      return (
        <span
          key={rankNum}
          className={`w-3.5 h-2 rounded-xs ${BAR_TONE_CLASSES[tone]}`}
        />
      );
    })}
  </span>
);

export const MixPresetLibraryModal: React.FC<MixPresetLibraryModalProps> = ({
  isOpen,
  onClose,
  currentSeriesLookbackCount,
  seriesEpisodesCount,
  activeCustomPresetId = null,
  savedMixPresets,
  onApplyBuiltInPreset,
  onApplySavedPreset,
  onDeleteSavedPreset,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTabId>('ALL');
  const [tabDirection, setTabDirection] = useState<number>(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSelectionLocked, setIsSelectionLocked] = useState(false);
  const [previewItem, setPreviewItem] = useState<SelectedMixPresetItem | null>(
    () => ({ kind: 'BUILT_IN', preset: BUILT_IN_MIX_PRESETS[0] })
  );
  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const effectiveLookbackGuard = Math.max(
    MIX_PRESET_MIN_LOOKBACK_GUARD,
    currentSeriesLookbackCount
  );

  const tabs: Array<{ id: LibraryTabId; label: string; count?: number }> =
    useMemo(
      () => [
        { id: 'ALL', label: 'ทั้งหมด' },
        ...MIX_PRESET_CATEGORIES.map((cat) => ({
          id: cat.id as LibraryTabId,
          label: cat.shortLabel,
        })),
        { id: 'SAVED', label: 'ทีม', count: savedMixPresets.length },
      ],
      [savedMixPresets.length]
    );

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setActiveTab('ALL');
    setTabDirection(1);
    setIsSelectionLocked(false);

    if (activeCustomPresetId) {
      const matchedBuiltIn = BUILT_IN_MIX_PRESETS.find(
        (p) => p.id === activeCustomPresetId
      );
      if (matchedBuiltIn) {
        setPreviewItem({ kind: 'BUILT_IN', preset: matchedBuiltIn });
        return;
      }
      const matchedSaved = savedMixPresets.find(
        (p) => p.id === activeCustomPresetId
      );
      if (matchedSaved) {
        setPreviewItem({ kind: 'SAVED', preset: matchedSaved });
        return;
      }
    }
    setPreviewItem({ kind: 'BUILT_IN', preset: BUILT_IN_MIX_PRESETS[0] });
  }, [isOpen, activeCustomPresetId, savedMixPresets]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredBuiltIn = useMemo(() => {
    if (activeTab === 'SAVED') return [];
    return BUILT_IN_MIX_PRESETS.filter((preset) => {
      if (activeTab !== 'ALL' && preset.category !== activeTab) return false;
      if (!normalizedQuery) return true;
      return (
        preset.name.toLowerCase().includes(normalizedQuery) ||
        preset.summary.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeTab, normalizedQuery]);

  const filteredSaved = useMemo(() => {
    if (activeTab !== 'ALL' && activeTab !== 'SAVED') return [];
    if (!normalizedQuery) return savedMixPresets;
    return savedMixPresets.filter((preset) =>
      preset.name.toLowerCase().includes(normalizedQuery)
    );
  }, [activeTab, normalizedQuery, savedMixPresets]);

  const handleApplyItem = (item: SelectedMixPresetItem) => {
    if (item.kind === 'BUILT_IN') {
      onApplyBuiltInPreset(item.preset);
    } else {
      onApplySavedPreset(item.preset, true);
    }
    onClose();
  };

  const handleDeleteSaved = (presetId: string) => {
    onDeleteSavedPreset?.(presetId);
    if (previewItem?.kind === 'SAVED' && previewItem.preset.id === presetId) {
      setIsSelectionLocked(false);
      setPreviewItem({ kind: 'BUILT_IN', preset: BUILT_IN_MIX_PRESETS[0] });
    }
  };

  const handleTabSelect = (nextTabId: LibraryTabId) => {
    if (nextTabId === activeTab) return;
    const prevIdx = tabs.findIndex((t) => t.id === activeTab);
    const nextIdx = tabs.findIndex((t) => t.id === nextTabId);
    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
    setActiveTab(nextTabId);
    setIsSelectionLocked(false);
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = 0;
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setIsSelectionLocked(false);
    if (listScrollRef.current) {
      listScrollRef.current.scrollTop = 0;
    }
  };

  const handleHoverPreview = (item: SelectedMixPresetItem) => {
    if (!isSelectionLocked) {
      setPreviewItem(item);
    }
  };

  const handleClickSelect = (item: SelectedMixPresetItem) => {
    setPreviewItem(item);
    setIsSelectionLocked(true);
  };

  const isSelectedItem = (kind: 'BUILT_IN' | 'SAVED', id: string) =>
    previewItem?.kind === kind && previewItem.preset.id === id;

  const hasAnyResults = filteredBuiltIn.length > 0 || filteredSaved.length > 0;
  const activeRowLayoutId = `mix-preset-lib-row-${activeTab}`;

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="คลังสูตรผสม"
      subtitle={
        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold font-mono tabular-nums">
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>กันซ้ำ ≥{effectiveLookbackGuard} EP ล่าสุด</span>
        </span>
      }
      icon={<LayoutGrid className="w-4 h-4 text-indigo-600" />}
      maxWidthClass="max-w-4xl"
      heightClass="h-[88dvh] max-h-[88dvh] sm:h-[min(560px,82dvh)] sm:max-h-[82dvh]"
      bodyClassName="p-0 overflow-hidden flex flex-col lg:flex-row bg-white/90"
      headerContent={
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-indigo-100/70">
          {/* Compact Search */}
          <div className="relative sm:w-52 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="ค้นหาสูตร..."
              aria-label="ค้นหาสูตรผสม"
              className="w-full h-8 pl-8 pr-7 rounded-lg bg-white/90 border border-indigo-100/90 focus:border-indigo-400 focus:outline-none text-xs text-slate-800 placeholder:text-slate-400"
            />
            {searchQuery && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                whileTap={{ scale: 0.9 }}
                transition={{ duration: 0.12 }}
                onClick={() => handleSearchChange('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-3 h-3" />
              </motion.button>
            )}
          </div>

          {/* Single-row Category Tabs with sliding active indicator */}
          <LayoutGroup id="mix-preset-lib-tabs">
            <div
              role="tablist"
              aria-label="หมวดหมู่คลังสูตรผสม"
              className="flex items-center gap-1 overflow-x-auto scrollbar-thin flex-1 min-w-0"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleTabSelect(tab.id)}
                    className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="mix-preset-lib-active-tab"
                        transition={TAB_SPRING}
                        className="absolute inset-0 rounded-lg ios-primary-btn pointer-events-none"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    {typeof tab.count === 'number' && tab.count > 0 && (
                      <span
                        className={`relative z-10 font-mono tabular-nums text-[11px] ${
                          isActive ? 'text-white/90' : 'text-slate-400'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      }
      footer={
        <>
          {/* Mobile/Tablet: single compact apply strip with animated swap */}
          <div className="flex lg:hidden items-center justify-between gap-2.5 min-w-0">
            <div className="min-w-0 flex-1 overflow-hidden">
              <AnimatePresence mode="wait" initial={false}>
                {previewItem ? (
                  <motion.div
                    key={`${previewItem.kind}-${previewItem.preset.id}`}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.15, ease: SMOOTH_EASE }}
                    className="min-w-0 space-y-1"
                  >
                    <div className="text-xs font-extrabold text-slate-900 truncate">
                      {previewItem.preset.name}
                    </div>
                    <SlotColorBars slotRules={previewItem.preset.slotRules} />
                  </motion.div>
                ) : (
                  <motion.span
                    key="empty-selection"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-xs text-slate-400 truncate block"
                  >
                    เลือกสูตรที่ต้องการ
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <motion.button
              type="button"
              disabled={!previewItem}
              whileTap={previewItem ? { scale: 0.97 } : undefined}
              transition={{ duration: 0.11 }}
              onClick={() => previewItem && handleApplyItem(previewItem)}
              className="min-h-[44px] px-4 rounded-xl ios-primary-btn text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>ใช้สูตรนี้</span>
            </motion.button>
          </div>

          {/* Desktop: quiet 5-color legend + Close button */}
          <div className="hidden lg:flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              {LEGEND_ITEMS.map((entry) => (
                <span
                  key={entry.label}
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    className={`w-2.5 h-2 rounded-xs ${entry.dotClass}`}
                    aria-hidden="true"
                  />
                  <span>{entry.label}</span>
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-bold text-indigo-800 bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              ปิด
            </button>
          </div>
        </>
      }
    >
      {/* Left Pane: Compact 1-line preset list with directional tab transition */}
      <div
        ref={listScrollRef}
        className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden scrollbar-thin [scrollbar-gutter:stable]"
      >
        <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
          <motion.div
            key={activeTab}
            custom={tabDirection}
            variants={listPaneVariants}
            initial="enter"
            animate="center"
            exit="exit"
            className="min-h-full"
          >
            {!hasAnyResults ? (
              <motion.div
                key="no-results"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: SMOOTH_EASE }}
                className="h-full min-h-[220px] flex flex-col items-center justify-center text-center px-4 gap-1"
              >
                <div className="text-xs font-bold text-slate-700">
                  ไม่พบสูตรที่ตรงกับคำค้นหา
                </div>
                <div className="text-[11px] text-slate-400">
                  ลองเปลี่ยนคำค้นหาหรือสลับหมวด
                </div>
              </motion.div>
            ) : (
              <div className="divide-y divide-indigo-100/55">
                {filteredBuiltIn.map((preset, idx) => {
                  const selected = isSelectedItem('BUILT_IN', preset.id);
                  const isApplied = activeCustomPresetId === preset.id;
                  return (
                    <motion.div
                      key={preset.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.18,
                        delay: Math.min(idx, 8) * 0.02,
                        ease: SMOOTH_EASE,
                      }}
                      className="relative"
                    >
                      {selected && (
                        <motion.span
                          layoutId={activeRowLayoutId}
                          transition={ROW_HIGHLIGHT_SPRING}
                          className="absolute inset-0 bg-indigo-50/90 pointer-events-none"
                          aria-hidden="true"
                        />
                      )}
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.992 }}
                        transition={{ duration: 0.1 }}
                        onMouseEnter={() =>
                          handleHoverPreview({ kind: 'BUILT_IN', preset })
                        }
                        onFocus={() =>
                          handleHoverPreview({ kind: 'BUILT_IN', preset })
                        }
                        onClick={() =>
                          handleClickSelect({ kind: 'BUILT_IN', preset })
                        }
                        onDoubleClick={() =>
                          handleApplyItem({ kind: 'BUILT_IN', preset })
                        }
                        className={`relative z-10 w-full px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer ${
                          selected
                            ? 'text-indigo-950'
                            : 'hover:bg-slate-50/75 text-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span
                            className={`text-[13px] truncate ${
                              selected
                                ? 'font-bold text-indigo-900'
                                : 'font-medium'
                            }`}
                          >
                            {preset.name}
                          </span>
                          {isApplied && (
                            <Check
                              className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                              aria-label="กำลังใช้อยู่"
                            />
                          )}
                        </span>
                        <SlotColorBars slotRules={preset.slotRules} />
                      </motion.button>
                    </motion.div>
                  );
                })}

                {/* Team-Saved Zone separated by subtle hairline label */}
                {filteredSaved.length > 0 && (
                  <div>
                    <div className="px-3.5 pt-3 pb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-violet-700 bg-violet-50/35">
                      <Bookmark className="w-3 h-3 shrink-0" />
                      <span>สูตรทีมบันทึก</span>
                    </div>
                    <div className="divide-y divide-indigo-100/55">
                      <AnimatePresence initial={false}>
                        {filteredSaved.map((preset, idx) => {
                          const selected = isSelectedItem('SAVED', preset.id);
                          const isApplied = activeCustomPresetId === preset.id;
                          return (
                            <motion.div
                              key={preset.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -16 }}
                              transition={{
                                duration: 0.17,
                                delay:
                                  activeTab === 'SAVED'
                                    ? Math.min(idx, 6) * 0.02
                                    : 0,
                                ease: SMOOTH_EASE,
                              }}
                              onMouseEnter={() =>
                                handleHoverPreview({ kind: 'SAVED', preset })
                              }
                              className="relative flex items-center gap-1 pr-2"
                            >
                              {selected && (
                                <motion.span
                                  layoutId={activeRowLayoutId}
                                  transition={ROW_HIGHLIGHT_SPRING}
                                  className="absolute inset-0 bg-violet-50/90 pointer-events-none"
                                  aria-hidden="true"
                                />
                              )}
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.992 }}
                                transition={{ duration: 0.1 }}
                                onFocus={() =>
                                  handleHoverPreview({ kind: 'SAVED', preset })
                                }
                                onClick={() =>
                                  handleClickSelect({ kind: 'SAVED', preset })
                                }
                                onDoubleClick={() =>
                                  handleApplyItem({ kind: 'SAVED', preset })
                                }
                                className={`relative z-10 flex-1 min-w-0 px-3.5 py-2.5 min-h-[44px] flex items-center justify-between gap-3 text-left cursor-pointer ${
                                  selected ? '' : 'hover:bg-slate-50/60'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 min-w-0 flex-1">
                                  <span
                                    className={`text-[13px] truncate ${
                                      selected
                                        ? 'font-bold text-violet-900'
                                        : 'font-medium text-slate-800'
                                    }`}
                                  >
                                    {preset.name}
                                  </span>
                                  {isApplied && (
                                    <Check
                                      className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                                      aria-label="กำลังใช้อยู่"
                                    />
                                  )}
                                </span>
                                <SlotColorBars slotRules={preset.slotRules} />
                              </motion.button>

                              {onDeleteSavedPreset && (
                                <motion.button
                                  type="button"
                                  whileTap={{ scale: 0.9 }}
                                  transition={{ duration: 0.1 }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteSaved(preset.id);
                                  }}
                                  aria-label={`ลบสูตร ${preset.name}`}
                                  title={`ลบสูตร ${preset.name}`}
                                  className="relative z-10 w-7 h-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </motion.button>
                              )}
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Right Pane (Desktop only): Flat, zero-scroll 5→1 preview + Apply */}
      <aside className="hidden lg:flex lg:w-[320px] shrink-0 lg:border-l border-indigo-100/80 p-4 flex-col bg-slate-50/45 min-w-0">
        <MixPresetPreviewPanel
          item={previewItem}
          effectiveLookbackGuard={effectiveLookbackGuard}
          seriesEpisodesCount={seriesEpisodesCount}
          onApply={handleApplyItem}
        />
      </aside>
    </BaseModal>
  );
};
