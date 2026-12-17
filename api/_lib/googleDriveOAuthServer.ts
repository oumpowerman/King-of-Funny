import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface GoogleDriveAccountProfile {
  email: string;
  displayName: string;
  photoURL?: string;
}

interface EncryptedRefreshVaultRecord {
  version: 1;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
  connectedEmail: string;
  displayName?: string;
  photoURL?: string;
  updatedAt: string;
}

interface DecryptedRefreshSecret {
  refreshToken: string;
  connectedEmail: string;
  displayName?: string;
  photoURL?: string;
}

export interface DriveServerStatus {
  serverConfigured: boolean;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  databaseConfigured: boolean;
  hasRefreshToken: boolean;
  connectedEmail: string | null;
  updatedAt: string | null;
  storageMode: 'private_table' | 'encrypted_settings_fallback' | 'none';
}

export interface DriveTokenExchangeResult {
  accessToken: string;
  expiresAt: number;
  userInfo: GoogleDriveAccountProfile;
  persistentRefreshEnabled: boolean;
  storageMode: 'private_table' | 'encrypted_settings_fallback' | 'none';
}

interface GoogleOAuthTokenApiResponse {
  access_token?: string;
  expires_in?: number;
  refresh_token?: string;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface FirebaseAppletConfigFile {
  oAuthClientId?: string;
}

const PRIVATE_OAUTH_TABLE = 'google_drive_oauth_tokens';
const FALLBACK_SETTINGS_TABLE = 'cms_system_settings';
const FALLBACK_VAULT_ROW_ID = 'google_drive_oauth_vault';
const SHARED_ACCESS_TOKEN_ROW_ID = 'google_drive_auth';
const DEFAULT_SCOPE_KEY = 'global';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke';
const GOOGLE_DRIVE_ABOUT_ENDPOINT =
  'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)';
const OAUTH_FETCH_TIMEOUT_MS = 12_000;

function readFallbackClientIdFromConfig(): string {
  try {
    const filePath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(
        fs.readFileSync(filePath, 'utf8')
      ) as FirebaseAppletConfigFile;
      return (parsed.oAuthClientId || '').trim();
    }
  } catch {
    // ignore missing config file
  }
  return '';
}

