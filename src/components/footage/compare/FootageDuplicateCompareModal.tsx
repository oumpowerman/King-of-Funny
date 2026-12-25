import React from 'react';
import { motion } from 'motion/react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  GitCompareArrows,
  Loader2,
  RefreshCw,
  Search,
  SkipForward,
  X,
} from 'lucide-react';
import { BaseModal } from '../../ui/BaseModal';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import { FootageSimilarityIndex } from '../../../utils/footageSimilarityIndex';
import { CompareCandidateRow } from './CompareCandidateRow';
import {
  IncomingCompareTarget,
  useFootageCompareEngine,
} from './useFootageCompareEngine';

export type { IncomingCompareTarget } from './useFootageCompareEngine';

interface FootageDuplicateCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  incoming: IncomingCompareTarget | null;
  similarityIndex: FootageSimilarityIndex;
  allFootage: ComputedFootage[];
  tags: CategoryTag[];
  onViewFootage?: (footageId: string) => void;
  /** Optional Drive Batch mode toggle: skip or keep this file in import queue */
  onToggleBatchSelection?: () => void;
}

/** Extracts a short compact label (e.g. "~FT-1543") so mobile metadata never wraps onto multiple lines. */
function getCompactSourceLabel(sourceLabel?: string): string {
  const raw = (sourceLabel || '').trim();
  if (!raw) return 'นำเข้าใหม่';
  const parenMatch = raw.match(/\(([^)]+)\)/);
  if (parenMatch?.[1]) return parenMatch[1].trim();
  const idMatch = raw.match(/(~?(?:FT|CLP)-\d+)/i);
  if (idMatch?.[1]) return idMatch[1].trim();
  return raw;
}

export const FootageDuplicateCompareModal: React.FC<
  FootageDuplicateCompareModalProps
