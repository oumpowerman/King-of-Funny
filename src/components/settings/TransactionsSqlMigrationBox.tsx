import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Copy, History, RefreshCw } from 'lucide-react';
import {
  probeFootageTransactionsReady,
  resetFootageTransactionsAvailability,
} from '../../services/footageTransactionService';
import {
  probeStudioAvatarsBucketReady,
  resetStudioAvatarsBucketProbe,
} from '../../services/studioAvatarStorageService';
import {
  probeArchiveRollupReady,
  resetArchiveRollupProbe,
} from '../../services/footageTransactionArchiveService';
import {
  CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL,
  CMS_SUPABASE_MEMBER_AVATARS_SQL,
} from '../../firebase/cmsSupabaseTransactionsSql';
import { CMS_SUPABASE_STORAGE_AVATARS_AND_TRGM_SQL } from '../../firebase/cmsSupabaseStorageAndTrgmSql';
import { CMS_SUPABASE_TX_ARCHIVE_ROLLUP_SQL } from '../../firebase/cmsSupabaseTxArchiveSql';

interface TransactionsSqlMigrationBoxProps {
  isSupabaseReady: boolean;
}

type SqlScriptVariant =
  | 'ARCHIVE_ROLLUP'
  | 'STORAGE_TRGM'
  | 'AVATAR_UPGRADE'
  | 'CORE_TRANSACTIONS';

export const TransactionsSqlMigrationBox: React.FC<
  TransactionsSqlMigrationBoxProps
> = ({ isSupabaseReady }) => {
  const [isChecking, setIsChecking] = useState(false);
  const [isReady, setIsReady] = useState<boolean | null>(null);
  const [isStorageReady, setIsStorageReady] = useState<boolean | null>(null);
  const [isArchiveReady, setIsArchiveReady] = useState<boolean | null>(null);
  const [selectedVariant, setSelectedVariant] =
    useState<SqlScriptVariant>('ARCHIVE_ROLLUP');
  const [copiedSql, setCopiedSql] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const runProbe = async () => {
    if (!isSupabaseReady) return;
    setIsChecking(true);
    try {
      resetFootageTransactionsAvailability();
      resetStudioAvatarsBucketProbe();
      resetArchiveRollupProbe();
      const [txOk, bucketOk, archiveOk] = await Promise.all([
        probeFootageTransactionsReady(),
        probeStudioAvatarsBucketReady(),
        probeArchiveRollupReady(),
      ]);
      setIsReady(txOk);
      setIsStorageReady(bucketOk);
      setIsArchiveReady(archiveOk);
      if (!txOk) {
        setSelectedVariant('CORE_TRANSACTIONS');
      } else if (!bucketOk) {
        setSelectedVariant('STORAGE_TRGM');
      } else {
        setSelectedVariant('ARCHIVE_ROLLUP');
      }
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (isSupabaseReady && isReady === null) {
      void runProbe();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSupabaseReady]);

  const activeSql =
    selectedVariant === 'ARCHIVE_ROLLUP'
      ? CMS_SUPABASE_TX_ARCHIVE_ROLLUP_SQL
      : selectedVariant === 'STORAGE_TRGM'
      ? CMS_SUPABASE_STORAGE_AVATARS_AND_TRGM_SQL
      : selectedVariant === 'AVATAR_UPGRADE'
      ? CMS_SUPABASE_MEMBER_AVATARS_SQL
      : CMS_SUPABASE_FOOTAGE_TRANSACTIONS_SQL;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSql);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setShowPreview(true);
    }
  };

  if (!isSupabaseReady) return null;

  return (
    <div className="rounded-2xl border border-indigo-100/90 bg-gradient-to-r from-sky-50/80 via-indigo-50/65 to-pink-50/75 p-3.5 space-y-2.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-white/90 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
            <History className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-800 truncate">
            Transaction Log · Storage รูป · Archive Rollup
          </span>
          <span aria-hidden="true" className="text-indigo-200">
            ·
          </span>
          {isReady && isStorageReady && isArchiveReady ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>พร้อมใช้งานครบแล้ว</span>
            </span>
          ) : isReady && isStorageReady ? (
            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
              รออัปเกรด Archive Rollup Log
            </span>
          ) : isReady ? (
            <span className="text-[11px] font-semibold text-amber-700 shrink-0">
              รออัปเกรด Storage รูป + Index
            </span>
          ) : (
            <span className="text-[11px] font-semibold text-indigo-700 shrink-0">
              รอวางรัน SQL ใน Supabase
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกสคริปต์ SQL ที่เลือกไว้ไปวางรันใน Supabase SQL Editor"
            aria-label="คัดลอกสคริปต์ SQL ที่เลือก"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white border border-indigo-100/90 text-xs font-bold text-indigo-800 cursor-pointer transition-colors"
          >
            {copiedSql ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-emerald-700">คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                <span>คัดลอก SQL</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isChecking}
            onClick={() => void runProbe()}
            title="ตรวจสอบสถานะตาราง Transaction Log และ Storage Bucket บน Supabase"
            aria-label="ตรวจสอบสถานะ Transaction Log และ Storage"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-white disabled:opacity-50 border border-indigo-100/90 text-xs font-bold text-slate-700 cursor-pointer transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-indigo-500 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
            />
            <span>ตรวจสอบ</span>
          </button>
        </div>
      </div>

      {/* Script Selector + Toggle Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div
          role="group"
          aria-label="เลือกสคริปต์ SQL"
          className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-lg bg-white/80 border border-indigo-100/90"
        >
          <button
            type="button"
            onClick={() => {
              setSelectedVariant('ARCHIVE_ROLLUP');
              setCopiedSql(false);
            }}
            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
              selectedVariant === 'ARCHIVE_ROLLUP'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-800'
            }`}
          >
            Archive &amp; Rollup Log
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedVariant('STORAGE_TRGM');
              setCopiedSql(false);
            }}
            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
              selectedVariant === 'STORAGE_TRGM'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-800'
            }`}
          >
            Storage รูป + Trigram Index
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedVariant('AVATAR_UPGRADE');
              setCopiedSql(false);
            }}
            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
              selectedVariant === 'AVATAR_UPGRADE'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-800'
            }`}
          >
            รูปโปรไฟล์ Snapshot
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedVariant('CORE_TRANSACTIONS');
              setCopiedSql(false);
            }}
            className={`px-2 py-0.5 rounded-md font-bold cursor-pointer transition-colors ${
              selectedVariant === 'CORE_TRANSACTIONS'
                ? 'ios-primary-btn text-white'
                : 'text-slate-600 hover:text-indigo-800'
            }`}
          >
            SQL หลัก (Transaction &amp; Slot)
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowPreview((prev) => !prev)}
          className="text-indigo-700 hover:underline font-bold cursor-pointer shrink-0"
        >
          {showPreview ? 'ซ่อน SQL' : 'ดู SQL'}
        </button>
      </div>

      {showPreview && (
        <pre className="text-[11px] font-mono overflow-x-auto max-h-44 scrollbar-thin leading-relaxed text-slate-700 bg-white/90 border border-indigo-100/90 rounded-xl p-2.5 select-all">
          {activeSql}
        </pre>
      )}
    </div>
  );
};
