import { getCmsSupabaseClient, isCmsSupabaseConfigured } from '../firebase/cmsSupabaseConfig';
import {
  invalidateAllActivityCaches,
  invalidateSeatHandoverCache,
} from './footageTransactionCache';
import { idbStorageService } from './idbStorageService';

export type StudioRole = 'ADMIN' | 'EDITOR';

export interface StudioMemberProfile {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  role: StudioRole;
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export type StudioAuthStatus =
  | 'LOADING'
  | 'UNCONFIGURED'
  | 'UNAUTHENTICATED'
  | 'AUTHENTICATED'
  | 'TABLE_MISSING'
  | 'DENIED';

export type AllowlistCheckResult =
  | { status: 'APPROVED'; member: StudioMemberProfile }
  | { status: 'SUSPENDED'; message: string }
  | { status: 'NOT_ALLOWLISTED'; message: string }
  | { status: 'TABLE_MISSING'; message: string }
  | { status: 'ERROR'; message: string };

interface RawTeamMemberRow {
  user_id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  role: string;
  is_active: boolean;
  version?: number;
  created_at?: string;
  updated_at?: string;
}

const TRANSIENT_LOCAL_CACHE_KEYS = [
  'rrl_google_drive_token_v1',
  'rrl_google_auth_user_v1',
  'rrl_active_user_role_v1',
  'riangrueanglan_footage_v1',
  'riangrueanglan_episodes_v1',
  'riangrueanglan_sources_v1',
  'riangrueanglan_tags_v1',
  'riangrueanglan_category_groups_v1',
  'riangrueanglan_settings_v1',
  'riangrueanglan_drive_sync_records_v1',
];

function mapRawMember(row: RawTeamMemberRow): StudioMemberProfile {
  return {
    userId: row.user_id,
    email: row.email,
    displayName: row.display_name,
    avatarUrl: row.avatar_url || null,
    role: row.role === 'ADMIN' ? 'ADMIN' : 'EDITOR',
    isActive: Boolean(row.is_active),
    version: Number(row.version || 1),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString(),
  };
}

function isMissingAvatarColumnOrRpc(error: {
  code?: string;
  message?: string;
}): boolean {
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === '42883' ||
    code === 'PGRST202' ||
    (msg.includes('avatar_url') && msg.includes('does not exist')) ||
    msg.includes('update_my_studio_avatar')
  );
}

export async function getStudioAccessToken(): Promise<string | null> {
  if (!isCmsSupabaseConfigured()) return null;
  const client = getCmsSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.access_token || null;
  } catch {
    return null;
  }
}

export async function getStudioAuthHeaders(
  headerKind: 'authorization' | 'x-studio-auth' = 'authorization'
): Promise<Record<string, string>> {
  const token = await getStudioAccessToken();
  if (!token) return {};
  return headerKind === 'x-studio-auth'
    ? { 'X-Studio-Auth': `Bearer ${token}` }
    : { Authorization: `Bearer ${token}` };
}

export async function fetchApprovedMemberProfile(
  userId: string
): Promise<AllowlistCheckResult> {
  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      status: 'ERROR',
      message: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล Supabase CMS',
    };
  }

  let { data, error } = await client
    .from('cms_team_members')
    .select(
      'user_id, email, display_name, avatar_url, role, is_active, version, created_at, updated_at'
    )
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();

  if (error && isMissingAvatarColumnOrRpc(error)) {
    const fb = await client
      .from('cms_team_members')
      .select(
        'user_id, email, display_name, role, is_active, version, created_at, updated_at'
      )
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle();
    data = fb.data as typeof data;
    error = fb.error;
  }

  if (error) {
    const code = String(error.code || '');
    const msg = String(error.message || '');
    if (
      code === '42P01' ||
      code === 'PGRST205' ||
      /cms_team_members/i.test(msg)
    ) {
      return {
        status: 'TABLE_MISSING',
        message:
          'ยังไม่พบตาราง cms_team_members บน Supabase — กรุณารันสคริปต์ SQL ตั้งค่าระบบ Login & Allowlist ก่อนเข้าใช้งาน',
      };
    }
    return {
      status: 'ERROR',
      message: `ตรวจสอบสิทธิ์สมาชิกไม่สำเร็จ: ${msg}`,
    };
  }

  if (!data) {
    return {
      status: 'NOT_ALLOWLISTED',
      message:
        'บัญชีนี้ยังไม่ได้รับการอนุมัติในรายชื่อทีมงานสตูดิโอ กรุณาติดต่อ Admin เพื่อเพิ่มสิทธิ์',
    };
  }

  const member = mapRawMember(data as RawTeamMemberRow);
  if (!member.isActive) {
    return {
      status: 'SUSPENDED',
      message: 'บัญชีนี้ถูกระงับสิทธิ์การเข้าใช้งานแล้ว กรุณาติดต่อ Admin',
    };
  }

  return { status: 'APPROVED', member };
}

