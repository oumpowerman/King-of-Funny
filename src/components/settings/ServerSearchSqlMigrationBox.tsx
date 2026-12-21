import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, DatabaseZap, RefreshCw } from 'lucide-react';
import {
  probeFootageServerSearchReady,
  resetFootageServerSearchAvailability,
} from '../../firebase/cmsSupabaseFootageSearch';
import { CMS_SUPABASE_FOOTAGE_SERVER_SEARCH_SQL } from '../../firebase/cmsSupabaseFootageSearchSql';

interface ServerSearchSqlMigrationBoxProps {
  isSupabaseReady: boolean;
}

export const ServerSearchSqlMigrationBox: React.FC<
  ServerSearchSqlMigrationBoxProps
> = ({ isSupabaseReady }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [isRpcReady, setIsRpcReady] = useState<boolean | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const runProbe = async () => {
    if (!isSupabaseReady) return;
    setIsChecking(true);
    try {
      resetFootageServerSearchAvailability();
      const ok = await probeFootageServerSearchReady();
      setIsRpcReady(ok);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (isSupabaseReady && isRpcReady === null) {
      void runProbe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupabaseReady]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(CMS_SUPABASE_FOOTAGE_SERVER_SEARCH_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setShowPreview(true);
    }
  };

  if (!isSupabaseReady) return null;

  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/75 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <DatabaseZap className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800 truncate">
            Server-Side Search & Index (10,000+ คลิป)
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          {isRpcReady ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>เปิดใช้งานแล้ว</span>
            </span>
          ) : (
            <span className="text-[11px] font-medium text-slate-600 shrink-0">
              ยังไม่ได้รันสคริปต์ (ใช้แคชเดิมอัตโนมัติ)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกสคริปต์ SQL เพิ่มคอลัมน์, Index และ SQL View ค้นหาฝั่ง Server"
            aria-label="คัดลอกสคริปต์ Server Search SQL"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer transition-colors"
          >
            {copiedSql ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-emerald-700">คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>คัดลอก SQL อัปเกรด</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isChecking}
            onClick={() => void runProbe()}
            title="ตรวจสอบสถานะฟังก์ชัน Server-Side Search บน Supabase"
            aria-label="ตรวจสอบสถานะ Server-Side Search"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-sky-50 disabled:opacity-50 border border-slate-200 text-xs font-semibold text-sky-800 cursor-pointer transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
            />
            <span>ตรวจสอบ</span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span>
          แยกคอลัมน์ SQL + Index + View วันพัก + นับแท็กจริงและล้างรหัสแท็กผีอัตโนมัติ (คง JSONB เดิมครบ)
        </span>
        <button
          type="button"
          onClick={() => setShowPreview((prev) => !prev)}
          className="text-indigo-600 hover:underline font-semibold cursor-pointer shrink-0 ml-2"
        >
          {showPreview ? 'ซ่อน SQL' : 'ดู SQL'}
        </button>
      </div>

      {showPreview && (
        <pre className="text-[11px] font-mono overflow-x-auto max-h-44 scrollbar-thin leading-relaxed text-slate-700 bg-white border border-slate-200 rounded-lg p-2.5 select-all">
          {CMS_SUPABASE_FOOTAGE_SERVER_SEARCH_SQL}
        </pre>
      )}
    </div>
  );
};
