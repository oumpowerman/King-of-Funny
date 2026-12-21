import type { IncomingMessage } from 'node:http';
import type { StudioTeamMemberRow } from './studioAuthGuard.js';

const MAX_BODY_BYTES = 96 * 1024;
const MAX_AVATAR_DATA_URL_LEN = 65_000;
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const UNSAFE_URL_CHARS_REGEX = /[\s<>"'\\]/;

export function isMissingColumnError(
  error: { code?: string; message?: string } | null
): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42703' ||
    (msg.includes('avatar_url') && msg.includes('does not exist'))
  );
}

export function validateAvatarUrlInput(
  raw: unknown
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw !== 'string') {
    return { ok: false, error: 'รูปแบบข้อมูลรูปโปรไฟล์ไม่ถูกต้อง' };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, value: null };
  }
  if (trimmed.length > MAX_AVATAR_DATA_URL_LEN) {
    return {
      ok: false,
      error: 'รูปโปรไฟล์มีขนาดใหญ่เกินกำหนด กรุณาเลือกรูปใหม่',
    };
  }
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  if (
    trimmed.length <= 2048 &&
    trimmed.startsWith('https://') &&
    !UNSAFE_URL_CHARS_REGEX.test(trimmed)
  ) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        Boolean(parsed.hostname)
      ) {
        return { ok: true, value: trimmed };
      }
    } catch {
      // fall through
    }
  }
  return {
    ok: false,
    error: 'รองรับเฉพาะไฟล์ภาพ WebP, JPEG, PNG หรือลิงก์ HTTPS เท่านั้น',
  };
}

export async function readJsonPayload<T>(req: IncomingMessage): Promise<T> {
  const preParsed = (req as IncomingMessage & { body?: unknown }).body;
  if (preParsed && typeof preParsed === 'object' && !Buffer.isBuffer(preParsed)) {
    return preParsed as T;
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Payload too large');
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {} as T;
  const parsed = JSON.parse(raw) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {} as T;
  }
  return parsed as T;
}

export function serializeMember(row: StudioTeamMemberRow) {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url || null,
    role: row.role,
    isActive: row.is_active,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
