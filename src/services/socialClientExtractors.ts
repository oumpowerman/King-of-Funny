import {
  SocialExtractError,
  SocialExtractErrorCode,
  recordProviderProbeResult,
} from './socialProviderHealthService';

/**
 * Helper to fetch a binary video blob from a resolved stream URL (client-side fallback).
 */
export async function fetchVideoBlobFromStreamUrl(
  streamUrl: string
): Promise<Blob> {
  const response = await fetch(streamUrl, {
    method: 'GET',
    headers: {
      Accept: 'video/mp4,video/*,*/*;q=0.8',
    },
  });

  if (!response.ok) {
    throw new Error(`ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ (HTTP ${response.status})`);
  }

  const blob = await response.blob();
  if (!blob || blob.size < 1024) {
    throw new Error('ไฟล์วิดีโอที่ดึงได้มีขนาดเล็กผิดปกติหรือถูกบล็อกจากต้นทาง');
  }

  return blob.type.startsWith('video/')
    ? blob
    : new Blob([blob], { type: 'video/mp4' });
}

/**
 * Client-side fallback: Built-in Zero-Key TikTok No-Watermark Video Extractor via TikWM Public API
 */
export async function extractTikTokVideoBlob(tiktokUrl: string): Promise<Blob> {
  const startedAt = Date.now();
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(
    tiktokUrl.trim()
  )}&hd=1`;
  let res: Response;
  try {
    res = await fetch(apiUrl, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'เชื่อมต่อ TikWM ไม่สำเร็จ';
    recordProviderProbeResult({
      provider: 'TIKWM',
      ok: false,
      latencyMs: Date.now() - startedAt,
      errorCode: 'TIMEOUT_OR_NETWORK',
      errorMessage: msg,
    });
    throw new SocialExtractError(msg, {
      errorCode: 'TIMEOUT_OR_NETWORK',
      provider: 'TIKWM',
    });
  }

  const latencyMs = Date.now() - startedAt;
  if (!res.ok) {
    const errorCode: SocialExtractErrorCode =
      res.status === 429 ? 'TIKWM_RATE_LIMITED' : 'TIMEOUT_OR_NETWORK';
    const msg =
      res.status === 429
        ? 'TikWM ติดจำกัดความถี่ชั่วคราว (HTTP 429)'
        : `TikTok Extractor ตอบกลับ HTTP ${res.status}`;
    recordProviderProbeResult({
      provider: 'TIKWM',
      ok: false,
      httpStatus: res.status,
      latencyMs,
      errorCode,
      errorMessage: msg,
    });
    throw new SocialExtractError(msg, {
      errorCode,
      httpStatus: res.status,
      provider: 'TIKWM',
    });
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
    const msg = payload.msg || 'ไม่พบสตรีมวิดีโอจากลิงก์ TikTok นี้';
    const errorCode: SocialExtractErrorCode = /limit|too many|1 request/i.test(
      msg
    )
      ? 'TIKWM_RATE_LIMITED'
      : 'PRIVATE_OR_UNAVAILABLE';
    recordProviderProbeResult({
      provider: 'TIKWM',
      ok: false,
      httpStatus: res.status,
      latencyMs,
      errorCode,
      errorMessage: msg,
    });
    throw new SocialExtractError(msg, {
      errorCode,
      httpStatus: res.status,
      provider: 'TIKWM',
    });
  }

  const candidateUrls = Array.from(
    new Set(
      [payload.data.hdplay, payload.data.play, payload.data.wmplay].filter(
        (u): u is string => Boolean(u && u.trim())
      )
    )
  );

  if (candidateUrls.length === 0) {
    const msg = 'ลิงก์ TikTok นี้เป็นโพสต์รูปภาพหรือคลิปส่วนตัว';
    recordProviderProbeResult({
      provider: 'TIKWM',
      ok: false,
      httpStatus: res.status,
      latencyMs,
      errorCode: 'PRIVATE_OR_UNAVAILABLE',
      errorMessage: msg,
    });
    throw new SocialExtractError(msg, {
      errorCode: 'PRIVATE_OR_UNAVAILABLE',
      provider: 'TIKWM',
    });
  }

  let lastErr: Error | null = null;
  for (const streamUrl of candidateUrls) {
    try {
      const normalizedUrl = streamUrl.startsWith('http')
        ? streamUrl
        : `https://www.tikwm.com${streamUrl}`;
      const blob = await fetchVideoBlobFromStreamUrl(normalizedUrl);
      recordProviderProbeResult({
        provider: 'TIKWM',
        ok: true,
        httpStatus: res.status,
        latencyMs,
      });
      return blob;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }

  const finalMsg =
    lastErr?.message || 'ไม่สามารถโหลดไฟล์ MP4 จากสตรีม TikTok ได้';
  recordProviderProbeResult({
    provider: 'TIKWM',
    ok: false,
    httpStatus: res.status,
    latencyMs,
    errorCode: 'PRIVATE_OR_UNAVAILABLE',
    errorMessage: finalMsg,
  });
  throw new SocialExtractError(finalMsg, {
    errorCode: 'PRIVATE_OR_UNAVAILABLE',
    provider: 'TIKWM',
  });
}

