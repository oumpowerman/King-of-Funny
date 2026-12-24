import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { runServerDriveLinkAudit } from './_lib/driveLinkAuditCronRunner.js';
import { sendJson } from './_lib/socialProxyHelpers.js';
import {
  isSameOriginMutationRequest,
  verifyStudioRequestAuth,
} from './_lib/studioAuthGuard.js';

interface ManualAuditBody {
  mode?: 'AUTO' | 'CHANGES' | 'FULL';
}

const MAX_BODY_BYTES = 4 * 1024;

function isAuthorizedCronRequest(req: IncomingMessage): {
  ok: boolean;
  statusCode: 200 | 401 | 503;
  error?: string;
} {
  const expectedSecret = (process.env.CRON_SECRET || '').trim();
  if (!expectedSecret) {
    return {
      ok: false,
      statusCode: 503,
      error: 'CRON_SECRET is not configured on server',
    };
  }

  const rawHeader = req.headers.authorization;
  const authValue = Array.isArray(rawHeader) ? rawHeader[0] || '' : rawHeader || '';
  const match = authValue.trim().match(/^Bearer\s+(.+)$/i);
  const providedSecret = match?.[1]?.trim() || '';

  if (!providedSecret) {
    return {
      ok: false,
      statusCode: 401,
      error: 'Missing cron authorization header',
    };
  }

  const expectedBuf = Buffer.from(expectedSecret, 'utf8');
  const providedBuf = Buffer.from(providedSecret, 'utf8');
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return {
      ok: false,
      statusCode: 401,
      error: 'Unauthorized cron request',
    };
  }

  return { ok: true, statusCode: 200 };
}

async function readSmallJsonBody(
  req: IncomingMessage
): Promise<ManualAuditBody> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object' && !Buffer.isBuffer(preParsed)) {
    return preParsed as ManualAuditBody;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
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
  return parsed as ManualAuditBody;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();

  // 1. Scheduled Daily Cron (04:00 ICT = 21:00 UTC) invoked by Vercel Cron with Bearer CRON_SECRET
  if (method === 'GET') {
    const cronAuth = isAuthorizedCronRequest(req);
    if (!cronAuth.ok) {
      sendJson(res, cronAuth.statusCode, {
        ok: false,
        error: cronAuth.error,
      });
      return;
    }

    try {
      const result = await runServerDriveLinkAudit({ trigger: 'CRON' });
      sendJson(res, result.ok ? 200 : 502, { ...result });
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างรันตรวจลิงก์อัตโนมัติ',
      });
    }
    return;
  }

  // 2. Authenticated Manual Server-Side Trigger from Studio UI
  if (method === 'POST') {
    if (!isSameOriginMutationRequest(req)) {
      sendJson(res, 403, {
        ok: false,
        error: 'Forbidden cross-origin request',
      });
      return;
    }

    const auth = await verifyStudioRequestAuth(req);
    if (!auth.ok) {
      sendJson(res, auth.statusCode, {
        ok: false,
        code: auth.code,
        error: auth.error,
      });
      return;
    }

    let body: ManualAuditBody;
    try {
      body = await readSmallJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON request body' });
      return;
    }

    const mode = body.mode || 'AUTO';
    if (mode !== 'AUTO' && mode !== 'CHANGES' && mode !== 'FULL') {
      sendJson(res, 400, { ok: false, error: 'Invalid mode parameter' });
      return;
    }

    try {
      const result = await runServerDriveLinkAudit({
        trigger: 'MANUAL',
        forceFullScan: mode === 'FULL',
        actorName: auth.member.display_name || auth.member.email,
        actorEmail: auth.member.email,
      });
      sendJson(res, result.ok ? 200 : 502, { ...result });
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างตรวจลิงก์บนเซิร์ฟเวอร์',
      });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { ok: false, error: 'Method not allowed' });
}
