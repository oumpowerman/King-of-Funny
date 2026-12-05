import React from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, ArrowRight, CheckCircle2, FolderOpen } from 'lucide-react';
import { ComputedFootage } from '../../../types/footage.types';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import { PaginationBar } from '../../ui/PaginationBar';

export interface PipelineIncompleteFootageListProps {
  paginatedIncompleteFootages: ComputedFootage[];
  totalIncompleteCount: number;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onOpenTraceability: (footageId: string) => void;
}

export const PipelineIncompleteFootageList: React.FC<
  PipelineIncompleteFootageListProps
> = ({
  paginatedIncompleteFootages,
  totalIncompleteCount,
  currentPage,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onOpenTraceability,
}) => {
  return (
    <div className="space-y-2.5">
      <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          <span>
            ฟุตเทจที่ยังนำไปจัดหมวดหมู่ทำคลิปไม่ได้ ({totalIncompleteCount} รายการ)
          </span>
        </div>
        <p className="text-[11px] text-rose-700">
          คลิกที่การ์ดเพื่อเปิดหน้าต่างติดป้ายหมวดหมู่ (Tag) หรือวางลิงก์ไฟล์ Google Drive ให้ครบ
        </p>
      </div>

      {paginatedIncompleteFootages.length === 0 ? (
        <div className="p-6 text-center bg-white border border-slate-200 rounded-xl text-xs text-emerald-700 font-bold flex items-center justify-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>ฟุตเทจทุกชิ้นติดป้ายหมวดหมู่และมีลิงก์ Google Drive ครบถ้วนแล้ว</span>
        </div>
      ) : (
        paginatedIncompleteFootages.map((ft) => {
          const isUntagged = ft.tags.length === 0;
          const isMissingDrive = !hasRealDriveLink(ft.driveFileUrl);
          return (
            <motion.div
              key={ft.id}
              whileHover={{ y: -2 }}
              onClick={() => onOpenTraceability(ft.id)}
              className="p-3 bg-white border border-rose-200 hover:border-rose-400 rounded-xl cursor-pointer space-y-1.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-mono">
                <span className="font-bold text-slate-900">{ft.id}</span>
                <div className="flex items-center gap-1">
                  {isUntagged && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-sans font-bold bg-rose-100 text-rose-800 rounded-md">
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      <span>ยังไม่ติดหมวดหมู่</span>
                    </span>
                  )}
                  {isMissingDrive && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-sans font-bold bg-amber-100 text-amber-800 rounded-md">
                      <FolderOpen className="w-3 h-3 text-amber-700" />
                      <span>รอลิงก์ Drive</span>
                    </span>
                  )}
                </div>
              </div>
              <div className="text-xs font-bold text-slate-900 line-clamp-1">
                {ft.title}
              </div>
              <div className="text-[11px] text-indigo-700 font-semibold flex items-center gap-1">
                <ArrowRight className="w-3 h-3" />
                <span>คลิกเพื่อติดป้ายหมวดหมู่ / อัปเดตลิงก์ Drive ทันที</span>
              </div>
            </motion.div>
          );
        })
      )}

      <PaginationBar
        currentPage={currentPage}
        totalItems={totalIncompleteCount}
        pageSize={pageSize}
        onPageChange={onPageChange}
        onPageSizeChange={onPageSizeChange}
        pageSizeOptions={[4, 6, 10]}
        itemLabel="ฟุต"
        compact
      />
    </div>
  );
};
