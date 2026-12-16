import React from 'react';
import {
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  RefreshCw,
  MinusCircle,
} from 'lucide-react';
import { SupabaseSyncReport } from '../../types/supabaseSync.types';

interface SupabaseSyncReportViewProps {
  report: SupabaseSyncReport;
  onClose: () => void;
}

export const SupabaseSyncReportView: React.FC<SupabaseSyncReportViewProps> = ({
  report,
  onClose,
}) => {
  return (
    <div className="p-5 sm:p-6 max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 via-sky-50 to-indigo-50 border border-emerald-200/80 flex items-center justify-center mx-auto text-emerald-600">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">
          ส่งออกสู่ Kontent OS เสร็จสิ้น
        </h3>
      </div>

      {/* Semantic KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-center space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <PlusCircle className="w-3.5 h-3.5" />
            <span>เพิ่มใหม่</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">
            {report.insertedCount.toLocaleString()}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-sky-50/60 border border-sky-100 text-center space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>อัปเดตทับ</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-sky-700">
            {report.updatedCount.toLocaleString()}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-100 text-center space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
            <MinusCircle className="w-3.5 h-3.5" />
            <span>ข้ามซ้ำ</span>
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700">
            {report.skippedCount.toLocaleString()}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-rose-50/60 border border-rose-100 text-center space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>ไม่สำเร็จ</span>
          </div>
          <div
            className={`text-xl font-bold font-mono tabular-nums ${
              report.failedCount > 0 ? 'text-rose-700' : 'text-slate-400'
            }`}
          >
            {report.failedCount.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Item Log */}
      <div className="p-3.5 rounded-2xl bg-white border border-indigo-100/80 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
          <span>รายการที่ดำเนินการ</span>
          <span className="font-mono tabular-nums text-slate-400 font-semibold">
            {report.items.length.toLocaleString()} รายการ
          </span>
        </div>
        <div className="max-h-60 overflow-y-auto scrollbar-thin divide-y divide-slate-100 text-xs">
          {report.items.map((item, idx) => (
            <div
              key={item.episodeId || idx}
              className="py-2 px-1 flex items-center justify-between gap-2"
            >
              <div className="truncate min-w-0">
                <span className="font-semibold text-slate-800">
                  {item.title}
                </span>
                {item.error && (
                  <span className="text-[11px] text-rose-600 block truncate">
                    {item.error}
                  </span>
                )}
              </div>

              <div className="shrink-0">
                {item.action === 'INSERTED' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                    <PlusCircle className="w-3 h-3" />
                    <span>เพิ่มใหม่</span>
                  </span>
                )}
                {item.action === 'UPDATED' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-semibold bg-sky-50 text-sky-700 border border-sky-200/80">
                    <RefreshCw className="w-3 h-3" />
                    <span>อัปเดตทับ</span>
                  </span>
                )}
                {item.action === 'SKIPPED' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
                    <MinusCircle className="w-3 h-3" />
                    <span>ข้าม</span>
                  </span>
                )}
                {item.action === 'FAILED' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10.5px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                    <AlertCircle className="w-3 h-3" />
                    <span>ล้มเหลว</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Close Button */}
      <div className="flex justify-center pt-1">
        <button
          type="button"
          onClick={onClose}
          className="px-6 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white shadow-xs transition-colors cursor-pointer"
        >
          เสร็จสิ้น
        </button>
      </div>
    </div>
  );
};
