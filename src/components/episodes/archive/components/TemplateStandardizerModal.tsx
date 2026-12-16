import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Wand2,
  CheckCircle2,
  ArrowRight,
  Search,
  ShieldCheck,
  Plus,
  X,
  RotateCcw,
  Loader2,
  SlidersHorizontal,
  ChevronDown,
  Hash,
} from 'lucide-react';
import { BaseModal } from '../../../ui/BaseModal';
import {
  DEFAULT_TEMPLATE_OPTIONS,
  formatEpisodeToStandardTemplate,
  TemplateStandardizeOptions,
} from '../../../../utils/episodeTemplateStandardizer';
import type { Episode } from '../../../../types/episode.types';

interface TemplateStandardizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  episodes: Episode[];
  onApplyBatchStandardize: (updatedEpisodes: Episode[]) => Promise<void>;
}

type PreviewTab = 'NEEDS_UPDATE' | 'EXEMPT' | 'ALREADY_STANDARD' | 'ALL';

export const TemplateStandardizerModal: React.FC<
  TemplateStandardizerModalProps
> = ({ isOpen, onClose, episodes, onApplyBatchStandardize }) => {
  const prefersReducedMotion = useReducedMotion();
  const [options, setOptions] = useState<TemplateStandardizeOptions>(
    DEFAULT_TEMPLATE_OPTIONS
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isExemptEditorOpen, setIsExemptEditorOpen] = useState(false);
  const [newExemptInput, setNewExemptInput] = useState('');
  const [activeTab, setActiveTab] = useState<PreviewTab>('NEEDS_UPDATE');
  const [searchQuery, setSearchQuery] = useState('');
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [isApplying, setIsApplying] = useState(false);

  const previews = useMemo(
    () => episodes.map((ep) => formatEpisodeToStandardTemplate(ep, options)),
    [episodes, options]
  );

  const counts = useMemo(() => {
    let needsUpdate = 0;
    let alreadyStandard = 0;
    let exempt = 0;
    for (const p of previews) {
      if (p.needsUpdate) needsUpdate++;
      else alreadyStandard++;
      if (p.isExempt) exempt++;
    }
    return {
      total: previews.length,
      needsUpdate,
      alreadyStandard,
      exempt,
    };
  }, [previews]);

  const filteredPreviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return previews.filter((p) => {
      if (activeTab === 'NEEDS_UPDATE' && !p.needsUpdate) return false;
      if (activeTab === 'ALREADY_STANDARD' && p.needsUpdate) return false;
      if (activeTab === 'EXEMPT' && !p.isExempt) return false;
      if (q) {
        const hay =
          `${p.episode.id} ${p.beforeTitle} ${p.afterTitle} ${p.afterSeriesTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [previews, activeTab, searchQuery]);

  const episodesToApply = useMemo(
    () =>
      previews
        .filter((p) => p.needsUpdate && !excludedIds.has(p.episode.id))
        .map((p) => p.episode),
    [previews, excludedIds]
  );

  const toggleRowSelection = (epId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(epId)) {
        next.delete(epId);
      } else {
        next.add(epId);
      }
      return next;
    });
  };

  const handleSelectAllVisibleNeedsUpdate = () => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      for (const p of filteredPreviews) {
        if (p.needsUpdate) next.delete(p.episode.id);
      }
      return next;
    });
  };

  const handleDeselectAllVisibleNeedsUpdate = () => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      for (const p of filteredPreviews) {
        if (p.needsUpdate) next.add(p.episode.id);
      }
      return next;
    });
  };

  const handleAddExemptKeyword = () => {
    const kw = newExemptInput.trim();
    if (!kw) return;
    setOptions((prev) => {
      if (prev.exemptKeywords.some((k) => k.toLowerCase() === kw.toLowerCase())) {
        return prev;
      }
      return {
        ...prev,
        exemptKeywords: [...prev.exemptKeywords, kw],
      };
    });
    setNewExemptInput('');
  };

  const handleRemoveExemptKeyword = (kw: string) => {
    setOptions((prev) => ({
      ...prev,
      exemptKeywords: prev.exemptKeywords.filter((k) => k !== kw),
    }));
  };

  const handleResetOptions = () => {
    setOptions(DEFAULT_TEMPLATE_OPTIONS);
    setExcludedIds(new Set());
  };

  const handleConfirmApply = async () => {
    if (episodesToApply.length === 0 || isApplying) return;
    setIsApplying(true);
    try {
      await onApplyBatchStandardize(episodesToApply);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
      heightClass="max-h-[90dvh] sm:max-h-[88dvh]"
      icon={<Wand2 className="w-5 h-5" />}
      title="จัดโครงสร้างชื่อคลิปตาม Template"
      subtitle={
        <span className="font-mono tabular-nums text-xs text-slate-500">
          รอปรับแก้ {counts.needsUpdate.toLocaleString()} / {counts.total.toLocaleString()} คลิป
        </span>
      }
      bodyClassName="p-3.5 sm:p-4 bg-gradient-to-b from-white/80 via-sky-50/25 to-pink-50/25 space-y-3"
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <button
            type="button"
            disabled={isApplying}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            disabled={episodesToApply.length === 0 || isApplying}
            onClick={() => void handleConfirmApply()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-45 text-white shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
          >
            {isApplying ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5" />
            )}
            <span className="tabular-nums">
              บันทึกปรับชื่อ ({episodesToApply.length.toLocaleString()} คลิป)
            </span>
          </button>
        </div>
      }
    >
      {/* 1. Collapsible Template Settings Bar */}
      <section className="bg-white/95 border border-indigo-100/90 rounded-2xl overflow-hidden divide-y divide-indigo-100/80 shadow-2xs">
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600 min-w-0">
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="font-semibold text-slate-800 truncate">
              {options.spaceBeforeSudHa
                ? '5 อันดับ ... สุดฮา! EP.n'
                : '5 อันดับ ...สุดฮา! EP.n'}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-mono tabular-nums text-[11px] text-slate-500">
              ข้อยกเว้น {options.exemptKeywords.length} คำ
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleResetOptions}
              aria-label="คืนค่าเริ่มต้น Template"
              title="คืนค่าเริ่มต้น"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-indigo-700 hover:bg-indigo-50/70 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">คืนค่าเริ่มต้น</span>
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen((prev) => !prev)}
              aria-expanded={isSettingsOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                isSettingsOpen
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-indigo-100/90'
              }`}
            >
              <span>ตั้งค่า Template</span>
              <motion.span
                animate={{ rotate: isSettingsOpen ? 180 : 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.16 }}
                className="inline-flex"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </motion.span>
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isSettingsOpen && (
            <motion.div
              key="template-settings-drawer"
              initial={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
              }
              animate={{ opacity: 1, y: 0 }}
              exit={
                prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
              }
              transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
              className="p-3.5 bg-sky-50/30 space-y-3"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 items-start">
                {/* Spacing Segmented Control */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-slate-600">
                    การเว้นวรรคก่อนคำว่า &ldquo;สุดฮา!&rdquo;
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100/80 border border-indigo-100/80">
                    <button
                      type="button"
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          spaceBeforeSudHa: true,
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        options.spaceBeforeSudHa
                          ? 'bg-white text-indigo-700 font-bold shadow-2xs border border-indigo-100'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <div>มีเว้นวรรค (แนะนำ)</div>
                      <div className="font-mono text-[10.5px] text-slate-400 truncate mt-0.5">
                        ... มายเมทเนท สุดฮา!
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          spaceBeforeSudHa: false,
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        !options.spaceBeforeSudHa
                          ? 'bg-white text-indigo-700 font-bold shadow-2xs border border-indigo-100'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <div>ติดกัน</div>
                      <div className="font-mono text-[10.5px] text-slate-400 truncate mt-0.5">
                        ... มายเมทเนทสุดฮา!
                      </div>
                    </button>
                  </div>
                </div>

                {/* Checkboxes */}
                <div className="space-y-2 pt-0.5">
                  <label className="flex items-start gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={options.preserveHashtags}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          preserveHashtags: e.target.checked,
                        }))
                      }
                      className="mt-0.5 rounded border-indigo-200 text-indigo-600 focus:ring-indigo-400"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-800 inline-flex items-center gap-1">
                        <Hash className="w-3.5 h-3.5 text-indigo-500" />
                        <span>คง #แฮชแท็ก ท้ายชื่อคลิปเดิมไว้</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        เช่น ... สุดฮา! EP.1 #มายเมทเนท
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2 cursor-pointer select-none pt-1 border-t border-indigo-100/70">
                    <input
                      type="checkbox"
                      checked={options.fixKnownSeriesTypos}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          fixKnownSeriesTypos: e.target.checked,
                        }))
                      }
                      className="mt-0.5 rounded border-indigo-200 text-indigo-600 focus:ring-indigo-400"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-slate-800">
                        แก้คำตกหล่นอัตโนมัติ (คนไทยคนตลก → คนไทยเป็นคนตลก)
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        ปรับเป็น 5 อันดับ คนไทยเป็นคนตลก EP.n ให้ตรงกัน
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Collapsed Exempt Keywords Summary + Expandable Editor */}
              <div className="pt-2.5 border-t border-indigo-100/80 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                    <ShieldCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="font-semibold">
                      คำยกเว้นไม่เติม &ldquo;สุดฮา!&rdquo;
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500">
                      {options.exemptKeywords.length} คำ
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsExemptEditorOpen((prev) => !prev)}
                    aria-expanded={isExemptEditorOpen}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <span>
                      {isExemptEditorOpen ? 'ซ่อนคำยกเว้น' : 'จัดการคำยกเว้น'}
                    </span>
                    <motion.span
                      animate={{ rotate: isExemptEditorOpen ? 180 : 0 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                      className="inline-flex"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </motion.span>
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {isExemptEditorOpen && (
                    <motion.div
                      key="exempt-keywords-drawer"
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: -4 }
                      }
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, y: -4 }
                      }
                      transition={{ duration: 0.14 }}
                      className="flex flex-wrap items-center gap-1.5 pt-1"
                    >
                      {options.exemptKeywords.map((kw) => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-white text-sky-800 border border-sky-200/90"
                        >
                          <span>{kw}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveExemptKeyword(kw)}
                            aria-label={`ลบข้อยกเว้น ${kw}`}
                            title={`ลบข้อยกเว้น "${kw}"`}
                            className="p-0.5 rounded hover:bg-sky-100 text-sky-700 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}

                      <div className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          value={newExemptInput}
                          onChange={(e) => setNewExemptInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddExemptKeyword();
                            }
                          }}
                          placeholder="เพิ่มข้อยกเว้น..."
                          className="px-2.5 py-1 text-xs bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 w-36 sm:w-44"
                        />
                        <button
                          type="button"
                          onClick={handleAddExemptKeyword}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>เพิ่ม</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* 2. Preview Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100/85 border border-indigo-100/80">
          {(
            [
              {
                id: 'NEEDS_UPDATE' as const,
                label: 'ต้องปรับแก้',
                count: counts.needsUpdate,
              },
              {
                id: 'EXEMPT' as const,
                label: 'หมวดยกเว้น',
                count: counts.exempt,
              },
              {
                id: 'ALREADY_STANDARD' as const,
                label: 'ตรง Template',
                count: counts.alreadyStandard,
              },
              {
                id: 'ALL' as const,
                label: 'ทั้งหมด',
                count: counts.total,
              },
            ] as const
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400">
                  {tab.count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาชื่อคลิป หรือ EP-xxxx..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white/95 border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 text-slate-800"
          />
        </div>
      </div>

      {/* 3. Unified Before -> After Preview Container */}
      <div className="bg-white/95 border border-indigo-100/90 rounded-2xl overflow-hidden shadow-2xs divide-y divide-indigo-100/75">
        {filteredPreviews.some((p) => p.needsUpdate) && (
          <div className="px-3.5 py-2 bg-indigo-50/45 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-700 font-mono tabular-nums">
              เลือกอยู่ {episodesToApply.length.toLocaleString()} /{' '}
              {counts.needsUpdate.toLocaleString()} คลิปที่ต้องปรับแก้
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAllVisibleNeedsUpdate}
                className="font-bold text-indigo-700 hover:underline cursor-pointer"
              >
                เลือกทั้งหมดในหน้านี้
              </button>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <button
                type="button"
                onClick={handleDeselectAllVisibleNeedsUpdate}
                className="font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                ไม่เลือกในหน้านี้
              </button>
            </div>
          </div>
        )}

        {filteredPreviews.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            ไม่พบรายการคลิปในหมวดนี้
          </div>
        ) : (
          <div className="max-h-[48vh] overflow-y-auto scrollbar-thin divide-y divide-indigo-100/65">
            {filteredPreviews.map((item) => {
              const isChecked =
                item.needsUpdate && !excludedIds.has(item.episode.id);
              return (
                <div
                  key={item.episode.id}
                  className={`px-3.5 py-2.5 flex items-start sm:items-center gap-3 text-xs transition-colors ${
                    item.needsUpdate
                      ? isChecked
                        ? 'bg-white hover:bg-sky-50/35'
                        : 'bg-slate-50/60 opacity-65'
                      : 'bg-emerald-50/20'
                  }`}
                >
                  {/* Checkbox or Verified Check */}
                  <div className="pt-0.5 sm:pt-0 shrink-0">
                    {item.needsUpdate ? (
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleRowSelection(item.episode.id)}
                        aria-label={`เลือก ${item.episode.id}`}
                        className="rounded border-indigo-200 text-indigo-600 focus:ring-indigo-400 cursor-pointer"
                      />
                    ) : (
                      <span title="ตรงตาม Template แล้ว" className="inline-flex">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      </span>
                    )}
                  </div>

                  {/* Episode ID & Quiet Status */}
                  <div className="w-24 sm:w-28 shrink-0">
                    <div className="font-mono tabular-nums font-bold text-slate-800">
                      {item.episode.id}
                    </div>
                    {item.isExempt && (
                      <div className="text-[10.5px] font-medium text-sky-600">
                        ข้อยกเว้น
                      </div>
                    )}
                  </div>

                  {/* Compact Before -> After Comparison */}
                  <div className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] items-center gap-1 lg:gap-3">
                    <div
                      className={`truncate ${
                        item.needsUpdate
                          ? 'text-rose-700/85 line-through'
                          : 'text-slate-500'
                      }`}
                      title={item.beforeTitle}
                    >
                      {item.beforeTitle || '(ไม่มีชื่อ)'}
                    </div>

                    <ArrowRight className="w-3.5 h-3.5 text-indigo-400 hidden lg:block shrink-0" />

                    <div
                      className={`truncate font-semibold ${
                        item.needsUpdate ? 'text-emerald-700' : 'text-slate-700'
                      }`}
                      title={item.afterTitle}
                    >
                      {item.afterTitle}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
