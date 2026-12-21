import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ALLOWED_SOCIAL_HOSTS,
  type ServerExtractErrorCode,
  type ServerProviderAttempt,
  type ServerProviderId,
  type ServerRapidApiQuota,
  type SocialToDriveRequestBody,
  assertSafePublicUrl,
  classifyRapidApiError,
  extractRapidApiQuotaFromHeaders,
  probeFreeProviderUrl,
  readJsonBody,
  sendJson,
} from './_lib/socialProxyHelpers.js';
import {
  fetchSafeVideoBuffer,
  uploadBufferToGoogleDrive,
  verifyGoogleAccessToken,
} from './_lib/socialDriveTransport.js';
import { verifyStudioRequestAuth } from './_lib/studioAuthGuard.js';

interface ProviderResolutionResult {
  urls: string[];
  attempt: ServerProviderAttempt;
  rapidApiQuota?: ServerRapidApiQuota | null;
}

async function resolveStreamViaTikWm(
  socialUrl: string
): Promise<ProviderResolutionResult> {
  const startedAt = Date.now();
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(
    socialUrl
  )}&hd=1`;

  try {
    const res = await fetch(apiUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const errorCode: ServerExtractErrorCode =
        res.status === 429
          ? 'TIKWM_RATE_LIMITED'
          : res.status >= 500
          ? 'TIMEOUT_OR_NETWORK'
          : 'UNKNOWN_ERROR';
      return {
        urls: [],
        attempt: {
          provider: 'TIKWM',
          ok: false,
          httpStatus: res.status,
          errorCode,
          errorMessage:
            res.status === 429
              ? 'TikWM ติดจำกัดความถี่ชั่วคราว (HTTP 429)'
              : `TikWM ตอบกลับ HTTP ${res.status}`,
          latencyMs,
        },
      };
    }

    const payload = (await res.json()) as {
      code?: number;
      msg?: string;
      data?: {
        play?: string;
        hdplay?: string;
        wmplay?: string;
      };
    };

    if (payload.code !== 0 || !payload.data) {
      const msg = payload.msg || 'ไม่พบวิดีโอจากลิงก์ TikTok นี้';
      const isRateLimited = /limit|too many|1 request/i.test(msg);
      return {
        urls: [],
        attempt: {
          provider: 'TIKWM',
          ok: false,
          httpStatus: res.status,
          errorCode: isRateLimited
            ? 'TIKWM_RATE_LIMITED'
            : 'PRIVATE_OR_UNAVAILABLE',
          errorMessage: msg,
          latencyMs,
        },
      };
    }

    const urls = [payload.data.play, payload.data.hdplay, payload.data.wmplay]
      .filter((u): u is string => Boolean(u && u.trim()))
      .map((u) => (u.startsWith('http') ? u : `https://www.tikwm.com${u}`));

    if (urls.length === 0) {
      return {
        urls: [],
        attempt: {
          provider: 'TIKWM',
          ok: false,
          httpStatus: res.status,
          errorCode: 'PRIVATE_OR_UNAVAILABLE',
          errorMessage: 'ลิงก์ TikTok นี้เป็นโพสต์รูปภาพหรือคลิปส่วนตัว',
          latencyMs,
        },
      };
    }

    return {
      urls,
      attempt: {
        provider: 'TIKWM',
        ok: true,
        httpStatus: res.status,
        latencyMs,
      },
    };
  } catch (err) {
    return {
      urls: [],
      attempt: {
        provider: 'TIKWM',
        ok: false,
        httpStatus: null,
        errorCode: 'TIMEOUT_OR_NETWORK',
        errorMessage:
          err instanceof Error ? err.message : 'เชื่อมต่อ TikWM ไม่สำเร็จ',
        latencyMs: Date.now() - startedAt,
      },
    };
  }
}

