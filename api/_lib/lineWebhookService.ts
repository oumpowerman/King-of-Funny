import type { IncomingMessage } from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { parseLineFootageCommand } from './lineCommandParser.js';
import { assertSafePublicUrl } from './socialProxyHelpers.js';

export interface LineBotProfile {
  userId?: string;
  basicId?: string;
  displayName?: string;
  pictureUrl?: string;
  chatMode?: string;
  markAsReadMode?: string;
}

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

export interface LineWebhookDiagnostics {
  ok: boolean;
  checkedAt: string;
  tokenConfigured: boolean;
  secretConfigured: boolean;
  tokenValid: boolean;
  tokenError?: string;
  botProfile: LineBotProfile | null;
  databaseMode: 'supabase' | 'firestore' | 'none';
  databaseConnected: boolean;
  databaseError?: string;
  totalFootagesCount: number | null;
  productionOrigin: string | null;
  productionOriginSource:
    | 'env'
    | 'cloud_saved'
    | 'vercel_system'
    | 'none';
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

interface FirebaseAppletFile {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

interface SupabaseServerTarget {
  url: string;
  key: string;
  source: 'env_service_role' | 'env_anon' | 'firestore_bootstrap';
}

interface LineWebhookEvent {
  type?: string;
  replyToken?: string;
  message?: {
    type?: string;
    text?: string;
  };
}

const MAX_WEBHOOK_BODY_BYTES = 512 * 1024;
const LINE_API_TIMEOUT_MS = 6_000;

function readFirebaseConfigFromDisk(): FirebaseAppletFile {
  try {
    const filePath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(raw) as FirebaseAppletFile;
    }
  } catch {
    // ignore if absent
  }
  return {};
}

function getFirestoreTarget(): {
  projectId: string;
  apiKey: string;
  databaseId: string;
} | null {
  const fileCfg = readFirebaseConfigFromDisk();
  const projectId = (process.env.VITE_FIREBASE_PROJECT_ID || fileCfg.projectId || '').trim();
  const apiKey = (process.env.VITE_FIREBASE_API_KEY || fileCfg.apiKey || '').trim();
  const databaseId = (
    process.env.VITE_FIREBASE_DATABASE_ID ||
    fileCfg.firestoreDatabaseId ||
    '(default)'
  ).trim();

  if (!projectId || !apiKey) return null;
  return { projectId, apiKey, databaseId };
}

function getFirestoreBaseUrl(target: {
  projectId: string;
  databaseId: string;
}): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    target.projectId
  )}/databases/${encodeURIComponent(target.databaseId)}/documents`;
}

async function resolveSupabaseTarget(): Promise<SupabaseServerTarget | null> {
  const envUrl = (
    process.env.CMS_SUPABASE_URL ||
    process.env.VITE_CMS_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (
    process.env.CMS_SUPABASE_ANON_KEY ||
    process.env.VITE_CMS_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (envUrl && (serviceKey || anonKey)) {
    return {
      url: envUrl,
      key: serviceKey || anonKey,
      source: serviceKey ? 'env_service_role' : 'env_anon',
    };
  }

  // Fallback discovery from Firestore system_settings/cms_supabase_db_config
  const fsTarget = getFirestoreTarget();
  if (!fsTarget) return null;

  try {
    const url = `${getFirestoreBaseUrl(
      fsTarget
    )}/system_settings/cms_supabase_db_config?key=${encodeURIComponent(
      fsTarget.apiKey
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      fields?: {
        url?: { stringValue?: string };
        anonKey?: { stringValue?: string };
        enabled?: { booleanValue?: boolean };
      };
    };
    const enabled = payload.fields?.enabled?.booleanValue ?? true;
    const remoteUrl = (payload.fields?.url?.stringValue || '').trim().replace(/\/+$/, '');
    const remoteKey = (payload.fields?.anonKey?.stringValue || '').trim();
    if (enabled && remoteUrl && remoteKey) {
      return {
        url: remoteUrl,
        key: remoteKey,
        source: 'firestore_bootstrap',
      };
    }
  } catch {
    // ignore discovery error
  }

  return null;
}

