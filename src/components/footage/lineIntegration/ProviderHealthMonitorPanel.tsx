import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Database,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {
  ProviderCloudSyncMeta,
  ProviderHealthState,
  ProviderStabilityRecord,
  SocialProviderHealthSnapshot,
  SocialProviderId,
  computeProviderSuccessRate,
  formatQuotaResetCountdown,
} from '../../../services/socialProviderHealthService';
import { SocialDriveServerProxyStatus } from '../../../services/socialDriveAutoUploadService';
import {
  SOCIAL_PROVIDER_HEALTH_MIGRATION_SQL,
  SOCIAL_PROVIDER_HEALTH_TABLE,
} from '../../../constants/socialProviderHealthSql';

interface ProviderHealthMonitorPanelProps {
  serverStatus: SocialDriveServerProxyStatus;
  healthSnapshot: SocialProviderHealthSnapshot;
  cloudSyncMeta: ProviderCloudSyncMeta;
  hasCustomCobaltUrl: boolean;
  isProbing: boolean;
  onRunZeroQuotaProbe: () => void;
  onSyncFromSupabase: () => void;
  onResetHealthStats: () => void;
}

const PROVIDER_META: Record<
  SocialProviderId,
  { name: string; scope: string }
> = {
  TIKWM: { name: 'TikWM', scope: 'TikTok (ฟรี)' },
  RAPIDAPI: { name: 'RapidAPI', scope: 'YT / FB / IG / X / Threads · TT สำรอง' },
  COBALT: { name: 'Cobalt', scope: 'สำรอง (Self-Host)' },
};

