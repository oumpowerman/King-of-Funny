import React from 'react';
import { motion } from 'motion/react';
import { Eye, Package } from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { sortEpisodeRankingsDesc } from '../../../utils/episodeValidator';
import { PaginationBar } from '../../ui/PaginationBar';

export interface PipelinePublishedColumnProps {
  paginatedPublished: Episode[];
  totalPublishedCount: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onOpenEpisodeDetail: (episodeId: string) => void;
}

export const PipelinePublishedColumn: React.FC<PipelinePublishedColumnProps> = ({
  paginatedPublished,
  totalPublishedCount,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenEpisodeDetail,
}) => {
  return (
    <div className="studio-card border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            3. คลังคลิปหลักที่โพสต์แล้ว
          </h2>
          <p className="text-[11px] text-slate-500">
            ฟุตเทจทั้ง 5 ในคลิปจะถูกตัดรอบ Cooldown อัตโนมัติ
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold text-emerald-700">
          <Package className="w-3.5 h-3.5" />
          <span>{totalPublishedCount} EP</span>
        </span>
      </div>

      <div className="space-y-2.5">
        {paginatedPublished.map((ep) => (
          <motion.div
            key={ep.id}
            whileHover={{ y: -2, scale: 1.01 }}
            onClick={() => onOpenEpisodeDetail(ep.id)}
            className="p-3.5 bg-white border border-slate-200/90 rounded-xl hover:border-slate-400 cursor-pointer space-y-2 shadow-2xs"
          >
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="font-bold text-slate-900">{ep.id}</span>
              <span className="text-emerald-700 font-bold tabular-nums inline-flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" />
                <span>{ep.masterVideoInfo.viewsCount.toLocaleString()}</span>
              </span>
            </div>

            <div className="text-xs font-bold text-slate-900 line-clamp-1">
              {ep.title}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
              {sortEpisodeRankingsDesc(ep.rankings).map((r) => (
                <span
                  key={r.rank}
                  className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums bg-slate-100 rounded text-slate-700 truncate text-center"
                >
                  #{r.rank} {r.footageId || '—'}
                </span>
              ))}
            </div>
          </motion.div>
        ))}

        <PaginationBar
          currentPage={currentPage}
          totalItems={totalPublishedCount}
          pageSize={pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          pageSizeOptions={[4, 5, 10]}
          itemLabel="EP"
          compact
        />
      </div>
    </div>
  );
};
