import React from 'react';
import {
  Activity,
  ArrowUpRight,
  Award,
  Clock,
  Film,
  Medal,
  Moon,
  Sun,
  Trophy,
} from 'lucide-react';
import { useCMS } from '../../../context/CMSContext';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { TraceabilityEpisodeHistoryTabProps } from './traceability.types';

export const TraceabilityEpisodeHistoryTab: React.FC<
  TraceabilityEpisodeHistoryTabProps
> = ({ footage, onSelectEpisode }) => {
  const { settings } = useCMS();

  if (footage.usageHistory.length === 0) {
    return (
      <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6 ios-glass-card border border-indigo-100/90 rounded-2xl">
        <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-2.5">
          <Film className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-bold text-slate-900">
          ยังไม่เคยใช้ในคลิปหลัก
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          พร้อมดึงไปจัดอันดับได้ทันที
        </p>
      </div>
    );
  }

  const isVelocityHigh =
    footage.usageLast90Days >= settings.maxUsagePer90Days;

  const renderRankBadge = (rank: number) => {
    switch (rank) {
      case 1:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-mono tabular-nums font-bold text-xs shrink-0">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            <span>อันดับ 1</span>
          </span>
        );
      case 2:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 font-mono tabular-nums font-bold text-xs shrink-0">
            <Medal className="w-3.5 h-3.5 text-sky-500" />
            <span>อันดับ 2</span>
          </span>
        );
      case 3:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-pink-50 border border-pink-200 text-pink-900 font-mono tabular-nums font-bold text-xs shrink-0">
            <Medal className="w-3.5 h-3.5 text-pink-500" />
            <span>อันดับ 3</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-900 font-mono tabular-nums font-bold text-xs shrink-0">
            <Award className="w-3.5 h-3.5 text-indigo-500" />
            <span>อันดับ {rank}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-800 tabular-nums">
            ใช้แล้ว {footage.usageHistory.length} ครั้ง
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          <span
            className={`inline-flex items-center gap-1 font-mono tabular-nums font-bold text-[11px] ${
              isVelocityHigh ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            <Activity className="w-3 h-3" />
            <span>
              90 วัน: {footage.usageLast90Days}/{settings.maxUsagePer90Days}
            </span>
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-500">
          ล่าสุด {formatThaiDate(footage.lastUsedDate)}
        </span>
      </div>

      {/* Mobile Compact Cards (< sm) */}
      <div className="sm:hidden space-y-2">
        {footage.usageHistory.map((rec) => (
          <div
            key={`mob-${rec.episodeId}-${rec.rank}`}
            onClick={() => onSelectEpisode(rec.episodeId)}
            className="ios-glass-card border border-indigo-100/90 hover:border-indigo-300 rounded-2xl p-3 space-y-2 cursor-pointer transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 font-mono font-bold text-xs text-white">
                  {rec.episodeId}
                </span>
                {renderRankBadge(rec.rank)}
              </div>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-indigo-600">
                <span>ดู EP</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>
            </div>

            <div className="text-xs font-bold text-slate-900 line-clamp-1">
              {rec.episodeTitle}
            </div>

            <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] text-slate-500">
              <span>{formatThaiDate(rec.publishDate)}</span>
              <span>({rec.daysAgo}d)</span>
              {rec.publishSlot === 'MORNING_0600' ? (
                <span className="inline-flex items-center gap-1 text-amber-700 text-[10px] font-bold">
                  <Sun className="w-3 h-3 text-amber-500" />
                  <span>06:00</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-indigo-700 text-[10px] font-bold">
                  <Moon className="w-3 h-3 text-indigo-500" />
                  <span>18:00</span>
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Table (≥ sm) */}
      <div className="hidden sm:block ios-glass-card border border-indigo-100/90 rounded-2xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-indigo-100 bg-gradient-to-r from-sky-50/75 via-indigo-50/50 to-pink-50/60 text-xs font-bold text-indigo-900/80">
              <th className="py-2.5 px-4 w-28">รหัส EP</th>
              <th className="py-2.5 px-4">ชื่อคลิปหลัก</th>
              <th className="py-2.5 px-4 text-center w-32">อันดับ</th>
              <th className="py-2.5 px-4 w-52">วันที่โพสต์</th>
              <th className="py-2.5 px-4 text-right w-28">เปิดดู</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-indigo-100/70 text-xs">
            {footage.usageHistory.map((rec) => (
              <tr
                key={`${rec.episodeId}-${rec.rank}`}
                onClick={() => onSelectEpisode(rec.episodeId)}
                className="hover:bg-sky-50/45 transition-colors cursor-pointer group"
              >
                <td className="py-3 px-4 font-mono font-bold text-indigo-700 whitespace-nowrap">
                  {rec.episodeId}
                </td>
                <td className="py-3 px-4 font-semibold text-slate-900">
                  {rec.episodeTitle}
                </td>
                <td className="py-3 px-4 text-center">
                  {renderRankBadge(rec.rank)}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="flex items-center gap-2 font-mono tabular-nums text-slate-600">
                    <span>{formatThaiDate(rec.publishDate)}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{rec.daysAgo}d</span>
                    </span>
                    {rec.publishSlot === 'MORNING_0600' ? (
                      <span className="inline-flex items-center gap-1 text-amber-700 text-[10px] font-bold">
                        <Sun className="w-3 h-3 text-amber-500" />
                        <span>06:00</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-indigo-700 text-[10px] font-bold">
                        <Moon className="w-3 h-3 text-indigo-500" />
                        <span>18:00</span>
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="inline-flex items-center gap-1 text-indigo-600 group-hover:text-indigo-800 font-bold">
                    <span>ดู EP</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
