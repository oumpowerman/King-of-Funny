import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Globe,
  RefreshCw,
} from 'lucide-react';
import { PUBLIC_CHANNEL_BRAND_RPC_SQL } from '../../firebase/cmsSupabasePublicBrandSql';
import {
  probePublicChannelBrandRpc,
  PublicBrandRpcProbeStatus,
} from '../../services/publicChannelBrandService';

export const PublicBrandRpcBox: React.FC = () => {
  const [status, setStatus] = useState<PublicBrandRpcProbeStatus | 'CHECKING'>(
    'CHECKING'
  );
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const runProbe = useCallback(async () => {
    setStatus('CHECKING');
    const result = await probePublicChannelBrandRpc();
    setStatus(result);
  }, []);

  useEffect(() => {
    void runProbe();
  }, [runProbe]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_CHANNEL_BRAND_RPC_SQL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (status === 'UNCONFIGURED') {
    return null;
  }

  return (
    <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-stone-50/80 transition-colors cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <Globe className="w-4 h-4 text-amber-700 shrink-0" />
          <span className="text-xs font-bold text-stone-800 truncate">
            แสดงโลโก้และชื่อช่องตั้งแต่หน้า Login (เครื่องใหม่)
          </span>
        </span>
        <span className="inline-flex items-center gap-2 shrink-0">
          {status === 'READY' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>พร้อมใช้</span>
            </span>
          )}
          {status === 'MISSING' && (
            <span className="text-[11px] font-semibold text-amber-700">
              เสริมได้ (SQL)
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-stone-400 transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 border-t border-stone-200/70 space-y-2.5 bg-[#FAF8F5]/70">
          <p className="text-[11px] text-stone-600 leading-relaxed">
            รัน SQL ด้านล่างใน Supabase SQL Editor เพียงครั้งเดียว เพื่อให้เครื่องใหม่ที่ยังไม่เคยเข้าสู่ระบบเห็นโลโก้และชื่อช่องนี้ทันทีตั้งแต่หน้าล็อกอิน (คืนค่าเฉพาะชื่อช่อง คำโปรย และ URL โลโก้เท่านั้น)
          </p>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-stone-200 text-xs font-bold text-stone-700 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="text-emerald-800">คัดลอก SQL แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-stone-500" />
                  <span>คัดลอก SQL</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void runProbe()}
              disabled={status === 'CHECKING'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-[11px] font-semibold text-stone-700 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  status === 'CHECKING' ? 'animate-spin' : ''
                }`}
              />
              <span>ตรวจสอบอีกครั้ง</span>
            </button>
          </div>

          <pre className="p-2.5 rounded-xl bg-white border border-stone-200/80 text-[10px] font-mono text-stone-700 overflow-x-auto max-h-40 whitespace-pre">
            {PUBLIC_CHANNEL_BRAND_RPC_SQL}
          </pre>
        </div>
      )}
    </section>
  );
};
