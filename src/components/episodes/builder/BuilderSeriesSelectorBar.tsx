import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  ChevronDown,
  FolderPlus,
  History,
  Library,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EpisodeIdentityDuplicateResult,
  SimilarSeriesSuggestion,
} from '../../../utils/episodeGuardEngine';
import { BuilderSeriesCatalogItem, BuilderSeriesMode } from './builder.types';
import {
  buildCanonicalSeriesTitle,
  findExistingSeriesByName,
} from './builderSeriesEngine';

interface BuilderSeriesSelectorBarProps {
  variant: 'step1' | 'step3';
  seriesCatalog: BuilderSeriesCatalogItem[];
  seriesMode: BuilderSeriesMode;
  activeExistingSeries: BuilderSeriesCatalogItem | null;
  customSeriesName: string;
  effectiveSeriesName: string;
  autoEpisodeNo: number;
  effectiveEpisodeNo: number;
  isManualEpisodeNo: boolean;
  isDuplicateEpisodeNo: boolean;
  existingSeriesEpisodesCount: number;
  latestSeriesEpisodeNo: number;
  matchingExistingSeriesForNewName: BuilderSeriesCatalogItem | null;
  similarExistingSeriesForNewName?: SimilarSeriesSuggestion[];
  suggestedSeriesForActiveTag?: BuilderSeriesCatalogItem[];
  identityDuplicate?: EpisodeIdentityDuplicateResult;
  lookbackViolationsCount?: number;
  nextEpisodeId?: string;
  onSelectExistingSeries: (seriesKey: string) => void;
  onSwitchToNewSeries: (initialName?: string) => void;
  onChangeCustomSeriesName: (val: string) => void;
  onChangeEpisodeNo?: (epNo: number) => void;
  onResetAutoEpisodeNo?: () => void;
  onJumpToStep1?: () => void;
}

const DROPDOWN_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const BuilderSeriesSelectorBar: React.FC<
  BuilderSeriesSelectorBarProps
