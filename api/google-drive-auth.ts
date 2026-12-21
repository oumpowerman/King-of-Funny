import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  exchangePopupAuthCodeForPersistentDriveAuth,
  getDriveServerAuthStatus,
  refreshPersistentDriveAccessToken,
  revokePersistentDriveRefreshToken,
} from './_lib/googleDriveOAuthServer.js';
import { sendJson } from './_lib/socialProxyHelpers.js';
import {
  isSameOriginMutationRequest,
  verifyStudioRequestAuth,
} from './_lib/studioAuthGuard.js';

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

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'GET') {
    const auth = await verifyStudioRequestAuth(req);
    if (!auth.ok) {
      sendJson(res, auth.statusCode, {
        ok: false,
        code: auth.code,
        error: auth.error,
      });
      return;
    }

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

  if (!isSameOriginMutationRequest(req)) {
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

  // Only Admin can connect/switch (exchange) or disconnect (revoke) shared studio Google Drive;
  // any approved studio member (Admin/Editor) can refresh the short-lived access token.
  const auth = await verifyStudioRequestAuth(req, {
    requireAdmin: action === 'exchange' || action === 'revoke',
  });
  if (!auth.ok) {
    sendJson(res, auth.statusCode, {
      ok: false,
      code: auth.code,
      error: auth.error,
    });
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
