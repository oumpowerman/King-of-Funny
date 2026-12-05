import React from 'react';
import { motion } from 'motion/react';
import { Film } from 'lucide-react';
import { CategoryMatrixStat } from '../../../context/CMSContext';
import { Col1ReadinessFilter, FootageSortMode } from './pipeline.types';

export interface PipelineCategoryFilterBarProps {
  categoryMatrix: CategoryMatrixStat[];
  readyCategoriesCount: number;
  totalProducibleEpisodes: number;
  incompleteCount: number;
  col1Filter: Col1ReadinessFilter;
  footageSortMode: FootageSortMode;
  onFilterChange: (nextFilter: Col1ReadinessFilter) => void;
  onSortModeChange: (nextSortMode: FootageSortMode) => void;
}

export const PipelineCategoryFilterBar: React.FC<PipelineCategoryFilterBarProps> = ({
  categoryMatrix,
  readyCategoriesCount,
  totalProducibleEpisodes,
  incompleteCount,
  col1Filter,
  footageSortMode,
  onFilterChange,
  onSortModeChange,
}) => {
  const filterTabs: ReadonlyArray<{ id: Col1ReadinessFilter; label: string }> = [
    { id: 'ALL_CATEGORIES', label: `ทุกหมวด (${categoryMatrix.length})` },
    {
      id: 'READY_5_PLUS',
      label: `พร้อมทำคลิป ≥5 ฟุต (${readyCategoriesCount})`,
    },
    {
      id: 'RECIPE_ALL_NEW',
      label: `ฟุตใหม่ล้วน 5:0 (${
        categoryMatrix.filter((c) => c.canMakeAllNew5).length
      })`,
    },
    {
      id: 'RECIPE_SMART_MIX',
      label: `สูตร 2ใหม่+3เก่า (${
        categoryMatrix.filter((c) => c.canMakeMix2New3Fresh).length
      })`,
    },
    {
      id: 'ACCUMULATING_UNDER_5',
      label: `กำลังสะสม <5 ฟุต (${
        categoryMatrix.filter((c) => c.usableCount < 5).length
      })`,
    },
    {
      id: 'INCOMPLETE_FOOTAGE',
      label: `ยังไม่ติดแท็ก/ขาด Drive (${incompleteCount})`,
    },
  ];

  return (
    <>
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            1. วัตถุดิบพร้อมใช้ แยกตามหมวดหมู่
          </h2>
          <p className="text-[11px] text-slate-500">
            ต้องมีฟุตพร้อมใช้ในหมวดเดียวกันครบ 5 ฟุต = ทำได้ 1 คลิป
          </p>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-mono tabular-nums font-bold whitespace-nowrap">
          <Film className="w-3 h-3 text-emerald-700" />
          <span>ทำได้ {totalProducibleEpisodes} EP</span>
        </span>
      </div>

      {/* Actionable Filter Pills for Column 1 */}
      <div className="space-y-2 bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
        <div className="flex flex-wrap gap-1">
          {filterTabs.map((tab) => (
            <motion.button
              key={tab.id}
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={() => onFilterChange(tab.id)}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg ${
                col1Filter === tab.id
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-white text-slate-700 border border-slate-200/80 hover:border-slate-400'
              }`}
            >
              {tab.label}
            </motion.button>
          ))}
        </div>

        {/* Sort Selector for Footages inside Categories */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200/60 text-[11px]">
          <span className="text-slate-500 font-semibold">เรียงลำดับฟุตย่อย:</span>
          <select
            value={footageSortMode}
            onChange={(e) => onSortModeChange(e.target.value as FootageSortMode)}
            className="px-2 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none cursor-pointer"
          >
            <option value="REST_DAYS_DESC">พักนานสุดขึ้นก่อน (แนะนำรีไซเคิล)</option>
            <option value="USAGE_90D_ASC">ใช้ในรอบ 90 วันน้อยสุด</option>
            <option value="NEWEST_FIRST">เพิ่งนำเข้าคลังล่าสุด</option>
          </select>
        </div>
      </div>
    </>
  );
};
