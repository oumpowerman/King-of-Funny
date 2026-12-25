import React from 'react';
import {
  Check,
  Eye,
  EyeOff,
  FolderOpen,
  GitCompareArrows,
  Inbox,
  Search,
  Sparkles,
  Tag,
  Zap,
} from 'lucide-react';
import {
  DiscoveredDriveVideo,
  RecursiveScanResult,
} from '../../../services/driveScannerService';
import { hasLeadingRankPrefix } from '../../../utils/fileNameGenerator';
import { SimilarityLevel } from '../../../utils/footageSimilarityIndex';
import { ReconciledCategoryResult } from '../../../utils/tagReconciler';
import { DriveClipIdPrefix } from './driveImport.types';

export interface DriveVideoSimilaritySummary {
  score: number;
  level: SimilarityLevel;
  count: number;
}

interface DriveDiscoveredVideosTableProps {
  scanResult: RecursiveScanResult;
  displayedVideos: DiscoveredDriveVideo[];
  selectedVideoIds: Set<string>;
  onToggleSelectAll: (filteredVideos: DiscoveredDriveVideo[]) => void;
  onToggleOne: (id: string) => void;
  selectedFolderFilter: string;
  onSelectedFolderFilterChange: (folder: string) => void;
  previewSearch: string;
  onPreviewSearchChange: (search: string) => void;
  folderCategoryMap: Map<string, ReconciledCategoryResult>;
  isFolderRoutedToStaging: (folderName: string) => boolean;
  idPrefix: DriveClipIdPrefix;
  computedFootageCount: number;
  hideDuplicates: boolean;
  onToggleHideDuplicates: () => void;
  onSelectOnlyNew: () => void;
  similarSummaryByVideoId?: Map<string, DriveVideoSimilaritySummary>;
  onCompareVideo?: (video: DiscoveredDriveVideo) => void;
}

