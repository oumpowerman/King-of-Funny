import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createServerSupabaseAdminClient,
  isSameOriginMutationRequest,
  StudioMemberRole,
  StudioTeamMemberRow,
  verifyStudioRequestAuth,
} from './_lib/studioAuthGuard.js';
import { sendJson } from './_lib/socialProxyHelpers.js';

interface CreateTeamUserBody {
  email?: string;
  displayName?: string;
  password?: string;
  role?: StudioMemberRole;
  avatarUrl?: string | null;
}

interface UpdateTeamUserBody {
  userId?: string;
  displayName?: string;
  avatarUrl?: string | null;
  role?: StudioMemberRole;
  isActive?: boolean;
  newPassword?: string;
  handover?: boolean;
  handoverNote?: string;
}

interface DeleteTeamUserBody {
  userId?: string;
}

const MAX_BODY_BYTES = 96 * 1024;
const MAX_AVATAR_DATA_URL_LEN = 65_000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

const MEMBER_SELECT_BASE =
  'user_id, email, display_name, role, is_active, version, created_by, updated_by, created_at, updated_at, deleted_at';
const MEMBER_SELECT_WITH_AVATAR =
  'user_id, email, display_name, avatar_url, role, is_active, version, created_by, updated_by, created_at, updated_at, deleted_at';

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return code === '42703' || msg.includes('avatar_url') && msg.includes('does not exist');
}

