import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  exchangePopupAuthCodeForPersistentDriveAuth,
  getDriveServerAuthStatus,
  refreshPersistentDriveAccessToken,
  revokePersistentDriveRefreshToken,
} from './_lib/googleDriveOAuthServer.js';
import { sendJson } from './_lib/socialProxyHelpers.js';

interface GoogleDriveAuthRequestBody {
  action?: 'exchange' | 'refresh' | 'revoke';
  code?: string;
}

const MAX_AUTH_BODY_BYTES = 16 * 1024;

async function readSmallJsonBody(
  req: IncomingMessage
): Promise<GoogleDriveAuthRequestBody> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object' && !Buffer.isBuffer(preParsed)) {
    return preParsed as GoogleDriveAuthRequestBody;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_AUTH_BODY_BYTES) {
      throw new Error('Request payload too large');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {};
  }
  return parsed as GoogleDriveAuthRequestBody;
}

function isSameOriginMutationAllowed(req: IncomingMessage): boolean {
  const xRequestedWith = String(req.headers['x-requested-with'] || '')
    .trim()
    .toLowerCase();
  if (xRequestedWith !== 'xmlhttprequest') {
    return false;
  }

  const allowedHosts = new Set<string>();
  const forwardedHost = String(req.headers['x-forwarded-host'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const hostHeader = String(req.headers.host || '')
    .trim()
    .toLowerCase();

  if (forwardedHost) allowedHosts.add(forwardedHost);
  if (hostHeader) allowedHosts.add(hostHeader);

  const publicAppUrl = (process.env.PUBLIC_APP_URL || '').trim();
  if (publicAppUrl) {
    try {
      allowedHosts.add(new URL(publicAppUrl).host.toLowerCase());
    } catch {
      // ignore invalid env URL
    }
  }

  const originHeader = String(req.headers.origin || '').trim();
  if (originHeader) {
    try {
      return allowedHosts.has(new URL(originHeader).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const refererHeader = String(req.headers.referer || '').trim();
  if (refererHeader) {
    try {
      return allowedHosts.has(new URL(refererHeader).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const secFetchSite = String(req.headers['sec-fetch-site'] || '')
    .trim()
    .toLowerCase();
  return secFetchSite === 'same-origin';
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    try {
      const status = await getDriveServerAuthStatus();
      sendJson(res, 200, {
        ok: true,
        ...status,
      });
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถตรวจสอบสถานะ Google Drive OAuth ได้',
      });
    }
    return;
  }

  if (method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  if (!isSameOriginMutationAllowed(req)) {
    sendJson(res, 403, {
      ok: false,
      error: 'Forbidden cross-origin request',
    });
    return;
  }

  let body: GoogleDriveAuthRequestBody;
  try {
    body = await readSmallJsonBody(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON request body' });
    return;
  }

  const action = body.action;
  if (action !== 'exchange' && action !== 'refresh' && action !== 'revoke') {
    sendJson(res, 400, { ok: false, error: 'Invalid action parameter' });
    return;
  }

  try {
    if (action === 'exchange') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      if (!code || code.length > 2048) {
        sendJson(res, 400, {
          ok: false,
          error: 'Missing or invalid authorization code',
        });
        return;
      }

      const result = await exchangePopupAuthCodeForPersistentDriveAuth(code);
      sendJson(res, 200, {
        ok: true,
        ...result,
      });
      return;
    }

    if (action === 'refresh') {
      const refreshed = await refreshPersistentDriveAccessToken();
      if (!refreshed.ok) {
        const statusCode =
          refreshed.code === 'NOT_CONFIGURED'
            ? 503
            : refreshed.code === 'NO_REFRESH_TOKEN' ||
              refreshed.code === 'REFRESH_TOKEN_REVOKED'
            ? 401
            : 502;
        sendJson(res, statusCode, {
          ok: false,
          code: refreshed.code,
          error: refreshed.message,
        });
        return;
      }

      sendJson(res, 200, { ...refreshed });
      return;
    }

    await revokePersistentDriveRefreshToken();
    sendJson(res, 200, { ok: true, revoked: true });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการจัดการสิทธิ์ Google Drive',
    });
  }
}
