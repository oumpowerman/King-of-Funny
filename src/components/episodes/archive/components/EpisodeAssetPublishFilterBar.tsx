import React from 'react';
import {
  CheckCircle2,
  Clapperboard,
  Clock,
  ImageOff,
  Layers,
  MicOff,
  X,
} from 'lucide-react';
import type {
  EpisodeMissingAssetKey,
  EpisodeMissingAssetMatchMode,
  EpisodePublishStatusFilter,
} from '../../../../utils/episodeProductionReadiness';

export const MISSING_ASSET_LABELS: Record<EpisodeMissingAssetKey, string> = {
  MISSING_COVER: 'ยังไม่มีปก',
  MISSING_VOICEOVER: 'ไม่มีไฟล์เสียง',
  MISSING_INTRO: 'ไม่มี Intro',
};

export const PUBLISH_STATUS_LABELS: Record<EpisodePublishStatusFilter, string> = {
  ALL: 'ทั้งหมด',
  UNPUBLISHED: 'ยังไม่ลง',
  PUBLISHED: 'ลงแล้ว',
};

interface EpisodeAssetPublishFilterBarProps {
  publishStatusFilter: EpisodePublishStatusFilter;
  onPublishStatusChange: (status: EpisodePublishStatusFilter) => void;
  publishStatusCounts: Record<EpisodePublishStatusFilter, number>;
  missingAssetFilters: EpisodeMissingAssetKey[];
  onToggleMissingAssetFilter: (key: EpisodeMissingAssetKey) => void;
  onClearMissingAssetFilters: () => void;
  missingAssetMatchMode: EpisodeMissingAssetMatchMode;
  onChangeMissingAssetMatchMode: (mode: EpisodeMissingAssetMatchMode) => void;
  missingAssetCounts: Record<EpisodeMissingAssetKey, number>;
}

const MISSING_ASSET_SPECS: Array<{
  key: EpisodeMissingAssetKey;
  label: string;
  titleHint: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  activeCountClass: string;
}> = [
  {
    key: 'MISSING_COVER',
    label: 'ขาดปก',
    titleHint: 'แสดงเฉพาะคลิปที่ยังไม่ลงและยังไม่มีรูปปก',
    icon: ImageOff,
    activeClass:
      'bg-amber-50 text-amber-950 border-amber-300 shadow-2xs',
    activeCountClass: 'bg-amber-200/80 text-amber-950',
  },
  {
    key: 'MISSING_VOICEOVER',
    label: 'ขาดเสียง',
    titleHint: 'แสดงเฉพาะคลิปที่ยังไม่ลงและยังไม่มีไฟล์เสียงพากย์',
    icon: MicOff,
    activeClass:
      'bg-sky-50 text-sky-950 border-sky-300 shadow-2xs',
    activeCountClass: 'bg-sky-200/80 text-sky-950',
  },
  {
    key: 'MISSING_INTRO',
    label: 'ขาด Intro',
    titleHint: 'แสดงเฉพาะคลิปที่ยังไม่ลงและยังไม่มีไฟล์ Intro MP4',
    icon: Clapperboard,
    activeClass:
      'bg-pink-50 text-pink-950 border-pink-300 shadow-2xs',
    activeCountClass: 'bg-pink-200/80 text-pink-950',
  },
];

export const EpisodeAssetPublishFilterBar: React.FC<
  EpisodeAssetPublishFilterBarProps
