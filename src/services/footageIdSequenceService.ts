import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
} from '../firebase/cmsSupabaseConfig';

export interface StudioTeamMemberOption {
  id: string;
  userId: string | null;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  role: string;
  isActive: boolean;
}

export interface AdminCreatorReassignResult {
  ok: true;
  footageId: string;
  version: number;
  updatedAt: string;
  updatedByName: string | null;
  updatedByEmail: string | null;
  createdByUserId: string | null;
  createdByName: string;
  createdByEmail: string;
  createdByAvatarUrl: string | null;
}

function isRpcMissingError(err: unknown, fnName: string): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string; hint?: string };
  const code = (e.code || '').toUpperCase();
  const combined = `${code} ${e.message || ''} ${e.details || ''} ${e.hint || ''}`.toLowerCase();
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    combined.includes('could not find the function') ||
    combined.includes(fnName.toLowerCase())
  );
}

/**
 * Allocates guaranteed-unique sequential `FT-xxxx` IDs directly from Supabase PostgreSQL.
 * Strictly fail-closed when Supabase is configured: never falls back to browser-side `max + 1`.
 */
export async function allocateAtomicFootageIds(count: number): Promise<string[]> {
  if (!Number.isInteger(count) || count < 1 || count > 5000) {
    throw new Error('จำนวนรหัสฟุตเทจที่ขอต้องอยู่ระหว่าง 1 ถึง 5,000 รายการ');
  }

  if (!isCmsSupabaseConfigured()) {
    throw new Error(
      'ยังไม่ได้เชื่อมต่อฐานข้อมูลกลาง Supabase สำหรับออกรหัส FT-xxxx แบบไม่ซ้ำกัน กรุณาตรวจสอบการตั้งค่าแล้วลองใหม่'
    );
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error(
      'ไม่สามารถเชื่อมต่อฐานข้อมูลกลางได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง'
    );
  }

  const { data, error } = await client.rpc('allocate_cms_entity_ids', {
    p_prefix: 'FT',
    p_count: count,
  });

  if (error) {
    if (isRpcMissingError(error, 'allocate_cms_entity_ids')) {
      throw new Error(
        'ยังไม่ได้ติดตั้งระบบออกรหัสกลาง (allocate_cms_entity_ids) บน Supabase กรุณาแจ้ง Admin รันไฟล์ SQL Migration 20261224 ก่อนเพิ่มฟุตใหม่'
      );
    }
    throw new Error(
      `ขอรหัสฟุตเทจใหม่จากฐานข้อมูลกลางไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ (${error.message})`
    );
  }

  if (!Array.isArray(data) || data.length !== count) {
    throw new Error(
      'ฐานข้อมูลกลางส่งจำนวนรหัส FT-xxxx กลับมาไม่ครบถ้วน กรุณาลองบันทึกใหม่อีกครั้ง'
    );
  }

  const allocated = data.map((item) => String(item || '').trim()).filter(Boolean);
  if (allocated.length !== count) {
    throw new Error('รูปแบบรหัส FT-xxxx จากฐานข้อมูลกลางไม่ถูกต้อง กรุณาลองใหม่');
  }

  return allocated;
}

/**
 * Lists studio team members so Admins can pick the accurate creator when correcting attribution.
 */
export async function listTeamMembersForCreatorReassign(): Promise<
  StudioTeamMemberOption[]
> {
  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูลกลาง Supabase');
  }

  const { data, error } = await client
    .from('cms_team_members')
    .select('id, user_id, display_name, email, avatar_url, role, is_active')
    .is('deleted_at', null)
    .order('is_active', { ascending: false })
    .order('display_name', { ascending: true })
    .limit(200);

  if (error) {
    throw new Error(`ไม่สามารถโหลดรายชื่อสมาชิกทีมได้ (${error.message})`);
  }

  return (data || []).map((row) => ({
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    displayName: String(row.display_name || row.email || 'สมาชิกทีม'),
    email: String(row.email || ''),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : null,
    role: String(row.role || 'EDITOR'),
    isActive: Boolean(row.is_active),
  }));
}

/**
 * Calls the Admin-only PostgreSQL RPC that updates immutable creator metadata
 * and appends a permanent audit transaction in `cms_footage_transactions`.
 */
export async function adminReassignFootageCreator(params: {
  footageId: string;
  targetMemberId: string;
  reason?: string;
}): Promise<AdminCreatorReassignResult> {
  const client = getCmsSupabaseClient();
  if (!client) {
    throw new Error('ยังไม่ได้เชื่อมต่อฐานข้อมูลกลาง Supabase');
  }

  const { data, error } = await client.rpc('admin_reassign_footage_creator', {
    p_footage_id: params.footageId,
    p_target_member_id: params.targetMemberId,
    p_reason: params.reason?.trim() || null,
  });

  if (error) {
    if (isRpcMissingError(error, 'admin_reassign_footage_creator')) {
      throw new Error(
        'ยังไม่ได้ติดตั้งฟังก์ชันแก้ผู้หาฟุตถาวร (admin_reassign_footage_creator) บน Supabase กรุณารันไฟล์ SQL Migration 20261224 ก่อนใช้งาน'
      );
    }
    throw new Error(error.message || 'แก้ไขชื่อผู้หาฟุตถาวรไม่สำเร็จ');
  }

  const row = data as Record<string, unknown> | null;
  if (!row || row.ok !== true) {
    throw new Error('ฐานข้อมูลไม่ยืนยันการแก้ไขชื่อผู้หาฟุตถาวร');
  }

  return {
    ok: true,
    footageId: String(row.footageId || params.footageId),
    version: Number(row.version || 1),
    updatedAt: String(row.updatedAt || new Date().toISOString()),
    updatedByName: row.updatedByName ? String(row.updatedByName) : null,
    updatedByEmail: row.updatedByEmail ? String(row.updatedByEmail) : null,
    createdByUserId: row.createdByUserId ? String(row.createdByUserId) : null,
    createdByName: String(row.createdByName || ''),
    createdByEmail: String(row.createdByEmail || ''),
    createdByAvatarUrl: row.createdByAvatarUrl
      ? String(row.createdByAvatarUrl)
      : null,
  };
}
