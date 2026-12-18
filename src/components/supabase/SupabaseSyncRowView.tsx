import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  FileText,
  Code,
  Package,
  ChevronDown,
  Link2,
} from 'lucide-react';
import {
  SupabaseConnectionConfig,
  SupabaseSyncRowState,
  SUPABASE_CONTENT_STATUSES,
  SUPABASE_TARGET_PLATFORMS,
} from '../../types/supabaseSync.types';
import { CategoryTag } from '../../types/tag.types';
import { EpisodeCompletenessResult } from '../../utils/episodeValidator';
import { resolveEpisodeDisplayCategory } from '../../utils/supabasePayloadMapper';
import { formatThaiSyncTimestamp } from './supabaseRowMatcher';

const PLATFORM_SHORT_CODES: Record<string, string> = {
  YOUTUBE: 'YT',
  FACEBOOK: 'FB',
  TIKTOK: 'TT',
  INSTAGRAM: 'IG',
};

interface SupabaseSyncRowViewProps {
  row: SupabaseSyncRowState;
  config: SupabaseConnectionConfig;
  tagMap?: Record<string, CategoryTag>;
  seriesName?: string;
  completeness?: EpisodeCompletenessResult;
  onToggleSelect: (episodeId: string) => void;
  onUpdateRow: (
    episodeId: string,
    updates: Partial<SupabaseSyncRowState>
  ) => void;
  onOpenRowEdit: (
    row: SupabaseSyncRowState,
    displayCategory: string | null
  ) => void;
  onPreviewPayload: (row: SupabaseSyncRowState) => void;
  onMarkAsSent?: (episodeId: string) => void;
  onUnmarkSent?: (episodeId: string) => void;
}

