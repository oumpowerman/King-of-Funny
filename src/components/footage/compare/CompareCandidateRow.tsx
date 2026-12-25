import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Cloud,
  ExternalLink,
  Eye,
  Film,
  HardDrive,
  Info,
} from 'lucide-react';
import {
  getSimilarityReasonLabel,
  SimilarFootageCandidate,
} from '../../../utils/footageSimilarityIndex';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { extractDefaultRankFields } from '../../../utils/episodeScriptGenerator';

interface CompareCandidateRowProps {
  candidate: SimilarFootageCandidate;
  tagNameById: Map<string, string>;
  onViewFootage?: (footageId: string) => void;
}

export function renderHighlightedTitle(title: string, fragments: string[]): React.ReactNode {
  if (!fragments.length || !title) return title;
  const escaped = fragments
    .filter((f) => f.length >= 2)
    .sort((a, b) => b.length - a.length)
    .map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return title;

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = title.split(regex);
  if (parts.length <= 1) return title;

  return parts.map((part, idx) => {
    const isMatch = escaped.some((frag) =>
      new RegExp(`^${frag}$`, 'i').test(part)
    );
    return isMatch ? (
      <mark
        key={idx}
        className="bg-amber-200/80 wood:bg-[#F5D693]/70 text-slate-950 rounded px-0.5 font-semibold"
      >
        {part}
      </mark>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    );
  });
}

export function getLevelPresentation(level: SimilarFootageCandidate['level']) {
  switch (level) {
    case 'EXACT_MEDIA':
      return {
        Icon: AlertOctagon,
        badgeClass:
          'text-rose-700 bg-rose-50 border-rose-200/90 wood:bg-[#FCE8E6] wood:border-[#E5B4AE] wood:text-[#9F1239]',
        label: 'ซ้ำแน่นอน',
      };
    case 'HIGH_SIMILARITY':
      return {
        Icon: AlertTriangle,
        badgeClass:
          'text-amber-800 bg-amber-50 border-amber-200/90 wood:bg-[#FEF3DC] wood:border-[#E5C98B] wood:text-[#8A530B]',
        label: 'คล้ายมาก',
      };
    case 'MODERATE_SIMILARITY':
      return {
        Icon: Info,
        badgeClass:
          'text-sky-800 bg-sky-50 border-sky-200/90 wood:bg-[#EAF3FA] wood:border-[#B9D4EA] wood:text-[#1D4E75]',
        label: 'ใกล้เคียง',
      };
  }
}