function getServerOAuthCredentials(): {
  clientId: string;
  clientSecret: string;
  encryptionKeyMaterial: string;
} {
  const clientId = (
    process.env.GOOGLE_OAUTH_CLIENT_ID ||
    process.env.VITE_GOOGLE_OAUTH_CLIENT_ID ||
    readFallbackClientIdFromConfig() ||
    ''
  ).trim();

  const clientSecret = (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim();
  const encryptionKeyMaterial = (
    process.env.GOOGLE_OAUTH_TOKEN_ENCRYPTION_KEY ||
    clientSecret ||
    ''
  ).trim();

  return { clientId, clientSecret, encryptionKeyMaterial };
}

function getServerSupabaseClient(): {
  client: SupabaseClient;
  usingServiceRole: boolean;
} | null {
  const url = (
    process.env.CMS_SUPABASE_URL ||
    process.env.VITE_CMS_SUPABASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (
    process.env.CMS_SUPABASE_ANON_KEY ||
    process.env.VITE_CMS_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  const key = serviceRoleKey || anonKey;
  if (!url || !key) return null;

  return {
    client: createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    }),
    usingServiceRole: Boolean(serviceRoleKey),
  };
}

function deriveAesKey(secretMaterial: string): Buffer {
  return crypto
    .createHash('sha256')
    .update(`${secretMaterial}::riangrueanglan-google-drive-oauth-v1`)
    .digest();
}

function encryptRefreshSecret(
  secret: DecryptedRefreshSecret,
  secretMaterial: string
): EncryptedRefreshVaultRecord {
  const key = deriveAesKey(secretMaterial);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = JSON.stringify(secret);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return {
    version: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
    connectedEmail: secret.connectedEmail,
    displayName: secret.displayName,
    photoURL: secret.photoURL,
    updatedAt: new Date().toISOString(),
  };
}

function decryptRefreshSecret(
  record: EncryptedRefreshVaultRecord,
  secretMaterial: string
): DecryptedRefreshSecret | null {
  if (
    !record ||
    record.alg !== 'aes-256-gcm' ||
    !record.iv ||
    !record.tag ||
    !record.ciphertext
  ) {
    return null;
  }
  try {
    const key = deriveAesKey(secretMaterial);
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(record.iv, 'base64')
    );
    decipher.setAuthTag(Buffer.from(record.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(record.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted) as DecryptedRefreshSecret;
    if (!parsed.refreshToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function loadVaultRecord(): Promise<{
  record: EncryptedRefreshVaultRecord | null;
  storageMode: 'private_table' | 'encrypted_settings_fallback' | 'none';
}> {
  const dbConn = getServerSupabaseClient();
  if (!dbConn) {
    return { record: null, storageMode: 'none' };
  }

  // 1. Prefer dedicated service-role-only private table when available
  if (dbConn.usingServiceRole) {
    const { data, error } = await dbConn.client
      .from(PRIVATE_OAUTH_TABLE)
      .select('encrypted_payload, deleted_at')
      .eq('scope_key', DEFAULT_SCOPE_KEY)
      .is('deleted_at', null)
      .maybeSingle();

    if (!error) {
      const payload =
        (data?.encrypted_payload as EncryptedRefreshVaultRecord | null) ?? null;
      return {
        record: payload && payload.ciphertext ? payload : null,
        storageMode: 'private_table',
      };
    }
  }

  // 2. Fallback to AES-256-GCM encrypted row in cms_system_settings
  const { data: fallbackData, error: fallbackError } = await dbConn.client
    .from(FALLBACK_SETTINGS_TABLE)
    .select('data')
    .eq('id', FALLBACK_VAULT_ROW_ID)
    .maybeSingle();

  if (!fallbackError) {
    const payload =
      (fallbackData?.data as EncryptedRefreshVaultRecord | null) ?? null;
    return {
      record: payload && payload.ciphertext ? payload : null,
      storageMode: 'encrypted_settings_fallback',
    };
  }

  return { record: null, storageMode: 'none' };
}

async function saveVaultRecord(
  record: EncryptedRefreshVaultRecord
): Promise<'private_table' | 'encrypted_settings_fallback' | 'none'> {
  const dbConn = getServerSupabaseClient();
  if (!dbConn) return 'none';

  const nowIso = new Date().toISOString();

  if (dbConn.usingServiceRole) {
    const { error } = await dbConn.client.from(PRIVATE_OAUTH_TABLE).upsert(
      {
        scope_key: DEFAULT_SCOPE_KEY,
        connected_email: record.connectedEmail,
        encrypted_payload: record,
        updated_at: nowIso,
        updated_by: record.connectedEmail || 'server',
        deleted_at: null,
      },
      { onConflict: 'scope_key' }
    );
    if (!error) {
      return 'private_table';
    }
  }

  const { error: fallbackError } = await dbConn.client
    .from(FALLBACK_SETTINGS_TABLE)
    .upsert(
      {
        id: FALLBACK_VAULT_ROW_ID,
        updated_at: nowIso,
        data: record,
      },
      { onConflict: 'id' }
    );

  return fallbackError ? 'none' : 'encrypted_settings_fallback';
}

async function clearVaultRecord(actorEmail?: string): Promise<void> {
  const dbConn = getServerSupabaseClient();
  if (!dbConn) return;

  const nowIso = new Date().toISOString();

  if (dbConn.usingServiceRole) {
    await dbConn.client
      .from(PRIVATE_OAUTH_TABLE)
      .update({
        deleted_at: nowIso,
        updated_at: nowIso,
        updated_by: actorEmail || 'server',
      })
      .eq('scope_key', DEFAULT_SCOPE_KEY)
      .is('deleted_at', null);
  }

  await dbConn.client
    .from(FALLBACK_SETTINGS_TABLE)
    .delete()
    .eq('id', FALLBACK_VAULT_ROW_ID);
}

async function syncSharedAccessTokenToCloud(payload: {
  token: string | null;
  expiresAt: number;
  connectedEmail?: string;
}): Promise<void> {
  const dbConn = getServerSupabaseClient();
  if (!dbConn) return;

  const nowIso = new Date().toISOString();
  await dbConn.client.from(FALLBACK_SETTINGS_TABLE).upsert(
    {
      id: SHARED_ACCESS_TOKEN_ROW_ID,
      updated_at: nowIso,
      data: {
        token: payload.token || '',
        expiresAt: payload.expiresAt || 0,
        connectedEmail: payload.connectedEmail || '',
        updatedAt: nowIso,
      },
    },
    { onConflict: 'id' }
  );
}

async function fetchGoogleDriveProfile(
  accessToken: string
): Promise<GoogleDriveAccountProfile> {
  try {
    const res = await fetch(GOOGLE_DRIVE_ABOUT_ENDPOINT, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(OAUTH_FETCH_TIMEOUT_MS),
    });

    if (res.ok) {
      const data = (await res.json()) as {
        user?: {
          displayName?: string;
          emailAddress?: string;
          photoLink?: string;
        };
      };
      const email =
        data.user?.emailAddress?.trim() || 'google-drive@studio.local';
      const displayName =
        data.user?.displayName?.trim() ||
        email.split('@')[0] ||
        'Google Drive User';
      return {
        email,
        displayName,
        photoURL: data.user?.photoLink,
      };
    }
  } catch {
    // Fallback below if Drive About request times out
  }

  return {
    email: 'google-drive@studio.local',
    displayName: 'ผู้ใช้งาน Google Drive',
  };
}

export async function getDriveServerAuthStatus(): Promise<DriveServerStatus> {
  const { clientId, clientSecret } = getServerOAuthCredentials();
  const dbConn = getServerSupabaseClient();
  const serverConfigured = Boolean(clientId && clientSecret && dbConn);

  if (!dbConn) {
    return {
      serverConfigured: false,
      clientIdConfigured: Boolean(clientId),
      clientSecretConfigured: Boolean(clientSecret),
      databaseConfigured: false,
      hasRefreshToken: false,
      connectedEmail: null,
      updatedAt: null,
      storageMode: 'none',
    };
  }

  const { record, storageMode } = await loadVaultRecord();
  return {
    serverConfigured,
    clientIdConfigured: Boolean(clientId),
    clientSecretConfigured: Boolean(clientSecret),
    databaseConfigured: true,
    hasRefreshToken: Boolean(record?.ciphertext),
    connectedEmail: record?.connectedEmail || null,
    updatedAt: record?.updatedAt || null,
    storageMode,
  };
}

export async function exchangePopupAuthCodeForPersistentDriveAuth(
  code: string
): Promise<DriveTokenExchangeResult> {
  const { clientId, clientSecret, encryptionKeyMaterial } =
    getServerOAuthCredentials();

  if (!clientId || !clientSecret) {
    throw new Error(
      'ยังไม่ได้ตั้งค่า GOOGLE_OAUTH_CLIENT_SECRET บน Server (Vercel Environment Variables)'
    );
  }

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: 'postmessage',
    grant_type: 'authorization_code',
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(OAUTH_FETCH_TIMEOUT_MS),
  });

  const tokenData = (await tokenRes.json()) as GoogleOAuthTokenApiResponse;
  if (!tokenRes.ok || !tokenData.access_token) {
    const errReason =
      tokenData.error_description || tokenData.error || `HTTP ${tokenRes.status}`;
    throw new Error(`แลกสิทธิ์ Google OAuth ไม่สำเร็จ: ${errReason}`);
  }

  const expiresInSec =
    typeof tokenData.expires_in === 'number' && tokenData.expires_in > 0
      ? tokenData.expires_in
      : 3500;
  const safeTtlMs = Math.max(60_000, (expiresInSec - 120) * 1000);
  const expiresAt = Date.now() + safeTtlMs;

  const userInfo = await fetchGoogleDriveProfile(tokenData.access_token);

  let refreshTokenToStore = (tokenData.refresh_token || '').trim();
  if (!refreshTokenToStore) {
    // Preserve an existing stored refresh token for the same Google account if Google omitted it
    const existing = await loadVaultRecord();
    if (existing.record) {
      const decrypted = decryptRefreshSecret(
        existing.record,
        encryptionKeyMaterial
      );
      if (
        decrypted?.refreshToken &&
        decrypted.connectedEmail.toLowerCase() === userInfo.email.toLowerCase()
      ) {
        refreshTokenToStore = decrypted.refreshToken;
      }
    }
  }

  let storageMode: 'private_table' | 'encrypted_settings_fallback' | 'none' =
    'none';
  if (refreshTokenToStore) {
    const encryptedRecord = encryptRefreshSecret(
      {
        refreshToken: refreshTokenToStore,
        connectedEmail: userInfo.email,
        displayName: userInfo.displayName,
        photoURL: userInfo.photoURL,
      },
      encryptionKeyMaterial
    );
    storageMode = await saveVaultRecord(encryptedRecord);
  }

  await syncSharedAccessTokenToCloud({
    token: tokenData.access_token,
    expiresAt,
    connectedEmail: userInfo.email,
  });

  return {
    accessToken: tokenData.access_token,
    expiresAt,
    userInfo,
    persistentRefreshEnabled: Boolean(
      refreshTokenToStore && storageMode !== 'none'
    ),
    storageMode,
  };
}

export async function refreshPersistentDriveAccessToken(): Promise<
  | ({ ok: true } & DriveTokenExchangeResult)
  | {
      ok: false;
      code:
        | 'NOT_CONFIGURED'
        | 'NO_REFRESH_TOKEN'
        | 'REFRESH_TOKEN_REVOKED'
        | 'GOOGLE_ERROR';
      message: string;
    }
> {
  const { clientId, clientSecret, encryptionKeyMaterial } =
    getServerOAuthCredentials();

  if (!clientId || !clientSecret) {
    return {
      ok: false,
      code: 'NOT_CONFIGURED',
      message: 'ยังไม่ได้ตั้งค่า GOOGLE_OAUTH_CLIENT_SECRET บน Server',
    };
  }

  const { record, storageMode } = await loadVaultRecord();
  if (!record) {
    return {
      ok: false,
      code: 'NO_REFRESH_TOKEN',
      message: 'ยังไม่มี Refresh Token ที่บันทึกไว้ กรุณาเชื่อมต่อ Google Drive ใหม่',
    };
  }

  const decrypted = decryptRefreshSecret(record, encryptionKeyMaterial);
  if (!decrypted?.refreshToken) {
    await clearVaultRecord(record.connectedEmail);
    return {
      ok: false,
      code: 'REFRESH_TOKEN_REVOKED',
      message:
        'ไม่สามารถถอดรหัส Refresh Token เดิมได้ (อาจมีการเปลี่ยน Secret) กรุณาเชื่อมต่อ Google Drive ใหม่อีกครั้ง',
    };
  }

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: decrypted.refreshToken,
    grant_type: 'refresh_token',
  });

  const tokenRes = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(OAUTH_FETCH_TIMEOUT_MS),
  });

  const tokenData = (await tokenRes.json()) as GoogleOAuthTokenApiResponse;

  if (!tokenRes.ok || !tokenData.access_token) {
    const isRevoked =
      tokenData.error === 'invalid_grant' ||
      tokenData.error === 'unauthorized_client';
    if (isRevoked) {
      await clearVaultRecord(decrypted.connectedEmail);
      await syncSharedAccessTokenToCloud({ token: null, expiresAt: 0 });
      return {
        ok: false,
        code: 'REFRESH_TOKEN_REVOKED',
        message:
          'สิทธิ์ต่ออายุอัตโนมัติหมดอายุหรือถูกยกเลิก (หากแอปยังอยู่ในโหมด Testing จะหมดอายุทุก 7 วัน) กรุณาเชื่อมต่อ Google Drive ใหม่อีกครั้ง',
      };
    }

    return {
      ok: false,
      code: 'GOOGLE_ERROR',
      message:
        tokenData.error_description ||
        tokenData.error ||
        `ต่ออายุ Google Drive Token ไม่สำเร็จ (HTTP ${tokenRes.status})`,
    };
  }

  const expiresInSec =
    typeof tokenData.expires_in === 'number' && tokenData.expires_in > 0
      ? tokenData.expires_in
      : 3500;
  const safeTtlMs = Math.max(60_000, (expiresInSec - 120) * 1000);
  const expiresAt = Date.now() + safeTtlMs;

  // If Google rotated the refresh token, persist the rotated one encrypted
  const nextRefreshToken = (tokenData.refresh_token || '').trim();
  if (nextRefreshToken && nextRefreshToken !== decrypted.refreshToken) {
    const rotatedRecord = encryptRefreshSecret(
      {
        ...decrypted,
        refreshToken: nextRefreshToken,
      },
      encryptionKeyMaterial
    );
    await saveVaultRecord(rotatedRecord);
  }

  const userInfo: GoogleDriveAccountProfile = {
    email: decrypted.connectedEmail,
    displayName:
      decrypted.displayName ||
      decrypted.connectedEmail.split('@')[0] ||
      'Google Drive User',
    photoURL: decrypted.photoURL,
  };

  await syncSharedAccessTokenToCloud({
    token: tokenData.access_token,
    expiresAt,
    connectedEmail: userInfo.email,
  });

  return {
    ok: true,
    accessToken: tokenData.access_token,
    expiresAt,
    userInfo,
    persistentRefreshEnabled: true,
    storageMode,
  };
}

export async function revokePersistentDriveRefreshToken(): Promise<void> {
  const { encryptionKeyMaterial } = getServerOAuthCredentials();
  const { record } = await loadVaultRecord();

  if (record && encryptionKeyMaterial) {
    const decrypted = decryptRefreshSecret(record, encryptionKeyMaterial);
    if (decrypted?.refreshToken) {
      try {
        const body = new URLSearchParams({ token: decrypted.refreshToken });
        await fetch(GOOGLE_REVOKE_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(6_000),
        });
      } catch {
        // Best-effort revoke; always clear local vault below
      }
    }
    await clearVaultRecord(record.connectedEmail);
  }

  await syncSharedAccessTokenToCloud({ token: null, expiresAt: 0 });
}