export const DriveDiscoveredVideosTable: React.FC<DriveDiscoveredVideosTableProps> = ({
  scanResult,
  displayedVideos,
  selectedVideoIds,
  onToggleSelectAll,
  onToggleOne,
  selectedFolderFilter,
  onSelectedFolderFilterChange,
  previewSearch,
  onPreviewSearchChange,
  folderCategoryMap,
  isFolderRoutedToStaging,
  idPrefix,
  computedFootageCount,
  hideDuplicates,
  onToggleHideDuplicates,
  onSelectOnlyNew,
  similarSummaryByVideoId,
  onCompareVideo,
}) => {
  const hasDuplicates = scanResult.totalDuplicates > 0;

  let similarNewCount = 0;
  if (similarSummaryByVideoId) {
    for (const v of displayedVideos.slice(0, 150)) {
      if (v.isDuplicate) continue;
      const summary = similarSummaryByVideoId.get(v.id);
      if (
        summary &&
        (summary.level === 'EXACT_MEDIA' || summary.level === 'HIGH_SIMILARITY')
      ) {
        similarNewCount += 1;
      }
    }
  }

  return (
    <div className="space-y-3">
      {/* Quiet Incremental Summary Strip */}
      <div className="ios-glass-card border border-indigo-100/90 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
          <span className="font-bold text-slate-900">ผลสแกน:</span>
          {scanResult.scanMode === 'DELTA' && (
            <>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-indigo-700">
                <Zap className="w-3.5 h-3.5 text-indigo-600 fill-indigo-600" />
                <span>Delta Sync</span>
              </span>
              <span className="text-slate-300">·</span>
            </>
          )}
          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-bold text-emerald-700">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>คลิปใหม่ {scanResult.totalNewVideos.toLocaleString()}</span>
          </span>
          <span className="text-slate-300">·</span>
          {hasDuplicates ? (
            <span className="font-mono tabular-nums font-medium text-amber-800">
              ซ้ำในระบบ {scanResult.totalDuplicates.toLocaleString()}
            </span>
          ) : (
            <span className="text-slate-500">ไม่พบไฟล์ซ้ำ</span>
          )}
          {similarNewCount > 0 && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-mono tabular-nums font-semibold text-amber-700">
                คล้ายในคลัง {similarNewCount.toLocaleString()}
              </span>
            </>
          )}
        </div>

        {hasDuplicates && (
          <button
            type="button"
            onClick={onToggleHideDuplicates}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              hideDuplicates
                ? 'bg-indigo-50/90 border-indigo-200 text-indigo-700 hover:bg-indigo-100/80'
                : 'bg-white/85 border-indigo-100/90 text-slate-700 hover:bg-indigo-50/60'
            }`}
            title="ซ่อนหรือแสดงรายการคลิปที่มีอยู่ในระบบแล้ว"
          >
            {hideDuplicates ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-indigo-600" />
                <span>ซ่อนไฟล์ซ้ำ ({scanResult.totalDuplicates})</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>แสดงทั้งหมด</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Video Table Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {hasDuplicates && scanResult.totalNewVideos > 0 && (
            <button
              type="button"
              onClick={onSelectOnlyNew}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-800 text-xs font-bold cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>เลือกเฉพาะคลิปใหม่ ({scanResult.totalNewVideos})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleSelectAll(displayedVideos)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/85 hover:bg-indigo-50/70 border border-indigo-100/90 text-slate-700 text-xs font-bold cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5 text-indigo-600" />
            <span>
              {displayedVideos.length > 0 &&
              displayedVideos.every((v) => selectedVideoIds.has(v.id))
                ? 'ยกเลิกทั้งหมด'
                : `เลือกทั้งหมด (${displayedVideos.length})`}
            </span>
          </button>

          <span className="text-xs text-slate-500 font-mono tabular-nums">
            เลือก {selectedVideoIds.size.toLocaleString()} /{' '}
            {scanResult.totalVideosDiscovered.toLocaleString()}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedFolderFilter}
            onChange={(e) => onSelectedFolderFilterChange(e.target.value)}
            className="px-2.5 py-1 bg-white/90 border border-indigo-200/80 rounded-xl text-xs font-semibold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
          >
            <option value="ALL">ทุกโฟลเดอร์ ({scanResult.videos.length})</option>
            {Array.from(folderCategoryMap.keys()).map((fname, i) => (
              <option key={i} value={fname}>
                {fname}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={previewSearch}
              onChange={(e) => onPreviewSearchChange(e.target.value)}
              placeholder="ค้นหาชื่อไฟล์..."
              className="pl-8 pr-2.5 py-1 text-xs bg-white/90 border border-indigo-200/80 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-indigo-400/30 w-36"
            />
          </div>
        </div>
      </div>

      {/* Video List Table */}
      <div className="border border-indigo-100/90 rounded-2xl overflow-hidden max-h-60 overflow-y-auto bg-white/85 backdrop-blur-sm shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-sky-50/90 backdrop-blur-md sticky top-0 border-b border-indigo-100/90 text-slate-600 font-bold z-10">
            <tr>
              <th className="py-2 px-3 w-10 text-center">เลือก</th>
              <th className="py-2 px-3 w-28 font-mono">รหัส</th>
              <th className="py-2 px-3">ชื่อคลิปวิดีโอ</th>
              <th className="py-2 px-3 w-36">โฟลเดอร์</th>
              <th className="py-2 px-3 w-44">หมวดหมู่</th>
              <th className="py-2 px-3 w-20 text-right">ความยาว</th>
              {onCompareVideo && (
                <th className="py-2 px-2.5 w-14 text-center">เทียบ</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-indigo-50 font-mono text-xs">
            {displayedVideos.length === 0 ? (
              <tr>
                <td
                  colSpan={onCompareVideo ? 7 : 6}
                  className="py-8 text-center text-slate-500 font-sans"
                >
                  {hideDuplicates && hasDuplicates
                    ? 'ซ่อนคลิปที่เคยนำเข้าแล้วทั้งหมด ไม่พบคลิปใหม่เพิ่มเติมในมุมมองนี้'
                    : 'ไม่พบคลิปวิดีโอตรงตามเงื่อนไขที่เลือก'}
                </td>
              </tr>
            ) : (
              displayedVideos.slice(0, 150).map((video, idx) => {
                const isSelected = selectedVideoIds.has(video.id);
                const isDuplicate = Boolean(video.isDuplicate);
                const simSummary = similarSummaryByVideoId?.get(video.id);
                const hasHighSimilarity =
                  !isDuplicate &&
                  Boolean(
                    simSummary &&
                      (simSummary.level === 'EXACT_MEDIA' ||
                        simSummary.level === 'HIGH_SIMILARITY')
                  );
                const previewId = `${idPrefix}-${String(
                  computedFootageCount + idx + 1
                ).padStart(idPrefix === 'CLP' ? 3 : 4, '0')}`;
                const folderName = video.parentFolderName || scanResult.rootFolderName;
                const isStaged = isFolderRoutedToStaging(folderName);
                const reconciled = folderCategoryMap.get(folderName);

                return (
                  <tr
                    key={video.id}
                    onClick={() => onToggleOne(video.id)}
                    className={`cursor-pointer transition-colors ${
                      isDuplicate
                        ? 'opacity-65 bg-slate-50/60 hover:opacity-100 hover:bg-slate-100/60'
                        : isSelected
                        ? 'bg-indigo-50/55 hover:bg-indigo-50/80'
                        : 'hover:bg-sky-50/50'
                    }`}
                  >
                    <td className="py-1.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleOne(video.id)}
                        className="rounded text-indigo-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-1.5 px-3">
                      {isDuplicate ? (
                        <span className="text-xs font-bold text-slate-500">
                          ซ้ำในระบบ
                        </span>
                      ) : (
                        <span className="font-bold tabular-nums text-indigo-700">
                          {previewId}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 font-sans font-bold text-slate-900 truncate max-w-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {!isDuplicate && (
                          <span className="shrink-0 text-xs font-bold text-emerald-700">
                            ใหม่
                          </span>
                        )}
                        <span className="truncate">{video.cleanTitle}</span>
                        {hasHighSimilarity && simSummary && (
                          <span
                            className={`shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded font-mono tabular-nums border ${
                              simSummary.level === 'EXACT_MEDIA'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                            title={`พบคลิปใกล้เคียง ${simSummary.count} รายการในคลัง (สูงสุด ${simSummary.score}%)`}
                          >
                            คล้าย {simSummary.score}%
                          </span>
                        )}
                        {hasLeadingRankPrefix(video.name) && (
                          <span
                            className="shrink-0 text-xs font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200/80 font-mono"
                            title={`ตัดเลขลำดับต้นชื่ออัตโนมัติ (เดิม: ${video.name})`}
                          >
                            ตัดเลขหน้า
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-1.5 px-3 font-sans text-slate-600 truncate max-w-[130px]">
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <FolderOpen className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{video.parentFolderName}</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-3 font-sans">
                      {isDuplicate ? (
                        <span className="text-xs text-slate-400">ข้ามอัตโนมัติ</span>
                      ) : isStaged ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200/90 text-xs font-semibold">
                          <Inbox className="w-3 h-3 text-amber-600 shrink-0" />
                          <span>พื้นที่พัก</span>
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold ${
                            reconciled?.isNew
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                              : 'bg-indigo-50 text-indigo-800 border border-indigo-100/90'
                          }`}
                        >
                          <Tag className="w-3 h-3 shrink-0" />
                          <span>#{reconciled?.cleanedCategoryName || 'ทั่วไป'}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-500 font-mono tabular-nums">
                      {video.durationSec}s
                    </td>
                    {onCompareVideo && (
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onCompareVideo(video);
                          }}
                          aria-label={`เปรียบเทียบคลิป ${video.cleanTitle} กับคลังฟุตเทจ`}
                          title={
                            isDuplicate
                              ? 'เปิดตารางเทียบไฟล์ซ้ำกับคลัง'
                              : hasHighSimilarity && simSummary
                              ? `เปิดตารางเทียบ (คล้าย ${simSummary.score}% · ${simSummary.count} รายการ)`
                              : 'เปิดตารางเทียบกับคลังฟุตเทจ'
                          }
                          className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${
                            isDuplicate || simSummary?.level === 'EXACT_MEDIA'
                              ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                              : hasHighSimilarity
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                              : 'bg-white hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border-slate-200/90'
                          }`}
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {displayedVideos.length > 150 && (
        <p className="text-xs text-slate-400 text-right font-mono tabular-nums">
          แสดง 150 รายการแรกจากทั้งหมด {displayedVideos.length.toLocaleString()} ไฟล์
        </p>
      )}
    </div>
  );
};