export const CompareCandidateRow: React.FC<CompareCandidateRowProps> = ({
  candidate,
  tagNameById,
  onViewFootage,
}) => {
  const { footage, score, level, reasons, matchedFragments, source } = candidate;
  const { Icon, badgeClass, label } = getLevelPresentation(level);
  const externalUrl = footage.driveFileUrl || footage.originalUrl || '';
  const hasDrive = hasRealDriveLink(footage.driveFileUrl);
  const { punchlineNote } = extractDefaultRankFields(footage);

  const realTagNames = (footage.tags || [])
    .map((tid) => tagNameById.get(tid))
    .filter((name): name is string => Boolean(name))
    .slice(0, 3);

  const reasonSummary = reasons
    .slice(0, 2)
    .map((r) => getSimilarityReasonLabel(r))
    .join(' · ');

  const usageLabel =
    footage.totalUsageCount > 0
      ? `ใช้แล้ว ${footage.totalUsageCount} EP`
      : 'ยังไม่เคยใช้';

  return (
    <>
      {/* Desktop Table Row */}
      <tr className="hidden md:table-row hover:bg-sky-50/45 wood:hover:bg-[#F7F1E7]/70 transition-colors align-top">
        {/* 1. Thumbnail + Title + Code */}
        <td className="py-2.5 px-3 min-w-0 max-w-[360px]">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-14 h-10 rounded-lg bg-slate-100 wood:bg-[#EFE6D8] border border-slate-200/80 wood:border-[#DFD2C0] overflow-hidden shrink-0 flex items-center justify-center">
              {footage.thumbnailUrl ? (
                <img
                  src={footage.thumbnailUrl}
                  alt={footage.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <Film className="w-4 h-4 text-slate-400" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono tabular-nums text-[11px] font-bold text-indigo-700 wood:text-[#2F5D3A] shrink-0">
                  {footage.id}
                </span>
                {footage.durationSec ? (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                      {footage.durationSec}s
                    </span>
                  </>
                ) : null}
                {source === 'CLOUD_RPC' && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-medium text-indigo-600 shrink-0"
                    title="พบจากการค้นฐานข้อมูลกลาง Supabase"
                  >
                    <Cloud className="w-3 h-3" />
                  </span>
                )}
              </div>

              <p className="text-xs font-bold text-slate-900 wood:text-[#2C221A] leading-snug line-clamp-2 mt-0.5">
                {renderHighlightedTitle(footage.title, matchedFragments)}
              </p>

              {punchlineNote.trim() && (
                <p className="text-[11px] text-slate-500 wood:text-[#6B5B4D] truncate mt-0.5">
                  คำสร้อย: {punchlineNote.trim()}
                </p>
              )}
            </div>
          </div>
        </td>

        {/* 2. Similarity Score & Reasons */}
        <td className="py-2.5 px-3 w-48">
          <div
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold whitespace-nowrap ${badgeClass}`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
            <span className="font-mono tabular-nums">{score}%</span>
          </div>
          {reasonSummary && (
            <p className="text-[11px] text-slate-600 wood:text-[#6B5B4D] mt-1 leading-snug">
              {reasonSummary}
            </p>
          )}
        </td>

        {/* 3. Library Metadata (Categories, Drive, Usage, Creator) */}
        <td className="py-2.5 px-3 min-w-[200px]">
          <div className="text-[11px] text-slate-700 wood:text-[#4A3B2F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                hasDrive ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              <HardDrive className="w-3 h-3 shrink-0" />
              <span>{hasDrive ? 'มี Drive' : 'รอ Drive'}</span>
            </span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="font-mono tabular-nums font-medium text-slate-700">
              {usageLabel}
            </span>
          </div>

          <div className="text-[11px] text-slate-500 wood:text-[#6B5B4D] truncate mt-1">
            {realTagNames.length > 0 ? realTagNames.join(' · ') : 'พื้นที่พักรอจัดหมวด'}
          </div>

          {(footage.createdByName || footage.createdAt) && (
            <div className="text-[11px] text-slate-400 font-mono tabular-nums truncate mt-0.5">
              {[footage.createdByName, footage.createdAt].filter(Boolean).join(' · ')}
            </div>
          )}
        </td>

        {/* 4. Actions */}
        <td className="py-2.5 px-3 w-24 text-right whitespace-nowrap">
          <div className="inline-flex items-center justify-end gap-1">
            {onViewFootage && (
              <button
                type="button"
                onClick={() => onViewFootage(footage.id)}
                aria-label={`เปิดดูรายละเอียด ${footage.id}`}
                title={`เปิดดูรายละเอียดและประวัติ ${footage.id}`}
                className="w-8 h-8 rounded-lg bg-white hover:bg-indigo-50 wood:bg-[#FFFDF9] wood:hover:bg-[#F3EADF] border border-slate-200/90 wood:border-[#DFD2C0] text-slate-700 hover:text-indigo-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
            )}
            {externalUrl && (
              <a
                href={externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`เปิดลิงก์วิดีโอ ${footage.id}`}
                title="เปิดลิงก์วิดีโอเทียบในแท็บใหม่"
                className="w-8 h-8 rounded-lg bg-white hover:bg-sky-50 wood:bg-[#FFFDF9] wood:hover:bg-[#F3EADF] border border-slate-200/90 wood:border-[#DFD2C0] text-slate-600 hover:text-sky-700 flex items-center justify-center transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </td>
      </tr>

      {/* Mobile Stacked Card */}
      <tr className="md:hidden">
        <td colSpan={4} className="p-2.5">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                <div className="w-12 h-9 rounded-lg bg-slate-100 border border-slate-200/80 overflow-hidden shrink-0 flex items-center justify-center">
                  {footage.thumbnailUrl ? (
                    <img
                      src={footage.thumbnailUrl}
                      alt={footage.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <Film className="w-4 h-4 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-mono tabular-nums font-bold text-indigo-700">
                      {footage.id}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border text-[10px] font-bold ${badgeClass}`}
                    >
                      <Icon className="w-3 h-3" />
                      <span className="font-mono tabular-nums">{score}%</span>
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 leading-snug line-clamp-2 mt-0.5">
                    {renderHighlightedTitle(footage.title, matchedFragments)}
                  </p>
                </div>
              </div>
            </div>

            <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>{reasonSummary || label}</span>
              <span className="text-slate-300">·</span>
              <span>{hasDrive ? 'มี Drive' : 'รอ Drive'}</span>
              <span className="text-slate-300">·</span>
              <span className="font-mono tabular-nums">{usageLabel}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400 truncate">
                {realTagNames.length > 0 ? realTagNames.join(' · ') : 'พื้นที่พักรอจัดหมวด'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                {onViewFootage && (
                  <button
                    type="button"
                    onClick={() => onViewFootage(footage.id)}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>ดูรายละเอียด</span>
                  </button>
                )}
                {externalUrl && (
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`เปิดลิงก์วิดีโอ ${footage.id}`}
                    className="min-h-[36px] min-w-[36px] rounded-lg bg-white border border-slate-200 text-slate-600 inline-flex items-center justify-center"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </td>
      </tr>
    </>
  );
};