> = ({
  isOpen,
  onClose,
  incoming,
  similarityIndex,
  allFootage,
  tags,
  onViewFootage,
  onToggleBatchSelection,
}) => {
  const {
    manualQuery,
    setManualQuery,
    activeFilter,
    setActiveFilter,
    cloudLoading,
    cloudError,
    hasRunCloud,
    supabaseEnabled,
    tagNameById,
    localResult,
    counts,
    visibleCandidates,
    incomingHasAnyInput,
    handleRunCloudDeepCheck,
  } = useFootageCompareEngine({
    isActive: isOpen,
    incoming,
    similarityIndex,
    allFootage,
    tags,
    resetOnTargetChange: true,
  });

  if (!incoming) return null;

  const incomingTitleDisplay =
    incoming.title.trim() ||
    incoming.originalUrl?.trim() ||
    incoming.driveFileUrl?.trim() ||
    'ยังไม่ได้ระบุชื่อหรือลิงก์';

  const compactSourceLabel = getCompactSourceLabel(incoming.sourceLabel);

  const filterTabs = [
    {
      key: 'ALL' as const,
      shortLabel: 'ทั้งหมด',
      fullLabel: 'ทั้งหมด',
      count: counts.total,
    },
    {
      key: 'EXACT' as const,
      shortLabel: 'ซ้ำ',
      fullLabel: 'ซ้ำลิงก์',
      count: counts.exact,
    },
    {
      key: 'HIGH' as const,
      shortLabel: 'คล้าย',
      fullLabel: 'คล้ายมาก',
      count: counts.exact + counts.high,
    },
    {
      key: 'SAME_CATEGORY' as const,
      shortLabel: 'หมวด',
      fullLabel: 'หมวดเดียวกัน',
      count: counts.sameCat,
    },
  ];

  const headerContent = (
    <div className="space-y-2 pt-0.5">
      {/* Ultra-slim 1–2 line incoming summary strip (zero 4-line wrapping, no telemetry ms noise) */}
      <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-50/90 wood:bg-[#F7F1E7] border border-slate-200/85 wood:border-[#DFD2C0] flex items-center justify-between gap-2.5 min-w-0">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-slate-900 wood:text-[#2C221A] truncate leading-snug">
            {incomingTitleDisplay}
          </p>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 wood:text-[#6B5B4D] min-w-0 whitespace-nowrap overflow-hidden mt-0.5">
            <span className="font-mono tabular-nums font-semibold text-indigo-700 wood:text-[#2F5D3A] shrink-0 sm:hidden">
              {compactSourceLabel}
            </span>
            <span className="hidden sm:inline font-semibold text-indigo-700 wood:text-[#2F5D3A] truncate">
              {incoming.sourceLabel || 'ฟุตเทจที่กำลังนำเข้า'}
            </span>
            {incoming.durationSec ? (
              <>
                <span aria-hidden="true" className="text-slate-300 shrink-0">
                  ·
                </span>
                <span className="font-mono tabular-nums shrink-0">
                  {incoming.durationSec}s
                </span>
              </>
            ) : null}
            <span aria-hidden="true" className="text-slate-300 shrink-0">
              ·
            </span>
            <span className="font-mono tabular-nums truncate">
              {localResult.totalScanned.toLocaleString()} คลิป
            </span>
          </div>
        </div>

        {supabaseEnabled && (
          <button
            type="button"
            disabled={cloudLoading || !incomingHasAnyInput}
            onClick={() => void handleRunCloudDeepCheck()}
            title="ค้นหาเชิงลึกบนฐานข้อมูลกลาง Supabase (pg_trgm)"
            aria-label="ค้นหาเชิงลึกบนฐานข้อมูลกลาง Supabase"
            className="inline-flex items-center justify-center gap-1 h-8 px-2.5 rounded-lg bg-white hover:bg-indigo-50 wood:bg-[#FFFDF9] wood:hover:bg-[#EFE6D8] border border-slate-200/90 wood:border-[#DFD2C0] text-[11px] sm:text-xs font-semibold text-indigo-700 wood:text-[#2F5D3A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            {cloudLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Cloud className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="sm:hidden">Cloud</span>
            <span className="hidden sm:inline">
              {hasRunCloud ? 'ค้น Cloud อีกครั้ง' : 'ค้นลึก Cloud'}
            </span>
          </button>
        )}
      </div>

      {/* Responsive Filter Bar (exact 4 equal columns on mobile, zero horizontal scrollbar) + Slim Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div
          role="tablist"
          aria-label="กรองผลลัพธ์ความคล้าย"
          className="grid grid-cols-4 gap-0.5 p-0.5 rounded-xl bg-slate-100/95 wood:bg-[#EFE6D8] w-full sm:w-auto sm:inline-grid"
        >
          {filterTabs.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveFilter(tab.key)}
                className={`relative min-h-[34px] sm:min-h-[30px] px-1 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap flex items-center justify-center gap-0.5 sm:gap-1 cursor-pointer min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40 ${
                  active
                    ? 'text-slate-900 wood:text-[#2C221A]'
                    : 'text-slate-600 wood:text-[#6B5B4D] hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="compare-modal-active-filter-pill"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 34,
                      mass: 0.8,
                    }}
                    className="absolute inset-0 rounded-lg bg-white wood:bg-[#FFFDF9] shadow-2xs"
                  />
                )}
                <span className="relative z-10 sm:hidden truncate">
                  {tab.shortLabel}
                </span>
                <span className="relative z-10 hidden sm:inline">
                  {tab.fullLabel}
                </span>
                <span className="relative z-10 font-mono tabular-nums text-[10px] sm:text-[11px] opacity-70 shrink-0">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 sm:flex-none sm:w-64 sm:ml-auto shrink-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder="พิมพ์คำค้นเทียบเพิ่ม หรือ FT-xxxx..."
            className="w-full h-9 sm:h-8 pl-8 pr-8 text-xs bg-white wood:bg-[#FFFDF9] border border-slate-200/90 wood:border-[#DFD2C0] rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/25 focus:border-indigo-400"
          />
          {manualQuery && (
            <button
              type="button"
              onClick={() => setManualQuery('')}
              aria-label="ล้างคำค้น"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const footer = (
    <div className="w-full flex items-center justify-between gap-2 flex-nowrap">
      <div className="flex items-center gap-1.5 text-xs text-slate-600 wood:text-[#6B5B4D] min-w-0 flex-1">
        {counts.exact > 0 ? (
          <>
            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-semibold text-rose-700 truncate font-mono tabular-nums">
              <span className="sm:hidden">ซ้ำลิงก์ {counts.exact}</span>
              <span className="hidden sm:inline font-sans">
                พบลิงก์หรือไฟล์ซ้ำแน่นอน{' '}
                <span className="font-mono tabular-nums">{counts.exact}</span>{' '}
                รายการ
              </span>
            </span>
          </>
        ) : counts.high > 0 ? (
          <>
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold text-amber-800 truncate font-mono tabular-nums">
              <span className="sm:hidden">คล้ายมาก {counts.high}</span>
              <span className="hidden sm:inline font-sans">
                พบชื่อคลิปคล้ายมาก{' '}
                <span className="font-mono tabular-nums">{counts.high}</span>{' '}
                รายการ
              </span>
            </span>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold text-emerald-700 truncate">
              <span className="sm:hidden">ไม่พบซ้ำ</span>
              <span className="hidden sm:inline">ไม่พบรายการซ้ำในคลัง</span>
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {onToggleBatchSelection && (
          <button
            type="button"
            onClick={() => {
              onToggleBatchSelection();
              onClose();
            }}
            className={`inline-flex items-center gap-1 h-9 sm:h-8 px-2.5 sm:px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              incoming.isSelectedForImport
                ? 'bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700'
                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800'
            }`}
          >
            <SkipForward className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">
              {incoming.isSelectedForImport ? 'ข้าม' : 'นำเข้า'}
            </span>
            <span className="hidden sm:inline">
              {incoming.isSelectedForImport
                ? 'ข้ามไฟล์นี้ (ไม่นำเข้า)'
                : 'เลือกนำเข้าไฟล์นี้'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center h-9 sm:h-8 px-4 rounded-xl text-xs font-bold ios-primary-btn text-white cursor-pointer whitespace-nowrap"
        >
          <span className="sm:hidden">
            {onToggleBatchSelection ? 'ปิด' : 'รับทราบ'}
          </span>
          <span className="hidden sm:inline">
            {onToggleBatchSelection ? 'ปิดตาราง' : 'รับทราบ · กลับไปนำเข้าต่อ'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<GitCompareArrows className="w-4 h-4 text-indigo-600 wood:text-[#2F5D3A]" />}
      title={
        <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
          <span className="sm:hidden">เทียบฟุตเทจในคลัง</span>
          <span className="hidden sm:inline">ตารางเปรียบเทียบฟุตเทจในคลัง</span>
        </h2>
      }
      maxWidthClass="max-w-5xl"
      heightClass="h-[86dvh] sm:h-[78dvh] max-h-[90dvh] sm:max-h-[85dvh]"
      headerContent={headerContent}
      bodyClassName="p-3 sm:p-4 bg-white/85 wood:bg-[#FFFDF9] flex flex-col"
      footer={footer}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-3">
        {/* Non-destructive Cloud RPC Error Banner with Retry */}
        {cloudError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200/90 text-xs text-amber-900 flex items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="truncate">{cloudError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRunCloudDeepCheck()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-200 text-[11px] font-bold text-amber-900 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>ลองใหม่</span>
            </button>
          </div>
        )}

        {/* Loading State (Cloud Deep Search) */}
        {cloudLoading ? (
          <div className="border border-slate-200/80 rounded-xl divide-y divide-slate-100">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="p-3 flex items-center gap-3 animate-pulse">
                <div className="w-14 h-10 rounded-lg bg-slate-200/70 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-slate-200/70" />
                  <div className="h-3.5 w-3/4 rounded bg-slate-200/70" />
                </div>
                <div className="w-20 h-6 rounded-lg bg-slate-200/70 shrink-0" />
              </div>
            ))}
          </div>
        ) : visibleCandidates.length === 0 ? (
          /* Balanced Centered Empty State */
          <div className="flex-1 flex flex-col items-center justify-center py-8 px-5 text-center rounded-xl bg-slate-50/60 wood:bg-[#FBF8F3] border border-slate-200/70 wood:border-[#DFD2C0]">
            <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-sm font-bold text-slate-800 wood:text-[#2C221A]">
              {incomingHasAnyInput
                ? 'ไม่พบฟุตเทจซ้ำหรือใกล้เคียง'
                : 'พิมพ์คำค้นหรือวางลิงก์เพื่อเริ่มเทียบ'}
            </p>
            <p className="text-xs text-slate-500 wood:text-[#6B5B4D] mt-1 max-w-[280px] leading-relaxed font-mono tabular-nums">
              {incomingHasAnyInput ? (
                <span className="font-sans">
                  ตรวจครบ{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {localResult.totalScanned.toLocaleString()}
                  </span>{' '}
                  คลิป · นำเข้าได้อย่างปลอดภัย
                </span>
              ) : (
                <span className="font-sans">
                  รองรับรหัสวิดีโอ (YouTube, TikTok, IG, FB, Drive) และชื่อคล้ายภาษาไทย
                </span>
              )}
            </p>
          </div>
        ) : (
          /* Populated Ranked Comparison Table */
          <div className="shrink-0 border border-slate-200/90 wood:border-[#DFD2C0] rounded-xl overflow-hidden bg-white wood:bg-[#FFFDF9]">
            <table className="w-full text-left border-collapse">
              <thead className="hidden md:table-header-group bg-slate-50/95 wood:bg-[#F5EEE3] border-b border-slate-200/90 wood:border-[#DFD2C0] text-[11px] font-bold text-slate-600 wood:text-[#5B4B3E]">
                <tr>
                  <th className="py-2 px-3">ฟุตเทจที่มีอยู่ในคลัง</th>
                  <th className="py-2 px-3 w-48">ระดับความเหมือน</th>
                  <th className="py-2 px-3">สถานะและหมวดหมู่</th>
                  <th className="py-2 px-3 w-24 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 wood:divide-[#EFE6D8]">
                {visibleCandidates.map((cand) => (
                  <CompareCandidateRow
                    key={cand.footage.id}
                    candidate={cand}
                    tagNameById={tagNameById}
                    onViewFootage={onViewFootage}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </BaseModal>
  );
};
