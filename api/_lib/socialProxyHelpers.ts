import type { IncomingMessage, ServerResponse } from 'node:http';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

export const ALLOWED_SOCIAL_HOSTS = [
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'facebook.com',
  'fb.watch',
  'fb.gg',
  'fb.com',
  'fb.me',
  'instagram.com',
  'instagr.am',
  'x.com',
  'twitter.com',
  'threads.net',
  'threads.com',
];

export const MAX_VIDEO_BYTES = 120 * 1024 * 1024; // 120 MB safety ceiling
export const FETCH_TIMEOUT_MS = 45_000;
export const PROBE_TIMEOUT_MS = 6_000;

export type ServerProviderId = 'TIKWM' | 'RAPIDAPI' | 'COBALT';

export type ServerExtractErrorCode =
  | 'RAPIDAPI_QUOTA_EXCEEDED'
  | 'RAPIDAPI_AUTH_INVALID'
  | 'TIKWM_RATE_LIMITED'
  | 'COBALT_ERROR'
  | 'DRIVE_AUTH_EXPIRED'
  | 'STREAM_BLOCKED_403'
  | 'PRIVATE_OR_UNAVAILABLE'
  | 'TIMEOUT_OR_NETWORK'
  | 'CONFIG_MISSING'
  | 'UNKNOWN_ERROR';

export interface ServerRapidApiQuota {
  limit: number | null;
  remaining: number | null;
  resetSeconds: number | null;
  resetAtIso: string | null;
  updatedAt: string;
  status: 'OK' | 'LOW' | 'EXHAUSTED' | 'AUTH_ERROR';
  lastHttpStatus?: number | null;
  lastMessage?: string;
}

export interface ServerProviderAttempt {
  provider: ServerProviderId;
  ok: boolean;
  httpStatus?: number | null;
  errorCode?: ServerExtractErrorCode;
  errorMessage?: string;
  latencyMs: number;
}

export interface SocialToDriveRequestBody {
  socialUrl?: string;
  targetFolderId?: string;
  standardFileName?: string;
  cobaltApiUrl?: string;
  skipRapidApi?: boolean;
}

export function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const ipv4Candidate = normalized.startsWith('::ffff:')
    ? normalized.slice(7)
    : normalized;

  if (net.isIPv4(ipv4Candidate)) {
    const parts = ipv4Candidate.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / Cloud Metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a >= 224) return true; // Multicast / Reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

export async function assertSafePublicUrl(
  rawUrl: string,
  options?: { allowedHostSuffixes?: string[] }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('รูปแบบ URL ไม่ถูกต้อง');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('รองรับเฉพาะลิงก์ http:// หรือ https:// เท่านั้น');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('ไม่อนุญาตให้เชื่อมต่อกับโฮสต์ภายในเครือข่าย');
  }

  if (options?.allowedHostSuffixes && options.allowedHostSuffixes.length > 0) {
    const matched = options.allowedHostSuffixes.some(
      (suffix) => host === suffix || host.endsWith(`.${suffix}`)
    );
    if (!matched) {
      throw new Error(
        'รองรับเฉพาะลิงก์จาก YouTube, TikTok, Facebook, Instagram, X หรือ Threads เท่านั้น'
      );
    }
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('ไม่อนุญาตให้เชื่อมต่อกับ IP ภายในเครือข่าย');
    }
    return parsed;
  }

  const resolved = await lookup(host, { all: true }).catch(() => []);
  if (resolved.length === 0) {
    throw new Error(`ไม่พบปลายทาง DNS สำหรับโดเมน ${host}`);
  }
  for (const record of resolved) {
    if (isPrivateOrBlockedIp(record.address)) {
      throw new Error('ไม่อนุญาตให้เชื่อมต่อกับปลายทางภายในเครือข่าย');
    }
  }

  return parsed;
}

export async function readJsonBody(
  req: IncomingMessage
): Promise<SocialToDriveRequestBody> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object') {
    return preParsed as SocialToDriveRequestBody;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > 64 * 1024) {
      throw new Error('Payload ใหญ่เกินกำหนด');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as SocialToDriveRequestBody;
}

function parseOptionalHeaderNumber(
  headers: Headers,
  candidateNames: string[]
): number | null {
  for (const name of candidateNames) {
    const raw = headers.get(name);
    if (raw === null || raw.trim() === '') continue;
    const parsed = Number(raw.trim());
    if (!Number.isNaN(parsed) && Number.isFinite(parsed)) {
      return Math.max(0, Math.floor(parsed));
    }
  }
  return null;
}