function createServerSupabaseClient(
  target: SupabaseServerTarget
): SupabaseClient {
  return createClient(target.url, target.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function readRawBodyBuffer(req: IncomingMessage): Promise<Buffer> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (typeof preParsed === 'string') {
    return Buffer.from(preParsed, 'utf8');
  }
  if (Buffer.isBuffer(preParsed)) {
    return preParsed;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_WEBHOOK_BODY_BYTES) {
      throw new Error('Request payload exceeds limit');
    }
    chunks.push(buf);
  }

  if (chunks.length > 0) {
    return Buffer.concat(chunks);
  }

  if (preParsed && typeof preParsed === 'object') {
    return Buffer.from(JSON.stringify(preParsed), 'utf8');
  }

  return Buffer.alloc(0);
}

export function verifyLineSignature(
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  channelSecret: string
): boolean {
  const headerVal = Array.isArray(signatureHeader)
    ? signatureHeader[0]
    : signatureHeader;
  if (!headerVal || !channelSecret) return false;

  const expectedDigest = crypto
    .createHmac('sha256', channelSecret)
    .update(rawBody)
    .digest('base64');

  const sigBuf = Buffer.from(headerVal.trim(), 'utf8');
  const expectedBuf = Buffer.from(expectedDigest, 'utf8');
  if (sigBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

async function fetchLineBotInfo(
  channelAccessToken: string
): Promise<{ valid: boolean; profile: LineBotProfile | null; error?: string }> {
  try {
    const res = await fetch('https://api.line.me/v2/bot/info', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${channelAccessToken}`,
      },
      signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        valid: false,
        profile: null,
        error:
          res.status === 401
            ? 'LINE Channel Access Token ไม่ถูกต้องหรือหมดอายุ (HTTP 401)'
            : `LINE API ตอบกลับ HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''}`,
      };
    }

    const data = (await res.json()) as LineBotProfile;
    return {
      valid: true,
      profile: {
        userId: data.userId,
        basicId: data.basicId,
        displayName: data.displayName,
        pictureUrl: data.pictureUrl,
        chatMode: data.chatMode,
        markAsReadMode: data.markAsReadMode,
      },
    };
  } catch (err) {
    return {
      valid: false,
      profile: null,
      error:
        err instanceof Error
          ? `เชื่อมต่อ LINE API ไม่สำเร็จ: ${err.message}`
          : 'เชื่อมต่อ LINE API ไม่สำเร็จ',
    };
  }
}

function isLineOriginatedRecord(record: Record<string, unknown>): boolean {
  const notes = String(record.mascotNotes || '');
  const title = String(record.title || '');
  const sourceChannel = String(record.createdVia || '');
  return (
    sourceChannel === 'LINE_OA' ||
    /LINE/i.test(notes) ||
    /LINE/i.test(title)
  );
}

export function isPreviewOrDevHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.run.app') ||
    host.includes('-git-')
  ) {
    return true;
  }
  return false;
}

function normalizeOriginString(raw: string | undefined | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

async function readSavedProductionOrigin(
  supaTarget: SupabaseServerTarget | null
): Promise<string | null> {
  if (supaTarget) {
    try {
      const client = createServerSupabaseClient(supaTarget);
      const { data } = await client
        .from('cms_system_settings')
        .select('data')
        .eq('id', 'line_oa_config')
        .maybeSingle();
      const rawOrigin = (data?.data as { productionOrigin?: string } | null)
        ?.productionOrigin;
      const normalized = normalizeOriginString(rawOrigin);
      if (normalized) return normalized;
    } catch {
      // fallback to Firestore check
    }
  }

  const fsTarget = getFirestoreTarget();
  if (!fsTarget) return null;

  try {
    const url = `${getFirestoreBaseUrl(
      fsTarget
    )}/system_settings/line_oa_config?key=${encodeURIComponent(
      fsTarget.apiKey
    )}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      fields?: {
        productionOrigin?: { stringValue?: string };
      };
    };
    return normalizeOriginString(payload.fields?.productionOrigin?.stringValue);
  } catch {
    return null;
  }
}

async function resolveCanonicalProductionOrigin(
  supaTarget: SupabaseServerTarget | null
): Promise<{
  origin: string | null;
  source: LineWebhookDiagnostics['productionOriginSource'];
}> {
  const envOrigin = normalizeOriginString(
    process.env.PUBLIC_APP_URL || process.env.VITE_PUBLIC_APP_URL
  );
  if (envOrigin) {
    return { origin: envOrigin, source: 'env' };
  }

  const savedOrigin = await readSavedProductionOrigin(supaTarget);
  if (savedOrigin) {
    return { origin: savedOrigin, source: 'cloud_saved' };
  }

  const vercelProdHost = normalizeOriginString(
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      (process.env.VERCEL_ENV === 'production' ? process.env.VERCEL_URL : '')
  );
  if (vercelProdHost) {
    return { origin: vercelProdHost, source: 'vercel_system' };
  }

  return { origin: null, source: 'none' };
}

export async function probePublicWebhookEndpoint(
  rawOrigin: string
): Promise<PublicWebhookProbeResult> {
  const normalizedOrigin = normalizeOriginString(rawOrigin);
  if (!normalizedOrigin) {
    return {
      checked: false,
      targetUrl: null,
      reachable: false,
      status: 'SKIPPED',
      message: 'ยังไม่ได้กำหนดโดเมน Production สำหรับทดสอบภายนอก',
    };
  }

  const candidateUrl = `${normalizedOrigin}/api/line-webhook`;
  let safeUrl: URL;
  try {
    safeUrl = await assertSafePublicUrl(candidateUrl);
  } catch (err) {
    return {
      checked: true,
      targetUrl: candidateUrl,
      reachable: false,
      status: 'PREVIEW_HOST',
      message:
        err instanceof Error
          ? err.message
          : 'โดเมนนี้เป็นโฮสต์ทดสอบภายใน ไม่สามารถให้ LINE Messaging API เรียกจากภายนอกได้',
    };
  }

  if (isPreviewOrDevHost(safeUrl.hostname)) {
    return {
      checked: true,
      targetUrl: safeUrl.toString(),
      reachable: false,
      status: 'PREVIEW_HOST',
      message:
        'ลิงก์นี้เป็นหน้าทดสอบชั่วคราว (Preview/Dev) แนะนำให้ใช้โดเมน Vercel Production หลักเพื่อให้ LINE เรียกใช้งานได้คงที่',
    };
  }

  const startedAt = Date.now();
  try {
    // 1. Unauthenticated external GET (with probePublic=0 to prevent recursive loops)
    const getRes = await fetch(`${safeUrl.origin}/api/line-webhook?probePublic=0`, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Accept: 'application/json',
        'x-line-probe-hop': '1',
      },
      signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
    });

    const getContentType = (getRes.headers.get('content-type') || '').toLowerCase();
    if (
      getRes.status === 301 ||
      getRes.status === 302 ||
      getRes.status === 307 ||
      getRes.status === 308 ||
      ((getRes.status === 401 || getRes.status === 403) &&
        !getContentType.includes('application/json')) ||
      getContentType.includes('text/html')
    ) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: false,
        status: 'AUTH_BLOCKED',
        httpStatus: getRes.status,
        latencyMs: Date.now() - startedAt,
        message:
          'ปลายทางติด Vercel Deployment Protection / SSO Login ทำให้เซิร์ฟเวอร์ LINE เรียกเข้าไม่ได้ — กรุณาปิด Deployment Protection หรือยกเว้นการล็อกอินสำหรับหน้า Production',
      };
    }

    if (getRes.status === 404) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: false,
        status: 'NOT_DEPLOYED',
        httpStatus: 404,
        latencyMs: Date.now() - startedAt,
        message:
          'ยังไม่พบปลายทาง /api/line-webhook บนโดเมน Production (กรุณากด Deploy เวอร์ชันล่าสุดขึ้น Vercel ก่อน)',
      };
    }

    if (!getRes.ok || !getContentType.includes('application/json')) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: false,
        status: 'UNREACHABLE',
        httpStatus: getRes.status,
        latencyMs: Date.now() - startedAt,
        message: `ปลายทางตอบกลับ HTTP ${getRes.status} (ไม่ใช่ JSON ของ Webhook)`,
      };
    }

    // 2. Unauthenticated external POST { events: [] } to verify LINE Verify route behavior
    const postRes = await fetch(`${safeUrl.origin}/api/line-webhook`, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-line-probe-hop': '1',
      },
      body: JSON.stringify({ events: [] }),
      signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
    });

    const latencyMs = Date.now() - startedAt;
    const postContentType = (postRes.headers.get('content-type') || '').toLowerCase();
    const postJson = postContentType.includes('application/json')
      ? ((await postRes.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
        } | null)
      : null;

    if (postRes.status === 200 && postJson?.ok) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: true,
        status: 'READY',
        httpStatus: getRes.status,
        postStatus: postRes.status,
        latencyMs,
        message:
          'ลิงก์สาธารณะพร้อมรับสัญญาณจาก LINE Messaging API แล้ว (ตอบกลับ JSON ปกติ)',
      };
    }

    if (
      postRes.status === 401 &&
      postJson?.error === 'Invalid LINE webhook signature'
    ) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: true,
        status: 'READY',
        httpStatus: getRes.status,
        postStatus: postRes.status,
        latencyMs,
        message:
          'ลิงก์สาธารณะพร้อมรับ LINE แล้ว (ระบบตรวจสอบลายเซ็น x-line-signature ทำงานปกติ)',
      };
    }

    if (
      (postRes.status === 401 || postRes.status === 403) &&
      !postContentType.includes('application/json')
    ) {
      return {
        checked: true,
        targetUrl: safeUrl.toString(),
        reachable: false,
        status: 'AUTH_BLOCKED',
        httpStatus: getRes.status,
        postStatus: postRes.status,
        latencyMs,
        message:
          'คำขอ POST ติด Vercel Deployment Protection — กรุณาปิด Protection เพื่อให้ LINE Verify ผ่าน',
      };
    }

    return {
      checked: true,
      targetUrl: safeUrl.toString(),
      reachable: false,
      status: postRes.status === 404 ? 'NOT_DEPLOYED' : 'UNREACHABLE',
      httpStatus: getRes.status,
      postStatus: postRes.status,
      latencyMs,
      message: `ปลายทาง POST ตอบกลับ HTTP ${postRes.status}`,
    };
  } catch (err) {
    return {
      checked: true,
      targetUrl: safeUrl.toString(),
      reachable: false,
      status: 'UNREACHABLE',
      latencyMs: Date.now() - startedAt,
      message:
        err instanceof Error
          ? `ไม่สามารถเชื่อมต่อไปยังลิงก์สาธารณะได้: ${err.message}`
          : 'ไม่สามารถเชื่อมต่อไปยังลิงก์สาธารณะได้',
    };
  }
}