> = ({
  publishStatusFilter,
  onPublishStatusChange,
  publishStatusCounts,
  missingAssetFilters,
  onToggleMissingAssetFilter,
  onClearMissingAssetFilters,
  missingAssetMatchMode,
  onChangeMissingAssetMatchMode,
  missingAssetCounts,
}) => {
  const publishTabs: Array<{
    id: EpisodePublishStatusFilter;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
    countActiveClass: string;
  }> = [
    {
      id: 'ALL',
      label: 'ทั้งหมด',
      icon: <Layers className="w-3 h-3 shrink-0" />,
      activeClass: 'bg-white text-slate-900 border-indigo-200/90 shadow-2xs',
      countActiveClass: 'bg-indigo-100/80 text-indigo-800',
    },
    {
      id: 'UNPUBLISHED',
      label: 'ยังไม่ลง',
      icon: <Clock className="w-3 h-3 shrink-0 text-amber-600" />,
      activeClass: 'bg-amber-50/95 text-amber-950 border-amber-300/90 shadow-2xs',
      countActiveClass: 'bg-amber-200/80 text-amber-950',
    },
    {
      id: 'PUBLISHED',
      label: 'ลงแล้ว',
      icon: <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" />,
      activeClass:
        'bg-emerald-50/95 text-emerald-950 border-emerald-300/90 shadow-2xs',
      countActiveClass: 'bg-emerald-200/80 text-emerald-950',
    },
  ];

  return (
    <div className="pt-2.5 border-t border-indigo-100/70 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 lg:gap-2.5">
      {/* Left: Publish Scope Segmented Toggle */}
      <div className="w-full lg:w-auto flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto no-scrollbar lg:overflow-visible">
        <span className="mobile-compact-btn text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0">
          เผยแพร่:
        </span>
        <div
          role="group"
          aria-label="กรองตามสถานะการลงคลิป"
          className="inline-flex items-center gap-0.5 p-0.5 rounded-xl bg-indigo-50/75 border border-indigo-100/90 shrink-0"
        >
          {publishTabs.map((tab) => {
            const isActive = publishStatusFilter === tab.id;
            const count = publishStatusCounts[tab.id] ?? 0;
            const tabTitle =
              tab.id === 'PUBLISHED'
                ? 'คลิปที่อัปโหลดคลิปหลักแล้ว หรือกดติ๊กลงแล้ว'
                : tab.id === 'UNPUBLISHED'
                ? 'คลิปที่ยังไม่ได้อัปโหลดคลิปหลักและยังไม่ติ๊กลงแล้ว'
                : 'แสดงคลิปทั้งหมด';
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                title={tabTitle}
                onClick={() => onPublishStatusChange(tab.id)}
                className={`mobile-compact-btn inline-flex items-center gap-0.5 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  isActive
                    ? tab.activeClass
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <span className="hidden sm:inline-flex shrink-0">
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                <span
                  className={`mobile-compact-count px-1 sm:px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums font-bold ${
                    isActive
                      ? tab.countActiveClass
                      : 'bg-white/75 text-slate-500'
                  }`}
                >
                  {count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Multi-Select Missing Asset Filters (Excludes Published Episodes) */}
      <div className="w-full lg:w-auto flex items-center gap-1 sm:gap-1.5 flex-nowrap overflow-x-auto no-scrollbar lg:flex-wrap lg:overflow-visible min-w-0">
        <span
          className="mobile-compact-btn text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0"
          title="นับเฉพาะคลิปที่ยังไม่ลงเท่านั้น"
        >
          ขาดไฟล์:
        </span>

        {MISSING_ASSET_SPECS.map((spec) => {
          const Icon = spec.icon;
          const isSelected = missingAssetFilters.includes(spec.key);
          const count = missingAssetCounts[spec.key] ?? 0;

          return (
            <button
              key={spec.key}
              type="button"
              aria-pressed={isSelected}
              title={spec.titleHint}
              onClick={() => onToggleMissingAssetFilter(spec.key)}
              className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                isSelected
                  ? spec.activeClass
                  : 'bg-white/75 hover:bg-white text-slate-700 border-indigo-100/90'
              }`}
            >
              <Icon
                className={`hidden sm:block w-3.5 h-3.5 shrink-0 ${
                  isSelected ? 'opacity-100' : 'text-slate-400'
                }`}
              />
              <span>{spec.label}</span>
              <span
                className={`mobile-compact-count px-1 sm:px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums font-bold ${
                  isSelected
                    ? spec.activeCountClass
                    : count > 0
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-slate-100/70 text-slate-400'
                }`}
              >
                {count.toLocaleString()}
              </span>
            </button>
          );
        })}

        {missingAssetFilters.length > 1 && (
          <button
            type="button"
            onClick={() =>
              onChangeMissingAssetMatchMode(
                missingAssetMatchMode === 'ANY' ? 'ALL' : 'ANY'
              )
            }
            title={
              missingAssetMatchMode === 'ANY'
                ? 'กำลังแสดงคลิปที่ขาดอย่างใดอย่างหนึ่งที่เลือก (คลิกเพื่อสลับเป็นขาดครบทุกอย่างที่เลือก)'
                : 'กำลังแสดงคลิปที่ขาดครบทุกอย่างที่เลือก (คลิกเพื่อสลับเป็นขาดอย่างใดอย่างหนึ่ง)'
            }
            className="mobile-compact-btn inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg text-[11px] font-bold bg-indigo-50/90 hover:bg-indigo-100 text-indigo-800 border border-indigo-200/80 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>
              {missingAssetMatchMode === 'ANY' ? 'อย่างใดอย่างหนึ่ง' : 'ครบทุกข้อ'}
            </span>
          </button>
        )}

        {missingAssetFilters.length > 0 && (
          <button
            type="button"
            onClick={onClearMissingAssetFilters}
            aria-label="ล้างตัวกรองขาดไฟล์"
            title="ล้างตัวกรองขาดไฟล์"
            className="p-1 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
