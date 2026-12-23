import {
  FETCH_TIMEOUT_MS,
  MAX_VIDEO_BYTES,
  assertSafePublicUrl,
} from './socialProxyHelpers.js';

export class StreamDownloadError extends Error {
  readonly httpStatus: number | null;
  readonly isBlocked403: boolean;

  constructor(message: string, httpStatus: number | null = null) {
    super(message);
    this.name = 'StreamDownloadError';
    this.httpStatus = httpStatus;
    this.isBlocked403 =
      httpStatus === 403 || httpStatus === 401 || httpStatus === 410;
  }
}

const DESKTOP_CHROME_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ANDROID_YT_UA =
  'com.google.android.youtube/19.44.38 (Linux; U; Android 14; en_US) gzip';
const IOS_YT_UA =
  'com.google.ios.youtube/19.44.4 (iPhone16,2; U; CPU iOS 18_1 like Mac OS X)';
const MOBILE_WEB_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

function isGoogleVideoHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'googlevideo.com' || lower.endsWith('.googlevideo.com');
}

function isFacebookCdnHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'fbcdn.net' ||
    lower.endsWith('.fbcdn.net') ||
    lower === 'facebook.com' ||
    lower.endsWith('.facebook.com') ||
    lower === 'fbsbx.com' ||
    lower.endsWith('.fbsbx.com')
  );
}

function isInstagramCdnHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'cdninstagram.com' ||
    lower.endsWith('.cdninstagram.com') ||
    lower === 'instagram.com' ||
    lower.endsWith('.instagram.com') ||
    (lower.includes('instagram.') && lower.endsWith('.fbcdn.net'))
  );
}

function isTwitterCdnHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === 'twimg.com' ||
    lower.endsWith('.twimg.com') ||
    lower === 'x.com' ||
    lower.endsWith('.x.com') ||
    lower === 'twitter.com' ||
    lower.endsWith('.twitter.com')
  );
}

/**
 * Builds ordered header profiles tailored to the stream URL (matching YouTube `c=` client type
 * on `googlevideo.com`, and matching real platform Referer/Origin on Meta/X CDNs).
 */
function buildStreamHeaderProfiles(parsedUrl: URL): Array<Record<string, string>> {
  const baseAccept = 'video/mp4,video/*,*/*;q=0.8';

  if (isGoogleVideoHost(parsedUrl.hostname)) {
    const clientParam = (parsedUrl.searchParams.get('c') || '').toUpperCase();

    if (clientParam.startsWith('ANDROID')) {
      return [
        {
          Accept: '*/*',
          'User-Agent': ANDROID_YT_UA,
          'Accept-Language': 'en-US,en;q=0.9',
        },
        {
          Accept: baseAccept,
          'User-Agent': DESKTOP_CHROME_UA,
        },
      ];
    }

    if (clientParam.startsWith('IOS')) {
      return [
        {
          Accept: '*/*',
          'User-Agent': IOS_YT_UA,
          'Accept-Language': 'en-US,en;q=0.9',
        },
        {
          Accept: baseAccept,
          'User-Agent': DESKTOP_CHROME_UA,
        },
      ];
    }

    if (clientParam === 'MWEB') {
      return [
        {
          Accept: baseAccept,
          'User-Agent': MOBILE_WEB_UA,
          Origin: 'https://m.youtube.com',
          Referer: 'https://m.youtube.com/',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        {
          Accept: '*/*',
          'User-Agent': MOBILE_WEB_UA,
        },
      ];
    }

    // Default YouTube WEB / TV / unspecified client: try YouTube Origin/Referer first, then clean UA
    return [
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
        Origin: 'https://www.youtube.com',
        Referer: 'https://www.youtube.com/',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      {
        Accept: '*/*',
        'User-Agent': DESKTOP_CHROME_UA,
      },
    ];
  }

  if (isInstagramCdnHost(parsedUrl.hostname)) {
    return [
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
        Origin: 'https://www.instagram.com',
        Referer: 'https://www.instagram.com/',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
      },
    ];
  }

  if (isFacebookCdnHost(parsedUrl.hostname)) {
    return [
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
        Origin: 'https://www.facebook.com',
        Referer: 'https://www.facebook.com/',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
      },
    ];
  }

  if (isTwitterCdnHost(parsedUrl.hostname)) {
    return [
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
        Origin: 'https://x.com',
        Referer: 'https://x.com/',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      {
        Accept: baseAccept,
        'User-Agent': DESKTOP_CHROME_UA,
      },
    ];
  }

  // Other social CDNs (TikTok, RapidAPI proxies, Threads external CDN)
  return [
    {
      Accept: baseAccept,
      'User-Agent': DESKTOP_CHROME_UA,
    },
    {
      Accept: baseAccept,
      'User-Agent': DESKTOP_CHROME_UA,
      Referer: `${parsedUrl.origin}/`,
    },
  ];
}

/**
 * Verifies the caller's Google OAuth Bearer token against Google's tokeninfo endpoint
 * so only authenticated Drive users can invoke the server's RapidAPI quota.
 */
