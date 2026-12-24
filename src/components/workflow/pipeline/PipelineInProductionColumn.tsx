import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Film,
  Moon,
  Sun,
  Trophy,
} from 'lucide-react';
import { Episode, EpisodeWorkflowStage } from '../../../types/episode.types';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { sortEpisodeRankingsDesc } from '../../../utils/episodeValidator';
import { PaginationBar } from '../../ui/PaginationBar';
import { NEXT_STAGE_MAP, STAGE_BADGE_LABELS } from './pipeline.types';

export interface PipelineInProductionColumnProps {
  paginatedInProduction: Episode[];
  totalInProductionCount: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onCreateNewEpisode: () => void;
  onOpenEpisodeDetail: (episodeId: string) => void;
  onAdvanceStage: (episodeId: string, nextStage: EpisodeWorkflowStage) => void;
}

export const PipelineInProductionColumn: React.FC<
  PipelineInProductionColumnProps
> = ({
  paginatedInProduction,
  totalInProductionCount,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onCreateNewEpisode,
  onOpenEpisodeDetail,
  onAdvanceStage,
}) => {
  return (
    <div className="studio-card border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            2. กำลังผสม 5 ฟุต & ตัดต่อ
          </h2>
          <p className="text-[11px] text-slate-500">
            โปรเจกต์ที่เลือกฟุตครบ 5 อันดับแล้วและกำลังพากย์/ตัดต่อ
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-bold text-amber-700">
          <Film className="w-3.5 h-3.5" />
          <span>{totalInProductionCount} คิว</span>
        </span>
      </div>

      {totalInProductionCount === 0 ? (
        <div className="bg-white border border-slate-200/80 rounded-xl p-6 text-center space-y-3">
          <p className="text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>ทุกคิวตัดต่อเสร็จและโพสต์แล้ว</span>
          </p>
          <p className="text-[11px] text-slate-500">
            สามารถกดปุ่ม &ldquo;จัด 5 อันดับหมวดนี้&rdquo; จากคอลัมน์ซ้ายมือเพื่อส่งวัตถุดิบเข้าสายพานตัดต่อได้ทันที
          </p>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={onCreateNewEpisode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 rounded-xl hover:bg-slate-800 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>+ จัดชุด 5 อันดับใหม่</span>
          </motion.button>
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedInProduction.map((ep) => {
            const nextStage = NEXT_STAGE_MAP[ep.workflowStage];
            return (
              <motion.div
                key={ep.id}
                layout
                whileHover={{ y: -2 }}
                className="p-4 bg-white border border-amber-200 rounded-xl space-y-2.5 shadow-xs"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono font-bold text-slate-900">{ep.id}</span>
                  <span className="font-mono text-amber-800 font-bold">
                    {STAGE_BADGE_LABELS[ep.workflowStage]}
                  </span>
                </div>

                <div
                  onClick={() => onOpenEpisodeDetail(ep.id)}
                  className="text-sm font-bold text-slate-900 hover:underline cursor-pointer"
                >
                  {ep.title}
                </div>

                <div className="text-xs font-mono text-slate-500 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{formatThaiDate(ep.publishDate)}</span>
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    {ep.publishSlot === 'MORNING_0600' ? (
                      <>
                        <Sun className="w-3 h-3 text-amber-500" />
                        <span>06:00</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3 h-3 text-indigo-500" />
                        <span>18:00</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                  {sortEpisodeRankingsDesc(ep.rankings).map((r) => (
                    <span
                      key={r.rank}
                      className="px-2 py-0.5 text-[11px] font-mono tabular-nums bg-slate-100 rounded-md truncate text-center"
                    >
                      #{r.rank} {r.footageId || '—'}
                    </span>
                  ))}
                </div>

                {nextStage && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => onAdvanceStage(ep.id, nextStage)}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    <span>ไปขั้น {STAGE_BADGE_LABELS[nextStage]}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </motion.button>
                )}
              </motion.div>
            );
          })}

          <PaginationBar
            currentPage={currentPage}
            totalItems={totalInProductionCount}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
            pageSizeOptions={[3, 4, 8]}
            itemLabel="คิว"
            compact
          />
        </div>
      )}
    </div>
  );
};