export async function runLineWebhookDiagnostics(options?: {
  probePublic?: boolean;
  probeOriginOverride?: string;
}): Promise<LineWebhookDiagnostics> {
  const token = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();
  const secret = (process.env.LINE_CHANNEL_SECRET || '').trim();
  const tokenConfigured = Boolean(token);
  const secretConfigured = Boolean(secret);

  let tokenValid = false;
  let tokenError: string | undefined;
  let botProfile: LineBotProfile | null = null;

  if (tokenConfigured) {
    const botCheck = await fetchLineBotInfo(token);
    tokenValid = botCheck.valid;
    tokenError = botCheck.error;
    botProfile = botCheck.profile;
  }

  let databaseMode: 'supabase' | 'firestore' | 'none' = 'none';
  let databaseConnected = false;
  let databaseError: string | undefined;
  let totalFootagesCount: number | null = null;
  let recentLineFootages: LineWebhookDiagnostics['recentLineFootages'] = [];

  const supaTarget = await resolveSupabaseTarget();
  const resolvedProd = await resolveCanonicalProductionOrigin(supaTarget);
  if (supaTarget) {
    databaseMode = 'supabase';
    try {
      const client = createServerSupabaseClient(supaTarget);
      const { count, error: countErr } = await client
        .from('cms_footages')
        .select('id', { count: 'exact', head: true });

      if (countErr) {
        throw new Error(countErr.message);
      }

      databaseConnected = true;
      totalFootagesCount = typeof count === 'number' ? count : 0;

      const { data: recentRows } = await client
        .from('cms_footages')
        .select('id, updated_at, data')
        .order('updated_at', { ascending: false })
        .limit(40);

      if (Array.isArray(recentRows)) {
        recentLineFootages = recentRows
          .map((row) => row.data as Record<string, unknown> | null)
          .filter((d): d is Record<string, unknown> => Boolean(d && isLineOriginatedRecord(d)))
          .slice(0, 5)
          .map((d) => ({
            id: String(d.id || ''),
            title: String(d.title || 'คลิปจาก LINE'),
            originalUrl: String(d.originalUrl || ''),
            hasDriveLink: Boolean(String(d.driveFileUrl || '').trim()),
            createdAt: String(d.createdAt || ''),
          }));
      }
    } catch (err) {
      databaseError =
        err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Supabase CMS ได้';
    }
  } else {
    const fsTarget = getFirestoreTarget();
    if (fsTarget) {
      databaseMode = 'firestore';
      try {
        const listUrl = `${getFirestoreBaseUrl(
          fsTarget
        )}/footages?pageSize=20&key=${encodeURIComponent(fsTarget.apiKey)}`;
        const res = await fetch(listUrl, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) {
          throw new Error(`Firestore HTTP ${res.status}`);
        }
        databaseConnected = true;
        const payload = (await res.json()) as {
          documents?: Array<{ fields?: Record<string, { stringValue?: string }> }>;
        };
        const docs = payload.documents || [];
        totalFootagesCount = docs.length;
        recentLineFootages = docs
          .map((doc) => ({
            id: doc.fields?.id?.stringValue || '',
            title: doc.fields?.title?.stringValue || 'คลิปจาก LINE',
            originalUrl: doc.fields?.originalUrl?.stringValue || '',
            hasDriveLink: Boolean((doc.fields?.driveFileUrl?.stringValue || '').trim()),
            createdAt: doc.fields?.createdAt?.stringValue || '',
            mascotNotes: doc.fields?.mascotNotes?.stringValue || '',
          }))
          .filter((item) => /LINE/i.test(item.mascotNotes) || /LINE/i.test(item.title))
          .slice(0, 5)
          .map(({ id, title, originalUrl, hasDriveLink, createdAt }) => ({
            id,
            title,
            originalUrl,
            hasDriveLink,
            createdAt,
          }));
      } catch (err) {
        databaseError =
          err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Firestore ได้';
      }
    }
  }

  const probeTargetOrigin =
    normalizeOriginString(options?.probeOriginOverride) || resolvedProd.origin;
  const publicReachability: PublicWebhookProbeResult = options?.probePublic
    ? probeTargetOrigin
      ? await probePublicWebhookEndpoint(probeTargetOrigin)
      : {
          checked: false,
          targetUrl: null,
          reachable: false,
          status: 'SKIPPED',
          message:
            'ยังไม่ได้ระบุโดเมน Vercel Production (สามารถกดปักหมุดโดเมนหลักเพื่อทดสอบการเข้าถึงจากภายนอก)',
        }
    : {
        checked: false,
        targetUrl: probeTargetOrigin
          ? `${probeTargetOrigin}/api/line-webhook`
          : null,
        reachable: false,
        status: 'SKIPPED',
        message: 'ข้ามการตรวจสอบภายนอกในคำขอนี้',
      };

  return {
    ok:
      tokenConfigured &&
      tokenValid &&
      secretConfigured &&
      databaseConnected &&
      (!options?.probePublic || publicReachability.reachable),
    checkedAt: new Date().toISOString(),
    tokenConfigured,
    secretConfigured,
    tokenValid,
    tokenError,
    botProfile,
    databaseMode,
    databaseConnected,
    databaseError,
    totalFootagesCount,
    productionOrigin: resolvedProd.origin,
    productionOriginSource: resolvedProd.source,
    vercelEnv: process.env.VERCEL_ENV || null,
    publicReachability,
    recentLineFootages,
  };
}