async function resolveStreamViaRapidApi(
  socialUrl: string,
  rapidApiKey: string
): Promise<ProviderResolutionResult> {
  const startedAt = Date.now();
  try {
    const res = await fetch(
      'https://social-download-all-in-one.p.rapidapi.com/v1/social/autolink',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-rapidapi-host': 'social-download-all-in-one.p.rapidapi.com',
          'x-rapidapi-key': rapidApiKey,
        },
        body: JSON.stringify({ url: socialUrl }),
      }
    );
    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      const classified = classifyRapidApiError(res.status, errText);
      const quota = extractRapidApiQuotaFromHeaders(
        res.headers,
        res.status,
        classified.errorCode,
        classified.message
      );
      return {
        urls: [],
        rapidApiQuota: quota,
        attempt: {
          provider: 'RAPIDAPI',
          ok: false,
          httpStatus: res.status,
          errorCode: classified.errorCode,
          errorMessage: classified.message,
          latencyMs,
        },
      };
    }

    const quota = extractRapidApiQuotaFromHeaders(res.headers, res.status);

    const data = (await res.json()) as {
      medias?: Array<{
        url?: string;
        extension?: string;
        type?: string;
        quality?: string;
        videoAvailable?: boolean;
        audioAvailable?: boolean;
      }>;
      error?: boolean;
      message?: string;
    };

    if (data.error || !Array.isArray(data.medias) || data.medias.length === 0) {
      return {
        urls: [],
        rapidApiQuota: quota,
        attempt: {
          provider: 'RAPIDAPI',
          ok: false,
          httpStatus: res.status,
          errorCode: 'PRIVATE_OR_UNAVAILABLE',
          errorMessage:
            data.message || 'RapidAPI ไม่พบสตรีมวิดีโอในลิงก์นี้',
          latencyMs,
        },
      };
    }

    // Prefer MP4 with both video + audio (progressive stream), then any video mp4, then fallback
    const ranked = [...data.medias]
      .filter((m): m is typeof m & { url: string } => Boolean(m.url?.trim()))
      .sort((a, b) => {
        const score = (m: typeof a) => {
          let s = 0;
          if (m.extension?.toLowerCase() === 'mp4') s += 4;
          if (m.type === 'video' || m.videoAvailable) s += 3;
          if (m.audioAvailable) s += 3;
          if (/720|hd|no_watermark/i.test(m.quality || '')) s += 2;
          return s;
        };
        return score(b) - score(a);
      });

    if (ranked.length === 0) {
      return {
        urls: [],
        rapidApiQuota: quota,
        attempt: {
          provider: 'RAPIDAPI',
          ok: false,
          httpStatus: res.status,
          errorCode: 'PRIVATE_OR_UNAVAILABLE',
          errorMessage: 'ไม่พบลิงก์สตรีม MP4 จาก RapidAPI',
          latencyMs,
        },
      };
    }

    return {
      urls: ranked.map((m) => m.url),
      rapidApiQuota: quota,
      attempt: {
        provider: 'RAPIDAPI',
        ok: true,
        httpStatus: res.status,
        latencyMs,
      },
    };
  } catch (err) {
    return {
      urls: [],
      rapidApiQuota: null,
      attempt: {
        provider: 'RAPIDAPI',
        ok: false,
        httpStatus: null,
        errorCode: 'TIMEOUT_OR_NETWORK',
        errorMessage:
          err instanceof Error ? err.message : 'เชื่อมต่อ RapidAPI ไม่สำเร็จ',
        latencyMs: Date.now() - startedAt,
      },
    };
  }
}

