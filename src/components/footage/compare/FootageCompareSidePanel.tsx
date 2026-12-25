import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Eye,
  Film,
  GitCompareArrows,
  HardDrive,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { ComputedFootage } from '../../../types/footage.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  FootageSimilarityIndex,
  getSimilarityReasonLabel,
} from '../../../utils/footageSimilarityIndex';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import {
  getLevelPresentation,
  renderHighlightedTitle,
} from './CompareCandidateRow';
import {
  IncomingCompareTarget,
  useFootageCompareEngine,
} from './useFootageCompareEngine';

interface FootageCompareSidePanelProps {
  incoming: IncomingCompareTarget;
  similarityIndex: FootageSimilarityIndex;
  allFootage: ComputedFootage[];
  tags: CategoryTag[];
  onViewFootage?: (footageId: string) => void;
  onClose: () => void;
}

export const FootageCompareSidePanel: React.FC<FootageCompareSidePanelProps> = ({
  incoming,
  similarityIndex,
  allFootage,
  tags,
  onViewFootage,
  onClose,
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
    isActive: true,
    incoming,
    similarityIndex,
    allFootage,
    tags,
    resetOnTargetChange: false,
  });

  return (
    <aside
      aria-label="คอลัมน์เทียบคลังฟุตเทจ"
      className="h-full flex flex-col min-w-0 bg-slate-50/70 wood:bg-[#F7F1E7] border-l border-indigo-100/90 wood:border-[#DFD2C0]"
    >
      {/* Pinned Side-Panel Header */}
      <div className="px-3.5 py-2.5 border-b border-indigo-100/80 wood:border-[#DFD2C0] bg-white/80 wood:bg-[#FFFDF9] shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <GitCompareArrows className="w-4 h-4 text-indigo-600 wood:text-[#2F5D3A] shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-extrabold text-slate-900 wood:text-[#2C221A] truncate">
                  เทียบคลังฟุตเทจ
                </span>
                <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                  · {localResult.totalScanned.toLocaleString()} คลิป
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {supabaseEnabled && (
              <button
                type="button"
                disabled={cloudLoading || !incomingHasAnyInput}
                onClick={() => void handleRunCloudDeepCheck()}
                aria-label="ค้นหาเชิงลึกบนฐานข้อมูลกลาง Supabase"
                title="ค้นลึกฐานข้อมูลกลาง (Supabase pg_trgm)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-indigo-50 wood:bg-[#FFFDF9] wood:hover:bg-[#EFE6D8] border border-slate-200/90 wood:border-[#DFD2C0] text-[11px] font-semibold text-indigo-700 wood:text-[#2F5D3A] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                {cloudLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Cloud className="w-3 h-3" />
                )}
                <span>{hasRunCloud ? 'Cloud ซ้ำ' : 'Cloud'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดคอลัมน์เทียบคลัง"
              title="ซ่อนคอลัมน์เทียบคลัง"
              className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 wood:hover:bg-[#EFE6D8] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Extra Keyword Search */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
            placeholder="พิมพ์คำค้นเทียบเพิ่ม หรือ FT-xxxx..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white wood:bg-[#FFFDF9] border border-slate-200/90 wood:border-[#DFD2C0] rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/20 focus:border-indigo-400"
          />
          {manualQuery && (
            <button
              type="button"
              onClick={() => setManualQuery('')}
              aria-label="ล้างคำค้น"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Segmented Filter Tabs */}
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-slate-100/95 wood:bg-[#EFE6D8]">
          {(
            [
              { key: 'ALL', label: 'ทั้งหมด', count: counts.total },
              { key: 'EXACT', label: 'ซ้ำลิงก์', count: counts.exact },
              { key: 'HIGH', label: 'คล้ายมาก', count: counts.exact + counts.high },
              { key: 'SAME_CATEGORY', label: 'หมวดเดียว', count: counts.sameCat },
            ] as const
          ).map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveFilter(tab.key)}
                className={`px-1.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer truncate ${
                  active
                    ? 'bg-white wood:bg-[#FFFDF9] text-slate-900 wood:text-[#2C221A] shadow-2xs'
                    : 'text-slate-600 wood:text-[#6B5B4D] hover:text-slate-900'
                }`}
              >
                <span>{tab.label}</span>
                <span className="ml-0.5 font-mono tabular-nums text-[10px] opacity-75">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Results List */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3 flex flex-col gap-2">
        {cloudError && (
          <div
            role="alert"
            className="px-2.5 py-2 rounded-xl bg-amber-50 border border-amber-200/90 text-[11px] text-amber-900 flex items-center justify-between gap-2 shrink-0"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">{cloudError}</span>
            </div>
            <button
              type="button"
              onClick={() => void handleRunCloudDeepCheck()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-amber-100/60 border border-amber-200 text-[10px] font-bold text-amber-900 shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>ลองใหม่</span>
            </button>
          </div>
        )}

        {cloudLoading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="p-2.5 rounded-xl border border-slate-200/80 bg-white flex items-center gap-2.5 animate-pulse"
              >
                <div className="w-12 h-9 rounded-lg bg-slate-200/70 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-2.5 w-20 rounded bg-slate-200/70" />
                  <div className="h-3 w-4/5 rounded bg-slate-200/70" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleCandidates.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-8 px-5 text-center rounded-xl bg-white/75 wood:bg-[#FFFDF9] border border-slate-200/70 wood:border-[#DFD2C0]">
            <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-200/80 flex items-center justify-center mb-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-xs font-bold text-slate-800 wood:text-[#2C221A]">
              {incomingHasAnyInput
                ? 'ไม่พบคลิปซ้ำหรือใกล้เคียงในคลัง'
                : 'วางลิงก์หรือพิมพ์ชื่อคลิปฝั่งซ้าย'}
            </p>
            <p className="text-[11px] text-slate-500 wood:text-[#6B5B4D] mt-1 max-w-[240px] leading-relaxed">
              {incomingHasAnyInput
                ? 'ตรวจครบทั้งคลังแล้ว สามารถนำเข้าได้อย่างปลอดภัย'
                : 'ผลเปรียบเทียบจะอัปเดตให้ดูคู่กันทันทีตรงนี้'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 wood:divide-[#EFE6D8] border border-slate-200/90 wood:border-[#DFD2C0] rounded-xl bg-white wood:bg-[#FFFDF9] overflow-hidden">
            {visibleCandidates.map((cand) => {
              const { footage, score, level, reasons, matchedFragments, source } =
                cand;
              const { Icon, badgeClass, label } = getLevelPresentation(level);
              const externalUrl = footage.driveFileUrl || footage.originalUrl || '';
              const hasDrive = hasRealDriveLink(footage.driveFileUrl);
              const realTagNames = (footage.tags || [])
                .map((tid) => tagNameById.get(tid))
                .filter((name): name is string => Boolean(name))
                .slice(0, 2);
              const reasonText = reasons
                .slice(0, 2)
                .map((r) => getSimilarityReasonLabel(r))
                .join(' · ');

              return (
                <div
                  key={footage.id}
                  className="p-2.5 hover:bg-sky-50/45 wood:hover:bg-[#F7F1E7]/70 transition-colors space-y-1.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div className="w-12 h-9 rounded-lg bg-slate-100 wood:bg-[#EFE6D8] border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                      {footage.thumbnailUrl ? (
                        <img
                          src={footage.thumbnailUrl}
                          alt={footage.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <Film className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="font-mono tabular-nums text-[11px] font-bold text-indigo-700 wood:text-[#2F5D3A] shrink-0">
                            {footage.id}
                          </span>
                          {footage.durationSec ? (
                            <span className="font-mono tabular-nums text-[10px] text-slate-400 shrink-0">
                              · {footage.durationSec}s
                            </span>
                          ) : null}
                          {source === 'CLOUD_RPC' && (
                            <Cloud
                              className="w-3 h-3 text-sky-500 shrink-0"
                              aria-label="พบจากฐานข้อมูลกลาง"
                            />
                          )}
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-bold font-mono tabular-nums shrink-0 ${badgeClass}`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span>{score}%</span>
                          <span className="font-sans font-semibold">{label}</span>
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-slate-900 wood:text-[#2C221A] line-clamp-2 leading-snug mt-0.5">
                        {renderHighlightedTitle(footage.title, matchedFragments)}
                      </p>
                    </div>
                  </div>

                  {/* Quiet Unboxed Metadata + Compact Icon Actions */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 wood:text-[#6B5B4D] min-w-0 flex-1">
                      <span className="truncate max-w-[140px]" title={reasonText}>
                        {reasonText}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-0.5 shrink-0">
                        <HardDrive
                          className={`w-3 h-3 ${
                            hasDrive ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span>{hasDrive ? 'Drive' : 'รอ Drive'}</span>
                      </span>
                      {realTagNames.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[110px]">
                            {realTagNames.map((n) => `#${n}`).join(' ')}
                          </span>
                        </>
                      )}
                      {footage.totalUsageCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums shrink-0">
                            {footage.totalUsageCount} EP
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {onViewFootage && (
                        <button
                          type="button"
                          onClick={() => onViewFootage(footage.id)}
                          aria-label={`ดูรายละเอียด ${footage.id}`}
                          title={`เปิดดูรายละเอียดและประวัติของ ${footage.id}`}
                          className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-slate-200/90 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {externalUrl && (
                        <a
                          href={externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`เปิดลิงก์ภายนอกของ ${footage.id}`}
                          title="เปิดลิงก์เทียบในแท็บใหม่"
                          className="w-7 h-7 rounded-lg bg-slate-50 hover:bg-sky-50 text-slate-600 hover:text-sky-700 border border-slate-200/90 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quiet Compact Status Strip */}
      <div className="px-3.5 py-2 border-t border-indigo-100/80 wood:border-[#DFD2C0] bg-white/75 wood:bg-[#FFFDF9] shrink-0 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {counts.exact > 0 ? (
            <>
              <AlertOctagon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span className="font-semibold text-rose-700 truncate font-mono tabular-nums">
                ซ้ำลิงก์ {counts.exact} รายการ
              </span>
            </>
          ) : counts.high > 0 ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="font-semibold text-amber-800 truncate font-mono tabular-nums">
                คล้ายมาก {counts.high} รายการ
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-semibold text-emerald-700 truncate">
                ปลอดภัย · ไม่พบซ้ำ
              </span>
            </>
          )}
        </div>
        <span className="font-mono tabular-nums text-slate-400 shrink-0">
          {localResult.elapsedMs}ms
        </span>
      </div>
    </aside>
  );
};
