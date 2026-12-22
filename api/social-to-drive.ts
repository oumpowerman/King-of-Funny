import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  ALLOWED_SOCIAL_HOSTS,
  type ServerExtractErrorCode,
  type ServerProviderAttempt,
  type ServerProviderId,
  type ServerRapidApiQuota,
  type SocialToDriveRequestBody,
  assertSafePublicUrl,
  probeFreeProviderUrl,
  readJsonBody,
  sendJson,
} from './_lib/socialProxyHelpers.js';
import {
  uploadBufferToGoogleDrive,
  verifyGoogleAccessToken,
} from './_lib/socialDriveTransport.js';
import {
  expandFacebookShareUrlSafely,
  extractYouTubeVideoId,
  isYouTubeUrl,
  normalizeSocialUrlForExtraction,
} from './_lib/youtubeStreamRanking.js';
import {
  type DownloadedVideoPayload,
  type ProviderResolutionResult,
  resolveStreamViaCobalt,
  resolveStreamViaRapidApi,
  resolveStreamViaRapidApiYoutubeHost,
  resolveStreamViaTikWm,
  tryDownloadCandidates,
} from './_lib/socialStreamResolvers.js';
import { verifyStudioRequestAuth } from './_lib/studioAuthGuard.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const rapidApiKey = (process.env.RAPIDAPI_KEY || '').trim();
  const rapidApiYoutubeHost = (process.env.RAPIDAPI_YOUTUBE_HOST || '').trim();
  const rapidApiYoutubeEndpoint = (
    process.env.RAPIDAPI_YOUTUBE_ENDPOINT || ''
  ).trim();
  const rapidApiYoutubeKey =
    (process.env.RAPIDAPI_YOUTUBE_KEY || '').trim() || rapidApiKey;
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
        rapidApiYoutubeConfigured: Boolean(
          rapidApiYoutubeHost && rapidApiYoutubeKey
        ),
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
      rapidApiYoutubeConfigured: Boolean(
        rapidApiYoutubeHost && rapidApiYoutubeKey
      ),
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

  const resolvedSocial = await expandFacebookShareUrlSafely(
    parsedSocial,
    (candidateUrl) =>
      assertSafePublicUrl(candidateUrl, {
        allowedHostSuffixes: ALLOWED_SOCIAL_HOSTS,
      })
  );
  const normalizedSocialUrl = normalizeSocialUrlForExtraction(resolvedSocial);
  const isTikTok =
    resolvedSocial.hostname.toLowerCase() === 'tiktok.com' ||
    resolvedSocial.hostname.toLowerCase().endsWith('.tiktok.com');
  const isYouTube = isYouTubeUrl(resolvedSocial);
  const youtubeVideoId = isYouTube
    ? extractYouTubeVideoId(resolvedSocial)
    : null;

  // 4 & 5. Unified per-provider resolve + download pipeline (automatically falls back when streams 403)
  let downloaded: DownloadedVideoPayload | null = null;
  let providerUsed: ServerProviderId | null = null;
  let rapidApiQuota: ServerRapidApiQuota | null = null;
  const providerAttempts: ServerProviderAttempt[] = [];
  let hadAnyCandidates = false;
  let hadBlocked403 = false;
  let lastDownloadErr = '';

  const executeStage = async (
    result: ProviderResolutionResult,
    maxDownloadTries = 8
  ): Promise<DownloadedVideoPayload | null> => {
    if (result.rapidApiQuota) {
      rapidApiQuota = result.rapidApiQuota;
    }

    if (result.urls.length === 0) {
      providerAttempts.push(result.attempt);
      return null;
    }

    hadAnyCandidates = true;
    const dl = await tryDownloadCandidates(result.urls, maxDownloadTries);
    if (dl.downloaded) {
      providerUsed = result.attempt.provider;
      providerAttempts.push(result.attempt);
      return dl.downloaded;
    }

    if (dl.hadBlocked403) {
      hadBlocked403 = true;
    }
    if (dl.lastError) {
      lastDownloadErr = dl.lastError;
    }

    providerAttempts.push({
      ...result.attempt,
      ok: false,
      httpStatus: dl.lastHttpStatus ?? result.attempt.httpStatus,
      errorCode: dl.hadBlocked403
        ? 'STREAM_BLOCKED_403'
        : 'PRIVATE_OR_UNAVAILABLE',
      errorMessage:
        dl.lastError || 'ไม่สามารถดาวน์โหลดไฟล์จากสตรีมที่ผู้ให้บริการส่งมาได้',
    });
    return null;
  };

  // Stage 1: TikWM (TikTok only)
  if (!downloaded && isTikTok) {
    const tikResult = await resolveStreamViaTikWm(normalizedSocialUrl);
    downloaded = await executeStage(tikResult, 4);
  }

  // Stage 2: Primary RapidAPI ("Social Download All In One" using existing RAPIDAPI_KEY)
  if (!downloaded && rapidApiKey && !skipRapidApi) {
    const rapidResult = await resolveStreamViaRapidApi(
      normalizedSocialUrl,
      rapidApiKey
    );
    downloaded = await executeStage(rapidResult, 8);
  }

  // Stage 3 (Optional): Dedicated YouTube RapidAPI Host via Vercel Env Vars (reuses RAPIDAPI_KEY)
  if (
    !downloaded &&
    isYouTube &&
    youtubeVideoId &&
    rapidApiYoutubeHost &&
    rapidApiYoutubeKey &&
    !skipRapidApi
  ) {
    const ytHostResult = await resolveStreamViaRapidApiYoutubeHost({
      socialUrl: normalizedSocialUrl,
      videoId: youtubeVideoId,
      rawHost: rapidApiYoutubeHost,
      rawEndpoint: rapidApiYoutubeEndpoint,
      apiKey: rapidApiYoutubeKey,
    });
    downloaded = await executeStage(ytHostResult, 8);
  }

  // Stage 4 (Optional): Cobalt fallback (only when configured; tries 720p then 360p if 403)
  if (!downloaded && cobaltApiUrl) {
    const cobaltHd = await resolveStreamViaCobalt(
      normalizedSocialUrl,
      cobaltApiUrl,
      '720'
    );
    downloaded = await executeStage(cobaltHd, 2);
    if (!downloaded && isYouTube && hadBlocked403) {
      const cobaltSd = await resolveStreamViaCobalt(
        normalizedSocialUrl,
        cobaltApiUrl,
        '360'
      );
      downloaded = await executeStage(cobaltSd, 2);
    }
  }

  if (!downloaded) {
    const blockingRapidAttempt = providerAttempts.find(
      (a) =>
        a.provider === 'RAPIDAPI' &&
        (a.errorCode === 'RAPIDAPI_QUOTA_EXCEEDED' ||
          a.errorCode === 'RAPIDAPI_AUTH_INVALID')
    );

    if (blockingRapidAttempt) {
      const code = blockingRapidAttempt.errorCode || 'RAPIDAPI_AUTH_INVALID';
      sendJson(res, code === 'RAPIDAPI_QUOTA_EXCEEDED' ? 429 : 403, {
        ok: false,
        errorCode: code,
        error: blockingRapidAttempt.errorMessage,
        rapidApiQuota,
        providerAttempts,
      });
      return;
    }

    if (hadAnyCandidates && hadBlocked403) {
      sendJson(res, 502, {
        ok: false,
        errorCode: 'STREAM_BLOCKED_403',
        error: isYouTube
          ? 'คลิปยังเปิดดูได้ปกติ แต่ต้นทางปฏิเสธ IP เซิร์ฟเวอร์'
          : 'ต้นทางปฏิเสธการโหลดสตรีมจากเซิร์ฟเวอร์',
        providerUsed,
        rapidApiQuota,
        providerAttempts,
      });
      return;
    }

    if (hadAnyCandidates) {
      sendJson(res, 502, {
        ok: false,
        errorCode: 'TIMEOUT_OR_NETWORK',
        error:
          lastDownloadErr ||
          'ไม่สามารถดาวน์โหลดไฟล์วิดีโอจากสตรีมต้นทางได้ในขณะนี้',
        providerUsed,
        rapidApiQuota,
        providerAttempts,
      });
      return;
    }

    const lastAttempt = providerAttempts[providerAttempts.length - 1];
    const isMissingConfig =
      !isTikTok &&
      !rapidApiKey &&
      !(isYouTube && rapidApiYoutubeHost && rapidApiYoutubeKey) &&
      !cobaltApiUrl;
    const errorCode: ServerExtractErrorCode = isMissingConfig
      ? 'CONFIG_MISSING'
      : lastAttempt?.errorCode || 'UNKNOWN_ERROR';

    const errorMessage = isMissingConfig
      ? 'ยังไม่ได้ตั้งค่า RAPIDAPI_KEY ใน Vercel Environment Variables (สำหรับดึง YouTube / Facebook / Instagram / X / Threads)'
      : lastAttempt?.errorMessage ||
        'ไม่สามารถดึงลิงก์วิดีโอจากแพลตฟอร์มนี้ได้';

    sendJson(res, 422, {
      ok: false,
      errorCode,
      error: errorMessage,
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
