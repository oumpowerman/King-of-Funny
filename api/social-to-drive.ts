import type { IncomingMessage, ServerResponse } from 'node:http';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const ALLOWED_SOCIAL_HOSTS = [
  'tiktok.com',
  'youtube.com',
  'youtu.be',
  'facebook.com',
  'fb.watch',
  'fb.gg',
  'instagram.com',
  'instagr.am',
  'x.com',
  'twitter.com',
  'threads.net',
];

const MAX_VIDEO_BYTES = 120 * 1024 * 1024; // 120 MB safety ceiling
const FETCH_TIMEOUT_MS = 45_000;

interface SocialToDriveRequestBody {
  socialUrl?: string;
  targetFolderId?: string;
  standardFileName?: string;
  cobaltApiUrl?: string;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  payload: Record<string, unknown>
): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function isPrivateOrBlockedIp(ip: string): boolean {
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

async function assertSafePublicUrl(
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
        'รองรับเฉพาะลิงก์จาก YouTube, TikTok, Facebook, Instagram หรือ X เท่านั้น'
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

async function readJsonBody(req: IncomingMessage): Promise<SocialToDriveRequestBody> {
  // Vercel may pre-parse req.body on some Node runtimes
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

/**
 * Verifies the caller's Google OAuth Bearer token against Google's tokeninfo endpoint
 * so only authenticated Drive users can invoke the server's RapidAPI quota.
 */
async function verifyGoogleAccessToken(accessToken: string): Promise<boolean> {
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

async function fetchSafeVideoBuffer(streamUrl: string): Promise<{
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
        headers: {
          Accept: 'video/mp4,video/*,*/*;q=0.8',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        },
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
        throw new Error(`ดาวน์โหลดสตรีมวิดีโอไม่สำเร็จ (HTTP ${res.status})`);
      }

      const contentLengthHeader = res.headers.get('content-length');
      if (contentLengthHeader) {
        const expectedBytes = Number(contentLengthHeader);
        if (!Number.isNaN(expectedBytes) && expectedBytes > MAX_VIDEO_BYTES) {
          throw new Error(
            `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
              MAX_VIDEO_BYTES / (1024 * 1024)
            )} MB`
          );
        }
      }

      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength < 1024) {
        throw new Error('ไฟล์วิดีโอที่ดึงได้มีขนาดเล็กผิดปกติหรือถูกบล็อกจากต้นทาง');
      }
      if (arrayBuf.byteLength > MAX_VIDEO_BYTES) {
        throw new Error(
          `ไฟล์วิดีโอมีขนาดใหญ่เกิน ${Math.round(
            MAX_VIDEO_BYTES / (1024 * 1024)
          )} MB`
        );
      }

      const rawType = (res.headers.get('content-type') || '').toLowerCase();
      if (rawType.includes('text/html') || rawType.includes('application/json')) {
        throw new Error('ปลายทางส่งกลับมาเป็นหน้าเว็บแทนไฟล์วิดีโอ MP4');
      }

      return {
        buffer: Buffer.from(arrayBuf),
        contentType: rawType.startsWith('video/') ? rawType : 'video/mp4',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error('ปลายทางมีการ Redirect เกินกำหนด');
}

async function resolveStreamViaTikWm(socialUrl: string): Promise<string[]> {
  const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(
    socialUrl
  )}&hd=1`;
  const res = await fetch(apiUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`TikWM ตอบกลับ HTTP ${res.status}`);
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
    throw new Error(payload.msg || 'ไม่พบวิดีโอจากลิงก์ TikTok นี้');
  }
  const urls = [payload.data.play, payload.data.hdplay, payload.data.wmplay]
    .filter((u): u is string => Boolean(u && u.trim()))
    .map((u) => (u.startsWith('http') ? u : `https://www.tikwm.com${u}`));

  if (urls.length === 0) {
    throw new Error('ลิงก์ TikTok นี้เป็นโพสต์รูปภาพหรือคลิปส่วนตัว');
  }
  return urls;
}

async function resolveStreamViaRapidApi(
  socialUrl: string,
  rapidApiKey: string
): Promise<string[]> {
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

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(
      `RapidAPI ตอบกลับ HTTP ${res.status}${
        errText ? `: ${errText.slice(0, 120)}` : ''
      }`
    );
  }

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
    throw new Error(data.message || 'RapidAPI ไม่พบสตรีมวิดีโอในลิงก์นี้');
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
    throw new Error('ไม่พบลิงก์สตรีม MP4 จาก RapidAPI');
  }

  return ranked.map((m) => m.url);
}