function renderStatusMeta(
  state: ProviderHealthState,
  isConfigured: boolean
): {
  label: string;
  textClass: string;
  icon: React.ReactNode;
} {
  if (!isConfigured) {
    return {
      label: 'ยังไม่ตั้งค่า',
      textClass: 'text-slate-400',
      icon: <HelpCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
    };
  }
  switch (state) {
    case 'HEALTHY':
      return {
        label: 'ปกติ',
        textClass: 'text-emerald-700',
        icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
      };
    case 'DEGRADED':
      return {
        label: 'ติดขัดบางส่วน',
        textClass: 'text-amber-700',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />,
      };
    case 'DOWN':
      return {
        label: 'ขัดข้อง / หยุดชั่วคราว',
        textClass: 'text-rose-700',
        icon: <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />,
      };
    default:
      return {
        label: 'รอข้อมูลจริง',
        textClass: 'text-slate-500',
        icon: <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />,
      };
  }
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ProviderHealthMonitorPanel: React.FC<
  ProviderHealthMonitorPanelProps
> = ({
  serverStatus,
  healthSnapshot,
  cloudSyncMeta,
  hasCustomCobaltUrl,
  isProbing,
  onRunZeroQuotaProbe,
  onSyncFromSupabase,
  onResetHealthStats,
}) => {
  const { rapidApiQuota, providers } = healthSnapshot;
  const resetCountdown = formatQuotaResetCountdown(rapidApiQuota);
  const [copiedSql, setCopiedSql] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyMigrationSql = useCallback(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(SOCIAL_PROVIDER_HEALTH_MIGRATION_SQL);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = SOCIAL_PROVIDER_HEALTH_MIGRATION_SQL;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedSql(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedSql(false);
      }, 2500);
    } catch {
      setCopiedSql(false);
    }
  }, []);

  const hasAnyStats =
    Boolean(rapidApiQuota) ||
    (['TIKWM', 'RAPIDAPI', 'COBALT'] as SocialProviderId[]).some(
      (id) =>
        providers[id].successCount > 0 ||
        providers[id].failCount > 0 ||
        providers[id].lastCheckedAt !== null
    );

  const quotaPct =
    rapidApiQuota &&
    rapidApiQuota.limit !== null &&
    rapidApiQuota.limit > 0 &&
    rapidApiQuota.remaining !== null
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((rapidApiQuota.remaining / rapidApiQuota.limit) * 100)
          )
        )
      : null;

  const isCobaltConfigured = serverStatus.cobaltConfigured || hasCustomCobaltUrl;
  const isSyncingCloud = cloudSyncMeta.status === 'SYNCING';

  const rows: Array<{
    id: SocialProviderId;
    record: ProviderStabilityRecord;
    configured: boolean;
  }> = [
    { id: 'TIKWM', record: providers.TIKWM, configured: true },
    {
      id: 'RAPIDAPI',
      record: providers.RAPIDAPI,
      configured: serverStatus.rapidApiConfigured || Boolean(rapidApiQuota),
    },
    { id: 'COBALT', record: providers.COBALT, configured: isCobaltConfigured },
  ];

  return (
    <div className="pt-2.5 border-t border-indigo-100/80 space-y-2.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] min-w-0">
          <Activity className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span className="font-bold text-slate-800 whitespace-nowrap">
            โควตา RapidAPI และความเสถียร Provider
          </span>
          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>
          {cloudSyncMeta.status === 'SYNCED' ? (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 whitespace-nowrap"
              title={
                cloudSyncMeta.targetHost
                  ? `เชื่อมต่อฐานข้อมูล CMS หลัก: ${cloudSyncMeta.targetHost}`
                  : 'เชื่อมต่อฐานข้อมูล CMS หลัก'
              }
            >
              <Cloud className="w-3 h-3 shrink-0" />
              <span>ซิงก์ทีม CMS DB</span>
              {cloudSyncMeta.lastSyncedAt && (
                <span className="font-mono tabular-nums text-slate-400 font-normal">
                  {formatShortTime(cloudSyncMeta.lastSyncedAt)}
                </span>
              )}
            </span>
          ) : cloudSyncMeta.status === 'SYNCING' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 whitespace-nowrap">
              <RefreshCw className="w-3 h-3 animate-spin shrink-0" />
              <span>กำลังซิงก์ทีม...</span>
            </span>
          ) : cloudSyncMeta.status === 'SCHEMA_MISSING' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 whitespace-nowrap">
              <Database className="w-3 h-3 shrink-0" />
              <span>รอสร้างตาราง CMS DB</span>
            </span>
          ) : cloudSyncMeta.status === 'ERROR' ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 whitespace-nowrap">
              <CloudOff className="w-3 h-3 shrink-0" />
              <span>ซิงก์ CMS DB ไม่สำเร็จ</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 whitespace-nowrap">
              <CloudOff className="w-3 h-3 shrink-0" />
              <span>โหมดเครื่องนี้ (ยังไม่ตั้งค่า CMS DB)</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cloudSyncMeta.status !== 'NOT_CONFIGURED' && (
            <button
              type="button"
              onClick={onSyncFromSupabase}
              disabled={isSyncingCloud}
              aria-label="ดึงข้อมูลโควตาและสถานะล่าสุดจากฐานข้อมูล CMS หลัก"
              title={
                cloudSyncMeta.targetHost
                  ? `ดึงโควตาและสถิติล่าสุดของทีมจาก CMS DB (${cloudSyncMeta.targetHost})`
                  : 'ดึงโควตาและสถิติล่าสุดของทีมจากฐานข้อมูล CMS หลัก'
              }
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-55 text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Cloud
                className={`w-3 h-3 text-indigo-600 ${
                  isSyncingCloud ? 'animate-pulse' : ''
                }`}
              />
              <span>ซิงก์ทีม</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRunZeroQuotaProbe}
            disabled={isProbing}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-indigo-200 bg-white hover:bg-indigo-50/80 disabled:opacity-55 text-[11px] font-bold text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
            title="ทดสอบการเชื่อมต่อ TikWM และ Cobalt จริงโดยไม่ยิง RapidAPI (ไม่เสียโควตา)"
          >
            <RefreshCw
              className={`w-3 h-3 ${isProbing ? 'animate-spin' : ''}`}
            />
            <span>เช็คสุขภาพ (ไม่เสียโควตา)</span>
          </button>

          {hasAnyStats && (
            <button
              type="button"
              onClick={onResetHealthStats}
              aria-label="ล้างสถิติความเสถียรและโควตาที่บันทึกไว้"
              title="ล้างสถิติทั้งทีมเพื่อเริ่มนับใหม่"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ล้างสถิติ</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Setup Helper when Primary CMS Supabase is connected but table/RPC not created yet */}
      {cloudSyncMeta.status === 'SCHEMA_MISSING' && (
        <div className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/85 text-amber-950 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-start gap-1.5 min-w-0 flex-1">
            <Database className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0 leading-snug">
              <span className="font-bold">
                ยังไม่พบตาราง{' '}
                <code className="font-mono text-[10px]">
                  {SOCIAL_PROVIDER_HEALTH_TABLE}
                </code>{' '}
                ในฐานข้อมูล CMS หลัก
              </span>
              {cloudSyncMeta.targetHost && (
                <span className="font-mono text-[10px] text-amber-800 ml-1">
                  ({cloudSyncMeta.targetHost})
                </span>
              )}
              <span className="text-amber-800 ml-1">
                — คัดลอก SQL ไปรันใน SQL Editor ของโปรเจกต์นี้ 1 ครั้ง เพื่อแชร์โควตา RapidAPI ร่วมกันทั้งทีม
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyMigrationSql()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/70 text-[11px] font-bold text-amber-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">คัดลอก SQL แล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>คัดลอก SQL</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onSyncFromSupabase}
              disabled={isSyncingCloud}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-200 bg-amber-100/60 hover:bg-amber-100 disabled:opacity-55 text-[11px] font-semibold text-amber-900 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3 h-3 ${isSyncingCloud ? 'animate-spin' : ''}`}
              />
              <span>ตรวจสอบอีกครั้ง</span>
            </button>
          </div>
        </div>
      )}

      {/* Non-destructive Inline Sync Error Notice */}
      {cloudSyncMeta.status === 'ERROR' && cloudSyncMeta.errorMessage && (
        <div className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50/80 text-rose-900 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <CloudOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="truncate">
              ซิงก์ CMS DB{cloudSyncMeta.targetHost ? ` (${cloudSyncMeta.targetHost})` : ''} ไม่สำเร็จ:{' '}
              {cloudSyncMeta.errorMessage}
            </span>
          </div>
          <button
            type="button"
            onClick={onSyncFromSupabase}
            disabled={isSyncingCloud}
            className="text-[11px] font-bold text-rose-700 hover:text-rose-900 underline underline-offset-2 cursor-pointer whitespace-nowrap shrink-0"
          >
            ลองซิงก์ใหม่
          </button>
        </div>
      )}

      {/* RapidAPI Quota Summary Bar */}
      <div
        className={`px-3 py-2 rounded-xl border text-[11px] space-y-1.5 ${
          rapidApiQuota?.status === 'EXHAUSTED' ||
          rapidApiQuota?.status === 'AUTH_ERROR'
            ? 'bg-rose-50/85 border-rose-200 text-rose-900'
            : rapidApiQuota?.status === 'LOW'
            ? 'bg-amber-50/85 border-amber-200 text-amber-900'
            : 'bg-slate-50/90 border-slate-200/80 text-slate-700'
        }`}
      >
        {rapidApiQuota ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold min-w-0">
                {rapidApiQuota.status === 'EXHAUSTED' ||
                rapidApiQuota.status === 'AUTH_ERROR' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                ) : rapidApiQuota.status === 'LOW' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="truncate">
                  {rapidApiQuota.status === 'AUTH_ERROR'
                    ? 'RapidAPI Key ไม่ถูกต้องหรือยังไม่ได้สมัครแพ็กเกจ (401/403)'
                    : rapidApiQuota.status === 'EXHAUSTED'
                    ? 'โควตา RapidAPI หมดแล้ว (HTTP 429)'
                    : rapidApiQuota.status === 'LOW'
                    ? 'โควตา RapidAPI ใกล้หมด'
                    : 'โควตา RapidAPI คงเหลือล่าสุด'}
                </span>
              </div>

              <div className="flex items-center gap-2 font-mono tabular-nums font-bold shrink-0">
                {rapidApiQuota.remaining !== null ? (
                  <span>
                    เหลือ {rapidApiQuota.remaining.toLocaleString()}
                    {rapidApiQuota.limit !== null
                      ? ` / ${rapidApiQuota.limit.toLocaleString()}`
                      : ''}{' '}
                    ครั้ง
                  </span>
                ) : (
                  <span className="text-slate-500 font-normal">
                    ไม่พบ Header โควตา
                  </span>
                )}
                {resetCountdown && (
                  <>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[10px] font-sans font-semibold opacity-85">
                      {resetCountdown}
                    </span>
                  </>
                )}
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-[10px] font-normal opacity-75">
                  อัปเดต {formatShortTime(rapidApiQuota.updatedAt)}
                </span>
              </div>
            </div>

            {quotaPct !== null && (
              <div className="w-full h-1.5 rounded-full bg-white/90 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    rapidApiQuota.status === 'EXHAUSTED' ||
                    rapidApiQuota.status === 'AUTH_ERROR'
                      ? 'bg-rose-500'
                      : rapidApiQuota.status === 'LOW'
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
            <span>
              ยังไม่มีตัวเลขโควตา RapidAPI — ระบบจะอ่านค่าจาก Header อัตโนมัติเมื่อดูดคลิป YT / FB / IG / X / Threads จริง (ไม่เสียโควตาทดสอบ)
            </span>
            <span className="font-mono text-[10px] text-slate-500 shrink-0">
              {serverStatus.rapidApiConfigured
                ? 'RAPIDAPI_KEY ตั้งค่าแล้ว'
                : 'ยังไม่พบ RAPIDAPI_KEY'}
            </span>
          </div>
        )}
      </div>

      {/* Single-Elevation 3-Provider Stability Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/70">
              <th className="py-1.5 px-2.5 font-semibold">Provider</th>
              <th className="py-1.5 px-2.5 font-semibold">สถานะ</th>
              <th className="py-1.5 px-2.5 font-semibold text-right">
                ความเสถียร
              </th>
              <th className="py-1.5 px-2.5 font-semibold text-right">
                เฉลี่ย (ms)
              </th>
              <th className="py-1.5 px-2.5 font-semibold text-right">
                เช็คล่าสุด
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ id, record, configured }) => {
              const meta = PROVIDER_META[id];
              const statusMeta = renderStatusMeta(record.lastStatus, configured);
              const successRate = computeProviderSuccessRate(record);
              const totalCalls = record.successCount + record.failCount;

              return (
                <tr key={id} className="hover:bg-slate-50/60">
                  <td className="py-1.5 px-2.5 whitespace-nowrap">
                    <span className="font-bold text-slate-900">{meta.name}</span>
                    <span className="text-slate-400 ml-1.5">{meta.scope}</span>
                  </td>
                  <td className="py-1.5 px-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {statusMeta.icon}
                      <span
                        className={`font-semibold whitespace-nowrap ${statusMeta.textClass}`}
                      >
                        {statusMeta.label}
                      </span>
                      {record.lastErrorMessage &&
                        record.lastStatus !== 'HEALTHY' && (
                          <span
                            className="text-[10px] text-slate-400 truncate max-w-[180px]"
                            title={record.lastErrorMessage}
                          >
                            ({record.lastErrorMessage})
                          </span>
                        )}
                    </div>
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                    {successRate !== null ? (
                      <span
                        className={
                          successRate >= 85
                            ? 'font-bold text-emerald-700'
                            : successRate >= 60
                            ? 'font-bold text-amber-700'
                            : 'font-bold text-rose-700'
                        }
                      >
                        {successRate}%{' '}
                        <span className="text-slate-400 font-normal">
                          ({record.successCount}/{totalCalls})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {record.avgLatencyMs !== null
                      ? `${record.avgLatencyMs.toLocaleString()} ms`
                      : '—'}
                  </td>
                  <td className="py-1.5 px-2.5 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {formatShortTime(record.lastCheckedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
