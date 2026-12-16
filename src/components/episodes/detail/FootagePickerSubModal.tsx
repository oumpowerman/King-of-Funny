import React, { useState, useMemo } from 'react';
import {
  Search,
  X,
  Film,
  Check,
  Sparkles,
  Repeat,
  Play,
} from 'lucide-react';
import { BaseModal } from '../../ui/BaseModal';
import { VideoThumbnailPreview } from '../../footage/VideoThumbnailPreview';
import { StatusBadge } from '../../ui/StatusBadge';
import { TagPill } from '../../ui/TagPill';
import { useCMS } from '../../../context/CMSContext';
import type { ComputedFootage } from '../../../types/footage.types';
import type { RankNumber } from '../builder/builder.types';

interface FootagePickerSubModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetRank: RankNumber;
  currentFootageId: string | null;
  onSelectFootage: (rank: RankNumber, footageId: string) => void;
}

export const FootagePickerSubModal: React.FC<FootagePickerSubModalProps> = ({
  isOpen,
  onClose,
  targetRank,
  currentFootageId,
  onSelectFootage,
}) => {
  const { computedFootage, tagMap, settings, setPreviewFootageId } = useCMS();
  const [searchQuery, setSearchQuery] = useState('');
  const [cooldownFilter, setCooldownFilter] = useState<'ALL' | 'FRESH' | 'USED'>('ALL');

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return computedFootage.filter((ft: ComputedFootage) => {
      if (q) {
        const inId = ft.id.toLowerCase().includes(q);
        const inTitle = ft.title.toLowerCase().includes(q);
        const inMascot = (ft.mascotNotes || '').toLowerCase().includes(q);
        const inTags = ft.tags.some((tid) =>
          (tagMap[tid]?.name || '').toLowerCase().includes(q)
        );
        if (!inId && !inTitle && !inMascot && !inTags) return false;
      }

      if (cooldownFilter === 'FRESH') {
        if (
          ft.cooldownStatus !== 'NEW_UNTOUCHED' &&
          ft.cooldownStatus !== 'READY_FRESH'
        ) {
          return false;
        }
      } else if (cooldownFilter === 'USED') {
        if (ft.totalUsageCount === 0) return false;
      }

      return true;
    });
  }, [computedFootage, searchQuery, cooldownFilter, tagMap]);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      zIndexClass="z-[54]"
      maxWidthClass="max-w-4xl"
      icon={<Film className="w-4 h-4 text-indigo-600" />}
      title={`เลือกฟุตเทจอันดับ #${targetRank}`}
      footer={
        <div className="flex items-center justify-between w-full text-xs">
          <span className="text-slate-500 font-mono tabular-nums">
            {filteredCandidates.length} รายการ
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200/80 text-slate-700 font-bold transition-colors cursor-pointer"
          >
            ปิด
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {/* Search & Filter Strip */}
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัส FT, ชื่อคลิป หรือแท็ก..."
              className="w-full pl-9 pr-8 py-2 text-xs bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-800 placeholder:text-slate-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-100/90 p-1 rounded-xl border border-indigo-100/80 shrink-0">
            <button
              type="button"
              onClick={() => setCooldownFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                cooldownFilter === 'ALL'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setCooldownFilter('FRESH')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                cooldownFilter === 'FRESH'
                  ? 'bg-white text-emerald-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>สดใหม่</span>
            </button>
            <button
              type="button"
              onClick={() => setCooldownFilter('USED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                cooldownFilter === 'USED'
                  ? 'bg-white text-sky-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Repeat className="w-3 h-3 text-sky-600" />
              <span>วนใช้</span>
            </button>
          </div>
        </div>

        {/* Footage List */}
        <div className="max-h-[460px] overflow-y-auto scrollbar-thin space-y-2 pr-1">
          {filteredCandidates.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 bg-white/80 rounded-2xl border border-indigo-100/80">
              ไม่พบฟุตเทจที่ตรงกับเงื่อนไข
            </div>
          ) : (
            filteredCandidates.map((ft) => {
              const isCurrent = ft.id === currentFootageId;

              return (
                <div
                  key={ft.id}
                  onClick={() => {
                    onSelectFootage(targetRank, ft.id);
                    onClose();
                  }}
                  className={`p-3 rounded-2xl border transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isCurrent
                      ? 'bg-indigo-50/70 border-indigo-300'
                      : 'bg-white/95 hover:bg-indigo-50/40 border-indigo-100/80 hover:border-indigo-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewFootageId(ft.id);
                      }}
                      className="group/thumb relative rounded-xl overflow-hidden border border-indigo-100 shrink-0 w-24 h-14 bg-slate-100 flex items-center justify-center cursor-pointer"
                      title="เปิดดูวิดีโอ"
                    >
                      <VideoThumbnailPreview footage={ft} size="sm" />
                      <div className="absolute inset-0 bg-slate-900/20 group-hover/thumb:bg-slate-900/0 transition-colors flex items-center justify-center pointer-events-none">
                        <Play className="w-3.5 h-3.5 text-white drop-shadow-xs" />
                      </div>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-xs text-indigo-700 tabular-nums">
                          {ft.id}
                        </span>
                        <StatusBadge
                          status={ft.cooldownStatus}
                          daysSinceLastUse={ft.daysSinceLastUsed}
                          cooldownDays={settings.cooldownDays}
                          usageLast90Days={ft.usageLast90Days}
                          compact
                        />
                        <span className="text-[11px] font-mono tabular-nums text-slate-400">
                          ใช้แล้ว {ft.totalUsageCount}
                        </span>
                      </div>

                      <h4 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {ft.title}
                      </h4>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {ft.tags.slice(0, 3).map((tid) => (
                          <TagPill key={tid} tag={tagMap[tid]} />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end shrink-0">
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold whitespace-nowrap">
                        <Check className="w-3.5 h-3.5" />
                        <span>ใช้อยู่</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectFootage(targetRank, ft.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>เลือก</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </BaseModal>
  );
};
