import React from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Film,
  Rocket,
  Tag,
  Trophy,
  Wrench,
  Zap,
} from 'lucide-react';
import { Col1ReadinessFilter } from './pipeline.types';

export interface PipelineHeaderBannerProps {
  col1Filter: Col1ReadinessFilter;
  untaggedCount: number;
  missingDriveCount: number;
  readyCategoriesCount: number;
  totalCategoriesCount: number;
  totalProducibleEpisodes: number;
  inProductionCount: number;
  onToggleIncompleteFilter: () => void;
  onCreateNewEpisode: () => void;
}

export const PipelineHeaderBanner: React.FC<PipelineHeaderBannerProps> = ({
  col1Filter,
  untaggedCount,
  missingDriveCount,
  readyCategoriesCount,
  totalCategoriesCount,
  totalProducibleEpisodes,
  inProductionCount,
  onToggleIncompleteFilter,
  onCreateNewEpisode,
}) => {
  return (
    <div className="studio-card border border-slate-200/90 rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" />
            <span>กระดานสายพานการผลิต End-to-End (คำนวณโควตา 5 ฟุตต่อหมวด = 1 EP)</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            แยกนับเฉพาะฟุตที่ไม่ติด Cooldown (ฟุตใหม่แกะกล่อง + พักจนสด) ในหมวดหมู่เดียวกัน เพื่อให้รู้ทันทีว่าหมวดไหนทำคลิปได้จริงกี่ EP
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(untaggedCount > 0 || missingDriveCount > 0) && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={onToggleIncompleteFilter}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl border ${
                col1Filter === 'INCOMPLETE_FOOTAGE'
                  ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>
                ฟุตยังไม่ติดแท็ก {untaggedCount} · รอลิงก์ Drive{' '}
                {missingDriveCount}
              </span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -2, scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onCreateNewEpisode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl shadow-sm whitespace-nowrap"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>+ สร้างคิว 5 อันดับใหม่</span>
          </motion.button>
        </div>
      </div>

      {/* 4-Pill Capacity Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>หมวดที่ครบโควตา (≥5 ฟุต)</span>
            </div>
            <div className="text-base font-extrabold font-mono tabular-nums text-emerald-950">
              {readyCategoriesCount} / {totalCategoriesCount} หมวด
            </div>
          </div>
          <Tag className="w-5 h-5 text-emerald-600" />
        </div>

        <div className="bg-sky-50/70 border border-sky-200/80 rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-sky-800 flex items-center gap-1">
              <Film className="w-3.5 h-3.5 text-sky-600" />
              <span>ผลิตคลิป 5 อันดับได้ทันที</span>
            </div>
            <div className="text-base font-extrabold font-mono tabular-nums text-sky-950">
              รวม {totalProducibleEpisodes} EP
            </div>
          </div>
          <Rocket className="w-5 h-5 text-sky-600" />
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-amber-800 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>กำลังตัดต่ออยู่ในสายพาน</span>
            </div>
            <div className="text-base font-extrabold font-mono tabular-nums text-amber-950">
              {inProductionCount} คิว
            </div>
          </div>
          <Film className="w-5 h-5 text-amber-600" />
        </div>

        <div className="bg-rose-50/60 border border-rose-200/80 rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-rose-800 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>ฟุตยังไม่ติดหมวด / ขาด Drive</span>
            </div>
            <div className="text-base font-extrabold font-mono tabular-nums text-rose-950">
              {untaggedCount} แท็กว่าง · {missingDriveCount} ขาดลิงก์
            </div>
          </div>
          <Wrench className="w-5 h-5 text-rose-600" />
        </div>
      </div>
    </div>
  );
};