export function extractRapidApiQuotaFromHeaders(
  headers: Headers,
  httpStatus: number,
  errorCode?: ServerExtractErrorCode,
  lastMessage?: string
): ServerRapidApiQuota | null {
  const limit = parseOptionalHeaderNumber(headers, [
    'x-ratelimit-requests-limit',
    'x-ratelimit-limit',
    'x-ratelimit-rapid-free-plans-hard-limit-limit',
  ]);
  const remaining = parseOptionalHeaderNumber(headers, [
    'x-ratelimit-requests-remaining',
    'x-ratelimit-remaining',
    'x-ratelimit-rapid-free-plans-hard-limit-remaining',
  ]);
  const rawReset = parseOptionalHeaderNumber(headers, [
    'x-ratelimit-requests-reset',
    'x-ratelimit-reset',
    'x-ratelimit-rapid-free-plans-hard-limit-reset',
  ]);

  const hasAuthOrQuotaSignal =
    httpStatus === 429 ||
    httpStatus === 401 ||
    httpStatus === 403 ||
    errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
    errorCode === 'RAPIDAPI_AUTH_INVALID';

  if (limit === null && remaining === null && !hasAuthOrQuotaSignal) {
    return null;
  }

  let resetSeconds: number | null = null;
  let resetAtIso: string | null = null;
  if (rawReset !== null) {
    // RapidAPI usually sends seconds until reset; guard in case it sends Unix epoch seconds
    if (rawReset > 1_700_000_000) {
      const targetMs = rawReset * 1000;
      resetAtIso = new Date(targetMs).toISOString();
      resetSeconds = Math.max(0, Math.round((targetMs - Date.now()) / 1000));
    } else {
      resetSeconds = rawReset;
      resetAtIso = new Date(Date.now() + rawReset * 1000).toISOString();
    }
  }

  const effectiveRemaining =
    httpStatus === 429 || errorCode === 'RAPIDAPI_QUOTA_EXCEEDED'
      ? 0
      : remaining;

  let status: ServerRapidApiQuota['status'] = 'OK';
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    errorCode === 'RAPIDAPI_AUTH_INVALID'
  ) {
    status = 'AUTH_ERROR';
  } else if (
    httpStatus === 429 ||
    errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
    (effectiveRemaining !== null && effectiveRemaining <= 0)
  ) {
    status = 'EXHAUSTED';
  } else if (effectiveRemaining !== null) {
    const isLowRatio =
      limit !== null && limit > 0 ? effectiveRemaining / limit <= 0.15 : false;
    if (effectiveRemaining <= 10 || isLowRatio) {
      status = 'LOW';
    }
  }

  return {
    limit,
    remaining: effectiveRemaining,
    resetSeconds,
    resetAtIso,
    updatedAt: new Date().toISOString(),
    status,
    lastHttpStatus: httpStatus,
    lastMessage: lastMessage ? lastMessage.slice(0, 140) : undefined,
  };
}

export function classifyRapidApiError(
  httpStatus: number,
  bodyText: string
): { errorCode: ServerExtractErrorCode; message: string } {
  const lower = bodyText.toLowerCase();
  if (
    httpStatus === 429 ||
    /exceeded.*quota|rate.?limit|too many requests|monthly limit/i.test(lower)
  ) {
    return {
      errorCode: 'RAPIDAPI_QUOTA_EXCEEDED',
      message:
        'โควตา RapidAPI หมดแล้ว (HTTP 429) — รอรีเซ็ตรอบบิลหรืออัปเกรดแพ็กเกจใน RapidAPI Dashboard',
    };
  }
  if (
    httpStatus === 401 ||
    httpStatus === 403 ||
    /not subscribed|invalid.*key|unauthorized|forbidden/i.test(lower)
  ) {
    return {
      errorCode: 'RAPIDAPI_AUTH_INVALID',
      message:
        'RAPIDAPI_KEY ไม่ถูกต้อง หมดอายุ หรือยังไม่ได้กด Subscribe API "Social Download All In One" (HTTP ' +
        httpStatus +
        ')',
    };
  }
  return {
    errorCode: httpStatus >= 500 ? 'TIMEOUT_OR_NETWORK' : 'UNKNOWN_ERROR',
    message: `RapidAPI ตอบกลับ HTTP ${httpStatus}${
      bodyText ? `: ${bodyText.slice(0, 120)}` : ''
    }`,
  };
}

export async function probeFreeProviderUrl(
  targetUrl: string,
  provider: 'TIKWM' | 'COBALT'
): Promise<ServerProviderAttempt> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

  try {
    const safeUrl = await assertSafePublicUrl(targetUrl);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        Accept: 'application/json,text/html,*/*;q=0.8',
      },
    });
    const latencyMs = Date.now() - startedAt;
    // Any non-5xx / non-429 response indicates the provider host is reachable & responding
    if (res.status === 429) {
      return {
        provider,
        ok: false,
        httpStatus: 429,
        errorCode:
          provider === 'TIKWM' ? 'TIKWM_RATE_LIMITED' : 'COBALT_ERROR',
        errorMessage: `${provider} ติดจำกัดความถี่ชั่วคราว (HTTP 429)`,
        latencyMs,
      };
    }
    if (res.status >= 500) {
      return {
        provider,
        ok: false,
        httpStatus: res.status,
        errorCode: 'TIMEOUT_OR_NETWORK',
        errorMessage: `${provider} ขัดข้องฝั่งเซิร์ฟเวอร์ (HTTP ${res.status})`,
        latencyMs,
      };
    }
    return {
      provider,
      ok: true,
      httpStatus: res.status,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || /abort|timeout/i.test(err.message));
    return {
      provider,
      ok: false,
      httpStatus: null,
      errorCode: 'TIMEOUT_OR_NETWORK',
      errorMessage: isAbort
        ? `${provider} ไม่ตอบสนองภายใน ${Math.round(PROBE_TIMEOUT_MS / 1000)} วินาที`
        : err instanceof Error
        ? err.message
        : `เชื่อมต่อ ${provider} ไม่สำเร็จ`,
      latencyMs,
    };
  } finally {
    clearTimeout(timer);
  }
}
