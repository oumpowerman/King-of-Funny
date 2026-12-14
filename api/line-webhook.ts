import type { IncomingMessage, ServerResponse } from 'node:http';
import { sendJson } from './_lib/socialProxyHelpers.js';
import {
  processLineWebhookEvents,
  readRawBodyBuffer,
  runLineWebhookDiagnostics,
  verifyLineSignature,
} from './_lib/lineWebhookService.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'GET, POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method === 'GET') {
    try {
      const reqUrl = new URL(req.url || '/api/line-webhook', 'http://localhost');
      const isProbeHop = req.headers['x-line-probe-hop'] === '1';
      const probePublic =
        !isProbeHop && reqUrl.searchParams.get('probePublic') === '1';
      const targetOrigin =
        reqUrl.searchParams.get('targetOrigin') || undefined;

      const diagnostics = await runLineWebhookDiagnostics({
        probePublic,
        probeOriginOverride: targetOrigin,
      });
      sendJson(res, 200, diagnostics as unknown as Record<string, unknown>);
    } catch (err) {
      sendJson(res, 500, {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถตรวจสอบสถานะ LINE Webhook ได้',
      });
    }
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, {
      ok: false,
      error: 'Method not allowed. Use GET for diagnostics or POST for LINE webhook.',
    });
    return;
  }

  const channelSecret = (process.env.LINE_CHANNEL_SECRET || '').trim();
  const channelAccessToken = (process.env.LINE_CHANNEL_ACCESS_TOKEN || '').trim();

  let rawBody: Buffer;
  try {
    rawBody = await readRawBodyBuffer(req);
  } catch (err) {
    sendJson(res, 400, {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid request payload',
    });
    return;
  }

  if (channelSecret) {
    const signature = req.headers['x-line-signature'];
    const isValidSig = verifyLineSignature(rawBody, signature, channelSecret);
    if (!isValidSig) {
      sendJson(res, 401, {
        ok: false,
        error: 'Invalid LINE webhook signature',
      });
      return;
    }
  }

  let parsedBody: {
    events?: Array<{
      type?: string;
      replyToken?: string;
      message?: { type?: string; text?: string };
    }>;
  };
  try {
    const text = rawBody.toString('utf8').trim();
    parsedBody = text ? (JSON.parse(text) as typeof parsedBody) : { events: [] };
  } catch {
    sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
    return;
  }

  const events = Array.isArray(parsedBody.events) ? parsedBody.events : [];

  // LINE Developers "Verify" button sends { events: [] }
  if (events.length === 0) {
    sendJson(res, 200, {
      ok: true,
      status: 'verified',
      secretVerified: Boolean(channelSecret),
    });
    return;
  }

  if (!channelSecret || !channelAccessToken) {
    sendJson(res, 503, {
      ok: false,
      error:
        'LINE_CHANNEL_SECRET และ LINE_CHANNEL_ACCESS_TOKEN ยังไม่ถูกตั้งค่าบนเซิร์ฟเวอร์',
    });
    return;
  }

  try {
    const result = await processLineWebhookEvents(events, channelAccessToken);
    sendJson(res, 200, {
      ok: true,
      processedCount: result.processedCount,
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูลจาก LINE Webhook',
    });
  }
}
