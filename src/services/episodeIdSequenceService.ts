import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from '../firebase/cmsSupabaseConfig';
import { buildStandardizedSeriesEpisodeTitle } from '../components/episodes/builder/builderSeriesEngine';

function isEpisodeSequenceMigrationMissing(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as {
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  };
  const code = (e.code || '').toUpperCase();
  const combined =
    `${code} ${e.message || ''} ${e.details || ''} ${e.hint || ''}`.toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    combined.includes('could not find the function') ||
    combined.includes('allocate_cms_entity_ids') ||
    combined.includes('unsupported id prefix')
  );
}

/**
 * Allocates guaranteed-unique sequential `EP-xxxx` IDs directly from Supabase PostgreSQL.
 * Strictly fail-closed: never falls back to browser-side `max + 1` so two devices can never collide.
 */
export async function allocateAtomicEpisodeIds(count: number): Promise<string[]> {
  if (!Number.isInteger(count) || count < 1 || count > 5000) {
    throw new Error('จำนวนรหัสตอนที่ขอต้องอยู่ระหว่าง 1 ถึง 5,000 รายการ');
  }

  if (!isCmsSupabaseConfigured()) {
    throw new Error(
      'ยังไม่ได้เชื่อมต่อฐานข้อมูลกลาง Supabase สำหรับออกรหัส EP-xxxx แบบไม่ซ้ำกัน กรุณาตรวจสอบการตั้งค่าแล้วลองใหม่'
    );
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error(
      'ไม่สามารถเชื่อมต่อฐานข้อมูลกลางได้ในขณะนี้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง'
    );
  }

  const { data, error } = await client.rpc('allocate_cms_entity_ids', {
    p_prefix: 'EP',
    p_count: count,
  });

  if (error) {
    if (isEpisodeSequenceMigrationMissing(error)) {
      throw new Error(
        'ยังไม่ได้อัปเกรดฟังก์ชันออกรหัส EP-xxxx บนฐานข้อมูลกลาง กรุณาแจ้ง Admin รันไฟล์ SQL Migration 20261224_atomic_ep_sequence_and_identity_guard.sql ก่อนสร้างตอนใหม่'
      );
    }
    throw new Error(
      `ขอรหัส EP-xxxx จากฐานข้อมูลกลางไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ (${error.message})`
    );
  }

  if (!Array.isArray(data) || data.length !== count) {
    throw new Error(
      'ฐานข้อมูลกลางส่งจำนวนรหัส EP-xxxx กลับมาไม่ครบถ้วน กรุณาลองบันทึกใหม่อีกครั้ง'
    );
  }

  const allocated = data.map((item) => String(item || '').trim()).filter(Boolean);
  if (allocated.length !== count) {
    throw new Error('รูปแบบรหัส EP-xxxx จากฐานข้อมูลกลางไม่ถูกต้อง กรุณาลองใหม่');
  }

  return allocated;
}

/**
 * Convenience helper to allocate a single guaranteed-unique `EP-xxxx` ID from Supabase PostgreSQL.
 */
export async function allocateAtomicEpisodeId(): Promise<string> {
  const [id] = await allocateAtomicEpisodeIds(1);
  return id;
}

/**
 * Updates an episode number inside an existing title string when recovering from a concurrent EP collision.
 * Preserves custom title phrasing when an EP/ตอน/# token is present; otherwise rebuilds the standard title.
 */
export function applyNextEpisodeNoToTitle(
  currentTitle: string,
  nextEpNo: number,
  fallbackSeriesName?: string
): string {
  const cleanTitle = currentTitle.trim();
  if (!cleanTitle) {
    return fallbackSeriesName
      ? buildStandardizedSeriesEpisodeTitle(fallbackSeriesName, nextEpNo)
      : `EP.${nextEpNo}`;
  }

  const explicitMarkerRegex = /(ep\.?\s*|ตอน(?:ที่)?\s*|#\s*)(\d{1,4})/i;
  if (explicitMarkerRegex.test(cleanTitle)) {
    return cleanTitle.replace(explicitMarkerRegex, `$1${nextEpNo}`);
  }

  const trailingNumberRegex = /(\s)(\d{1,4})\s*$/;
  if (trailingNumberRegex.test(cleanTitle)) {
    return cleanTitle.replace(trailingNumberRegex, `$1${nextEpNo}`);
  }

  if (fallbackSeriesName) {
    return buildStandardizedSeriesEpisodeTitle(fallbackSeriesName, nextEpNo);
  }

  return `${cleanTitle} EP.${nextEpNo}`;
}