function getBangkokDateString(): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return parts;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function buildSafeStandardFileName(id: string, title: string): string {
  const safeTitle =
    title
      .trim()
      .replace(/[\\/:*?"<>|]/g, '_')
      .replace(/\s+/g, '_')
      .slice(0, 80) || 'clip';
  return `${id}_${safeTitle}.mp4`;
}

function computeNextClpId(existingIds: string[]): string {
  let maxNumber = 0;
  for (let i = 0; i < existingIds.length; i++) {
    const match = existingIds[i].match(/^(?:CLP|FT)-(\d+)$/i);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNumber) maxNumber = n;
    }
  }
  const nextNum = maxNumber + 1;
  return `CLP-${String(nextNum).padStart(4, '0')}`;
}

async function createFootageViaSupabase(
  client: SupabaseClient,
  payload: { title: string; originalUrl: string; mascotNotes: string }
): Promise<{ id: string; title: string; standardFileName: string }> {
  const { data: idRows, error: idErr } = await client
    .from('cms_footages')
    .select('id')
    .limit(5000);

  if (idErr) {
    throw new Error(idErr.message);
  }

  const existingIds = Array.isArray(idRows)
    ? idRows.map((r) => String(r.id || ''))
    : [];
  const nextId = computeNextClpId(existingIds);
  const standardFileName = buildSafeStandardFileName(nextId, payload.title);
  const nowIso = new Date().toISOString();
  const createdAt = getBangkokDateString();

  const recordData = {
    id: nextId,
    title: payload.title,
    ingestionFlow: 'DIRECT_1_TO_1',
    sourceId: null,
    originalUrl: payload.originalUrl,
    timestampRange: null,
    durationSec: 25,
    tags: ['TAG-STAGING'],
    driveFileUrl: '',
    standardFileName,
    punchlineNote: '',
    mascotNotes: payload.mascotNotes,
    createdVia: 'LINE_OA',
    createdAt,
    updatedAt: nowIso,
  };

  const { error: upsertErr } = await client.from('cms_footages').upsert(
    {
      id: nextId,
      updated_at: nowIso,
      data: recordData,
    },
    { onConflict: 'id' }
  );

  if (upsertErr) {
    throw new Error(upsertErr.message);
  }

  // Emit realtime sync pulse on cms_system_settings/archive_summary_stats
  try {
    const { data: pulseRow } = await client
      .from('cms_system_settings')
      .select('data')
      .eq('id', 'archive_summary_stats')
      .maybeSingle();

    const prevPulse =
      (pulseRow?.data as Record<string, unknown> | null) || {};
    const prevVersions =
      (prevPulse.collectionVersions as Record<string, string> | undefined) || {};

    await client.from('cms_system_settings').upsert(
      {
        id: 'archive_summary_stats',
        updated_at: nowIso,
        data: {
          ...prevPulse,
          lastMutationAt: nowIso,
          lastMutationBy: 'line_oa_webhook',
          lastMutationType: 'add_footage_line_oa',
          collectionVersions: {
            ...prevVersions,
            footages: nowIso,
          },
        },
      },
      { onConflict: 'id' }
    );
  } catch {
    // non-fatal if sync pulse update fails
  }

  return { id: nextId, title: payload.title, standardFileName };
}

