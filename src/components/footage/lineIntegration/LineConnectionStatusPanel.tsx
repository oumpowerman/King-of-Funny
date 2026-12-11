import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Link2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { APP_BUILD_LABEL } from '../../../constants/appVersion';
import type { ComputedFootage } from '../../../types/footage.types';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import {
  isPreviewOrDevHostname,
  loadSavedLineProductionOrigin,
  saveLineProductionOriginToCloud,
} from './lineOaProductionUrl';

export interface PublicWebhookProbeResult {
  checked: boolean;
  targetUrl: string | null;
  reachable: boolean;
  status:
    | 'READY'
    | 'AUTH_BLOCKED'
    | 'NOT_DEPLOYED'
    | 'UNREACHABLE'
    | 'PREVIEW_HOST'
    | 'SKIPPED';
  httpStatus?: number | null;
  postStatus?: number | null;
  latencyMs?: number;
  message: string;
}

export interface LineWebhookDiagnosticsResponse {
  ok: boolean;
  checkedAt: string;
  tokenConfigured: boolean;
  secretConfigured: boolean;
  tokenValid: boolean;
  tokenError?: string;
  botProfile: {
    userId?: string;
    basicId?: string;
    displayName?: string;
    pictureUrl?: string;
    chatMode?: string;
  } | null;
  databaseMode: 'supabase' | 'firestore' | 'none';
  databaseConnected: boolean;
  databaseError?: string;
  totalFootagesCount: number | null;
  productionOrigin: string | null;
  productionOriginSource: 'env' | 'cloud_saved' | 'vercel_system' | 'none';
  vercelEnv: string | null;
  publicReachability: PublicWebhookProbeResult;
  recentLineFootages: Array<{
    id: string;
    title: string;
    originalUrl: string;
    hasDriveLink: boolean;
    createdAt: string;
  }>;
}

interface LineConnectionStatusPanelProps {
  isOpen: boolean;
  computedFootage: ComputedFootage[];
  missingDriveCount: number;
  onOpenQuickDriveLinker?: () => void;
  onCloseModal: () => void;
}

export const LineConnectionStatusPanel: React.FC<
  LineConnectionStatusPanelProps