async function resolveStreamViaCobalt(
  socialUrl: string,
  cobaltApiBaseUrl: string
): Promise<string[]> {
  const safeCobalt = await assertSafePublicUrl(cobaltApiBaseUrl);
  const endpoint = safeCobalt.toString().replace(/\/+$/, '');
  const targets = endpoint.endsWith('/api/json')
    ? [endpoint, endpoint.replace(/\/api\/json$/, '')]
    : [endpoint, `${endpoint}/api/json`];

  let lastError = '';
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
      const data = (await res.json()) as {
        url?: string;
        error?: { code?: string } | string;
        text?: string;
      };
      if (data?.url) {
        return [data.url];
      }
      lastError =
        typeof data?.error === 'string'
          ? data.error
          : data?.error?.code || data?.text || `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  throw new Error(`Cobalt API ไม่สำเร็จ (${lastError || 'ไม่พบสตรีม'})`);
}

async function uploadBufferToGoogleDrive(params: {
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

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const rapidApiKey = (process.env.RAPIDAPI_KEY || '').trim();
  const defaultCobaltUrl = (process.env.COBALT_API_URL || '').trim();

  // Health / Configuration Status Check (exposes only boolean flags, never secrets)
  if (req.method === 'GET') {
    sendJson(res, 200, {
      ok: true,
      proxyReady: true,
      rapidApiConfigured: Boolean(rapidApiKey),
      cobaltConfigured: Boolean(defaultCobaltUrl),
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
    return;
  }

  // 1. Authenticate caller via Google Drive OAuth Bearer token
  const authHeader = req.headers.authorization || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = bearerMatch?.[1]?.trim() || '';
  if (!accessToken) {
    sendJson(res, 401, {
      ok: false,
      error: 'กรุณาเชื่อมต่อบัญชี Google Drive ก่อนใช้งานระบบดึงคลิปอัตโนมัติ',
    });
    return;
  }

  const isTokenValid = await verifyGoogleAccessToken(accessToken);
  if (!isTokenValid) {
    sendJson(res, 401, {
      ok: false,
      error:
        'สิทธิ์ Google Drive ไม่ถูกต้องหรือหมดอายุ — กรุณากดปุ่ม "เชื่อม Drive (รีเฟรชสิทธิ์)" ด้านบนครับ',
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
      error: err instanceof Error ? err.message : 'ข้อมูลคำขอไม่ถูกต้อง',
    });
    return;
  }

  const socialUrl = (body.socialUrl || '').trim();
  const targetFolderId = (body.targetFolderId || '').trim();
  const standardFileName = (body.standardFileName || '').trim();
  const cobaltApiUrl = (body.cobaltApiUrl || '').trim() || defaultCobaltUrl;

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
      error: err instanceof Error ? err.message : 'ลิงก์ต้นฉบับไม่รองรับ',
    });
    return;
  }

  const isTikTok =
    parsedSocial.hostname.toLowerCase() === 'tiktok.com' ||
    parsedSocial.hostname.toLowerCase().endsWith('.tiktok.com');

  // 4. Resolve candidate video stream URLs
  let candidateUrls: string[] = [];
  let extractionError = '';

  if (isTikTok) {
    try {
      candidateUrls = await resolveStreamViaTikWm(parsedSocial.toString());
    } catch (err) {
      extractionError = err instanceof Error ? err.message : String(err);
    }
  }

  if (candidateUrls.length === 0 && rapidApiKey) {
    try {
      candidateUrls = await resolveStreamViaRapidApi(
        parsedSocial.toString(),
        rapidApiKey
      );
    } catch (err) {
      extractionError = err instanceof Error ? err.message : String(err);
    }
  }

  if (candidateUrls.length === 0 && cobaltApiUrl) {
    try {
      candidateUrls = await resolveStreamViaCobalt(
        parsedSocial.toString(),
        cobaltApiUrl
      );
    } catch (err) {
      extractionError = err instanceof Error ? err.message : String(err);
    }
  }

  if (candidateUrls.length === 0) {
    const missingKeyHint =
      !isTikTok && !rapidApiKey && !cobaltApiUrl
        ? 'ยังไม่ได้ตั้งค่า RAPIDAPI_KEY ใน Vercel Environment Variables (สำหรับดึง YouTube / Facebook / Instagram)'
        : extractionError || 'ไม่สามารถดึงลิงก์วิดีโอจากแพลตฟอร์มนี้ได้';

    sendJson(res, 422, {
      ok: false,
      error: missingKeyHint,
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
      error:
        lastDownloadErr ||
        'ไม่สามารถดาวน์โหลดไฟล์วิดีโอจากสตรีมต้นทางได้ (อาจเป็นคลิปส่วนตัวหรือถูกลบ)',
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
    });
  } catch (err) {
    sendJson(res, 502, {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'อัปโหลดไฟล์ขึ้น Google Drive ไม่สำเร็จ',
    });
  }
}