async function createFootageViaFirestore(
  target: { projectId: string; apiKey: string; databaseId: string },
  payload: { title: string; originalUrl: string; mascotNotes: string }
): Promise<{ id: string; title: string; standardFileName: string }> {
  const baseUrl = getFirestoreBaseUrl(target);
  const existingIds: string[] = [];
  let pageToken = '';

  do {
    const listUrl = `${baseUrl}/footages?pageSize=300&mask.fieldPaths=id&key=${encodeURIComponent(
      target.apiKey
    )}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const res = await fetch(listUrl, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) break;
    const data = (await res.json()) as {
      documents?: Array<{ fields?: { id?: { stringValue?: string } } }>;
      nextPageToken?: string;
    };
    const docs = data.documents || [];
    for (const doc of docs) {
      const idStr = doc.fields?.id?.stringValue;
      if (idStr) existingIds.push(idStr);
    }
    pageToken = data.nextPageToken || '';
  } while (pageToken);

  const nextId = computeNextClpId(existingIds);
  const standardFileName = buildSafeStandardFileName(nextId, payload.title);
  const nowIso = new Date().toISOString();
  const createdAt = getBangkokDateString();

  const createUrl = `${baseUrl}/footages?documentId=${encodeURIComponent(
    nextId
  )}&key=${encodeURIComponent(target.apiKey)}`;

  const res = await fetch(createUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        id: { stringValue: nextId },
        title: { stringValue: payload.title },
        ingestionFlow: { stringValue: 'DIRECT_1_TO_1' },
        sourceId: { nullValue: null },
        originalUrl: { stringValue: payload.originalUrl },
        timestampRange: { nullValue: null },
        durationSec: { integerValue: '25' },
        tags: {
          arrayValue: { values: [{ stringValue: 'TAG-STAGING' }] },
        },
        driveFileUrl: { stringValue: '' },
        standardFileName: { stringValue: standardFileName },
        mascotNotes: { stringValue: payload.mascotNotes },
        createdVia: { stringValue: 'LINE_OA' },
        createdAt: { stringValue: createdAt },
        updatedAt: { stringValue: nowIso },
      },
    }),
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error(`Firestore create failed (HTTP ${res.status})`);
  }

  return { id: nextId, title: payload.title, standardFileName };
}

async function listMissingDriveQueueSummary(): Promise<string> {
  const supaTarget = await resolveSupabaseTarget();
  const pending: Array<{ id: string; title: string }> = [];

  if (supaTarget) {
    const client = createServerSupabaseClient(supaTarget);
    const { data: rows } = await client
      .from('cms_footages')
      .select('data')
      .order('updated_at', { ascending: false })
      .limit(500);

    if (Array.isArray(rows)) {
      for (const row of rows) {
        const d = row.data as Record<string, unknown> | null;
        if (!d) continue;
        const driveUrl = String(d.driveFileUrl || '').trim();
        const origUrl = String(d.originalUrl || '').trim();
        if (!driveUrl && origUrl) {
          pending.push({
            id: String(d.id || ''),
            title: String(d.title || 'ไม่มีชื่อ'),
          });
        }
      }
    }
  } else {
    const fsTarget = getFirestoreTarget();
    if (fsTarget) {
      const listUrl = `${getFirestoreBaseUrl(
        fsTarget
      )}/footages?pageSize=300&key=${encodeURIComponent(fsTarget.apiKey)}`;
      const res = await fetch(listUrl, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const data = (await res.json()) as {
          documents?: Array<{ fields?: Record<string, { stringValue?: string }> }>;
        };
        for (const doc of data.documents || []) {
          const driveUrl = (doc.fields?.driveFileUrl?.stringValue || '').trim();
          const origUrl = (doc.fields?.originalUrl?.stringValue || '').trim();
          if (!driveUrl && origUrl) {
            pending.push({
              id: doc.fields?.id?.stringValue || '',
              title: doc.fields?.title?.stringValue || 'ไม่มีชื่อ',
            });
          }
        }
      }
    }
  }

  if (pending.length === 0) {
    return '🎉 คลิปทั้งหมดในคลังมีลิงก์ Google Drive ครบถ้วนแล้วครับ!';
  }

  const lines = pending
    .slice(0, 8)
    .map((item) => `• ${item.id}: ${item.title}`)
    .join('\n');
  const more =
    pending.length > 8 ? `\n...และอีก ${pending.length - 8} รายการ` : '';

  return `⏳ มีฟุตเทจที่รออัปโหลด Google Drive จำนวน ${pending.length} รายการ:\n${lines}${more}`;
}

async function replyToLine(
  replyToken: string | undefined,
  textMessage: string,
  channelAccessToken: string
): Promise<void> {
  if (!replyToken || !channelAccessToken) return;
  await fetch('https://api.line.me/v2/bot/message/reply', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${channelAccessToken}`,
    },
    body: JSON.stringify({
      replyToken,
      messages: [{ type: 'text', text: textMessage }],
    }),
    signal: AbortSignal.timeout(LINE_API_TIMEOUT_MS),
  }).catch(() => {});
}