> = ({
  isOpen,
  computedFootage,
  missingDriveCount,
  onOpenQuickDriveLinker,
  onCloseModal,
}) => {
  const [diagnostics, setDiagnostics] =
    useState<LineWebhookDiagnosticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [savedProductionOrigin, setSavedProductionOrigin] = useState<
    string | null
  >(null);
  const [isEditingOrigin, setIsEditingOrigin] = useState(false);
  const [originDraft, setOriginDraft] = useState('');
  const [originSaveError, setOriginSaveError] = useState<string | null>(null);
  const [isSavingOrigin, setIsSavingOrigin] = useState(false);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : '';
  const isCurrentHostPreview = isPreviewOrDevHostname(currentHostname);

  // Canonical Production Origin priority:
  // 1. Server-resolved origin (Env / Cloud saved / VERCEL_PROJECT_PRODUCTION_URL)
  // 2. Client-loaded saved cloud origin
  // 3. Current window origin (only when NOT a Dev/Preview host)
  const canonicalProductionOrigin = useMemo(() => {
    if (diagnostics?.productionOrigin) return diagnostics.productionOrigin;
    if (savedProductionOrigin) return savedProductionOrigin;
    if (!isCurrentHostPreview && currentOrigin) return currentOrigin;
    return null;
  }, [
    diagnostics?.productionOrigin,
    savedProductionOrigin,
    isCurrentHostPreview,
    currentOrigin,
  ]);

  const displayedWebhookUrl = useMemo(() => {
    const base = canonicalProductionOrigin || currentOrigin;
    return base ? `${base}/api/line-webhook` : '/api/line-webhook';
  }, [canonicalProductionOrigin, currentOrigin]);

  const runCheck = useCallback(
    async (explicitTargetOrigin?: string | null) => {
      setIsLoading(true);
      setFetchError(null);
      setAvatarFailed(false);
      try {
        // Resolve cloud-saved production origin & auto-register if currently on real Vercel Production
        let knownOrigin =
          explicitTargetOrigin !== undefined
            ? explicitTargetOrigin
            : await loadSavedLineProductionOrigin();

        if (!knownOrigin && !isCurrentHostPreview && currentOrigin) {
          try {
            knownOrigin = await saveLineProductionOriginToCloud(currentOrigin);
          } catch {
            knownOrigin = currentOrigin;
          }
        }

        if (knownOrigin) {
          setSavedProductionOrigin(knownOrigin);
        }

        const params = new URLSearchParams({ probePublic: '1' });
        if (knownOrigin) {
          params.set('targetOrigin', knownOrigin);
        }

        const res = await fetch(`/api/line-webhook?${params.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        });
        const data = (await res.json()) as LineWebhookDiagnosticsResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(
            data.error || `ไม่สามารถตรวจสอบปลายทาง Webhook ได้ (HTTP ${res.status})`
          );
        }
        setDiagnostics(data);
        if (data.productionOrigin) {
          setSavedProductionOrigin((prev) => prev || data.productionOrigin);
        }
      } catch (err) {
        setFetchError(
          err instanceof Error
            ? err.message
            : 'ไม่สามารถติดต่อปลายทาง /api/line-webhook ได้'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [currentOrigin, isCurrentHostPreview]
  );

  useEffect(() => {
    if (isOpen) {
      void runCheck();
    }
  }, [isOpen, runCheck]);

  const handleCopyWebhookUrl = async () => {
    try {
      await navigator.clipboard.writeText(displayedWebhookUrl);
      setCopiedWebhookUrl(true);
      window.setTimeout(() => setCopiedWebhookUrl(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveProductionOrigin = async (e: React.FormEvent) => {
    e.preventDefault();
    setOriginSaveError(null);
    setIsSavingOrigin(true);
    try {
      const saved = await saveLineProductionOriginToCloud(originDraft);
      setSavedProductionOrigin(saved);
      setIsEditingOrigin(false);
      await runCheck(saved);
    } catch (err) {
      setOriginSaveError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกโดเมนหลักได้'
      );
    } finally {
      setIsSavingOrigin(false);
    }
  };

  const recentLineClips = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        title: string;
        originalUrl: string;
        hasDriveLink: boolean;
        createdAt: string;
      }
    >();

    for (const ft of computedFootage) {
      if (
        /LINE/i.test(ft.mascotNotes || '') ||
        /LINE/i.test(ft.title || '')
      ) {
        map.set(ft.id, {
          id: ft.id,
          title: ft.title,
          originalUrl: ft.originalUrl || '',
          hasDriveLink: hasRealDriveLink(ft.driveFileUrl),
          createdAt: ft.createdAt || '',
        });
      }
    }

    if (diagnostics?.recentLineFootages) {
      for (const item of diagnostics.recentLineFootages) {
        if (!map.has(item.id)) {
          map.set(item.id, item);
        }
      }
    }

    return Array.from(map.values()).slice(0, 5);
  }, [computedFootage, diagnostics]);

  const checkedTimeLabel = useMemo(() => {
    if (!diagnostics?.checkedAt) return '';
    try {
      return new Date(diagnostics.checkedAt).toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return '';
    }
  }, [diagnostics?.checkedAt]);

  const publicProbe = diagnostics?.publicReachability;

  return (
    <div className="space-y-3.5">
      {/* 0. Preview / Dev Environment Warning (when not on Vercel Production) */}
      {isCurrentHostPreview && (
        <div className="ios-glass-card border border-amber-200/90 bg-gradient-to-r from-amber-50/85 via-white/90 to-sky-50/75 rounded-2xl px-3.5 py-2.5 flex items-start gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="min-w-0 space-y-0.5">
            <div className="font-extrabold text-slate-900">
              กำลังเปิดจากหน้าทดสอบชั่วคราว (Dev / Preview)
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              {canonicalProductionOrigin
                ? 'ระบบล็อกลิงก์ Webhook ด้านล่างให้ชี้ไปยังโดเมน Vercel Production หลักแล้ว — เมื่อ Deploy เวอร์ชันใหม่บน Vercel ลิงก์นี้จะไม่เปลี่ยน'
                : 'ห้ามนำโดเมนหน้าทดสอบนี้ไปผูกใน LINE Developers ให้ปักหมุดโดเมน Vercel Production หลักด้านล่างก่อน (เมื่อ Deploy เวอร์ชันใหม่ ลิงก์ Production จะคงที่ตลอด)'}
            </p>
          </div>
        </div>
      )}

      {/* 1. Live 4-Point Connection Status Card */}
      <section className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isLoading ? (
              <span className="w-6 h-6 rounded-lg bg-indigo-100/80 text-indigo-600 flex items-center justify-center shrink-0">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              </span>
            ) : diagnostics?.ok ? (
              <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
            ) : (
              <span className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-3.5 h-3.5" />
              </span>
            )}

            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                {isLoading
                  ? 'กำลังตรวจสอบ LINE Token, Webhook สาธารณะ และฐานข้อมูล...'
                  : diagnostics?.ok
                  ? 'เชื่อมต่อ LINE OA พร้อมใช้งานจริง'
                  : 'ยังเชื่อมไม่สมบูรณ์ — ตรวจสอบรายการด้านล่าง'}
              </div>
              <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                {APP_BUILD_LABEL}
                {checkedTimeLabel && !isLoading ? ` · ตรวจล่าสุด ${checkedTimeLabel}` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runCheck()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 hover:bg-indigo-50 text-indigo-700 border border-indigo-200/85 text-xs font-bold transition-colors cursor-pointer disabled:opacity-55 shrink-0"
            title="ตรวจสอบ Token, ลิงก์สาธารณะ และฐานข้อมูลอีกครั้ง"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>ตรวจสอบอีกครั้ง</span>
          </button>
        </div>

        {fetchError && (
          <div className="rounded-xl bg-rose-50/90 border border-rose-200 px-3 py-2 text-xs text-rose-800 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate">{fetchError}</span>
            <button
              type="button"
              onClick={() => void runCheck()}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              ลองใหม่
            </button>
          </div>
        )}

        {isLoading && !diagnostics ? (
          <div className="space-y-2 pt-1">
            <div className="h-10 rounded-xl bg-indigo-50/70 animate-pulse" />
            <div className="h-10 rounded-xl bg-indigo-50/70 animate-pulse" />
            <div className="h-10 rounded-xl bg-indigo-50/70 animate-pulse" />
            <div className="h-10 rounded-xl bg-indigo-50/70 animate-pulse" />
          </div>
        ) : (
          diagnostics && (
            <div className="divide-y divide-indigo-100/75 text-xs">
              {/* Row 1: LINE Bot Token & Real Bot Info */}
              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {diagnostics.botProfile?.pictureUrl && !avatarFailed ? (
                    <img
                      src={diagnostics.botProfile.pictureUrl}
                      alt={diagnostics.botProfile.displayName || 'LINE Bot'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-7 h-7 rounded-lg object-cover border border-indigo-100 shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/80 flex items-center justify-center shrink-0">
                      <Bot className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      {diagnostics.botProfile?.displayName
                        ? `บอท: ${diagnostics.botProfile.displayName}`
                        : 'LINE Channel Access Token'}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {diagnostics.botProfile?.basicId
                        ? diagnostics.botProfile.basicId
                        : diagnostics.tokenError ||
                          (diagnostics.tokenConfigured
                            ? 'ตั้งค่า Token แล้ว'
                            : 'ยังไม่พบ LINE_CHANNEL_ACCESS_TOKEN บนเซิร์ฟเวอร์')}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                    diagnostics.tokenValid ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {diagnostics.tokenValid ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ยืนยันตัวตนผ่าน</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>
                        {diagnostics.tokenConfigured ? 'Token ไม่ผ่าน' : 'ยังไม่ได้ตั้งค่า'}
                      </span>
                    </>
                  )}
                </span>
              </div>

              {/* Row 2: Webhook Signature Secret */}
              <div className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      LINE Channel Secret (ยืนยันลายเซ็น Webhook)
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono truncate">
                      {diagnostics.secretConfigured
                        ? 'เปิดใช้การตรวจสอบ x-line-signature แล้ว'
                        : 'ยังไม่พบ LINE_CHANNEL_SECRET บนเซิร์ฟเวอร์'}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                    diagnostics.secretConfigured
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  {diagnostics.secretConfigured ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>พร้อมรับคำสั่ง</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>รอตั้งค่า Secret</span>
                    </>
                  )}
                </span>
              </div>

              {/* Row 3: Public Webhook Reachability Check */}
              <div className="py-2.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/80 flex items-center justify-center shrink-0 mt-0.5">
                    <Globe className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      การเข้าถึงลิงก์สาธารณะสำหรับ LINE
                    </div>
                    <div className="text-[11px] text-slate-500 leading-relaxed">
                      {publicProbe?.message || 'ยังไม่ได้ตรวจสอบปลายทางสาธารณะ'}
                      {publicProbe?.latencyMs !== undefined && (
                        <span className="font-mono tabular-nums text-slate-400">
                          {' '}
                          · {publicProbe.latencyMs}ms
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 mt-0.5 ${
                    publicProbe?.reachable
                      ? 'text-emerald-700'
                      : publicProbe?.status === 'SKIPPED' ||
                        publicProbe?.status === 'PREVIEW_HOST'
                      ? 'text-amber-700'
                      : 'text-rose-700'
                  }`}
                >
                  {publicProbe?.reachable ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>รับ LINE ได้จริง</span>
                    </>
                  ) : publicProbe?.status === 'AUTH_BLOCKED' ? (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ติด Protection</span>
                    </>
                  ) : publicProbe?.status === 'NOT_DEPLOYED' ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>ยังไม่ Deploy</span>
                    </>
                  ) : publicProbe?.status === 'SKIPPED' ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>รอระบุโดเมน</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ยังเข้าไม่ถึง</span>
                    </>
                  )}
                </span>
              </div>

              {/* Row 4: Target Database Readiness */}
              <div className="pt-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-pink-50 text-pink-700 border border-pink-200/80 flex items-center justify-center shrink-0">
                    <Database className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 truncate">
                      ฐานข้อมูลปลายทาง (
                      {diagnostics.databaseMode === 'supabase'
                        ? 'Supabase · cms_footages'
                        : diagnostics.databaseMode === 'firestore'
                        ? 'Cloud Firestore'
                        : 'ยังไม่ได้เชื่อมต่อ'}
                      )
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums truncate">
                      {diagnostics.databaseConnected
                        ? `เชื่อมต่อสำเร็จ · ทั้งหมด ${(
                            diagnostics.totalFootagesCount ?? 0
                          ).toLocaleString()} คลิป`
                        : diagnostics.databaseError || 'กรุณาตรวจสอบการตั้งค่าฐานข้อมูล'}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 font-bold shrink-0 ${
                    diagnostics.databaseConnected
                      ? 'text-emerald-700'
                      : 'text-rose-700'
                  }`}
                >
                  {diagnostics.databaseConnected ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>พร้อมบันทึก</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>ขาดการเชื่อมต่อ</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          )
        )}
      </section>

      {/* 2. Fixed Production Webhook URL & Setup */}
      <section className="ios-glass-card border border-sky-200/85 bg-gradient-to-br from-sky-50/75 via-white/90 to-indigo-50/70 rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {canonicalProductionOrigin
                ? 'ลิงก์ Webhook หลักบน Vercel Production (คงที่ทุก Deploy Version)'
                : 'ลิงก์ Webhook ตรงของเว็บแอป (กรุณาปักหมุดโดเมน Vercel Production)'}
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              อัปเดตเวอร์ชันใหม่บน Vercel ไม่ต้องแก้ลิงก์ใน LINE Developers ใหม่ — ใช้ลิงก์ Production เดิมได้ตลอด
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setOriginDraft(canonicalProductionOrigin || '');
                setOriginSaveError(null);
                setIsEditingOrigin((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/85 hover:bg-indigo-50 border border-indigo-200/80 text-[11px] font-bold text-indigo-700 cursor-pointer transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>
                {canonicalProductionOrigin ? 'แก้โดเมนหลัก' : 'ปักหมุดโดเมน Vercel'}
              </span>
            </button>
            <a
              href="https://developers.line.biz/console/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 shrink-0"
            >
              <span>LINE Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {isEditingOrigin && (
          <form
            onSubmit={(e) => void handleSaveProductionOrigin(e)}
            className="bg-white/90 border border-indigo-200/85 rounded-xl p-2.5 space-y-2"
          >
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="url"
                value={originDraft}
                onChange={(e) => setOriginDraft(e.target.value)}
                placeholder="https://your-project.vercel.app"
                className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-slate-50 border border-indigo-200/80 rounded-lg focus:outline-none focus:bg-white focus:border-indigo-500"
              />
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="submit"
                  disabled={isSavingOrigin || !originDraft.trim()}
                  className="px-3 py-1.5 rounded-lg ios-primary-btn disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {isSavingOrigin ? 'กำลังบันทึก...' : 'บันทึก & ทดสอบ'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingOrigin(false)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
            {originSaveError && (
              <div className="text-[11px] text-rose-700 font-semibold">
                {originSaveError}
              </div>
            )}
          </form>
        )}

        <div className="flex items-center gap-2 bg-white/90 border border-indigo-200/80 rounded-xl px-3 py-2">
          <Link2 className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <code className="flex-1 min-w-0 truncate text-[11px] sm:text-xs font-mono text-slate-800 select-all">
            {displayedWebhookUrl}
          </code>
          <button
            type="button"
            onClick={() => void handleCopyWebhookUrl()}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              copiedWebhookUrl
                ? 'bg-emerald-600 text-white'
                : 'ios-primary-btn text-white hover:opacity-95'
            }`}
          >
            {copiedWebhookUrl ? (
              <>
                <Check className="w-3 h-3" />
                <span>คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>คัดลอกลิงก์</span>
              </>
            )}
          </button>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-slate-700">
          <li className="rounded-xl bg-white/75 px-3 py-2">
            <div className="font-bold text-slate-900">1. ตั้งค่า Secrets บน Vercel</div>
            <div className="text-slate-600 mt-0.5 leading-relaxed">
              ใส่{' '}
              <code className="font-mono text-indigo-700">
                LINE_CHANNEL_ACCESS_TOKEN
              </code>{' '}
              และ{' '}
              <code className="font-mono text-indigo-700">
                LINE_CHANNEL_SECRET
              </code>{' '}
              ใน Environment Variables แล้ว Redeploy
            </div>
          </li>
          <li className="rounded-xl bg-white/75 px-3 py-2">
            <div className="font-bold text-slate-900">2. วาง Webhook URL ครั้งเดียว</div>
            <div className="text-slate-600 mt-0.5 leading-relaxed">
              นำลิงก์ Vercel Production ด้านบนไปวางในแท็บ <b>Messaging API</b> ของ LINE Developers
            </div>
          </li>
          <li className="rounded-xl bg-white/75 px-3 py-2">
            <div className="font-bold text-slate-900">3. กด Verify & Use webhook</div>
            <div className="text-slate-600 mt-0.5 leading-relaxed">
              กด <b>Verify</b> ให้ขึ้น Success แล้วเปิด Use webhook (อัปเดตเวอร์ชันครั้งต่อไปใช้ต่อได้เลย)
            </div>
          </li>
        </ol>
      </section>

      {/* 3. Recent LINE Clips List */}
      <section className="ios-glass-card border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-extrabold text-slate-900">
            คลิปล่าสุดที่ส่งจาก LINE OA{' '}
            <span className="font-mono tabular-nums text-indigo-600">
              ({recentLineClips.length})
            </span>
          </div>

          {onOpenQuickDriveLinker && missingDriveCount > 0 && (
            <button
              type="button"
              onClick={() => {
                onCloseModal();
                onOpenQuickDriveLinker();
              }}
              className="px-3 py-1 rounded-xl bg-amber-100 hover:bg-amber-200/80 text-amber-900 border border-amber-200 text-xs font-bold font-mono tabular-nums transition-colors cursor-pointer shrink-0"
            >
              เปิดคิววางลิงก์ Drive ({missingDriveCount.toLocaleString()})
            </button>
          )}
        </div>

        {recentLineClips.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-500">
            ยังไม่มีคลิปที่บันทึกผ่าน LINE OA — ลองพิมพ์{' '}
            <code className="font-mono font-bold text-indigo-700">#ฟุต</code>{' '}
            พร้อมลิงก์ในแชทหรือแท็บทดสอบคำสั่ง
          </div>
        ) : (
          <div className="divide-y divide-indigo-100/75">
            {recentLineClips.map((clip) => (
              <div
                key={clip.id}
                className="py-2 flex items-center justify-between gap-2.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="font-mono tabular-nums font-bold text-indigo-700 shrink-0">
                    {clip.id}
                  </span>
                  <span className="font-semibold text-slate-800 truncate">
                    {clip.title}
                  </span>
                </div>

                <span
                  className={`text-[11px] font-bold shrink-0 ${
                    clip.hasDriveLink ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {clip.hasDriveLink ? 'พร้อมใช้' : 'รอใส่ Drive'}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