export async function verifyGoogleAccessToken(
  accessToken: string
): Promise<boolean> {
  try {
    const res = await fetch('https://oauth2.googleapis.com/tokeninfo', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ access_token: accessToken }).toString(),
    });
    if (!res.ok) return false;
    const info = (await res.json()) as { scope?: string; expires_in?: string };
    const scope = info.scope || '';
    return (
      scope.includes('https://www.googleapis.com/auth/drive.file') ||
      scope.includes('https://www.googleapis.com/auth/drive')
    );
  } catch {
    return false;
  }
}

async function fetchStreamWithHeaders(
  streamUrl: string,
  headers: Record<string, string>
): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  let currentUrl = streamUrl;
  let redirects = 0;

  while (redirects <= 5) {
    const safeUrl = await assertSafePublicUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetch(safeUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers,
      });

      if (
        res.status >= 300 &&
        res.status < 400 &&
        res.headers.get('location')
      ) {
        const location = res.headers.get('location')!;
        currentUrl = new URL(location, safeUrl).toString();
        redirects += 1;
        continue;
      }

      if (!res.ok) {
        throw new StreamDownloadError(
          `ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ (HTTP ${res.status})`,
          res.status
        );
      }

      const contentLengthHeader = res.headers.get('content-length');
      if (contentLengthHeader) {
        const expectedBytes = Number(contentLengthHeader);
        if (!Number.isNaN(expectedBytes) && expectedBytes > MAX_VIDEO_BYTES) {
          throw new StreamDownloadError(
            `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
              MAX_VIDEO_BYTES / (1024 * 1024)
            )} MB`,
            null
          );
        }
      }

      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength < 1024) {
        throw new StreamDownloadError(
          'ไฟล์วิดีโอที่ดึงได้มีขนาดเล็กผิดปกติหรือถูกบล็อกจากต้นทาง',
          null
        );
      }
      if (arrayBuf.byteLength > MAX_VIDEO_BYTES) {
        throw new StreamDownloadError(
          `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
            MAX_VIDEO_BYTES / (1024 * 1024)
          )} MB`,
          null
        );
      }

      const rawType = (res.headers.get('content-type') || '').toLowerCase();
      if (
        rawType.includes('text/html') ||
        rawType.includes('application/json')
      ) {
        throw new StreamDownloadError(
          'ปลายทางส่งกลับมาเป็นหน้าเว็บแทนไฟล์วิดีโอ MP4',
          null
        );
      }

      return {
        buffer: Buffer.from(arrayBuf),
        contentType: rawType.startsWith('video/') ? rawType : 'video/mp4',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new StreamDownloadError('ปลายทางมีการ Redirect เกินกำหนด', null);
}

export async function fetchSafeVideoBuffer(streamUrl: string): Promise<{
  buffer: Buffer;
  contentType: string;
}> {
  const initialSafeUrl = await assertSafePublicUrl(streamUrl);
  const profiles = buildStreamHeaderProfiles(initialSafeUrl);

  let lastErr: unknown = null;
  for (let i = 0; i < profiles.length; i += 1) {
    try {
      return await fetchStreamWithHeaders(initialSafeUrl.toString(), profiles[i]);
    } catch (err) {
      lastErr = err;
      const canRetryWithAltHeaders =
        err instanceof StreamDownloadError &&
        err.isBlocked403 &&
        i + 1 < profiles.length;
      if (!canRetryWithAltHeaders) {
        throw err;
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new StreamDownloadError('ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ', null);
}

export async function uploadBufferToGoogleDrive(params: {
  accessToken: string;
  targetFolderId: string;
  standardFileName: string;
  buffer: Buffer;
  contentType: string;
}): Promise<{ fileId: string; fileName: string; webViewLink: string }> {
  const { accessToken, targetFolderId, standardFileName, buffer, contentType } =
    params;

  const cleanBaseName = standardFileName.replace(/[\\/]/g, '_').trim();
  const finalFileName = cleanBaseName.toLowerCase().endsWith('.mp4')
    ? cleanBaseName
    : `${cleanBaseName}.mp4`;

  const metadata = {
    name: finalFileName,
    mimeType: contentType,
    parents: [targetFolderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append(
    'file',
    new Blob([new Uint8Array(buffer)], { type: contentType }),
    finalFileName
  );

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
      throw new Error(
        'สิทธิ์ Google Drive หมดอายุหรือยังไม่มีสิทธิ์อัปโหลด — กรุณากดปุ่มเชื่อมต่อ Google Drive ด้านบนใหม่อีกครั้งครับ'
      );
    }
    throw new Error(
      `อัปโหลดขึ้น Google Drive ไม่สำเร็จ (HTTP ${uploadRes.status}: ${errText.slice(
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

  return {
    fileId: uploaded.id,
    fileName: uploaded.name || finalFileName,
    webViewLink:
      uploaded.webViewLink ||
      `https://drive.google.com/file/d/${uploaded.id}/view?usp=sharing`,
  };
}
