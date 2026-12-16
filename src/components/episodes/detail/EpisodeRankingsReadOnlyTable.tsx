import React from 'react';
import { ExternalLink, Lock, Play, RefreshCw } from 'lucide-react';
import { VideoThumbnailPreview } from '../../footage/VideoThumbnailPreview';
import { StatusBadge } from '../../ui/StatusBadge';
import { resolveSlotScriptValues } from '../../../utils/episodeScriptGenerator';
import type { EpisodeRankingSlot } from '../../../types/episode.types';
import type { ComputedFootage } from '../../../types/footage.types';

export interface RankingFootageItem {
  slot: EpisodeRankingSlot;
  footage: ComputedFootage | null;
}

interface EpisodeRankingsReadOnlyTableProps {
  rankingFootages: RankingFootageItem[];
  cooldownDays: number;
  onPreviewFootage: (footageId: string) => void;
  onInspectFootage: (footageId: string) => void;
}

export const EpisodeRankingsReadOnlyTable: React.FC<
  EpisodeRankingsReadOnlyTableProps
> = ({
  rankingFootages,
  cooldownDays,
  onPreviewFootage,
  onInspectFootage,
}) => {
  return (
    <div className="border border-indigo-100/90 rounded-2xl overflow-hidden bg-white/95 shadow-2xs">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="bg-gradient-to-r from-sky-50/75 via-indigo-50/55 to-pink-50/60 border-b border-indigo-100/80 text-[11px] font-bold text-slate-600">
              <th className="py-2.5 px-3 w-16 text-center whitespace-nowrap">
                อันดับ
              </th>
              <th className="py-2.5 px-3 w-28 text-center whitespace-nowrap">
                พรีวิว
              </th>
              <th className="py-2.5 px-3 w-32 whitespace-nowrap">รหัสฟุต</th>
              <th className="py-2.5 px-3 min-w-[300px]">
                ชื่อฟุต · คำสร้อย · บทพากย์
              </th>
              <th className="py-2.5 px-3 w-40 whitespace-nowrap">บันทึก</th>
              <th className="py-2.5 px-3 w-36 text-center whitespace-nowrap">
                สถานะ
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-indigo-100/60 text-xs">
            {rankingFootages.map(({ slot, footage }) => {
              const resolvedSlot = resolveSlotScriptValues(slot, footage);
              const fileHref = footage?.driveFileUrl || footage?.originalUrl;

              return (
                <tr
                  key={slot.rank}
                  onClick={() => {
                    if (footage) onInspectFootage(footage.id);
                  }}
                  className={
                    footage
                      ? 'hover:bg-indigo-50/45 cursor-pointer transition-colors align-top'
                      : 'bg-slate-50/50 align-top'
                  }
                >
                  <td className="py-3 px-3 text-center whitespace-nowrap align-top">
                    <span className="inline-flex items-center justify-center w-8 h-7 rounded-lg bg-gradient-to-br from-sky-50 to-indigo-100/80 text-indigo-700 border border-indigo-200/80 text-xs font-mono font-extrabold tabular-nums">
                      #{slot.rank}
                    </span>
                  </td>

                  <td className="py-3 px-3 text-center whitespace-nowrap align-top">
                    {footage ? (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          onPreviewFootage(footage.id);
                        }}
                        className="group/thumb cursor-pointer relative rounded-xl overflow-hidden border border-indigo-100/90 hover:border-indigo-300 transition-colors inline-block"
                        title="เปิดดูวิดีโอ"
                      >
                        <VideoThumbnailPreview footage={footage} size="sm" />
                        <div className="absolute inset-0 bg-slate-900/15 group-hover/thumb:bg-slate-900/0 transition-colors flex items-center justify-center pointer-events-none">
                          <Play className="w-3.5 h-3.5 text-white drop-shadow-xs opacity-80 group-hover/thumb:opacity-100" />
                        </div>
                      </div>
                    ) : (
                      <div className="w-20 h-12 bg-slate-50 rounded-xl border border-dashed border-slate-200 flex items-center justify-center text-[10px] text-slate-400 font-mono mx-auto">
                        {slot.footageId ? 'ไม่พบ' : 'ว่าง'}
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 font-mono font-bold text-indigo-700 whitespace-nowrap align-top tabular-nums">
                    <div className="inline-flex items-center gap-1">
                      <span>{slot.footageId || '—'}</span>
                      {footage && fileHref && (
                        <a
                          href={fileHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`เปิดไฟล์ ${footage.id}`}
                          title={
                            footage.driveFileUrl
                              ? 'เปิดไฟล์ใน Google Drive'
                              : 'เปิดลิงก์ต้นฉบับ'
                          }
                          className="inline-flex items-center justify-center p-1 rounded-lg text-indigo-600 hover:bg-indigo-100/70 transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`font-bold text-[13px] leading-snug ${
                          slot.footageId
                            ? 'text-slate-900'
                            : 'text-slate-400 font-medium'
                        }`}
                      >
                        {footage
                          ? footage.title
                          : slot.footageId
                          ? 'ไม่พบข้อมูลฟุตเทจ'
                          : 'ยังไม่ได้เลือกฟุตเทจ'}
                      </span>

                      {slot.footageId &&
                        (resolvedSlot.isCustomOverride ? (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700"
                            title="กำหนดเฉพาะ EP นี้"
                          >
                            <Lock className="w-2.5 h-2.5" />
                            <span>เฉพาะ EP</span>
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700"
                            title="ซิงก์คำสร้อยแบบ Realtime จากฟุตเทจหลัก"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Realtime</span>
                          </span>
                        ))}
                    </div>

                    {(resolvedSlot.rankTitle || resolvedSlot.punchlineNote) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-slate-600">
                        {resolvedSlot.rankTitle && (
                          <span>
                            <span className="text-slate-400">อันดับ:</span>{' '}
                            <strong className="text-indigo-700 font-semibold">
                              {resolvedSlot.rankTitle}
                            </strong>
                          </span>
                        )}
                        {resolvedSlot.rankTitle && resolvedSlot.punchlineNote && (
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                        )}
                        {resolvedSlot.punchlineNote && (
                          <span>
                            <span className="text-slate-400">คำสร้อย:</span>{' '}
                            <strong className="text-pink-700 font-semibold">
                              &ldquo;{resolvedSlot.punchlineNote}&rdquo;
                            </strong>
                          </span>
                        )}
                      </div>
                    )}

                    {slot.mascotScript && (
                      <p className="mt-1.5 text-[11px] text-slate-600 bg-sky-50/60 border border-sky-100/90 px-2.5 py-1.5 rounded-xl leading-relaxed">
                        &ldquo;{slot.mascotScript}&rdquo;
                      </p>
                    )}
                  </td>

                  <td className="py-3 px-3 text-[11px] text-slate-500 align-top leading-relaxed">
                    {slot.snapshotNote || '—'}
                  </td>

                  <td className="py-3 px-3 text-center align-middle">
                    {footage && (
                      <div className="inline-block">
                        <StatusBadge
                          status={footage.cooldownStatus}
                          daysSinceLastUse={footage.daysSinceLastUsed}
                          cooldownDays={cooldownDays}
                          usageLast90Days={footage.usageLast90Days}
                          compact
                        />
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
