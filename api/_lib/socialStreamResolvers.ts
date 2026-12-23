import {
  type ServerExtractErrorCode,
  type ServerProviderAttempt,
  type ServerRapidApiQuota,
  assertSafePublicUrl,
  classifyRapidApiError,
  extractRapidApiQuotaFromHeaders,
} from './socialProxyHelpers.js';
import {
  StreamDownloadError,
  fetchSafeVideoBuffer,
} from './socialDriveTransport.js';
import {
  type RapidApiMediaCandidate,
  assertAllowedRapidApiHost,
  collectDownloadableUrlsFromUnknownPayload,
  rankRapidApiMediaUrls,
  summarizeRejectedMediaCandidates,
} from './youtubeStreamRanking.js';

export interface ProviderResolutionResult {
  urls: string[];
  attempt: ServerProviderAttempt;
  rapidApiQuota?: ServerRapidApiQuota | null;
}

export interface DownloadedVideoPayload {
  buffer: Buffer;
  contentType: string;
}

export interface CandidateDownloadOutcome {
  downloaded: DownloadedVideoPayload | null;
  lastError: string;
  hadBlocked403: boolean;
  lastHttpStatus: number | null;
}

export async function tryDownloadCandidates(
  candidateUrls: string[],
  maxAttempts = 8
): Promise<CandidateDownloadOutcome> {
  let lastError = '';
  let hadBlocked403 = false;
  let lastHttpStatus: number | null = null;

  for (const streamUrl of candidateUrls.slice(0, maxAttempts)) {
    try {
      const downloaded = await fetchSafeVideoBuffer(streamUrl);
      return {
        downloaded,
        lastError: '',
        hadBlocked403: false,
        lastHttpStatus: 200,
      };
    } catch (err) {
      if (err instanceof StreamDownloadError) {
        lastError = err.message;
        if (err.isBlocked403) hadBlocked403 = true;
        if (err.httpStatus !== null) lastHttpStatus = err.httpStatus;
      } else {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  return {
    downloaded: null,
    lastError,
    hadBlocked403,
    lastHttpStatus,
  };
}

export async function resolveStreamViaTikWm(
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

    const urls = Array.from(
      new Set(
        [payload.data.hdplay, payload.data.play, payload.data.wmplay]
          .filter((u): u is string => Boolean(u && u.trim()))
          .map((u) => (u.startsWith('http') ? u : `https://www.tikwm.com${u}`))
      )
    );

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

export async function resolveStreamViaRapidApi(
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
      medias?: RapidApiMediaCandidate[];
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

    const rankedUrls = rankRapidApiMediaUrls(data.medias, 8);

    if (rankedUrls.length === 0) {
      const detail = summarizeRejectedMediaCandidates(data.medias);
      return {
        urls: [],
        rapidApiQuota: quota,
        attempt: {
          provider: 'RAPIDAPI',
          ok: false,
          httpStatus: res.status,
          errorCode: 'PRIVATE_OR_UNAVAILABLE',
          errorMessage: `ไม่พบลิงก์สตรีมวิดีโอ MP4 จาก RapidAPI [${detail}]`,
          latencyMs,
        },
      };
    }

    return {
      urls: rankedUrls,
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

/**
 * Optional secondary YouTube-dedicated RapidAPI host configured via Vercel Env Vars:
 * - RAPIDAPI_YOUTUBE_HOST (strictly validated `*.p.rapidapi.com`)
 * - RAPIDAPI_YOUTUBE_ENDPOINT (optional path template with `{videoId}` or `{url}`, default `/dl?id={videoId}`)
 * - RAPIDAPI_YOUTUBE_KEY (optional key override; defaults to RAPIDAPI_KEY)
 */
export async function resolveStreamViaRapidApiYoutubeHost(params: {
  socialUrl: string;
  videoId: string;
  rawHost: string;
  rawEndpoint: string;
  apiKey: string;
}): Promise<ProviderResolutionResult> {
  const startedAt = Date.now();
  try {
    const allowedHost = assertAllowedRapidApiHost(params.rawHost);
    const endpointTemplate = params.rawEndpoint.trim() || '/dl?id={videoId}';
    const normalizedPath = endpointTemplate.startsWith('/')
      ? endpointTemplate
      : `/${endpointTemplate}`;
    const filledPath = normalizedPath
      .replace(/\{videoId\}/g, encodeURIComponent(params.videoId))
      .replace(/\{url\}/g, encodeURIComponent(params.socialUrl));

    const targetUrl = new URL(`https://${allowedHost}${filledPath}`);
    if (
      targetUrl.protocol !== 'https:' ||
      targetUrl.hostname.toLowerCase() !== allowedHost
    ) {
      throw new Error('RAPIDAPI_YOUTUBE_ENDPOINT ไม่ถูกต้อง');
    }

    const res = await fetch(targetUrl.toString(), {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'x-rapidapi-host': allowedHost,
        'x-rapidapi-key': params.apiKey,
      },
    });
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
    const payload = (await res.json()) as unknown;
    const urls = collectDownloadableUrlsFromUnknownPayload(payload, 8);

    if (urls.length === 0) {
      return {
        urls: [],
        rapidApiQuota: quota,
        attempt: {
          provider: 'RAPIDAPI',
          ok: false,
          httpStatus: res.status,
          errorCode: 'PRIVATE_OR_UNAVAILABLE',
          errorMessage: 'YouTube RapidAPI Host เสริมไม่พบลิงก์วิดีโอ MP4',
          latencyMs,
        },
      };
    }

    return {
      urls,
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
          err instanceof Error
            ? err.message
            : 'เชื่อมต่อ YouTube RapidAPI Host เสริมไม่สำเร็จ',
        latencyMs: Date.now() - startedAt,
      },
    };
  }
}

export async function resolveStreamViaCobalt(
  socialUrl: string,
  cobaltApiBaseUrl: string,
  videoQuality: '720' | '360' = '720'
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
            videoQuality,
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
