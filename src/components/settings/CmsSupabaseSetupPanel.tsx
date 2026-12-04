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
  isCmsSupabaseConfigured,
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

  useEffect(() => {
    return subscribeCmsRealtimeStatus(setRealtimeState);
  }, []);

  useEffect(() => {
    const unsub = subscribeCmsSupabaseDbConfig((nextCfg) => {
      setConfig(nextCfg);
      if (isCmsSupabaseConfigured(nextCfg)) {
        void handleVerifyConnection(nextCfg, false);
      }
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        message: `ส่งข้อมูลคลังทั้งหมดขึ้น Supabase สำเร็จ! (ฟุตเทจ ${localCounts.footage.toLocaleString('th-TH')} · EP ${localCounts.episodes.toLocaleString('th-TH')} · ต้นฉบับ ${localCounts.sources.toLocaleString('th-TH')} · หมวดหมู่แท็ก ${localCounts.categories.toLocaleString('th-TH')})`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || '');
      setMigrationBanner({
        ok: false,
        message: `ส่งข้อมูลขึ้น Supabase ไม่สำเร็จ: ${msg}`,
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

  return (
    <div className="ios-glass-card border border-indigo-200/90 rounded-2xl overflow-hidden shadow-2xs">
      {/* Header Bar */}
      <div className="px-4 py-3 bg-gradient-to-r from-emerald-50/80 via-sky-50/75 to-indigo-50/80 border-b border-indigo-100/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            <Database className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-slate-900">
                ฐานข้อมูลหลัก Supabase CMS (PostgreSQL)
              </span>
              {isActive && checkResult?.tablesReady ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100/90 border border-emerald-300/90 text-emerald-900 text-[11px] font-extrabold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>
                    {realtimeState === 'connected'
                      ? 'Supabase Realtime สด · ไร้เพดาน Read'
                      : 'Supabase CMS · ซิงก์อัตโนมัติทุก 4 วิ'}
                  </span>
                </span>
              ) : isActive ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100/90 border border-amber-300/90 text-amber-900 text-[11px] font-bold">
                  <span>ตั้งค่าแล้ว · รอตรวจสอบตาราง SQL</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 border border-slate-200 text-slate-600 text-[11px] font-semibold">
                  <span>ยังไม่ได้ตั้งค่า (ใช้โหมดสำรอง Local / Firestore)</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 truncate mt-0.5">
              ตั้งค่า <span className="font-mono">VITE_CMS_SUPABASE_URL</span> &amp; <span className="font-mono">VITE_CMS_SUPABASE_ANON_KEY</span> บน Vercel เพื่อให้ทุกเครื่องซิงก์สดอัตโนมัติทันที
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 text-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0 shadow-2xs"
        >
          <span>{isExpanded ? 'ซ่อนตั้งค่า' : 'ตั้งค่า / ย้ายข้อมูล'}</span>
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </button>
      </div>

      {isExpanded && (
        <div className="p-4 space-y-3.5 bg-white/60">
          {/* Credentials Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="w-3 h-3 text-indigo-500" />
                  <span>Supabase Project URL (โปรเจกต์คลัง CMS)</span>
                </span>
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 text-indigo-600 hover:underline font-semibold"
                >
                  <span>เปิด Supabase</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </a>
              </label>
              <input
                type="url"
                value={config.url}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, url: e.target.value }))
                }
                placeholder="https://your-cms-project.supabase.co"
                className="w-full px-3 py-1.5 text-xs font-mono bg-white/90 border border-indigo-100/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <KeyRound className="w-3 h-3 text-indigo-500" />
                  <span>Supabase Anon / Public API Key</span>
                </span>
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
                  <span className="text-[11px] font-bold text-emerald-800">
                    ใช้เป็นฐานข้อมูลหลัก
                  </span>
                </label>
              </label>
              <input
                type="password"
                value={config.anonKey}
                onChange={(e) =>
                  setConfig((prev) => ({ ...prev, anonKey: e.target.value }))
                }
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3 py-1.5 text-xs font-mono bg-white/90 border border-indigo-100/90 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/50"
              />
            </div>
          </div>

          {/* 3-Step Quick Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* Button 1: Copy SQL Schema */}
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50/90 hover:bg-indigo-100/90 border border-indigo-200/90 text-indigo-900 text-xs font-extrabold transition-colors cursor-pointer shadow-2xs"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="text-emerald-800">คัดลอก SQL แล้ว!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  <span>1. คัดลอกสคริปต์ SQL สร้างตาราง</span>
                </>
              )}
            </button>

            {/* Button 2: Save & Verify Connection */}
            <button
              type="button"
              disabled={isTesting || isMigrating || !config.url.trim() || !config.anonKey.trim()}
              onClick={() => void handleVerifyConnection(config, true)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 hover:bg-sky-50/90 disabled:opacity-50 border border-sky-200/90 text-sky-900 text-xs font-extrabold transition-colors cursor-pointer shadow-2xs"
            >
              {isTesting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 shrink-0" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              )}
              <span>2. บันทึก & ตรวจสอบตาราง</span>
            </button>

            {/* Button 3: 1-Click Push All Local Data to Supabase */}
            <button
              type="button"
              disabled={
                isMigrating ||
                isSeedingToCloud ||
                !config.url.trim() ||
                !config.anonKey.trim()
              }
              onClick={() => void handleOneClickMigrate()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-extrabold transition-all cursor-pointer shadow-2xs"
            >
              {isMigrating || isSeedingToCloud ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <UploadCloud className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {isMigrating || isSeedingToCloud
                  ? 'กำลังส่งข้อมูลขึ้น Supabase...'
                  : `3. ส่งข้อมูลในเครื่องขึ้น (${totalLocalItems.toLocaleString('th-TH')})`}
              </span>
            </button>
          </div>

          {/* Toggle SQL Code Preview */}
          <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
            <span>
              ขั้นตอน: คัดลอก SQL ➔ วางรันในเมนู <strong>SQL Editor</strong> ของ Supabase ➔ กดส่งข้อมูลในเครื่องขึ้นในคลิกเดียว
            </span>
            <button
              type="button"
              onClick={() => setShowSqlPreview((prev) => !prev)}
              className="text-indigo-600 hover:underline font-bold cursor-pointer shrink-0 ml-2"
            >
              {showSqlPreview ? 'ซ่อนโค้ด SQL' : 'ดูโค้ด SQL'}
            </button>
          </div>

          {showSqlPreview && (
            <div className="rounded-xl bg-slate-900 text-slate-100 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono text-emerald-300 font-bold">
                  SQL Schema สำหรับ Supabase SQL Editor
                </span>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedSql ? 'คัดลอกแล้ว' : 'คัดลอกทั้งหมด'}</span>
                </button>
              </div>
              <pre className="text-[11px] font-mono overflow-x-auto max-h-48 scrollbar-thin leading-relaxed text-slate-200 select-all">
                {CMS_SUPABASE_SQL_SCHEMA}
              </pre>
            </div>
          )}

          {/* Connection Check Status */}
          {checkResult && (
            <div
              className={`rounded-xl px-3.5 py-2.5 border flex items-start gap-2.5 text-xs ${
                checkResult.connected && checkResult.tablesReady
                  ? 'bg-emerald-50/90 border-emerald-200/90 text-emerald-900'
                  : checkResult.connected
                  ? 'bg-amber-50/90 border-amber-200/90 text-amber-900'
                  : 'bg-rose-50/90 border-rose-200/90 text-rose-900'
              }`}
            >
              {checkResult.connected && checkResult.tablesReady ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold leading-snug">{checkResult.message}</div>
              </div>
            </div>
          )}

          {/* One-Click Migration Status Banner */}
          {migrationBanner && (
            <div
              className={`rounded-xl px-3.5 py-2.5 border flex items-start gap-2.5 text-xs ${
                migrationBanner.ok
                  ? 'bg-emerald-50/95 border-emerald-300 text-emerald-950'
                  : 'bg-rose-50/95 border-rose-200 text-rose-900'
              }`}
            >
              {migrationBanner.ok ? (
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="font-bold leading-snug">{migrationBanner.message}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
