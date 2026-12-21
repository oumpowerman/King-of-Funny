import type { IncomingMessage } from 'node:http';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

export type StudioMemberRole = 'ADMIN' | 'EDITOR';

export interface StudioTeamMemberRow {
  user_id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  role: StudioMemberRole;
  is_active: boolean;
  version: number;
  session_epoch?: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface StudioAuthSuccess {
  ok: true;
  user: User;
  member: StudioTeamMemberRow;
  accessToken: string;
}

export interface StudioAuthFailure {
  ok: false;
  statusCode: 401 | 403 | 503;
  code:
    | 'SERVER_NOT_CONFIGURED'
    | 'MISSING_TOKEN'
    | 'INVALID_SESSION'
    | 'NOT_ALLOWLISTED'
    | 'ACCOUNT_SUSPENDED'
    | 'ADMIN_REQUIRED';
  error: string;
}

export type StudioAuthResult = StudioAuthSuccess | StudioAuthFailure;

export function getServerCmsSupabaseConfig(): {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
} {
  const url = (
    process.env.CMS_SUPABASE_URL ||
    process.env.VITE_CMS_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const anonKey = (
    process.env.CMS_SUPABASE_ANON_KEY ||
    process.env.VITE_CMS_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return { url, anonKey, serviceRoleKey };
}

export function createServerSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceRoleKey } = getServerCmsSupabaseConfig();
  if (!url || !serviceRoleKey) return null;
  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createUserScopedSupabaseClient(accessToken: string): SupabaseClient | null {
  const { url, anonKey } = getServerCmsSupabaseConfig();
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

function extractBearerToken(headerValue: string | string[] | undefined): string {
  const raw = Array.isArray(headerValue) ? headerValue[0] || '' : headerValue || '';
  const match = raw.trim().match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || '';
}

export function extractStudioJwtFromRequest(
  req: IncomingMessage,
  preferredHeader: 'authorization' | 'x-studio-auth' = 'authorization'
): string {
  if (preferredHeader === 'x-studio-auth') {
    const customToken = extractBearerToken(req.headers['x-studio-auth']);
    if (customToken) return customToken;
    return '';
  }

  const authToken = extractBearerToken(req.headers.authorization);
  if (authToken) return authToken;
  return extractBearerToken(req.headers['x-studio-auth']);
}

export function isSameOriginMutationRequest(req: IncomingMessage): boolean {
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
      // ignore invalid URL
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

export async function verifyStudioRequestAuth(
  req: IncomingMessage,
  options?: {
    requireAdmin?: boolean;
    preferredHeader?: 'authorization' | 'x-studio-auth';
  }
): Promise<StudioAuthResult> {
  const { url, anonKey, serviceRoleKey } = getServerCmsSupabaseConfig();
  if (!url || (!serviceRoleKey && !anonKey)) {
    return {
      ok: false,
      statusCode: 503,
      code: 'SERVER_NOT_CONFIGURED',
      error: 'ยังไม่ได้ตั้งค่าการเชื่อมต่อ Supabase CMS บนเซิร์ฟเวอร์',
    };
  }

  const accessToken = extractStudioJwtFromRequest(
    req,
    options?.preferredHeader || 'authorization'
  );
  if (!accessToken) {
    return {
      ok: false,
      statusCode: 401,
      code: 'MISSING_TOKEN',
      error: 'กรุณาเข้าสู่ระบบสตูดิโอก่อนทำรายการนี้',
    };
  }

  const adminClient = createServerSupabaseAdminClient();
  const verifierClient = adminClient || createUserScopedSupabaseClient(accessToken);
  if (!verifierClient) {
    return {
      ok: false,
      statusCode: 503,
      code: 'SERVER_NOT_CONFIGURED',
      error: 'ไม่สามารถสร้างการเชื่อมต่อตรวจสอบสิทธิ์บนเซิร์ฟเวอร์ได้',
    };
  }

  const { data: userData, error: userError } = await verifierClient.auth.getUser(
    accessToken
  );
  if (userError || !userData?.user) {
    return {
      ok: false,
      statusCode: 401,
      code: 'INVALID_SESSION',
      error: 'เซสชันการเข้าสู่ระบบหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่',
    };
  }

  const user = userData.user;
  const { data: memberRow, error: memberError } = await verifierClient
    .from('cms_team_members')
    .select(
      'user_id, email, display_name, role, is_active, version, created_by, updated_by, created_at, updated_at, deleted_at'
    )
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .maybeSingle();

  if (memberError) {
    return {
      ok: false,
      statusCode: 503,
      code: 'SERVER_NOT_CONFIGURED',
      error:
        'ไม่พบตาราง Allowlist (cms_team_members) หรือสิทธิ์ฐานข้อมูลยังไม่พร้อม กรุณารันสคริปต์ SQL ตั้งค่าระบบ Login ก่อน',
    };
  }

  if (!memberRow) {
    return {
      ok: false,
      statusCode: 403,
      code: 'NOT_ALLOWLISTED',
      error: 'บัญชีนี้ยังไม่ได้รับการอนุมัติในรายชื่อทีมงานสตูดิโอ',
    };
  }

  const typedMember = memberRow as StudioTeamMemberRow;
  if (!typedMember.is_active) {
    return {
      ok: false,
      statusCode: 403,
      code: 'ACCOUNT_SUSPENDED',
      error: 'บัญชีนี้ถูกระงับสิทธิ์การเข้าใช้งาน กรุณาติดต่อ Admin',
    };
  }

  if (options?.requireAdmin && typedMember.role !== 'ADMIN') {
    return {
      ok: false,
      statusCode: 403,
      code: 'ADMIN_REQUIRED',
      error: 'คำสั่งนี้สงวนสิทธิ์เฉพาะผู้ดูแลระบบ (Admin) เท่านั้น',
    };
  }

  return {
    ok: true,
    user,
    member: typedMember,
    accessToken,
  };
}
