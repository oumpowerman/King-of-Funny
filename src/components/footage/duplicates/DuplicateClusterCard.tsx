import React, { useMemo } from 'react';
import {
  CheckCircle2,
  Crown,
  ExternalLink,
  Film,
  GitMerge,
  Link2,
  Loader2,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { isStagingTagId } from '../../../services/seedData';
import { Episode } from '../../../types/episode.types';
import { CategoryTag } from '../../../types/tag.types';
import {
  buildMergedSurvivorPreview,
  DuplicateCluster,
  DuplicateMatchReason,
  getDuplicateReasonLabel,
  getExternalSourcePlatformLabel,
  isDistinctExternalOriginalUrl,
  isGoogleDriveUrl,
} from '../../../utils/duplicateClusterScanner';
import { extractDefaultRankFields } from '../../../utils/episodeScriptGenerator';
import { formatThaiDate, hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';
import { TagPill } from '../../ui/TagPill';

interface DuplicateClusterCardProps {
  cluster: DuplicateCluster;
  clusterIndex: number;
  selectedSurvivorId: string;
  excludedDuplicateIds: string[];
  episodes: Episode[];
  tagMap: Record<string, CategoryTag>;
  isMerging: boolean;
  isSkipped?: boolean;
  onSelectSurvivor: (clusterId: string, survivorId: string) => void;
  onToggleExcludeDuplicate: (clusterId: string, footageId: string) => void;
  onMergeCluster: (cluster: DuplicateCluster) => void;
  onSkipCluster?: (clusterId: string) => void;
  onRestoreSkippedCluster?: (clusterId: string) => void;
  onPreviewFootage?: (footageId: string) => void;
}

const getReasonBadgeClasses = (reason: DuplicateMatchReason): string => {
  switch (reason) {
    case 'DRIVE_LINK':
      return 'bg-sky-50/95 border-sky-200/90 text-sky-800';
    case 'ORIGINAL_LINK':
      return 'bg-violet-50/95 border-violet-200/90 text-violet-800';
    case 'TITLE':
      return 'bg-amber-50/95 border-amber-200/90 text-amber-800';
  }
};

export const DuplicateClusterCard: React.FC<DuplicateClusterCardProps> = ({
  cluster,
  clusterIndex,
  selectedSurvivorId,
  excludedDuplicateIds,
  episodes,
  tagMap,
  isMerging,
  isSkipped = false,
  onSelectSurvivor,
  onToggleExcludeDuplicate,
  onMergeCluster,
  onSkipCluster,
  onRestoreSkippedCluster,
  onPreviewFootage,
}) => {
  const excludedSet = useMemo(
    () => new Set(excludedDuplicateIds),
    [excludedDuplicateIds]
  );

  const survivor =
    cluster.items.find((ft) => ft.id === selectedSurvivorId) || cluster.items[0];

  const duplicatesToMerge = useMemo(
    () =>
      cluster.items.filter(
        (ft) => ft.id !== survivor.id && !excludedSet.has(ft.id)
      ),
    [cluster.items, survivor.id, excludedSet]
  );

  const preview = useMemo(
    () => buildMergedSurvivorPreview(survivor, duplicatesToMerge, episodes),
    [survivor, duplicatesToMerge, episodes]
  );

  return (
    <div
      className={`ios-glass-card border rounded-2xl overflow-hidden shadow-2xs transition-colors ${
        isSkipped ? 'border-amber-200/90' : 'border-white/90'
      }`}
    >
      {/* Cluster Header */}
      <div className="px-3.5 sm:px-4 py-2.5 bg-gradient-to-r from-sky-50/60 via-white/80 to-indigo-50/55 border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-indigo-50/90 border border-indigo-200/85 text-indigo-900 font-mono text-[11px] font-extrabold tabular-nums">
            กลุ่ม #{clusterIndex + 1} · {cluster.items.length} คลิป
          </span>

          {isSkipped && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50/90 border border-amber-200/85 text-amber-800 text-[11px] font-bold">
              <SkipForward className="w-3 h-3 shrink-0" />
              <span>ข้ามชั่วคราว</span>
            </span>
          )}

          {cluster.reasons.map((reason) => (
            <span
              key={reason}
              className={`inline-flex items-center px-2 py-0.5 rounded-lg border text-[11px] font-bold ${getReasonBadgeClasses(
                reason
              )}`}
            >
              {getDuplicateReasonLabel(reason)}
            </span>
          ))}

          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[300px] sm:max-w-[460px]">
            {cluster.matchedKeysSummary}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {isSkipped && onRestoreSkippedCluster ? (
            <button
              type="button"
              disabled={isMerging}
              onClick={() => onRestoreSkippedCluster(cluster.clusterId)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50/90 hover:bg-amber-100/90 disabled:opacity-50 border border-amber-200/85 text-amber-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
              title="นำกลุ่มนี้กลับเข้าคิวตรวจทีละกลุ่ม"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>คืนค่าเข้าคิว</span>
            </button>
          ) : (
            !isSkipped &&
            onSkipCluster && (
              <button
                type="button"
                disabled={isMerging}
                onClick={() => onSkipCluster(cluster.clusterId)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/85 hover:bg-indigo-50/80 disabled:opacity-50 border border-indigo-100/90 text-slate-700 hover:text-indigo-900 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
                title="พักกลุ่มนี้ไว้ชั่วคราวเพื่อไปตรวจกลุ่มถัดไป"
              >
                <SkipForward className="w-3.5 h-3.5 shrink-0" />
                <span>ข้ามชั่วคราว</span>
              </button>
            )
          )}

          <button
            type="button"
            disabled={isMerging || duplicatesToMerge.length === 0}
            onClick={() => onMergeCluster(cluster)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50/95 hover:bg-emerald-100/95 disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-300/90 text-emerald-900 text-xs font-extrabold transition-colors cursor-pointer shrink-0 whitespace-nowrap shadow-2xs"
          >
            {isMerging ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-emerald-600" />
            ) : (
              <GitMerge className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
            )}
            <span>
              รวมกลุ่มนี้ ({duplicatesToMerge.length} ตัวซ้ำ ➔ {survivor.id})
            </span>
          </button>
        </div>
      </div>

      {/* Member Cards Grid/List */}
      <div className="p-3 sm:p-4 space-y-2.5">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          {cluster.items.map((ft) => {
            const isSurvivor = ft.id === survivor.id;
            const isExcluded = !isSurvivor && excludedSet.has(ft.id);
            const isRecommended = ft.id === cluster.recommendedSurvivorId;

            const hasDriveInPrimary = hasRealDriveLink(ft.driveFileUrl);
            const cleanDriveUrl = (ft.driveFileUrl || '').trim();
            const isValidDriveHttpUrl =
              hasDriveInPrimary && /^https?:\/\//i.test(cleanDriveUrl);

            // Detect when a Google Drive link was pasted into originalUrl instead of driveFileUrl
            const cleanOrigUrl = (ft.originalUrl || '').trim();
            const hasDriveInOriginalField =
              !hasDriveInPrimary &&
              Boolean(cleanOrigUrl) &&
              isGoogleDriveUrl(cleanOrigUrl);
            const isValidOrigDriveHttpUrl =
              hasDriveInOriginalField && /^https?:\/\//i.test(cleanOrigUrl);

            const hasExternalOrig = isDistinctExternalOriginalUrl(
              ft.originalUrl,
              ft.driveFileUrl
            );
            const externalPlatform = hasExternalOrig
              ? getExternalSourcePlatformLabel(ft.originalUrl)
              : null;
            const { punchlineNote } = extractDefaultRankFields(ft);
            const realTags = Array.from(
              new Set((ft.tags || []).filter((t) => !isStagingTagId(t)))
            );

            const canPreview =
              isValidDriveHttpUrl ||
              isValidOrigDriveHttpUrl ||
              hasExternalOrig;

            return (
              <div
                key={ft.id}
                onClick={() => onSelectSurvivor(cluster.clusterId, ft.id)}
                className={`rounded-xl border p-3 transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSurvivor
                    ? 'bg-emerald-50/75 border-emerald-300/90 ring-2 ring-emerald-200/70'
                    : isExcluded
                    ? 'bg-slate-50/70 border-slate-200/80 opacity-75'
                    : 'bg-rose-50/60 border-rose-200/85 hover:border-rose-300'
                }`}
              >
                {/* Top Row: Survivor Selector + ID + Badges */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold border shadow-2xs ${
                        isSurvivor
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white border-emerald-500'
                          : isExcluded
                          ? 'bg-white/90 text-slate-600 border-slate-200'
                          : 'bg-white/95 text-rose-700 border-rose-200/90'
                      }`}
                    >
                      {isSurvivor ? (
                        <>
                          <Crown className="w-3 h-3 shrink-0" />
                          <span>ตัวหลัก (เก็บไว้)</span>
                        </>
                      ) : isExcluded ? (
                        <span>ไม่รวมตัวนี้</span>
                      ) : (
                        <>
                          <Trash2 className="w-3 h-3 shrink-0" />
                          <span>ตัวซ้ำ (จะถูกลบ)</span>
                        </>
                      )}
                    </span>

                    <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-slate-800 tabular-nums">
                      <Film className="w-3 h-3 text-indigo-400" />
                      {ft.id}
                    </span>

                    {isRecommended && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-sky-50/95 border border-sky-200/90 text-sky-800 text-[10px] font-bold">
                        <Sparkles className="w-2.5 h-2.5 text-sky-600" />
                        <span>แนะนำ</span>
                      </span>
                    )}
                  </div>

                  {!isSurvivor && (
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer shrink-0 select-none"
                    >
                      <input
                        type="checkbox"
                        checked={!isExcluded}
                        onChange={() =>
                          onToggleExcludeDuplicate(cluster.clusterId, ft.id)
                        }
                        className="w-3.5 h-3.5 rounded accent-rose-600 cursor-pointer"
                      />
                      <span>ยุบรวม</span>
                    </label>
                  )}
                </div>

                {/* Title & Catchphrase */}
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2">
                    {ft.title}
                  </div>
                  {punchlineNote && (
                    <div className="text-[11px] font-medium text-emerald-800 truncate">
                      คำสร้อย: &ldquo;{punchlineNote}&rdquo;
                    </div>
                  )}
                </div>

                {/* Metadata: Links + Preview + EP Usage + Date */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {isValidDriveHttpUrl ? (
                    <a
                      href={cleanDriveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold bg-white/95 border-emerald-200/90 text-emerald-800 hover:bg-emerald-50 hover:border-emerald-300 transition-colors shadow-2xs"
                      title={`เปิดไฟล์ Google Drive: ${cleanDriveUrl}`}
                    >
                      <GoogleDriveIcon className="w-2.5 h-2.5 shrink-0" />
                      <span>เปิดไฟล์ Drive</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                    </a>
                  ) : isValidOrigDriveHttpUrl ? (
                    <a
                      href={cleanOrigUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-semibold bg-amber-50/95 border-amber-300/90 text-amber-900 hover:bg-amber-100/90 transition-colors shadow-2xs"
                      title={`ลิงก์ Google Drive ถูกวางไว้ในช่องลิงก์ต้นฉบับ: ${cleanOrigUrl}`}
                    >
                      <GoogleDriveIcon className="w-2.5 h-2.5 shrink-0" />
                      <span>ลิงก์ Drive (วางในช่องต้นฉบับ)</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-75" />
                    </a>
                  ) : hasDriveInOriginalField ? (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-semibold bg-amber-50/90 border-amber-200/90 text-amber-800"
                      title={`พบรหัสไฟล์ Drive ในช่องลิงก์ต้นฉบับ: ${cleanOrigUrl}`}
                    >
                      <GoogleDriveIcon className="w-2.5 h-2.5 shrink-0" />
                      <span>ลิงก์ Drive (วางในช่องต้นฉบับ)</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border font-semibold ${
                        hasDriveInPrimary
                          ? 'bg-white/95 border-emerald-200/90 text-emerald-800'
                          : 'bg-white/85 border-amber-200/85 text-amber-700'
                      }`}
                    >
                      <GoogleDriveIcon className="w-2.5 h-2.5 shrink-0" />
                      <span>
                        {hasDriveInPrimary ? 'มีลิงก์ Drive' : 'ไม่มี Drive'}
                      </span>
                    </span>
                  )}

                  {onPreviewFootage && canPreview && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onPreviewFootage(ft.id);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50/90 hover:bg-indigo-100/90 border border-indigo-200/85 text-indigo-800 font-bold transition-colors cursor-pointer shadow-2xs"
                      title="เล่นพรีวิววิดีโอเพื่อเปรียบเทียบคลิปนี้"
                    >
                      <Play className="w-2.5 h-2.5 fill-current shrink-0" />
                      <span>พรีวิว</span>
                    </button>
                  )}

                  {hasExternalOrig && (
                    <a
                      href={ft.originalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/95 border border-sky-200/90 text-sky-800 hover:bg-sky-50 font-semibold max-w-[190px] shadow-2xs"
                      title={`เปิดลิงก์ต้นฉบับ${externalPlatform ? ` (${externalPlatform})` : ''}: ${ft.originalUrl}`}
                    >
                      <Link2 className="w-2.5 h-2.5 shrink-0 text-sky-600" />
                      <span className="truncate">
                        {externalPlatform
                          ? `ต้นฉบับ · ${externalPlatform}`
                          : 'ลิงก์ต้นฉบับ'}
                      </span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                    </a>
                  )}

                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/90 border border-indigo-100/90 text-slate-700 font-mono tabular-nums font-bold">
                    ใช้ใน EP: {ft.totalUsageCount}
                  </span>

                  <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                    {formatThaiDate(ft.createdAt)}
                  </span>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-1 pt-1 border-t border-indigo-100/60">
                  {realTags.length > 0 ? (
                    realTags.map((tid) => <TagPill key={tid} tag={tagMap[tid]} />)
                  ) : (
                    <span className="text-[11px] text-amber-700 font-medium">
                      ยังไม่มีหมวดหมู่
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Merged Result Preview Strip */}
        {duplicatesToMerge.length > 0 && (
          <div className="rounded-xl bg-emerald-50/75 border border-emerald-200/85 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-emerald-950 min-w-0">
              <span className="inline-flex items-center gap-1 font-extrabold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>ผลลัพธ์ตัวหลัก ({survivor.id}):</span>
              </span>

              <span className="font-semibold">
                แท็กรวม{' '}
                <span className="font-mono tabular-nums">
                  {
                    preview.mergedTags.filter((tid) => !isStagingTagId(tid))
                      .length
                  }
                </span>{' '}
                แท็ก
              </span>

              <span>·</span>
              <span className="font-semibold">
                {hasRealDriveLink(preview.mergedDriveFileUrl)
                  ? 'มีลิงก์ Drive ครบ'
                  : 'ยังไม่มี Drive'}
              </span>

              {preview.mergedPunchlineNote && (
                <>
                  <span>·</span>
                  <span className="truncate max-w-[220px]">
                    คำสร้อย: &ldquo;{preview.mergedPunchlineNote}&rdquo;
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold">
              {preview.affectedEpisodeCount > 0 ? (
                <span className="px-2 py-0.5 rounded-lg bg-white/95 border border-emerald-200/90 text-emerald-800 font-mono tabular-nums">
                  ย้ายอ้างอิง EP {preview.affectedEpisodeCount} ตอน ➔{' '}
                  {survivor.id}
                </span>
              ) : (
                <span className="text-emerald-700">ไม่มีประวัติ EP ที่ต้องย้าย</span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