async function resolveStreamViaCobalt(
  socialUrl: string,
  cobaltApiBaseUrl: string
): Promise<ProviderResolutionResult> {
  const startedAt = Date.now();
  try {
    const safeCobalt = await assertSafePublicUrl(cobaltApiBaseUrl);
    const endpoint = safeCobalt.toString().replace(/\/+$/, '');
    const targets = endpoint.endsWith('/api/json')
      ? [endpoint, endpoint.replace(/\/api\/json$/, '')]
      : [endpoint, `${endpoint}/api/json`];

    let lastError = '';
    let lastStatus: number | null = null;
    for (const target of targets) {
      try {
        const res = await fetch(target, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: socialUrl,
            videoQuality: '720',
            filenameStyle: 'basic',
          }),
        });
        lastStatus = res.status;
        const data = (await res.json()) as {
          url?: string;
          error?: { code?: string } | string;
          text?: string;
        };
        if (data?.url) {
          return {
            urls: [data.url],
            attempt: {
              provider: 'COBALT',
              ok: true,
              httpStatus: res.status,
              latencyMs: Date.now() - startedAt,
            },
          };
        }
        lastError =
          typeof data?.error === 'string'
            ? data.error
            : data?.error?.code || data?.text || `HTTP ${res.status}`;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    return {
      urls: [],
      attempt: {
        provider: 'COBALT',
        ok: false,
        httpStatus: lastStatus,
        errorCode: 'COBALT_ERROR',
        errorMessage: `Cobalt API ไม่สำเร็จ (${lastError || 'ไม่พบสตรีม'})`,
        latencyMs: Date.now() - startedAt,
      },
    };
  } catch (err) {
    return {
      urls: [],
      attempt: {
        provider: 'COBALT',
        ok: false,
        httpStatus: null,
        errorCode: 'COBALT_ERROR',
        errorMessage:
          err instanceof Error ? err.message : 'Cobalt API URL ไม่ถูกต้อง',
        latencyMs: Date.now() - startedAt,
      },
    };
  }
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const rapidApiKey = (process.env.RAPIDAPI_KEY || '').trim();
  const defaultCobaltUrl = (process.env.COBALT_API_URL || '').trim();

  // Health / Configuration Status Check (never spends RapidAPI quota; exposes no secrets)
  if (req.method === 'GET') {
    const studioAuth = await verifyStudioRequestAuth(req);
    if (!studioAuth.ok) {
      sendJson(res, studioAuth.statusCode, {
        ok: false,
        code: studioAuth.code,
        error: studioAuth.error,
      });
      return;
    }

    const reqUrl = new URL(req.url || '/api/social-to-drive', 'http://localhost');
    const shouldProbe = reqUrl.searchParams.get('probe') === '1';
    const customCobaltParam = (
      reqUrl.searchParams.get('cobaltApiUrl') || ''
    ).trim();
    const effectiveCobaltUrl = customCobaltParam || defaultCobaltUrl;

    if (!shouldProbe) {
      sendJson(res, 200, {
        ok: true,
        proxyReady: true,
        rapidApiConfigured: Boolean(rapidApiKey),
        cobaltConfigured: Boolean(defaultCobaltUrl),
      });
      return;
    }

    // Zero-quota live health probe: tests free TikWM and configured Cobalt only (never hits RapidAPI)
    const probes: ServerProviderAttempt[] = [];
    const tikwmProbe = await probeFreeProviderUrl(
      'https://www.tikwm.com/api/',
      'TIKWM'
    );
    probes.push(tikwmProbe);

    if (effectiveCobaltUrl) {
      const cobaltProbe = await probeFreeProviderUrl(
        effectiveCobaltUrl,
        'COBALT'
      );
      probes.push(cobaltProbe);
    }

    sendJson(res, 200, {
      ok: true,
      proxyReady: true,
      rapidApiConfigured: Boolean(rapidApiKey),
      cobaltConfigured: Boolean(effectiveCobaltUrl),
      probedAt: new Date().toISOString(),
      probes,
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }

  // 0. Authenticate caller as an approved Studio Member (Supabase JWT in X-Studio-Auth)
  const studioAuth = await verifyStudioRequestAuth(req, {
    preferredHeader: 'x-studio-auth',
  });
  if (!studioAuth.ok) {
    sendJson(res, studioAuth.statusCode, {
      ok: false,
      errorCode: 'UNKNOWN_ERROR',
      error: studioAuth.error,
    });
    return;
  }

  // 1. Authenticate caller via Google Drive OAuth Bearer token
  const authHeader = req.headers.authorization || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = bearerMatch?.[1]?.trim() || '';
  if (!accessToken) {
    sendJson(res, 401, {
      ok: false,
      errorCode: 'DRIVE_AUTH_EXPIRED',
      error: 'กรุณาเชื่อมต่อบัญชี Google Drive ก่อนใช้งานระบบดึงคลิปอัตโนมัติ',
    });
    return;
  }

  const isTokenValid = await verifyGoogleAccessToken(accessToken);
  if (!isTokenValid) {
    sendJson(res, 401, {
      ok: false,
      errorCode: 'DRIVE_AUTH_EXPIRED',
      error:
        'สิทธิ์ Google Drive ไม่ถูกต้องหรือหมดอายุ — กรุณากดปุ่ม "เชื่อม Drive" ด้านบนครับ',
    });
    return;
  }

  // 2. Parse & validate request body
  let body: SocialToDriveRequestBody;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      errorCode: 'UNKNOWN_ERROR',
      error: err instanceof Error ? err.message : 'ข้อมูลคำขอไม่ถูกต้อง',
    });
    return;
  }

  const socialUrl = (body.socialUrl || '').trim();
  const targetFolderId = (body.targetFolderId || '').trim();
  const standardFileName = (body.standardFileName || '').trim();
  const cobaltApiUrl = (body.cobaltApiUrl || '').trim() || defaultCobaltUrl;
  const skipRapidApi = Boolean(body.skipRapidApi);

  if (!socialUrl) {
    sendJson(res, 400, { ok: false, error: 'กรุณาระบุลิงก์ Social ต้นฉบับ' });
    return;
  }

  if (!/^[a-zA-Z0-9_-]{10,120}$/.test(targetFolderId)) {
    sendJson(res, 400, {
      ok: false,
      error: 'รหัสโฟลเดอร์ Google Drive ปลายทางไม่ถูกต้อง',
    });
    return;
  }

  if (!standardFileName || standardFileName.length > 220) {
    sendJson(res, 400, { ok: false, error: 'ชื่อไฟล์มาตรฐานไม่ถูกต้อง' });
    return;
  }

  // 3. Validate socialUrl against strict public social host allowlist (SSRF protection)
  let parsedSocial: URL;
  try {
    parsedSocial = await assertSafePublicUrl(socialUrl, {
      allowedHostSuffixes: ALLOWED_SOCIAL_HOSTS,
    });
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      errorCode: 'UNKNOWN_ERROR',
      error: err instanceof Error ? err.message : 'ลิงก์ต้นฉบับไม่รองรับ',
    });
    return;
  }

  const isTikTok =
    parsedSocial.hostname.toLowerCase() === 'tiktok.com' ||
    parsedSocial.hostname.toLowerCase().endsWith('.tiktok.com');

  // 4. Resolve candidate video stream URLs while tracking latency, attempts & RapidAPI quota headers
  let candidateUrls: string[] = [];
  let providerUsed: ServerProviderId | null = null;
  let rapidApiQuota: ServerRapidApiQuota | null = null;
  const providerAttempts: ServerProviderAttempt[] = [];

  if (isTikTok) {
    const tikResult = await resolveStreamViaTikWm(parsedSocial.toString());
    providerAttempts.push(tikResult.attempt);
    if (tikResult.urls.length > 0) {
      candidateUrls = tikResult.urls;
      providerUsed = 'TIKWM';
    }
  }

  if (candidateUrls.length === 0 && rapidApiKey && !skipRapidApi) {
    const rapidResult = await resolveStreamViaRapidApi(
      parsedSocial.toString(),
      rapidApiKey
    );
    providerAttempts.push(rapidResult.attempt);
    if (rapidResult.rapidApiQuota) {
      rapidApiQuota = rapidResult.rapidApiQuota;
    }
    if (rapidResult.urls.length > 0) {
      candidateUrls = rapidResult.urls;
      providerUsed = 'RAPIDAPI';
    }
  }

  if (candidateUrls.length === 0 && cobaltApiUrl) {
    const cobaltResult = await resolveStreamViaCobalt(
      parsedSocial.toString(),
      cobaltApiUrl
    );
    providerAttempts.push(cobaltResult.attempt);
    if (cobaltResult.urls.length > 0) {
      candidateUrls = cobaltResult.urls;
      providerUsed = 'COBALT';
    }
  }

  if (candidateUrls.length === 0) {
    const blockingRapidAttempt = providerAttempts.find(
      (a) =>
        a.provider === 'RAPIDAPI' &&
        (a.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
          a.errorCode === 'RAPIDAPI_AUTH_INVALID')
    );
    const lastAttempt = providerAttempts[providerAttempts.length - 1];

    const isMissingConfig = !isTikTok && !rapidApiKey && !cobaltApiUrl;
    const errorCode: ServerExtractErrorCode = isMissingConfig
      ? 'CONFIG_MISSING'
      : blockingRapidAttempt?.errorCode ||
        lastAttempt?.errorCode ||
        'UNKNOWN_ERROR';

    const errorMessage = isMissingConfig
      ? 'ยังไม่ได้ตั้งค่า RAPIDAPI_KEY ใน Vercel Environment Variables (สำหรับดึง YouTube / Facebook / Instagram)'
      : blockingRapidAttempt?.errorMessage ||
        lastAttempt?.errorMessage ||
        'ไม่สามารถดึงลิงก์วิดีโอจากแพลตฟอร์มนี้ได้';

    const statusCode =
      errorCode === 'RAPIDAPI_QUOTA_EXCEEDED'
        ? 429
        : errorCode === 'RAPIDAPI_AUTH_INVALID'
        ? 403
        : 422;

    sendJson(res, statusCode, {
      ok: false,
      errorCode,
      error: errorMessage,
      rapidApiQuota,
      providerAttempts,
    });
    return;
  }

  // 5. Download the MP4 binary on the server (bypasses browser CORS & Vercel 4.5MB response limit)
  let downloaded: { buffer: Buffer; contentType: string } | null = null;
  let lastDownloadErr = '';

  for (const streamUrl of candidateUrls.slice(0, 3)) {
    try {
      downloaded = await fetchSafeVideoBuffer(streamUrl);
      break;
    } catch (err) {
      lastDownloadErr = err instanceof Error ? err.message : String(err);
    }
  }

  if (!downloaded) {
    sendJson(res, 502, {
      ok: false,
      errorCode: 'PRIVATE_OR_UNAVAILABLE',
      error:
        lastDownloadErr ||
        'ไม่สามารถดาวน์โหลดไฟล์วิดีโอจากสตรีมต้นทางได้ (อาจเป็นคลิปส่วนตัวหรือถูกลบ)',
      providerUsed,
      rapidApiQuota,
      providerAttempts,
    });
    return;
  }

  // 6. Upload directly from Vercel server -> Google Drive date folder
  try {
    const uploaded = await uploadBufferToGoogleDrive({
      accessToken,
      targetFolderId,
      standardFileName,
      buffer: downloaded.buffer,
      contentType: downloaded.contentType,
    });

    sendJson(res, 200, {
      ok: true,
      fileId: uploaded.fileId,
      fileName: uploaded.fileName,
      webViewLink: uploaded.webViewLink,
      sizeBytes: downloaded.buffer.byteLength,
      providerUsed,
      rapidApiQuota,
      providerAttempts,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'อัปโหลดไฟล์ขึ้น Google Drive ไม่สำเร็จ';
    const isDriveAuth = /สิทธิ์ Google Drive หมดอายุ|401|403/.test(message);
    sendJson(res, isDriveAuth ? 401 : 502, {
      ok: false,
      errorCode: isDriveAuth ? 'DRIVE_AUTH_EXPIRED' : 'UNKNOWN_ERROR',
      error: message,
      providerUsed,
      rapidApiQuota,
      providerAttempts,
    });
  }
}
