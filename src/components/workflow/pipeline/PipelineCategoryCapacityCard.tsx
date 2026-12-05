import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  FolderOpen,
  Lightbulb,
  PawPrint,
  Repeat,
  Rocket,
  Scissors,
  Sparkles,
  Target,
  User,
  Video,
} from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { SystemSettings } from '../../../types/tag.types';
import { MixRecipeId } from '../../../utils/collisionDetector';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { PaginationBar } from '../../ui/PaginationBar';
import { StatusBadge } from '../../ui/StatusBadge';
import { FootageSortMode, sortUsableFootages } from './pipeline.types';

export interface PipelineCategoryCapacityCardProps {
  stat: CategoryMatrixStat;
  settings: SystemSettings;
  footageSortMode: FootageSortMode;
  isExpanded: boolean;
  drawerPage: number;
  onToggleExpand: (tagId: string) => void;
  onDrawerPageChange: (tagId: string, page: number) => void;
  onOpenVaultForTag: (tagId: string) => void;
  onLaunchBuilder: (tagId: string, recipeId: MixRecipeId) => void;
  onOpenTraceability: (footageId: string) => void;
}

export const PipelineCategoryCapacityCard: React.FC<
  PipelineCategoryCapacityCardProps
> = ({
  stat,
  settings,
  footageSortMode,
  isExpanded,
  drawerPage,
  onToggleExpand,
  onDrawerPageChange,
  onOpenVaultForTag,
  onLaunchBuilder,
  onOpenTraceability,
}) => {
  const isReadyForEp = stat.usableCount >= 5;
  const sortedUsable = sortUsableFootages(stat.usableFootages, footageSortMode);
  const drawerPageSize = 4;
  const paginatedDrawerClips = sortedUsable.slice(
    (drawerPage - 1) * drawerPageSize,
    drawerPage * drawerPageSize
  );

  // Build 5-slot visual bar for next episode
  const slots = Array.from({ length: 5 }, (_, idx) => {
    if (idx < Math.min(5, stat.newCount)) return 'NEW';
    if (idx < Math.min(5, stat.usableCount)) return 'FRESH';
    return 'EMPTY';
  });

  return (
    <motion.div
      layout
      className={`rounded-2xl border p-3.5 space-y-2.5 ${
        isReadyForEp
          ? 'bg-emerald-50/40 border-emerald-300/90 shadow-2xs'
          : 'bg-amber-50/30 border-amber-200/80'
      }`}
    >
      {/* Top Category Row & EP Quota Badge */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-extrabold text-slate-900">
              #{stat.tag.name}
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              ({stat.tag.id})
            </span>
          </div>
          <div className="text-[11px] font-mono tabular-nums text-slate-600 mt-0.5">
            พร้อมใช้ <strong className="text-slate-900">{stat.usableCount}</strong> ฟุต
            (ใหม่ {stat.newCount} · สด {stat.readyCount})
            {stat.cooldownCount + stat.frequentCount > 0 && (
              <span className="text-slate-400">
                {' '}
                · พัก/ถี่ {stat.cooldownCount + stat.frequentCount}
              </span>
            )}
          </div>
        </div>

        {isReadyForEp ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold font-mono tabular-nums whitespace-nowrap shadow-2xs">
            <Film className="w-3 h-3" />
            <span>ทำได้ {stat.producibleEpisodesCount} EP</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold font-mono tabular-nums whitespace-nowrap">
            <Clock className="w-3 h-3 text-amber-700" />
            <span>ขาดอีก {5 - stat.usableCount} ฟุต</span>
          </span>
        )}
      </div>

      {/* 5-Clip Episode Quota Meter */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-600 font-semibold">
            โควตาจัดอันดับ 5 ช็อต ({Math.min(5, stat.usableCount)}/5):
          </span>
          {stat.usableCount > 5 && (
            <span className="font-mono tabular-nums text-emerald-800 font-bold">
              +{stat.usableCount - stat.producibleEpisodesCount * 5} ฟุตสำรองสำหรับ EP ถัดไป
            </span>
          )}
        </div>
        <div className="grid grid-cols-5 gap-1">
          {slots.map((slotType, i) => (
            <div
              key={i}
              className={`h-2 rounded-full transition-all ${
                slotType === 'NEW'
                  ? 'bg-sky-500'
                  : slotType === 'FRESH'
                  ? 'bg-emerald-500'
                  : 'bg-slate-200'
              }`}
              title={
                slotType === 'NEW'
                  ? 'ฟุตใหม่แกะกล่อง (NEW)'
                  : slotType === 'FRESH'
                  ? 'ฟุตเก่าพักจนสด (READY_FRESH)'
                  : 'ยังขาดฟุตเทจ'
              }
            />
          ))}
        </div>
      </div>

      {/* Recipe Compatibility Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {stat.canMakeAllNew5 && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-sky-100 text-sky-900 rounded-md">
            <Sparkles className="w-3 h-3 text-sky-700" />
            <span>ทำฟุตใหม่ล้วน 5:0 ได้ ({stat.allNewEpisodesCount} EP)</span>
          </span>
        )}
        {stat.canMakeMix2New3Fresh && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-900 rounded-md">
            <Repeat className="w-3 h-3 text-emerald-700" />
            <span>ผสมสูตร 2 ใหม่ + 3 เก่าสดได้ทันที</span>
          </span>
        )}
        {!isReadyForEp && (
          <span className="text-[10px] text-amber-800 font-medium inline-flex items-center gap-1">
            <Lightbulb className="w-3 h-3 text-amber-600" />
            <span>
              หั่นไลฟ์หรือเพิ่มฟุตเดี่ยวหมวดนี้อีก {5 - stat.usableCount} ช็อตเพื่อเปิดโปรเจกต์
            </span>
          </span>
        )}
      </div>

      {/* 2-Tier Subcategory & Entity Status */}
      {stat.subcategoriesCount > 0 && (
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 space-y-1.5 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>มี {stat.subcategoriesCount} หัวข้อย่อย</span>
            </span>
            {stat.specialEpisodeSubcategories.length > 0 ? (
              <span className="text-[10px] font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>
                  พร้อมทำ Special EP:{' '}
                  {stat.specialEpisodeSubcategories
                    .map((s) => `${s.subcategory.name} (${s.count} ฟุต)`)
                    .join(', ')}
                </span>
              </span>
            ) : (
              <span className="text-[10px] text-slate-500">
                รวมหลากเรื่อง: {stat.usableCount >= 5 ? 'พร้อมจัด EP' : 'กำลังสะสม'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1">
            {stat.subcategoryStats.map((subStat) => (
              <span
                key={subStat.subcategory.id}
                className={`px-2 py-0.5 rounded-md font-mono tabular-nums text-[10px] flex items-center gap-1 ${
                  subStat.usableCount >= 5
                    ? 'bg-amber-100 text-amber-950 font-bold border border-amber-300'
                    : 'bg-white text-slate-700 border border-slate-200'
                }`}
              >
                {subStat.subcategory.entityType === 'PERSON' ? (
                  <User className="w-3 h-3 text-indigo-600" />
                ) : subStat.subcategory.entityType === 'ANIMAL' ? (
                  <PawPrint className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Target className="w-3 h-3 text-rose-600" />
                )}
                <span>{subStat.subcategory.name}:</span>
                <strong>{subStat.usableCount}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Action Row: 1-Click Send to Episode Builder + Expand Footage Drawer */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60">
        <button
          type="button"
          onClick={() => onToggleExpand(stat.tag.id)}
          className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-slate-900"
        >
          {isExpanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>ซ่อนฟุต ({stat.usableCount})</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>ดูฟุตพร้อมใช้ ({stat.usableCount})</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onOpenVaultForTag(stat.tag.id)}
            className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg"
            title="เปิดดูหมวดนี้ในคลังฟุตเทจ"
            aria-label="เปิดดูหมวดนี้ในคลังฟุตเทจ"
          >
            <FolderOpen className="w-3.5 h-3.5" />
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={() =>
              onLaunchBuilder(
                stat.tag.id,
                stat.canMakeAllNew5 ? 'FORMULA_ALL_NEW' : 'FORMULA_2_NEW_3_FRESH'
              )
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl ${
              isReadyForEp
                ? 'bg-slate-900 text-white hover:bg-slate-800 shadow-2xs'
                : 'bg-white text-slate-700 border border-slate-300 hover:border-slate-500'
            }`}
          >
            <Rocket className="w-3.5 h-3.5" />
            <span>{isReadyForEp ? 'จัด 5 อันดับหมวดนี้' : 'ทดลองจัดชุด'}</span>
          </motion.button>
        </div>
      </div>

      {/* Expandable Ready Footages Drawer inside Category */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pt-2.5 mt-1 border-t border-slate-200/70 space-y-2">
              {paginatedDrawerClips.map((ft) => (
                <div
                  key={ft.id}
                  onClick={() => onOpenTraceability(ft.id)}
                  className="p-2.5 bg-white border border-slate-200/90 hover:border-slate-400 rounded-xl cursor-pointer space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="font-bold text-slate-900">{ft.id}</span>
                      <span className="text-slate-400 inline-flex items-center gap-1">
                        {ft.ingestionFlow === 'DIRECT_1_TO_1' ? (
                          <>
                            <Video className="w-3 h-3 text-slate-400" />
                            <span>1:1</span>
                          </>
                        ) : (
                          <>
                            <Scissors className="w-3 h-3 text-indigo-500" />
                            <span>{ft.sourceId}</span>
                          </>
                        )}
                      </span>
                      {!hasRealDriveLink(ft.driveFileUrl) && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-sans font-bold bg-amber-100 text-amber-800 rounded">
                          <FolderOpen className="w-3 h-3 text-amber-700" />
                          <span>รอลิงก์ Drive</span>
                        </span>
                      )}
                    </div>
                    <StatusBadge
                      status={ft.cooldownStatus}
                      daysSinceLastUse={ft.daysSinceLastUsed}
                      cooldownDays={settings.cooldownDays}
                      usageLast90Days={ft.usageLast90Days}
                      compact
                    />
                  </div>
                  <div className="text-xs font-bold text-slate-900 line-clamp-1">
                    {ft.title}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 flex flex-wrap items-center gap-2">
                    <span>รวม {ft.totalUsageCount}x</span>
                    <span>·</span>
                    <span>90วัน {ft.usageLast90Days}x</span>
                    <span>·</span>
                    <span>
                      {ft.daysSinceLastUsed !== null
                        ? `พัก ${ft.daysSinceLastUsed} วัน`
                        : 'ยังไม่เคยใช้'}
                    </span>
                  </div>
                </div>
              ))}

              {sortedUsable.length > drawerPageSize && (
                <PaginationBar
                  currentPage={drawerPage}
                  totalItems={sortedUsable.length}
                  pageSize={drawerPageSize}
                  onPageChange={(p) => onDrawerPageChange(stat.tag.id, p)}
                  itemLabel="ฟุต"
                  compact
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