const SupabaseSyncRowViewComponent: React.FC<SupabaseSyncRowViewProps> = ({
  row,
  config,
  tagMap,
  seriesName,
  completeness,
  onToggleSelect,
  onUpdateRow,
  onOpenRowEdit,
  onPreviewPayload,
  onMarkAsSent,
  onUnmarkSent,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const ep = row.episode;
  const isSent = row.matchStatus === 'SENT';
  const isDuplicate = row.matchStatus === 'DUPLICATE';
  const canUpsert = isSent || isDuplicate;

  const filledClipCount = Array.isArray(ep.rankings)
    ? ep.rankings.filter((slot) => Boolean(slot.footageId)).length
    : 0;
  const displayCategory = resolveEpisodeDisplayCategory(ep, tagMap);
  const subtitleLabel = displayCategory || seriesName || '';

  const activePlatforms =
    row.targetPlatforms && row.targetPlatforms.length > 0
      ? row.targetPlatforms
      : config.defaultTargetPlatforms || [
          'YOUTUBE',
          'FACEBOOK',
          'TIKTOK',
          'INSTAGRAM',
        ];

  const compactPlatformLabel = activePlatforms
    .map((id) => PLATFORM_SHORT_CODES[id] || id)
    .join('/');

  const currentChannelName =
    config.channels.find((ch) => ch.id === row.channelId)?.name ||
    config.channels[0]?.name ||
    'ช่องหลัก';

  const hasRowCustomizations =
    Boolean(row.description?.trim()) || row.includePillar || row.includeCategory;

  const sentTimeText = ep.supabaseSyncInfo?.syncedAt
    ? formatThaiSyncTimestamp(ep.supabaseSyncInfo.syncedAt)
    : row.existingCreatedAt
    ? formatThaiSyncTimestamp(row.existingCreatedAt)
    : '';

  const isManuallyMarked = Boolean(ep.supabaseSyncInfo?.isManuallyMarked);

  const statusTooltip = isSent
    ? `ส่งแล้ว${isManuallyMarked ? ' (มาร์กเอง)' : ''}${
        row.existingRecordId ? ` · ${row.existingRecordId}` : ''
      }${sentTimeText ? ` · ${sentTimeText}` : ''}`
    : isDuplicate
    ? `ซ้ำใน Kontent OS${
        row.existingRecordId ? ` · ${row.existingRecordId}` : ''
      }`
    : 'คลิปใหม่ ยังไม่มีใน Kontent OS';

  const handleTogglePlatform = (platformId: string) => {
    const isSelected = activePlatforms.includes(platformId);
    const updated = isSelected
      ? activePlatforms.filter((p) => p !== platformId)
      : [...activePlatforms, platformId];
    onUpdateRow(ep.id, {
      targetPlatforms: updated.length > 0 ? updated : [platformId],
    });
  };

  return (
    <>
      <tr
        onClick={() => setIsExpanded((prev) => !prev)}
        className={`border-b border-slate-100 transition-colors cursor-pointer ${
          row.isSelected
            ? 'bg-indigo-50/55 hover:bg-indigo-50/85'
            : isExpanded
            ? 'bg-sky-50/40'
            : 'bg-white hover:bg-slate-50/75'
        }`}
      >
        {/* 1. Checkbox */}
        <td
          className="px-3 py-2.5 text-center align-middle w-10"
          onClick={(e) => e.stopPropagation()}
        >
          <input
            type="checkbox"
            checked={row.isSelected}
            onChange={() => onToggleSelect(ep.id)}
            aria-label={`เลือก ${ep.title}`}
            className="w-4 h-4 rounded accent-indigo-600 border-indigo-200 focus:ring-indigo-300 cursor-pointer"
          />
        </td>

        {/* 2. Episode Title, Semantic Icon Status & Clean Metadata */}
        <td className="px-3 py-2.5 align-middle min-w-[240px]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              title={statusTooltip}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                isSent
                  ? 'bg-sky-50 text-sky-700 border-sky-200/80'
                  : isDuplicate
                  ? 'bg-amber-50 text-amber-700 border-amber-200/80'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
              }`}
            >
              {isSent ? (
                <CheckCircle2 className="w-3 h-3 shrink-0" />
              ) : isDuplicate ? (
                <AlertTriangle className="w-3 h-3 shrink-0" />
              ) : (
                <Sparkles className="w-3 h-3 shrink-0" />
              )}
              <span>
                {isSent ? 'ส่งแล้ว' : isDuplicate ? 'ซ้ำในระบบ' : 'คลิปใหม่'}
              </span>
            </span>

            <span className="font-semibold text-[13px] text-slate-800 truncate min-w-0">
              {ep.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-[11px] text-slate-500">
            {subtitleLabel && (
              <>
                <span className="text-slate-600 truncate max-w-[190px]">
                  {subtitleLabel}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
              </>
            )}

            <span
              className={`font-mono tabular-nums font-medium ${
                filledClipCount >= 5 ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {filledClipCount}/5 ฟุต
            </span>

            {completeness?.hasRealMasterDrive && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span
                  className="inline-flex items-center gap-0.5 text-emerald-600 font-medium"
                  title={completeness.detailText}
                >
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span>Drive จริง</span>
                </span>
              </>
            )}

            {hasRowCustomizations && (
              <>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-indigo-600 font-medium">
                  มีคำบรรยาย/หมวดเสริม
                </span>
              </>
            )}
          </div>
        </td>

        {/* 3. Unboxed Dot-Separated Export Summary (Click Row to Expand) */}
        <td className="px-3 py-2.5 align-middle text-right">
          <div className="inline-flex items-center justify-end gap-2 max-w-full">
            {/* Highlight ONLY non-default overrides or selected-but-skipped rows */}
            {canUpsert && row.upsertMode === 'UPDATE' && (
              <span className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/90 text-amber-700 text-[10.5px] font-semibold whitespace-nowrap shrink-0">
                อัปเดตทับ
              </span>
            )}
            {canUpsert && row.isSelected && row.upsertMode === 'SKIP' && (
              <span
                title="คลิปนี้มีในระบบแล้วและตั้งเป็นข้าม · คลิกแถวเพื่อเปลี่ยนเป็นอัปเดตทับ"
                className="px-1.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 text-[10.5px] font-semibold whitespace-nowrap shrink-0"
              >
                จะถูกข้าม
              </span>
            )}

            {row.includeAssets && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-[10.5px] font-semibold whitespace-nowrap shrink-0">
                <Package className="w-3 h-3 shrink-0" />
                <span className="font-mono tabular-nums">{filledClipCount}</span>
              </span>
            )}

            {/* Clean inline metadata separated by · */}
            <div className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-600 whitespace-nowrap">
              <span
                title={
                  row.channelId
                    ? `Channel UUID: ${row.channelId}`
                    : 'ช่องเริ่มต้น'
                }
                className="font-medium text-slate-700 max-w-[130px] truncate"
              >
                {currentChannelName}
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-500 max-w-[140px] truncate">
                {row.status}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-[11px] text-slate-500 hidden sm:inline">
                {compactPlatformLabel}
              </span>
            </div>

            <span
              className={`p-1 rounded-lg transition-colors shrink-0 ${
                isExpanded
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'text-slate-400 hover:text-indigo-600'
              }`}
              aria-hidden="true"
            >
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
            </span>
          </div>
        </td>
      </tr>

      {/* Inline Pastel Expandable Editor */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <tr className="border-b border-indigo-100/80 bg-indigo-50/25">
            <td colSpan={3} className="px-4 sm:px-6 py-3">
              <motion.div
                initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                className="flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                {/* Left: Channel, Status, Upsert Mode */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                      ช่อง
                    </span>
                    <select
                      value={row.channelId}
                      onChange={(e) =>
                        onUpdateRow(ep.id, { channelId: e.target.value })
                      }
                      className="text-xs px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
                    >
                      {config.channels.map((ch) => (
                        <option key={ch.id || 'default'} value={ch.id}>
                          {ch.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                      สถานะ
                    </span>
                    <select
                      value={row.status}
                      onChange={(e) =>
                        onUpdateRow(ep.id, { status: e.target.value })
                      }
                      className="text-xs px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
                    >
                      {SUPABASE_CONTENT_STATUSES.map((statusVal) => (
                        <option key={statusVal} value={statusVal}>
                          {statusVal}
                        </option>
                      ))}
                    </select>
                  </label>

                  {canUpsert && (
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        ซ้ำ
                      </span>
                      <select
                        value={row.upsertMode}
                        onChange={(e) =>
                          onUpdateRow(ep.id, {
                            upsertMode: e.target.value as 'SKIP' | 'UPDATE',
                          })
                        }
                        className="text-xs px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200/70 cursor-pointer"
                      >
                        <option value="SKIP">ข้าม</option>
                        <option value="UPDATE">อัปเดตทับ</option>
                      </select>
                    </label>
                  )}
                </div>

                {/* Middle: Platforms + Assets Toggle */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-1 bg-white p-1 rounded-xl border border-indigo-100">
                    {SUPABASE_TARGET_PLATFORMS.map((plat) => {
                      const isChecked = activePlatforms.includes(plat.id);
                      return (
                        <button
                          key={plat.id}
                          type="button"
                          onClick={() => handleTogglePlatform(plat.id)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            isChecked
                              ? 'bg-indigo-500 text-white'
                              : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
                          }`}
                        >
                          {isChecked && <Check className="w-3 h-3" />}
                          <span>{PLATFORM_SHORT_CODES[plat.id] || plat.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRow(ep.id, { includeAssets: !row.includeAssets })
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      row.includeAssets
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : 'bg-white border-indigo-100 text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {row.includeAssets
                        ? `แนบฟุต (${filledClipCount})`
                        : 'ไม่แนบฟุต'}
                    </span>
                  </button>
                </div>

                {/* Right: Manual Mark, Row Edit Modal, JSON Preview */}
                <div className="flex items-center gap-1.5 ml-auto">
                  {row.matchStatus !== 'SENT'
                    ? onMarkAsSent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMarkAsSent(ep.id);
                          }}
                          className="p-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
                          title="มาร์กส่งแล้ว"
                          aria-label="มาร์กส่งแล้ว"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )
                    : onUnmarkSent && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnmarkSent(ep.id);
                          }}
                          className="p-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                          title="ยกเลิกมาร์กส่งแล้ว"
                          aria-label="ยกเลิกมาร์กส่งแล้ว"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}

                  <button
                    type="button"
                    onClick={() => onOpenRowEdit(row, displayCategory || null)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
                      hasRowCustomizations
                        ? 'bg-pink-50 text-pink-700 border-pink-200'
                        : 'bg-white text-slate-600 border-indigo-100 hover:bg-indigo-50/50 hover:text-indigo-700'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>คำบรรยาย &amp; หมวด</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPreviewPayload(row)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-indigo-100 bg-white text-slate-600 hover:bg-sky-50 hover:text-sky-700 text-[11px] font-semibold cursor-pointer transition-colors"
                    title="ดูตัวอย่าง JSON"
                    aria-label="ดูตัวอย่าง JSON"
                  >
                    <Code className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </motion.div>
            </td>
          </tr>
        )}
      </AnimatePresence>
    </>
  );
};

export const SupabaseSyncRowView = React.memo(SupabaseSyncRowViewComponent);