export async function signInStudioAccount(
  email: string,
  password: string
): Promise<
  | { ok: true; member: StudioMemberProfile }
  | { ok: false; code: 'INVALID_CREDENTIALS' | 'TABLE_MISSING' | 'DENIED' | 'ERROR'; error: string }
> {
  const client = getCmsSupabaseClient();
  if (!client) {
    return {
      ok: false,
      code: 'ERROR',
      error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase CMS',
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return {
      ok: false,
      code: 'INVALID_CREDENTIALS',
      error: 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน',
    };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error || !data.user) {
    const rawMsg = error?.message || '';
    if (/invalid login credentials/i.test(rawMsg)) {
      return {
        ok: false,
        code: 'INVALID_CREDENTIALS',
        error: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
      };
    }
    if (/banned|disabled/i.test(rawMsg)) {
      return {
        ok: false,
        code: 'DENIED',
        error: 'บัญชีนี้ถูกระงับสิทธิ์การเข้าใช้งาน กรุณาติดต่อ Admin',
      };
    }
    return {
      ok: false,
      code: 'ERROR',
      error: rawMsg || 'ไม่สามารถเข้าสู่ระบบได้ในขณะนี้',
    };
  }

  const check = await fetchApprovedMemberProfile(data.user.id);
  if (check.status === 'APPROVED') {
    return { ok: true, member: check.member };
  }

  // Always sign out immediately if the user is not an active Allowlist member
  await client.auth.signOut().catch(() => {});

  if (check.status === 'TABLE_MISSING') {
    return { ok: false, code: 'TABLE_MISSING', error: check.message };
  }
  if (check.status === 'SUSPENDED' || check.status === 'NOT_ALLOWLISTED') {
    return { ok: false, code: 'DENIED', error: check.message };
  }
  return { ok: false, code: 'ERROR', error: check.message };
}

export async function requestStudioPasswordReset(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getCmsSupabaseClient();
  if (!client) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase CMS' };
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) {
    return { ok: false, error: 'กรุณากรอกอีเมลของคุณ' };
  }

  const redirectTo =
    typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await client.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo,
  });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function updateStudioOwnPassword(
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const client = getCmsSupabaseClient();
  if (!client) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase CMS' };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร' };
  }
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function updateStudioOwnAvatar(
  avatarUrl: string | null
): Promise<{
  ok: boolean;
  avatarUrl?: string | null;
  error?: string;
  migrationRequired?: boolean;
}> {
  const client = getCmsSupabaseClient();
  if (!client) {
    return { ok: false, error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase CMS' };
  }
  const { data, error } = await client.rpc('update_my_studio_avatar', {
    p_avatar_url: avatarUrl,
  });
  if (error) {
    if (isMissingAvatarColumnOrRpc(error)) {
      return {
        ok: false,
        migrationRequired: true,
        error:
          'กรุณารันสคริปต์ SQL เพิ่มคอลัมน์รูปโปรไฟล์ใน Supabase SQL Editor ก่อนบันทึกรูปภาพ',
      };
    }
    return { ok: false, error: error.message };
  }
  invalidateAllActivityCaches();
  return { ok: true, avatarUrl: (data as string | null) ?? null };
}

export async function clearTransientBrowserStudioCaches(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    for (const key of TRANSIENT_LOCAL_CACHE_KEYS) {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
  try {
    await Promise.all([
      idbStorageService.clearClipsStores(),
      idbStorageService.clearOutboxStore(),
    ]);
  } catch {
    // ignore IndexedDB clear errors
  }
}

export async function signOutStudioAccount(): Promise<void> {
  const client = getCmsSupabaseClient();
  if (client) {
    await client.auth.signOut().catch(() => {});
  }
  await clearTransientBrowserStudioCaches();
}

// ============================================================================
// Admin-Only Team Management API Client (/api/team-users)
// ============================================================================

async function callTeamUsersApi<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  body?: Record<string, unknown>
): Promise<T> {
  const authHeaders = await getStudioAuthHeaders('authorization');
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...authHeaders,
  };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers['X-Requested-With'] = 'XMLHttpRequest';
  }

  const res = await fetch('/api/team-users', {
    method,
    cache: 'no-store',
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'ปลายทาง /api/team-users ไม่พร้อมใช้งานในโหมดนี้ (พร้อมใช้งานเมื่อ Deploy บน Vercel หรือเชื่อมต่อ Server API)'
    );
  }

  const data = (await res.json()) as { ok?: boolean; error?: string } & T;
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `คำขอไม่สำเร็จ (HTTP ${res.status})`);
  }
  return data;
}