function validateAvatarUrlInput(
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
    return { ok: false, error: 'รูปโปรไฟล์มีขนาดใหญ่เกินกำหนด กรุณาเลือกรูปใหม่' };
  }
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  if (trimmed.length <= 2048 && trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') {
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

async function readJsonPayload<T>(req: IncomingMessage): Promise<T> {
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

function serializeMember(row: StudioTeamMemberRow) {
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

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  if (!['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) {
    res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  if (method !== 'GET' && !isSameOriginMutationRequest(req)) {
    sendJson(res, 403, {
      ok: false,
      error: 'Forbidden cross-origin request',
    });
    return;
  }

  const adminClient = createServerSupabaseAdminClient();
  if (!adminClient) {
    sendJson(res, 503, {
      ok: false,
      code: 'SERVICE_ROLE_MISSING',
      error:
        'ยังไม่ได้ตั้งค่า SUPABASE_SERVICE_ROLE_KEY บน Vercel Environment Variables (จำเป็นสำหรับให้ Admin สร้างและจัดการบัญชีทีมงาน)',
    });
    return;
  }

  // Every operation on /api/team-users requires an authenticated, active ADMIN
  const auth = await verifyStudioRequestAuth(req, { requireAdmin: true });
  if (!auth.ok) {
    sendJson(res, auth.statusCode, {
      ok: false,
      code: auth.code,
      error: auth.error,
    });
    return;
  }

  if (method === 'GET') {
    let { data, error } = await adminClient
      .from('cms_team_members')
      .select(MEMBER_SELECT_WITH_AVATAR)
      .is('deleted_at', null)
      .order('role', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(200);

    if (error && isMissingColumnError(error)) {
      const fallback = await adminClient
        .from('cms_team_members')
        .select(MEMBER_SELECT_BASE)
        .is('deleted_at', null)
        .order('role', { ascending: true })
        .order('created_at', { ascending: false })
        .limit(200);
      data = fallback.data as typeof data;
      error = fallback.error;
    }

    if (error) {
      sendJson(res, 500, {
        ok: false,
        error: `ไม่สามารถโหลดรายชื่อสมาชิกได้: ${error.message}`,
      });
      return;
    }

    const members = ((data || []) as StudioTeamMemberRow[]).map(serializeMember);
    sendJson(res, 200, {
      ok: true,
      members,
    });
    return;
  }

  if (method === 'POST') {
    let body: CreateTeamUserBody;
    try {
      body = await readJsonPayload<CreateTeamUserBody>(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'ข้อมูลคำขอไม่ถูกต้อง' });
      return;
    }

    const email = (body.email || '').trim().toLowerCase();
    const displayName = (body.displayName || '').trim();
    const password = typeof body.password === 'string' ? body.password : '';
    const role: StudioMemberRole = body.role === 'ADMIN' ? 'ADMIN' : 'EDITOR';
    const avatarValidation = validateAvatarUrlInput(body.avatarUrl);
    if (!avatarValidation.ok) {
      sendJson(res, 400, { ok: false, error: avatarValidation.error });
      return;
    }
    const avatarUrl = avatarValidation.value;

    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      sendJson(res, 400, { ok: false, error: 'กรุณากรอกอีเมลให้ถูกต้อง' });
      return;
    }
    if (displayName.length < 1 || displayName.length > 120) {
      sendJson(res, 400, {
        ok: false,
        error: 'กรุณาระบุชื่อสมาชิก (1–120 ตัวอักษร)',
      });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      sendJson(res, 400, {
        ok: false,
        error: 'รหัสผ่านตั้งต้นต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
      });
      return;
    }

    // Check if an allowlist record already exists for this email (active or soft-deleted)
    const { data: existingMember } = await adminClient
      .from('cms_team_members')
      .select('user_id, version, deleted_at')
      .ilike('email', email)
      .maybeSingle();

    if (existingMember && !existingMember.deleted_at) {
      sendJson(res, 409, {
        ok: false,
        error: 'อีเมลนี้มีบัญชีอยู่ในทีมแล้ว',
      });
      return;
    }

    const nowIso = new Date().toISOString();

    // Restore previously soft-deleted member cleanly (unban + reset password + clear deleted_at)
    if (existingMember && existingMember.deleted_at) {
      const { error: restoreAuthError } =
        await adminClient.auth.admin.updateUserById(existingMember.user_id, {
          password,
          email_confirm: true,
          ban_duration: 'none',
          user_metadata: {
            display_name: displayName,
          },
        });

      if (restoreAuthError) {
        sendJson(res, 500, {
          ok: false,
          error: `กู้คืนบัญชี Auth ไม่สำเร็จ: ${restoreAuthError.message}`,
        });
        return;
      }

      let { data: restoredMember, error: restoreRowError } = await adminClient
        .from('cms_team_members')
        .update({
          display_name: displayName,
          avatar_url: avatarUrl,
          role,
          is_active: true,
          deleted_at: null,
          updated_by: auth.user.id,
          updated_at: nowIso,
          version: Number(existingMember.version || 1) + 1,
        })
        .eq('user_id', existingMember.user_id)
        .select(MEMBER_SELECT_WITH_AVATAR)
        .single();

      if (restoreRowError && isMissingColumnError(restoreRowError)) {
        const fb = await adminClient
          .from('cms_team_members')
          .update({
            display_name: displayName,
            role,
            is_active: true,
            deleted_at: null,
            updated_by: auth.user.id,
            updated_at: nowIso,
            version: Number(existingMember.version || 1) + 1,
          })
          .eq('user_id', existingMember.user_id)
          .select(MEMBER_SELECT_BASE)
          .single();
        restoredMember = fb.data as typeof restoredMember;
        restoreRowError = fb.error;
      }

      if (restoreRowError || !restoredMember) {
        sendJson(res, 500, {
          ok: false,
          error: `กู้คืนสิทธิ์ใน Allowlist ไม่สำเร็จ: ${restoreRowError?.message || 'unknown error'}`,
        });
        return;
      }

      sendJson(res, 201, {
        ok: true,
        member: serializeMember(restoredMember as StudioTeamMemberRow),
      });
      return;
    }

    const { data: createdAuth, error: createAuthError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          display_name: displayName,
        },
      });

    if (createAuthError || !createdAuth?.user) {
      const rawMsg = createAuthError?.message || 'สร้างบัญชีไม่สำเร็จ';
      const isDuplicate = /already|exists|registered/i.test(rawMsg);
      sendJson(res, isDuplicate ? 409 : 400, {
        ok: false,
        error: isDuplicate
          ? 'อีเมลนี้มีอยู่ในระบบ Supabase Auth แล้ว (หากเคยลบออก ให้กู้คืนหรือสร้างด้วยอีเมลใหม่)'
          : `สร้างบัญชีไม่สำเร็จ: ${rawMsg}`,
      });
      return;
    }

    const newUserId = createdAuth.user.id;
    let { data: insertedMember, error: insertError } = await adminClient
      .from('cms_team_members')
      .insert({
        user_id: newUserId,
        email,
        display_name: displayName,
        avatar_url: avatarUrl,
        role,
        is_active: true,
        created_by: auth.user.id,
        updated_by: auth.user.id,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select(MEMBER_SELECT_WITH_AVATAR)
      .single();

    if (insertError && isMissingColumnError(insertError)) {
      const fb = await adminClient
        .from('cms_team_members')
        .insert({
          user_id: newUserId,
          email,
          display_name: displayName,
          role,
          is_active: true,
          created_by: auth.user.id,
          updated_by: auth.user.id,
          created_at: nowIso,
          updated_at: nowIso,
        })
        .select(MEMBER_SELECT_BASE)
        .single();
      insertedMember = fb.data as typeof insertedMember;
      insertError = fb.error;
    }

    if (insertError || !insertedMember) {
      // Rollback auth user to avoid orphan records
      await adminClient.auth.admin.deleteUser(newUserId).catch(() => {});
      sendJson(res, 500, {
        ok: false,
        error: `บันทึก Allowlist ไม่สำเร็จ: ${insertError?.message || 'unknown error'}`,
      });
      return;
    }

    sendJson(res, 201, {
      ok: true,
      member: serializeMember(insertedMember as StudioTeamMemberRow),
    });
    return;
  }

  if (method === 'PATCH') {
    let body: UpdateTeamUserBody;
    try {
      body = await readJsonPayload<UpdateTeamUserBody>(req);
    } catch {
      sendJson(res, 400, { ok: false, error: 'ข้อมูลคำขอไม่ถูกต้อง' });
      return;
    }

    const userId = (body.userId || '').trim();
    if (!UUID_REGEX.test(userId)) {
      sendJson(res, 400, { ok: false, error: 'รหัสสมาชิกไม่ถูกต้อง' });
      return;
    }

    let { data: targetRow, error: targetError } = await adminClient
      .from('cms_team_members')
      .select(MEMBER_SELECT_WITH_AVATAR)
      .eq('user_id', userId)
      .is('deleted_at', null)
      .maybeSingle();

    let hasAvatarColumn = true;
    if (targetError && isMissingColumnError(targetError)) {
      hasAvatarColumn = false;
      const fb = await adminClient
        .from('cms_team_members')
        .select(MEMBER_SELECT_BASE)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();
      targetRow = fb.data as typeof targetRow;
      targetError = fb.error;
    }

    if (targetError || !targetRow) {
      sendJson(res, 404, { ok: false, error: 'ไม่พบข้อมูลสมาชิกที่ต้องการแก้ไข' });
      return;
    }

    const target = targetRow as StudioTeamMemberRow;
    const isHandover = Boolean(body.handover);
    const hasAvatarPatch = Object.prototype.hasOwnProperty.call(body, 'avatarUrl');
    let nextAvatarUrl: string | null | undefined = target.avatar_url ?? null;
    if (hasAvatarPatch) {
      const avatarValidation = validateAvatarUrlInput(body.avatarUrl);
      if (!avatarValidation.ok) {
        sendJson(res, 400, { ok: false, error: avatarValidation.error });
        return;
      }
      nextAvatarUrl = avatarValidation.value;
    } else if (isHandover) {
      // On seat handover without a new photo, clear previous intern's photo so it never lingers
      nextAvatarUrl = null;
    }
    const handoverNote =
      typeof body.handoverNote === 'string'
        ? body.handoverNote.trim().slice(0, 240)
        : '';

    const nextRole: StudioMemberRole = isHandover
      ? target.role
      : body.role === 'ADMIN' || body.role === 'EDITOR'
      ? body.role
      : target.role;
    const nextActive = isHandover
      ? true
      : typeof body.isActive === 'boolean'
      ? body.isActive
      : target.is_active;
    const rawDisplayName =
      typeof body.displayName === 'string' ? body.displayName.trim() : '';
    const nextDisplayName = rawDisplayName
      ? rawDisplayName.slice(0, 120)
      : target.display_name;
    const newPassword =
      typeof body.newPassword === 'string' ? body.newPassword : '';

    if (isHandover) {
      if (userId === auth.user.id) {
        sendJson(res, 400, {
          ok: false,
          error: 'ไม่สามารถส่งต่อ Slot ของบัญชีตัวเองที่กำลังใช้งานอยู่ได้',
        });
        return;
      }
      if (!rawDisplayName || rawDisplayName.length > 120) {
        sendJson(res, 400, {
          ok: false,
          error: 'กรุณาระบุชื่อผู้รับช่วงต่อคนใหม่ (1–120 ตัวอักษร)',
        });
        return;
      }
      if (newPassword.length < 8 || newPassword.length > 128) {
        sendJson(res, 400, {
          ok: false,
          error: 'กรุณาตั้งรหัสผ่านใหม่สำหรับผู้รับช่วงต่อ (อย่างน้อย 8 ตัวอักษร)',
        });
        return;
      }
    } else if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) {
      sendJson(res, 400, {
        ok: false,
        error: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 8 ตัวอักษร',
      });
      return;
    }

    // Self-protection: prevent Admin from locking themselves out
    if (userId === auth.user.id) {
      if (nextRole !== 'ADMIN') {
        sendJson(res, 400, {
          ok: false,
          error: 'ไม่สามารถลดสิทธิ์บัญชี Admin ของตัวเองได้',
        });
        return;
      }
      if (!nextActive) {
        sendJson(res, 400, {
          ok: false,
          error: 'ไม่สามารถระงับบัญชีของตัวเองได้',
        });
        return;
      }
    }

    // Last-Admin protection: never leave the workspace with 0 active Admins
    const isRemovingAdminCapability =
      target.role === 'ADMIN' &&
      target.is_active &&
      (nextRole !== 'ADMIN' || !nextActive);

    if (isRemovingAdminCapability) {
      const { count } = await adminClient
        .from('cms_team_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('role', 'ADMIN')
        .eq('is_active', true)
        .is('deleted_at', null);

      if ((count ?? 0) <= 1) {
        sendJson(res, 400, {
          ok: false,
          error: 'ต้องมีบัญชี Admin ที่ใช้งานอยู่อย่างน้อย 1 บัญชีในระบบเสมอ',
        });
        return;
      }
    }

    // Sync ban / password state to Supabase Auth when changed
    const authPatch: {
      password?: string;
      ban_duration?: string;
      user_metadata?: { display_name: string };
    } = {};

    if (newPassword) {
      authPatch.password = newPassword;
    }
    if (isHandover) {
      authPatch.ban_duration = 'none';
      authPatch.user_metadata = { display_name: nextDisplayName };
    } else {
      if (typeof body.isActive === 'boolean' && body.isActive !== target.is_active) {
        authPatch.ban_duration = nextActive ? 'none' : '876000h';
      }
      if (nextDisplayName !== target.display_name) {
        authPatch.user_metadata = { display_name: nextDisplayName };
      }
    }

    if (Object.keys(authPatch).length > 0) {
      const { error: authUpdateError } =
        await adminClient.auth.admin.updateUserById(userId, authPatch);
      if (authUpdateError) {
        sendJson(res, 500, {
          ok: false,
          error: `อัปเดตบัญชี Auth ไม่สำเร็จ: ${authUpdateError.message}`,
        });
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {
      display_name: nextDisplayName,
      role: nextRole,
      is_active: nextActive,
      version: target.version + 1,
      updated_by: auth.user.id,
      updated_at: nowIso,
    };
    if (hasAvatarColumn && (hasAvatarPatch || isHandover)) {
      updatePayload.avatar_url = nextAvatarUrl;
    }

    const { data: updatedRow, error: updateError } = await adminClient
      .from('cms_team_members')
      .update(updatePayload)
      .eq('user_id', userId)
      .eq('version', target.version)
      .select(hasAvatarColumn ? MEMBER_SELECT_WITH_AVATAR : MEMBER_SELECT_BASE)
      .maybeSingle();

    if (updateError || !updatedRow) {
      sendJson(res, updateError ? 500 : 409, {
        ok: false,
        error: updateError
          ? `บันทึกข้อมูลสมาชิกไม่สำเร็จ: ${updateError.message}`
          : 'ข้อมูลสมาชิกถูกแก้ไขจากเครื่องอื่นพร้อมกัน กรุณารีเฟรชแล้วลองใหม่',
      });
      return;
    }

    if (isHandover) {
      let sessionsRevoked = 0;

      // Bump session_epoch gracefully if the migration column is present
      try {
        const { data: epochRow } = await adminClient
          .from('cms_team_members')
          .select('session_epoch')
          .eq('user_id', userId)
          .maybeSingle();
        if (epochRow && typeof epochRow.session_epoch === 'number') {
          await adminClient
            .from('cms_team_members')
            .update({ session_epoch: epochRow.session_epoch + 1 })
            .eq('user_id', userId);
        }
      } catch {
        // ignore if migration not yet applied
      }

      // Immediately revoke all existing refresh tokens & sessions on old devices
      try {
        const { data: revokeCount, error: revokeErr } = await adminClient.rpc(
          'revoke_studio_user_sessions',
          { p_user_id: userId }
        );
        if (!revokeErr && typeof revokeCount === 'number') {
          sessionsRevoked = revokeCount;
        }
      } catch {
        // ignore if RPC not yet created
      }

      // Record seat handover audit log (gracefully skipped if table/columns not yet created)
      try {
        const handoverRow: Record<string, unknown> = {
          seat_user_id: userId,
          seat_email: target.email,
          previous_holder_name: target.display_name,
          new_holder_name: nextDisplayName,
          performed_by: auth.user.id,
          performed_by_name: auth.member.display_name,
          note: handoverNote || null,
          created_at: nowIso,
        };
        if (hasAvatarColumn) {
          handoverRow.previous_holder_avatar_url = target.avatar_url || null;
          handoverRow.new_holder_avatar_url = nextAvatarUrl || null;
        }
        const { error: handoverInsertErr } = await adminClient
          .from('cms_seat_handovers')
          .insert(handoverRow);
        if (handoverInsertErr && hasAvatarColumn) {
          delete handoverRow.previous_holder_avatar_url;
          delete handoverRow.new_holder_avatar_url;
          await adminClient.from('cms_seat_handovers').insert(handoverRow);
        }
      } catch {
        // ignore if table not yet created
      }

      sendJson(res, 200, {
        ok: true,
        member: serializeMember(updatedRow as unknown as StudioTeamMemberRow),
        handover: {
          previousName: target.display_name,
          newName: nextDisplayName,
          sessionsRevoked,
        },
      });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      member: serializeMember(updatedRow as unknown as StudioTeamMemberRow),
    });
    return;
  }

  // DELETE -> Soft-delete allowlist record + ban Auth login (recoverable)
  let body: DeleteTeamUserBody;
  try {
    body = await readJsonPayload<DeleteTeamUserBody>(req);
  } catch {
    sendJson(res, 400, { ok: false, error: 'ข้อมูลคำขอไม่ถูกต้อง' });
    return;
  }

  const userId = (body.userId || '').trim();
  if (!UUID_REGEX.test(userId)) {
    sendJson(res, 400, { ok: false, error: 'รหัสสมาชิกไม่ถูกต้อง' });
    return;
  }

  if (userId === auth.user.id) {
    sendJson(res, 400, {
      ok: false,
      error: 'ไม่สามารถลบบัญชีของตัวเองออกจากระบบได้',
    });
    return;
  }

  const { data: targetRow } = await adminClient
    .from('cms_team_members')
    .select('user_id, role, is_active, version')
    .eq('user_id', userId)
    .is('deleted_at', null)
    .maybeSingle();

  if (!targetRow) {
    sendJson(res, 404, { ok: false, error: 'ไม่พบบัญชีสมาชิกนี้แล้ว' });
    return;
  }

  if (targetRow.role === 'ADMIN' && targetRow.is_active) {
    const { count } = await adminClient
      .from('cms_team_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('role', 'ADMIN')
      .eq('is_active', true)
      .is('deleted_at', null);

    if ((count ?? 0) <= 1) {
      sendJson(res, 400, {
        ok: false,
        error: 'ไม่สามารถลบ Admin คนสุดท้ายของระบบได้',
      });
      return;
    }
  }

  await adminClient.auth.admin
    .updateUserById(userId, { ban_duration: '876000h' })
    .catch(() => {});

  const nowIso = new Date().toISOString();
  const { error: softDeleteError } = await adminClient
    .from('cms_team_members')
    .update({
      is_active: false,
      deleted_at: nowIso,
      updated_at: nowIso,
      updated_by: auth.user.id,
      version: Number(targetRow.version || 1) + 1,
    })
    .eq('user_id', userId);

  if (softDeleteError) {
    sendJson(res, 500, {
      ok: false,
      error: `เพิกถอนสมาชิกไม่สำเร็จ: ${softDeleteError.message}`,
    });
    return;
  }

  sendJson(res, 200, { ok: true, deletedUserId: userId });
}
