import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  RefreshCw,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import {
  CMS_SUPABASE_SQL_SCHEMA,
  CmsSupabaseDbConfig,
  getSafeCmsSupabaseHost,
  isCmsSupabaseConfigured,
  isCmsSupabaseEnvConfigured,
  loadCmsSupabaseDbConfig,
  saveCmsSupabaseDbConfig,
  subscribeCmsSupabaseDbConfig,
} from '../../firebase/cmsSupabaseConfig';
import {
  CmsRealtimeConnectionState,
  CmsSupabaseConnectionCheckResult,
  getCmsRealtimeStatus,
  subscribeCmsRealtimeStatus,
  testCmsSupabaseDatabase,
} from '../../firebase/cmsSupabaseBackend';
import { ServerSearchSqlMigrationBox } from './ServerSearchSqlMigrationBox';
import { TransactionsSqlMigrationBox } from './TransactionsSqlMigrationBox';

interface CmsSupabaseSetupPanelProps {
  localCounts: {
    footage: number;
    episodes: number;
    sources: number;
    categories: number;
  };
  isSeedingToCloud: boolean;
  onMigrateLocalToSupabase: () => Promise<unknown>;
  onRefreshAfterSetup: () => Promise<unknown>;
}

export const CmsSupabaseSetupPanel: React.FC<CmsSupabaseSetupPanelProps> = ({
  localCounts,
  isSeedingToCloud,
  onMigrateLocalToSupabase,
  onRefreshAfterSetup,
}) => {
  const [config, setConfig] = useState<CmsSupabaseDbConfig>(loadCmsSupabaseDbConfig);
  const [isExpanded, setIsExpanded] = useState<boolean>(
    () => !isCmsSupabaseConfigured(loadCmsSupabaseDbConfig())
  );
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [checkResult, setCheckResult] =
    useState<CmsSupabaseConnectionCheckResult | null>(null);
  const [migrationBanner, setMigrationBanner] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [realtimeState, setRealtimeState] =
    useState<CmsRealtimeConnectionState>(getCmsRealtimeStatus);

  const isActive = isCmsSupabaseConfigured(config);
  const isEnvLocked = isCmsSupabaseEnvConfigured();
  const safeHost = getSafeCmsSupabaseHost(config);

  useEffect(() => {
    return subscribeCmsRealtimeStatus(setRealtimeState);
  }, []);

  useEffect(() => {
    const unsub = subscribeCmsSupabaseDbConfig((nextCfg) => {
      setConfig(nextCfg);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!isExpanded || !isActive || checkResult || isTesting) return;
    void handleVerifyConnection(config, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isExpanded, isActive]);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(CMS_SUPABASE_SQL_SCHEMA);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setShowSqlPreview(true);
    }
  };

  const handleVerifyConnection = async (
    targetConfig: CmsSupabaseDbConfig = config,
    persist = true
  ) => {
    setIsTesting(true);
    setMigrationBanner(null);
    try {
      const saved = persist ? saveCmsSupabaseDbConfig(targetConfig) : targetConfig;
      if (persist) setConfig(saved);
      const res = await testCmsSupabaseDatabase(saved);
      setCheckResult(res);
      if (res.connected && res.tablesReady && persist) {
        await onRefreshAfterSetup();
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleOneClickMigrate = async () => {
    setIsMigrating(true);
    setMigrationBanner(null);
    try {
      const saved = saveCmsSupabaseDbConfig({ ...config, enabled: true });
      setConfig(saved);
      const verify = await testCmsSupabaseDatabase(saved);
      setCheckResult(verify);

      if (!verify.connected || !verify.tablesReady) {
        return;
      }

      await onMigrateLocalToSupabase();
      const postVerify = await testCmsSupabaseDatabase(saved);
      setCheckResult(postVerify);
      await onRefreshAfterSetup();

      setMigrationBanner({
        ok: true,
        message: `ส่งข้อมูลขึ้น Supabase สำเร็จ (${localCounts.footage.toLocaleString('th-TH')} ฟุตเทจ · ${localCounts.episodes.toLocaleString('th-TH')} EP)`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setMigrationBanner({
        ok: false,
        message: `ส่งข้อมูลไม่สำเร็จ: ${msg}`,
      });
    } finally {
      setIsMigrating(false);
    }
  };

  const totalLocalItems =
    localCounts.footage +
    localCounts.episodes +
    localCounts.sources +
    localCounts.categories;

  const statusDisplay =
    isActive && (checkResult?.tablesReady || isEnvLocked)
      ? {
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
          text:
            realtimeState === 'connected'
              ? isEnvLocked
                ? 'ซิงก์สด Realtime · Vercel ENV'
                : 'ซิงก์สด Realtime'
              : isEnvLocked
              ? 'เชื่อมต่อผ่าน Vercel ENV'
              : 'เชื่อมต่อ Supabase แล้ว',
          tone: 'text-emerald-700',
        }
      : isActive
      ? {
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
          text: 'เชื่อมต่อแล้ว',
          tone: 'text-emerald-700',
        }
      : {
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
          text: 'ยังไม่ได้ตั้งค่า',
          tone: 'text-amber-700',
        };

  return (
    <div className="bg-white/85 border border-slate-200/90 rounded-2xl overflow-hidden">
      {/* Slim Header */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50/75 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-xs font-bold text-slate-800 truncate">
            ฐานข้อมูลหลัก Supabase
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${statusDisplay.tone}`}
          >
            {statusDisplay.icon}
            <span>{statusDisplay.text}</span>
          </span>
        </div>

        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isExpanded && (
        <div className="p-3.5 space-y-3 border-t border-stone-100">
          {isEnvLocked && (
            <div className="rounded-xl px-3 py-2 bg-emerald-50/75 border border-emerald-200/80 text-emerald-900 flex items-center gap-2 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium truncate">
                ใช้ค่าจาก Vercel ENV อัตโนมัติ (ปิดการเรียก Firestore แล้ว)
                {safeHost ? (
                  <span className="font-mono text-emerald-700"> · {safeHost}</span>
                ) : null}
              </span>
            </div>
          )}

          {/* Credentials Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-stone-700">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3 text-indigo-500" />
                  <span>Project URL</span>
                </span>
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="เปิด Supabase Dashboard"
                  aria-label="เปิด Supabase Dashboard"
                  className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline"
                >
                  <span>Dashboard</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <input
                type="url"
                readOnly={isEnvLocked}
                value={config.url}
                onChange={(e) => {
                  if (isEnvLocked) return;
                  setConfig((prev) => ({ ...prev, url: e.target.value }));
                }}
                placeholder="https://your-project.supabase.co"
                className={`w-full px-3 py-1.5 text-xs font-mono border rounded-xl placeholder:text-stone-400 focus:outline-hidden ${
                  isEnvLocked
                    ? 'bg-stone-50/90 border-stone-200 text-stone-600 cursor-not-allowed'
                    : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-400'
                }`}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-semibold text-stone-700">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-indigo-500" />
                  <span>Anon Key</span>
                </span>
                {isEnvLocked ? (
                  <span className="text-[11px] font-medium text-emerald-700">
                    ล็อกค่าจาก ENV
                  </span>
                ) : (
                  <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={config.enabled}
                      onChange={(e) => {
                        const next = { ...config, enabled: e.target.checked };
                        const saved = saveCmsSupabaseDbConfig(next);
                        setConfig(saved);
                      }}
                      className="w-3.5 h-3.5 rounded accent-emerald-600 cursor-pointer"
                    />
                    <span className="text-[11px] font-semibold text-emerald-800">
                      เปิดใช้งาน
                    </span>
                  </label>
                )}
              </div>
              <input
                type="password"
                readOnly={isEnvLocked}
                value={isEnvLocked ? '••••••••••••••••••••••••••••••••' : config.anonKey}
                onChange={(e) => {
                  if (isEnvLocked) return;
                  setConfig((prev) => ({ ...prev, anonKey: e.target.value }));
                }}
                placeholder="eyJhbGciOi..."
                className={`w-full px-3 py-1.5 text-xs font-mono border rounded-xl placeholder:text-stone-400 focus:outline-hidden ${
                  isEnvLocked
                    ? 'bg-stone-50/90 border-stone-200 text-stone-600 cursor-not-allowed'
                    : 'bg-white border-slate-200 text-slate-800 focus:border-indigo-400'
                }`}
              />
            </div>
          </div>

          {/* 3-Step Action Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleCopySql}
              title="คัดลอกสคริปต์ SQL สำหรับรันใน SQL Editor ของ Supabase"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-emerald-700">คัดลอก SQL แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>1. คัดลอก SQL</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={
                isTesting || isMigrating || !config.url.trim() || !config.anonKey.trim()
              }
              onClick={() => void handleVerifyConnection(config, !isEnvLocked)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-sky-50 disabled:opacity-50 border border-stone-200 text-sky-800 text-xs font-semibold transition-colors cursor-pointer"
            >
              {isTesting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 shrink-0" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              )}
              <span>{isEnvLocked ? '2. ตรวจตาราง' : '2. บันทึกและตรวจตาราง'}</span>
            </button>

            <button
              type="button"
              disabled={
                isMigrating ||
                isSeedingToCloud ||
                !config.url.trim() ||
                !config.anonKey.trim()
              }
              onClick={() => void handleOneClickMigrate()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isMigrating || isSeedingToCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {isMigrating || isSeedingToCloud
                  ? 'กำลังส่ง...'
                  : `3. ส่งข้อมูลขึ้น (${totalLocalItems.toLocaleString('th-TH')})`}
              </span>
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowSqlPreview((prev) => !prev)}
              className="text-[11px] text-indigo-600 hover:underline font-semibold cursor-pointer"
            >
              {showSqlPreview ? 'ซ่อนโค้ด SQL' : 'ดูโค้ด SQL'}
            </button>
          </div>

          {showSqlPreview && (
            <div className="rounded-xl bg-stone-100/90 border border-stone-200 text-stone-800 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-emerald-800 font-semibold">
                  SQL Schema
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  title="คัดลอก SQL ทั้งหมด"
                  aria-label="คัดลอก SQL ทั้งหมด"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 font-semibold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedSql ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto max-h-44 scrollbar-thin leading-relaxed text-stone-700 select-all">
                {CMS_SUPABASE_SQL_SCHEMA}
              </pre>
            </div>
          )}

          {checkResult && (
            <div
              className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs ${
                checkResult.connected && checkResult.tablesReady
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : checkResult.connected
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {checkResult.connected && checkResult.tablesReady ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span className="font-medium leading-snug">{checkResult.message}</span>
            </div>
          )}

          {migrationBanner && (
            <div
              className={`rounded-xl px-3 py-2 border flex items-center gap-2 text-xs ${
                migrationBanner.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {migrationBanner.ok ? (
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span className="font-medium leading-snug">
                {migrationBanner.message}
              </span>
            </div>
          )}

          <ServerSearchSqlMigrationBox isSupabaseReady={isActive} />
          <TransactionsSqlMigrationBox isSupabaseReady={isActive} />
        </div>
      )}
    </div>
  );
};