export async function listStudioTeamMembers(): Promise<StudioMemberProfile[]> {
  try {
    const res = await callTeamUsersApi<{ members: StudioMemberProfile[] }>('GET');
    return res.members || [];
  } catch (apiErr) {
    // Read-only fallback directly from Supabase RLS (Admin SELECT policy) when running outside Vercel dev
    const client = getCmsSupabaseClient();
    if (client) {
      let { data, error } = await client
        .from('cms_team_members')
        .select(
          'user_id, email, display_name, avatar_url, role, is_active, version, created_at, updated_at'
        )
        .is('deleted_at', null)
        .order('role', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(200);
      if (error && isMissingAvatarColumnOrRpc(error)) {
        const fb = await client
          .from('cms_team_members')
          .select(
            'user_id, email, display_name, role, is_active, version, created_at, updated_at'
          )
          .is('deleted_at', null)
          .order('role', { ascending: true })
          .order('created_at', { ascending: false })
          .limit(200);
        data = fb.data as typeof data;
        error = fb.error;
      }
      if (!error && Array.isArray(data)) {
        return (data as RawTeamMemberRow[]).map(mapRawMember);
      }
    }
    throw apiErr;
  }
}

export async function createStudioTeamMember(params: {
  email: string;
  displayName: string;
  password: string;
  role: StudioRole;
  avatarUrl?: string | null;
}): Promise<StudioMemberProfile> {
  const res = await callTeamUsersApi<{ member: StudioMemberProfile }>('POST', params);
  return res.member;
}

export async function updateStudioTeamMember(params: {
  userId: string;
  displayName?: string;
  avatarUrl?: string | null;
  role?: StudioRole;
  isActive?: boolean;
  newPassword?: string;
  expectedVersion?: number;
}): Promise<StudioMemberProfile> {
  const res = await callTeamUsersApi<{ member: StudioMemberProfile }>('PATCH', params);
  if (Object.prototype.hasOwnProperty.call(params, 'avatarUrl')) {
    invalidateAllActivityCaches();
  }
  return res.member;
}

export interface SeatHandoverResponse {
  member: StudioMemberProfile;
  handover: {
    previousName: string;
    newName: string;
    sessionsRevoked: number;
  };
}

export async function handoverStudioSeat(params: {
  userId: string;
  displayName: string;
  newPassword: string;
  avatarUrl?: string | null;
  handoverNote?: string;
}): Promise<SeatHandoverResponse> {
  const res = await callTeamUsersApi<SeatHandoverResponse>('PATCH', {
    userId: params.userId,
    displayName: params.displayName,
    newPassword: params.newPassword,
    avatarUrl: params.avatarUrl ?? null,
    handover: true,
    handoverNote: params.handoverNote,
  });
  invalidateSeatHandoverCache();
  return {
    member: res.member,
    handover: res.handover,
  };
}

export async function deleteStudioTeamMember(userId: string): Promise<void> {
  await callTeamUsersApi<{ deletedUserId: string }>('DELETE', { userId });
}