/**
 * Client-side fallback: Cobalt API Extractor (when running outside Vercel without /api/social-to-drive)
 */
export async function extractViaCobaltApi(
  socialUrl: string,
  cobaltApiBaseUrl: string
): Promise<Blob> {
  const startedAt = Date.now();
  const endpoint = cobaltApiBaseUrl.trim().replace(/\/+$/, '');
  if (!endpoint) {
    throw new SocialExtractError('ยังไม่ได้ตั้งค่า Cobalt API URL', {
      errorCode: 'CONFIG_MISSING',
      provider: 'COBALT',
    });
  }

  const urlsToTry = endpoint.endsWith('/api/json')
    ? [endpoint, endpoint.replace(/\/api\/json$/, '')]
    : [endpoint, `${endpoint}/api/json`];

  let resolvedStreamUrl: string | null = null;
  let lastErrorMsg = '';
  let lastHttpStatus: number | null = null;

  for (const apiTarget of urlsToTry) {
    try {
      const res = await fetch(apiTarget, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: socialUrl.trim(),
          videoQuality: '720',
          filenameStyle: 'basic',
        }),
      });
      lastHttpStatus = res.status;

      const data = (await res.json()) as {
        status?: string;
        url?: string;
        error?: { code?: string } | string;
        text?: string;
      };

      if (data && data.url) {
        resolvedStreamUrl = data.url;
        break;
      }
      lastErrorMsg =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.code || data?.text || `HTTP ${res.status}`;
    } catch (err) {
      lastErrorMsg = err instanceof Error ? err.message : String(err);
    }
  }

  const latencyMs = Date.now() - startedAt;
  if (!resolvedStreamUrl) {
    const msg = `Cobalt API ดึงลิงก์ไม่สำเร็จ (${lastErrorMsg || 'ไม่พบสตรีม'})`;
    recordProviderProbeResult({
      provider: 'COBALT',
      ok: false,
      httpStatus: lastHttpStatus,
      latencyMs,
      errorCode: 'COBALT_ERROR',
      errorMessage: msg,
    });
    throw new SocialExtractError(msg, {
      errorCode: 'COBALT_ERROR',
      httpStatus: lastHttpStatus,
      provider: 'COBALT',
    });
  }

  const blob = await fetchVideoBlobFromStreamUrl(resolvedStreamUrl);
  recordProviderProbeResult({
    provider: 'COBALT',
    ok: true,
    httpStatus: lastHttpStatus,
    latencyMs,
  });
  return blob;
}

/**
 * Uploads a video Blob or File to a Google Drive folder using multipart upload
 * and returns the standardized Drive webViewLink.
 */
export async function uploadVideoBlobToDriveFolder(params: {
  accessToken: string;
  targetFolderId: string;
  standardFileName: string;
  videoBlob: Blob;
}): Promise<{ fileId: string; fileName: string; webViewLink: string }> {
  const { accessToken, targetFolderId, standardFileName, videoBlob } = params;

  const finalFileName = standardFileName.toLowerCase().endsWith('.mp4')
    ? standardFileName
    : `${standardFileName}.mp4`;

  const metadata = {
    name: finalFileName,
    mimeType:
      videoBlob.type && videoBlob.type.startsWith('video/')
        ? videoBlob.type
        : 'video/mp4',
    parents: [targetFolderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', videoBlob, finalFileName);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (!uploadRes.ok) {
    const errText = await uploadRes.text().catch(() => '');
    if (uploadRes.status === 401 || uploadRes.status === 403) {
      throw new SocialExtractError(
        'สิทธิ์อัปโหลด Google Drive ไม่เพียงพอหรือหมดอายุ — กรุณากดเชื่อมต่อ Google Drive ใหม่อีกครั้งครับ',
        {
          errorCode: 'DRIVE_AUTH_EXPIRED',
          httpStatus: uploadRes.status,
        }
      );
    }
    throw new Error(
      `อัปโหลดไฟล์ขึ้น Google Drive ไม่สำเร็จ (HTTP ${uploadRes.status}: ${errText.slice(
        0,
        120
      )})`
    );
  }

  const uploaded = (await uploadRes.json()) as {
    id: string;
    name?: string;
    webViewLink?: string;
  };

  const webViewLink =
    uploaded.webViewLink ||
    `https://drive.google.com/file/d/${uploaded.id}/view?usp=sharing`;

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink,
  };
}