> = ({
  variant,
  seriesCatalog,
  seriesMode,
  activeExistingSeries,
  customSeriesName,
  effectiveSeriesName,
  autoEpisodeNo,
  effectiveEpisodeNo,
  isManualEpisodeNo,
  isDuplicateEpisodeNo,
  existingSeriesEpisodesCount,
  latestSeriesEpisodeNo,
  matchingExistingSeriesForNewName,
  similarExistingSeriesForNewName = [],
  suggestedSeriesForActiveTag = [],
  identityDuplicate,
  lookbackViolationsCount = 0,
  nextEpisodeId,
  onSelectExistingSeries,
  onSwitchToNewSeries,
  onChangeCustomSeriesName,
  onChangeEpisodeNo,
  onResetAutoEpisodeNo,
  onJumpToStep1,
}) => {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isPickingExisting, setIsPickingExisting] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  const comboboxContainerRef = useRef<HTMLDivElement | null>(null);
  const unifiedInputRef = useRef<HTMLInputElement | null>(null);

  const finalizeComboboxOnDismiss = useCallback(() => {
    setIsDropdownOpen(false);
    if (!isPickingExisting) return;

    setIsPickingExisting(false);
    const trimmed = pickerQuery.trim();

    if (
      seriesMode === 'EXISTING' &&
      activeExistingSeries &&
      trimmed === activeExistingSeries.seriesName
    ) {
      setPickerQuery('');
      return;
    }

    if (!trimmed) {
      onSwitchToNewSeries();
      setPickerQuery('');
      return;
    }

    const matched = findExistingSeriesByName(trimmed, seriesCatalog);
    if (matched) {
      onSelectExistingSeries(matched.seriesKey);
    } else {
      onSwitchToNewSeries(trimmed);
    }
    setPickerQuery('');
  }, [
    isPickingExisting,
    pickerQuery,
    seriesMode,
    activeExistingSeries,
    seriesCatalog,
    onSelectExistingSeries,
    onSwitchToNewSeries,
  ]);

  useEffect(() => {
    if (!isDropdownOpen && !isPickingExisting) return;
    const handleOutsideMouseDown = (event: MouseEvent) => {
      if (
        comboboxContainerRef.current &&
        !comboboxContainerRef.current.contains(event.target as Node)
      ) {
        finalizeComboboxOnDismiss();
      }
    };
    document.addEventListener('mousedown', handleOutsideMouseDown);
    return () =>
      document.removeEventListener('mousedown', handleOutsideMouseDown);
  }, [isDropdownOpen, isPickingExisting, finalizeComboboxOnDismiss]);

  const effectiveFilterQuery = useMemo(() => {
    const q = pickerQuery.trim();
    if (
      activeExistingSeries &&
      q === activeExistingSeries.seriesName.trim()
    ) {
      return '';
    }
    return q.toLowerCase();
  }, [pickerQuery, activeExistingSeries]);

  const filteredCatalog = useMemo(() => {
    if (!effectiveFilterQuery) return seriesCatalog;
    return seriesCatalog.filter((item) => {
      if (item.seriesName.toLowerCase().includes(effectiveFilterQuery)) {
        return true;
      }
      if (item.fullSeriesTitle.toLowerCase().includes(effectiveFilterQuery)) {
        return true;
      }
      return item.matchedTagNames.some((t) =>
        t.toLowerCase().includes(effectiveFilterQuery)
      );
    });
  }, [seriesCatalog, effectiveFilterQuery]);

  const handlePickExisting = (seriesKey: string) => {
    onSelectExistingSeries(seriesKey);
    setIsPickingExisting(false);
    setIsDropdownOpen(false);
    setPickerQuery('');
  };

  const handleClickExistingTab = () => {
    if (seriesCatalog.length === 0) return;
    setIsPickingExisting(true);
    setPickerQuery(
      seriesMode === 'EXISTING' && activeExistingSeries
        ? activeExistingSeries.seriesName
        : ''
    );
    setIsDropdownOpen(true);
    window.setTimeout(() => {
      unifiedInputRef.current?.focus();
    }, 20);
  };

  const handleClickNewSeriesTab = () => {
    setIsPickingExisting(false);
    setIsDropdownOpen(false);
    setPickerQuery('');
    onSwitchToNewSeries();
    window.setTimeout(() => {
      unifiedInputRef.current?.focus();
    }, 20);
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const nextFocused = e.relatedTarget as Node | null;
    if (
      nextFocused &&
      comboboxContainerRef.current &&
      comboboxContainerRef.current.contains(nextFocused)
    ) {
      return;
    }
    finalizeComboboxOnDismiss();
  };

  // =========================================================================
  // VARIANT 1: STEP 1 UNIFIED SERIES SMART COMBOBOX
  // =========================================================================
  if (variant === 'step1') {
    const isExistingTabActive = isPickingExisting || seriesMode === 'EXISTING';
    const inputValue = isPickingExisting
      ? pickerQuery
      : seriesMode === 'EXISTING' && activeExistingSeries
      ? activeExistingSeries.seriesName
      : customSeriesName;

    return (
      <div className="bg-white/65 border border-indigo-100/85 rounded-2xl p-3 space-y-2 shadow-2xs">
        <div
          ref={comboboxContainerRef}
          className="flex flex-col lg:flex-row lg:items-center gap-2 relative"
        >
          {/* Mode Segmented Toggle */}
          <div className="flex items-center justify-between lg:justify-start gap-2 shrink-0">
            <span className="text-xs font-extrabold text-indigo-950 inline-flex items-center gap-1.5 whitespace-nowrap">
              <Library className="w-3.5 h-3.5 text-indigo-500" />
              <span>ซีรีส์</span>
            </span>

            <div className="inline-flex items-center p-0.5 rounded-xl bg-white/85 border border-indigo-100/90">
              <button
                type="button"
                onClick={handleClickExistingTab}
                disabled={seriesCatalog.length === 0}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 tabular-nums ${
                  isExistingTabActive
                    ? 'ios-primary-btn text-white'
                    : 'text-slate-600 hover:bg-indigo-50/70'
                }`}
              >
                ต่อซีรีส์เดิม ({seriesCatalog.length})
              </button>
              <button
                type="button"
                onClick={handleClickNewSeriesTab}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  !isExistingTabActive
                    ? 'ios-primary-btn text-white'
                    : 'text-slate-600 hover:bg-indigo-50/70'
                }`}
              >
                สร้างซีรีส์ใหม่
              </button>
            </div>
          </div>

          {/* Single Unified Search / Series Name Combobox */}
          <div className="relative flex-1 min-w-0">
            <div className="relative flex items-center">
              <input
                ref={unifiedInputRef}
                type="text"
                value={inputValue}
                onFocus={() => {
                  if (seriesMode === 'EXISTING' && !isPickingExisting) {
                    setIsPickingExisting(true);
                    setPickerQuery(activeExistingSeries?.seriesName || '');
                    setIsDropdownOpen(true);
                  }
                }}
                onBlur={handleInputBlur}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isPickingExisting || seriesMode === 'EXISTING') {
                    setIsPickingExisting(true);
                    setPickerQuery(val);
                    setIsDropdownOpen(true);
                  } else {
                    onChangeCustomSeriesName(val);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    finalizeComboboxOnDismiss();
                    unifiedInputRef.current?.blur();
                  }
                }}
                placeholder={
                  isExistingTabActive
                    ? 'พิมพ์ค้นหาซีรีส์เดิม...'
                    : 'พิมพ์ชื่อซีรีส์ใหม่...'
                }
                className={`w-full pl-3 pr-24 py-1.5 text-xs font-semibold bg-white/90 border rounded-xl focus:outline-none text-slate-900 placeholder:text-slate-400 ${
                  seriesMode === 'EXISTING' && activeExistingSeries
                    ? 'border-indigo-300/90 text-indigo-950'
                    : 'border-indigo-100/90 focus:border-indigo-400'
                }`}
              />

              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                <span className="text-[11px] font-mono tabular-nums font-bold text-indigo-600 pointer-events-none">
                  EP.{effectiveEpisodeNo}
                </span>

                {isExistingTabActive && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isDropdownOpen) {
                        finalizeComboboxOnDismiss();
                      } else {
                        handleClickExistingTab();
                      }
                    }}
                    className="p-0.5 rounded text-slate-400 hover:text-indigo-700 cursor-pointer"
                    aria-label="เปิดหรือปิดรายการซีรีส์"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}

                {seriesMode === 'EXISTING' && activeExistingSeries && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleClickNewSeriesTab}
                    className="p-0.5 rounded text-slate-400 hover:text-slate-700 cursor-pointer"
                    title="ปลดล็อกเป็นสร้างซีรีส์ใหม่"
                    aria-label="ปลดล็อกเป็นสร้างซีรีส์ใหม่"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Unified Dropdown Directly Under Input */}
            <AnimatePresence>
              {isDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: DROPDOWN_EASE }}
                  className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-white/90 ios-glass-popover overflow-hidden"
                >
                  <div className="max-h-60 overflow-y-auto scrollbar-thin divide-y divide-indigo-100/70">
                    {filteredCatalog.length === 0 ? (
                      <div className="px-3.5 py-4 text-center space-y-2">
                        <p className="text-xs text-slate-500">
                          ไม่พบซีรีส์ &ldquo;{pickerQuery.trim()}&rdquo; ในคลัง
                        </p>
                        {pickerQuery.trim().length > 0 && (
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => {
                              const nextName = pickerQuery.trim();
                              setIsPickingExisting(false);
                              setIsDropdownOpen(false);
                              setPickerQuery('');
                              onSwitchToNewSeries(nextName);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-indigo-50/90 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200/80 cursor-pointer transition-colors"
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                            <span>สร้างซีรีส์ใหม่ &ldquo;{pickerQuery.trim()}&rdquo;</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      filteredCatalog.map((item) => {
                        const isSelected =
                          seriesMode === 'EXISTING' &&
                          activeExistingSeries?.seriesKey === item.seriesKey;
                        return (
                          <button
                            key={item.seriesKey}
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => handlePickExisting(item.seriesKey)}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-50/90 text-indigo-950'
                                : 'hover:bg-white/80 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                )}
                                <span className="text-xs font-bold truncate">
                                  {item.fullSeriesTitle}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 font-mono tabular-nums">
                                <span>{item.episodeCount} ตอน</span>
                                <span aria-hidden="true">·</span>
                                <span>ล่าสุด EP.{item.maxEpisodeNo}</span>
                                {item.matchedTagNames.length > 0 && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-sans text-indigo-600/80 truncate max-w-[200px]">
                                      #{item.matchedTagNames.slice(0, 2).join(' #')}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            <span className="shrink-0 font-mono tabular-nums text-[11px] font-bold text-indigo-700 bg-indigo-50/90 border border-indigo-200/80 px-2 py-0.5 rounded-md whitespace-nowrap">
                              EP.{item.nextEpisodeNo}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Match Hint when typing in NEW mode that already exists */}
        {!isExistingTabActive && matchingExistingSeriesForNewName && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-50/85 border border-amber-200/90 text-[11px] text-amber-900">
            <span>
              พบในคลัง:{' '}
              <strong>{matchingExistingSeriesForNewName.fullSeriesTitle}</strong>{' '}
              <span className="font-mono tabular-nums">
                (ล่าสุด EP.{matchingExistingSeriesForNewName.maxEpisodeNo})
              </span>
            </span>
            <button
              type="button"
              onClick={() =>
                onSelectExistingSeries(
                  matchingExistingSeriesForNewName.seriesKey
                )
              }
              className="px-2.5 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              ใช้ซีรีส์นี้ → EP.{matchingExistingSeriesForNewName.nextEpisodeNo}
            </button>
          </div>
        )}

        {/* Fuzzy Near-Duplicate Series Hint when typing in NEW mode */}
        {!isExistingTabActive &&
          !matchingExistingSeriesForNewName &&
          similarExistingSeriesForNewName.length > 0 && (
            <div className="px-2.5 py-2 rounded-xl bg-amber-50/85 border border-amber-200/90 text-[11px] text-amber-900 space-y-1.5">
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
                        <strong className="truncate max-w-[240px]">
                          {item.fullSeriesTitle}
                        </strong>
                        <span className="font-mono tabular-nums text-amber-700 shrink-0">
                          ({similarityPercent}% · ล่าสุด EP.{item.maxEpisodeNo})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectExistingSeries(item.seriesKey)}
                        className="px-2.5 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        ใช้ซีรีส์นี้ → EP.{item.nextEpisodeNo}
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

        {/* Contextual 1-click Suggestion when in NEW mode */}
        {!isExistingTabActive &&
          !matchingExistingSeriesForNewName &&
          similarExistingSeriesForNewName.length === 0 &&
          suggestedSeriesForActiveTag.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                <span>ตรงแท็กนี้:</span>
              </span>
              {suggestedSeriesForActiveTag.map((s) => (
                <button
                  key={s.seriesKey}
                  type="button"
                  onClick={() => onSelectExistingSeries(s.seriesKey)}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-white/85 hover:bg-indigo-50/90 border border-indigo-200/80 text-indigo-900 font-bold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="truncate max-w-[180px]">{s.seriesName}</span>
                  <span className="font-mono tabular-nums text-indigo-600">
                    EP.{s.nextEpisodeNo}
                  </span>
                </button>
              ))}
            </div>
          )}
      </div>
    );
  }

  // =========================================================================
  // VARIANT 2: STEP 3 COMPACT SERIES SUMMARY + EDITABLE EP STEPPER
  // =========================================================================
  const displaySeriesTitle =
    seriesMode === 'EXISTING' && activeExistingSeries
      ? activeExistingSeries.fullSeriesTitle
      : buildCanonicalSeriesTitle(effectiveSeriesName);

  return (
    <div className="bg-indigo-50/55 border border-indigo-100/90 rounded-xl p-3.5 space-y-2.5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Chosen Series Summary + Jump to Step 1 */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-indigo-700 inline-flex items-center gap-1">
              <Library className="w-3.5 h-3.5 text-indigo-500" />
              <span>{seriesMode === 'EXISTING' ? 'ซีรีส์เดิม' : 'ซีรีส์ใหม่'}</span>
            </span>
            <span className="text-indigo-300">·</span>
            <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate max-w-md">
              {displaySeriesTitle}
            </span>
            {onJumpToStep1 && (
              <button
                type="button"
                onClick={onJumpToStep1}
                className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer shrink-0"
              >
                เปลี่ยน
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 font-mono tabular-nums">
            {seriesMode === 'EXISTING' && activeExistingSeries ? (
              <span>
                มีแล้ว {existingSeriesEpisodesCount} ตอน · ล่าสุด EP.
                {latestSeriesEpisodeNo}
              </span>
            ) : (
              <span>ตอนแรกของซีรีส์</span>
            )}
            {nextEpisodeId && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="font-bold text-indigo-700">{nextEpisodeId}</span>
              </>
            )}
          </div>
        </div>

        {/* Right: Editable EP Number Stepper */}
        <div className="w-full md:w-64 shrink-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label className="font-bold text-slate-700">เลขตอน (EP)</label>
            {isManualEpisodeNo && onResetAutoEpisodeNo ? (
              <button
                type="button"
                onClick={onResetAutoEpisodeNo}
                className="inline-flex items-center gap-1 font-bold text-indigo-600 hover:underline cursor-pointer tabular-nums"
              >
                <RotateCcw className="w-3 h-3" />
                <span>คืนค่า EP.{autoEpisodeNo}</span>
              </button>
            ) : (
              <span className="text-slate-500 font-mono tabular-nums">
                อัตโนมัติ
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onChangeEpisodeNo &&
                onChangeEpisodeNo(Math.max(1, effectiveEpisodeNo - 1))
              }
              disabled={effectiveEpisodeNo <= 1}
              className="w-9 h-9 rounded-xl bg-white/90 border border-indigo-100/90 hover:bg-indigo-50/80 disabled:opacity-40 flex items-center justify-center text-indigo-700 cursor-pointer shrink-0"
              aria-label="ลดเลข EP"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>

            <div className="relative flex-1 min-w-0">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono font-extrabold text-indigo-600 pointer-events-none">
                EP.
              </span>
              <input
                type="number"
                min={1}
                step={1}
                value={effectiveEpisodeNo}
                onChange={(e) => {
                  const parsed = parseInt(e.target.value, 10);
                  if (
                    onChangeEpisodeNo &&
                    Number.isFinite(parsed) &&
                    parsed >= 1
                  ) {
                    onChangeEpisodeNo(parsed);
                  }
                }}
                className={`w-full pl-9 pr-2 py-2 text-xs sm:text-sm font-mono tabular-nums font-extrabold bg-white/90 border rounded-xl focus:outline-none text-center ${
                  isDuplicateEpisodeNo
                    ? 'border-rose-300 text-rose-800 bg-rose-50/85'
                    : 'border-indigo-200/90 focus:border-indigo-400 text-slate-900'
                }`}
              />
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeEpisodeNo && onChangeEpisodeNo(effectiveEpisodeNo + 1)
              }
              className="w-9 h-9 rounded-xl bg-white/90 border border-indigo-100/90 hover:bg-indigo-50/80 flex items-center justify-center text-indigo-700 cursor-pointer shrink-0"
              aria-label="เพิ่มเลข EP"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Hard-Block Duplicate EP Warning */}
      {isDuplicateEpisodeNo && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50/95 border border-rose-200/90 text-xs text-rose-900">
          <div className="flex items-center gap-2 min-w-0">
            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold">
              {identityDuplicate?.isNumberDuplicate &&
              identityDuplicate.duplicateMessage ? (
                identityDuplicate.duplicateMessage
              ) : (
                <>
                  ล็อคการบันทึก: มี <strong>EP.{effectiveEpisodeNo}</strong>{' '}
                  แล้ว (ล่าสุด EP.{latestSeriesEpisodeNo})
                </>
              )}
            </span>
          </div>
          {onResetAutoEpisodeNo && (
            <button
              type="button"
              onClick={onResetAutoEpisodeNo}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              เปลี่ยนเป็น EP.{autoEpisodeNo}
            </button>
          )}
        </div>
      )}

      {/* Lookback Alert if chosen series conflicts with selected 5 clips */}
      {lookbackViolationsCount > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50/90 border border-amber-200/90 text-xs text-amber-900">
          <History className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-semibold tabular-nums">
            พบฟุตเทจ {lookbackViolationsCount} อันดับซ้ำกับ 5 คลิปล่าสุดของซีรีส์นี้
            (ตรวจสอบด้านบนหรือเปลี่ยนฟุตก่อนบันทึก)
          </span>
        </div>
      )}
    </div>
  );
};