export async function processLineWebhookEvents(
  events: LineWebhookEvent[],
  channelAccessToken: string
): Promise<{ processedCount: number }> {
  let processedCount = 0;

  for (const event of events) {
    if (
      event.type !== 'message' ||
      event.message?.type !== 'text' ||
      typeof event.message.text !== 'string'
    ) {
      continue;
    }

    const parsed = parseLineFootageCommand(event.message.text);
    if (parsed.type === 'IGNORE') continue;

    processedCount += 1;

    if (parsed.type === 'HELP') {
      await replyToLine(
        event.replyToken,
        '📌 วิธีส่งฟุตเทจเข้าคลังผ่าน LINE:\n' +
          '1) ส่งลิงก์ด่วน:\n#ฟุต https://vt.tiktok.com/xxx\n\n' +
          '2) ส่งพร้อมตั้งชื่อคลิป:\n#ฟุต ชื่อคลิป https://vt.tiktok.com/xxx\n\n' +
          '3) ส่งพร้อมโน้ตพากย์:\n#ฟุต ชื่อคลิป https://... โน้ต: ขยี้ตอนจบ\n\n' +
          '4) เช็คคลิปค้างอัปโหลด Drive:\n#เช็คฟุต',
        channelAccessToken
      );
      continue;
    }

    if (parsed.type === 'CHECK_QUEUE') {
      const summary = await listMissingDriveQueueSummary();
      await replyToLine(event.replyToken, summary, channelAccessToken);
      continue;
    }

    if (parsed.type === 'ADD_FOOTAGE' && parsed.originalUrl) {
      const supaTarget = await resolveSupabaseTarget();
      let created: { id: string; title: string; standardFileName: string };

      if (supaTarget) {
        const client = createServerSupabaseClient(supaTarget);
        created = await createFootageViaSupabase(client, {
          title: parsed.title || 'คลิปจาก LINE รอตั้งชื่อ',
          originalUrl: parsed.originalUrl,
          mascotNotes:
            parsed.mascotNotes ||
            'ส่งลิงก์ผ่าน LINE OA (รอโหลดไฟล์ขึ้น Google Drive)',
        });
      } else {
        const fsTarget = getFirestoreTarget();
        if (!fsTarget) {
          await replyToLine(
            event.replyToken,
            '⚠️ ระบบยังไม่ได้เชื่อมต่อฐานข้อมูลปลายทาง',
            channelAccessToken
          );
          continue;
        }
        created = await createFootageViaFirestore(fsTarget, {
          title: parsed.title || 'คลิปจาก LINE รอตั้งชื่อ',
          originalUrl: parsed.originalUrl,
          mascotNotes:
            parsed.mascotNotes ||
            'ส่งลิงก์ผ่าน LINE OA (รอโหลดไฟล์ขึ้น Google Drive)',
        });
      }

      await replyToLine(
        event.replyToken,
        `✅ บันทึกฟุตเทจเข้าคลังเรียบร้อย!\n` +
          `🎬 รหัส: ${created.id}\n` +
          `📝 ชื่อ: ${created.title}\n` +
          `📄 ชื่อไฟล์มาตรฐาน: ${created.standardFileName}\n` +
          `⏳ สถานะ: รออัปโหลดไฟล์ลง Google Drive`,
        channelAccessToken
      );
    }
  }

  return { processedCount };
}
