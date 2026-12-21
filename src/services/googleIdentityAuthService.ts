import { googleOAuthClientId } from '../firebase/config';
import { getStudioAuthHeaders } from './studioAuthService';

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export const GOOGLE_DRIVE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.file',
].join(' ');

interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number;
  scope?: string;
  token_type?: string;
  error?: string;
  error_description?: string;
}

interface GoogleCodeResponse {
  code?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClientError {
  type?: 'popup_closed' | 'popup_failed_to_open' | 'unknown';
  message?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: {
    prompt?: '' | 'none' | 'consent' | 'select_account';
    hint?: string;
  }) => void;
}

interface GoogleCodeClient {
  requestCode: () => void;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: GoogleTokenClientError) => void;
  }) => GoogleTokenClient;
  initCodeClient?: (config: {
    client_id: string;
    scope: string;
    ux_mode?: 'popup' | 'redirect';
    select_account?: boolean;
    callback: (response: GoogleCodeResponse) => void;
    error_callback?: (error: GoogleTokenClientError) => void;
  }) => GoogleCodeClient;
  revoke: (accessToken: string, done?: () => void) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export interface GoogleDriveUserInfo {
  email: string;
  displayName: string;
  photoURL?: string;
}

export interface ServerDriveAuthStatus {
  serverConfigured: boolean;
  hasRefreshToken: boolean;
  connectedEmail: string | null;
  updatedAt: string | null;
  storageMode: 'private_table' | 'encrypted_settings_fallback' | 'none';
}

export interface GoogleDriveTokenFlowResult {
  accessToken: string;
  expiresAt: number;
  userInfo: GoogleDriveUserInfo;
  persistentRefreshEnabled: boolean;
}

const DRIVE_AUTH_API_ENDPOINT = '/api/google-drive-auth';
const DEFAULT_UNCONFIGURED_STATUS: ServerDriveAuthStatus = {
  serverConfigured: false,
  hasRefreshToken: false,
  connectedEmail: null,
  updatedAt: null,
  storageMode: 'none',
};

let gisLoadPromise: Promise<GoogleAccountsOAuth2> | null = null;
let inFlightServerRefreshPromise: Promise<GoogleDriveTokenFlowResult | null> | null =
  null;

/**
 * Checks whether the backend /api/google-drive-auth route is configured with
 * GOOGLE_OAUTH_CLIENT_SECRET and holds an encrypted Refresh Token.
 */
export async function checkServerDriveAuthStatus(): Promise<ServerDriveAuthStatus> {
  if (typeof window === 'undefined') {
    return DEFAULT_UNCONFIGURED_STATUS;
  }

  try {
    const authHeaders = await getStudioAuthHeaders('authorization');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const res = await fetch(DRIVE_AUTH_API_ENDPOINT, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        ...authHeaders,
      },
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    if (!res.ok) return DEFAULT_UNCONFIGURED_STATUS;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return DEFAULT_UNCONFIGURED_STATUS;
    }

    const payload = (await res.json()) as Partial<ServerDriveAuthStatus> & {
      ok?: boolean;
    };
    if (!payload.ok) return DEFAULT_UNCONFIGURED_STATUS;

    return {
      serverConfigured: Boolean(payload.serverConfigured),
      hasRefreshToken: Boolean(payload.hasRefreshToken),
      connectedEmail: payload.connectedEmail || null,
      updatedAt: payload.updatedAt || null,
      storageMode: payload.storageMode || 'none',
    };
  } catch {
    return DEFAULT_UNCONFIGURED_STATUS;
  }
}

/**
 * Silently obtains a fresh 1-hour Google Drive Access Token from the backend
 * using the encrypted Refresh Token stored on the server.
 * Concurrent calls share a single in-flight request.
 */
export async function requestServerRefreshedDriveToken(): Promise<GoogleDriveTokenFlowResult | null> {
  if (typeof window === 'undefined') return null;
  if (inFlightServerRefreshPromise) {
    return inFlightServerRefreshPromise;
  }

  inFlightServerRefreshPromise = (async () => {
    try {
      const authHeaders = await getStudioAuthHeaders('authorization');
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 12_000);
      const res = await fetch(DRIVE_AUTH_API_ENDPOINT, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          ...authHeaders,
        },
        body: JSON.stringify({ action: 'refresh' }),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return null;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        accessToken?: string;
        expiresAt?: number;
        userInfo?: GoogleDriveUserInfo;
        persistentRefreshEnabled?: boolean;
      };

      if (!data.ok || !data.accessToken || typeof data.expiresAt !== 'number') {
        return null;
      }

      return {
        accessToken: data.accessToken,
        expiresAt: data.expiresAt,
        userInfo: data.userInfo || {
          email: 'google-drive@studio.local',
          displayName: 'ผู้ใช้งาน Google Drive',
        },
        persistentRefreshEnabled: Boolean(data.persistentRefreshEnabled),
      };
    } catch {
      return null;
    } finally {
      inFlightServerRefreshPromise = null;
    }
  })();

  return inFlightServerRefreshPromise;
}

/**
 * Revokes and clears any encrypted Refresh Token stored on the server.
 */
export async function revokeServerDriveAuth(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    const authHeaders = await getStudioAuthHeaders('authorization');
    await fetch(DRIVE_AUTH_API_ENDPOINT, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...authHeaders,
      },
      body: JSON.stringify({ action: 'revoke' }),
    });
  } catch {
    // Best-effort server revoke
  }
}

/**
 * Ensures the official Google Identity Services (GIS) SDK is loaded in the browser.
 */
function loadGoogleIdentityServices(): Promise<GoogleAccountsOAuth2> {
  if (typeof window === 'undefined') {
    return Promise.reject(
      new Error('Google OAuth ใช้งานได้เฉพาะบนเบราว์เซอร์เท่านั้น')
    );
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google.accounts.oauth2);
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<GoogleAccountsOAuth2>((resolve, reject) => {
    const startTime = Date.now();
    const waitForReady = () => {
      if (window.google?.accounts?.oauth2) {
        resolve(window.google.accounts.oauth2);
        return;
      }
      if (Date.now() - startTime > 12_000) {
        gisLoadPromise = null;
        reject(
          new Error(
            'โหลด Google Identity Services ไม่สำเร็จ — กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตหรือปิด AdBlocker แล้วลองใหม่ครับ'
          )
        );
        return;
      }
      window.setTimeout(waitForReady, 120);
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_SRC}"]`
    );

    if (existingScript) {
      waitForReady();
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => waitForReady();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(
        new Error(
          'ไม่สามารถโหลดสคริปต์ Google OAuth (accounts.google.com/gsi/client) ได้'
        )
      );
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

/**
 * Fetches the connected Google account's name & email using the Google Drive About API
 * (requires zero extra scopes beyond drive.readonly / drive.file).
 */
async function fetchGoogleDriveAccountInfo(
  accessToken: string
): Promise<GoogleDriveUserInfo> {
  try {
    const res = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress,photoLink)',
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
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
    // Fallback below if Drive About endpoint is unreachable
  }

  return {
    email: 'google-drive@studio.local',
    displayName: 'ผู้ใช้งาน Google Drive',
  };
}

/**
 * Uses GIS Popup Authorization Code Flow (`ux_mode: 'popup'`, `redirect_uri: 'postmessage'`)
 * and exchanges the code on `/api/google-drive-auth` to persist an encrypted Refresh Token.
 */
async function requestGoogleDriveAuthViaServerCodeFlow(
  clientId: string,
  oauth2: GoogleAccountsOAuth2
): Promise<GoogleDriveTokenFlowResult> {
  if (typeof oauth2.initCodeClient !== 'function') {
    throw new Error('GIS Code Client ไม่พร้อมใช้งานในเบราว์เซอร์นี้');
  }

  const authCode = await new Promise<string>((resolve, reject) => {
    let settled = false;

    const codeClient = oauth2.initCodeClient!({
      client_id: clientId,
      scope: GOOGLE_DRIVE_OAUTH_SCOPES,
      ux_mode: 'popup',
      select_account: true,
      callback: (response) => {
        if (settled) return;
        settled = true;

        if (response.error) {
          if (response.error === 'access_denied') {
            reject(
              new Error(
                'คุณยกเลิกการอนุญาตสิทธิ์ Google Drive — กรุณากดยืนยันสิทธิ์เพื่อใช้งานการสแกนและอัปโหลดไฟล์ครับ'
              )
            );
            return;
          }
          reject(
            new Error(
              `เชื่อมต่อ Google OAuth ไม่สำเร็จ: ${
                response.error_description || response.error
              }`
            )
          );
          return;
        }

        const code = (response.code || '').trim();
        if (!code) {
          reject(new Error('ไม่ได้รับ Authorization Code จาก Google OAuth'));
          return;
        }
        resolve(code);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err.type === 'popup_closed') {
          reject(
            new Error('คุณปิดหน้าต่างเลือกบัญชี Google ก่อนดำเนินการเสร็จสิ้น')
          );
          return;
        }
        if (err.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'เบราว์เซอร์บล็อกหน้าต่าง Popup ของ Google — กรุณาอนุญาต Popup แล้วกดเชื่อมต่ออีกครั้งครับ'
            )
          );
          return;
        }
        reject(
          new Error(
            err.message ||
              'ไม่สามารถเปิดหน้าต่างเชื่อมต่อ Google OAuth ได้ — โปรดตรวจสอบ Authorized JavaScript origins ใน Google Cloud Console'
          )
        );
      },
    });

    codeClient.requestCode();
  });

  const authHeaders = await getStudioAuthHeaders('authorization');
  const exchangeRes = await fetch(DRIVE_AUTH_API_ENDPOINT, {
    method: 'POST',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...authHeaders,
    },
    body: JSON.stringify({
      action: 'exchange',
      code: authCode,
    }),
  });

  const data = (await exchangeRes.json().catch(() => ({}))) as {
    ok?: boolean;
    accessToken?: string;
    expiresAt?: number;
    userInfo?: GoogleDriveUserInfo;
    persistentRefreshEnabled?: boolean;
    error?: string;
  };

  if (!exchangeRes.ok || !data.ok || !data.accessToken || !data.expiresAt) {
    throw new Error(
      data.error ||
        `แลกสิทธิ์ Refresh Token บนเซิร์ฟเวอร์ไม่สำเร็จ (HTTP ${exchangeRes.status})`
    );
  }

  return {
    accessToken: data.accessToken,
    expiresAt: data.expiresAt,
    userInfo: data.userInfo || {
      email: 'google-drive@studio.local',
      displayName: 'ผู้ใช้งาน Google Drive',
    },
    persistentRefreshEnabled: Boolean(data.persistentRefreshEnabled),
  };
}

/**
 * Requests a fresh Google Drive OAuth 2.0 Access Token via Google Identity Services (GIS).
 * Automatically upgrades to Popup Code Flow + Server Refresh Token when `/api/google-drive-auth`
 * is configured, and falls back gracefully to the client-side GIS token flow otherwise.
 */
export async function requestGoogleDriveTokenViaGis(): Promise<GoogleDriveTokenFlowResult> {
  const clientId = (googleOAuthClientId || '').trim();
  if (!clientId) {
    throw new Error(
      'ยังไม่ได้ตั้งค่า Google OAuth Client ID (VITE_GOOGLE_OAUTH_CLIENT_ID) สำหรับเชื่อมต่อ Google Drive ครับ'
    );
  }

  const [oauth2, serverStatus] = await Promise.all([
    loadGoogleIdentityServices(),
    checkServerDriveAuthStatus(),
  ]);

  if (
    serverStatus.serverConfigured &&
    typeof oauth2.initCodeClient === 'function'
  ) {
    return requestGoogleDriveAuthViaServerCodeFlow(clientId, oauth2);
  }

  const tokenResult = await new Promise<{
    accessToken: string;
    expiresInSec: number;
  }>((resolve, reject) => {
    let settled = false;

    const tokenClient = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_DRIVE_OAUTH_SCOPES,
      callback: (response) => {
        if (settled) return;
        settled = true;

        if (response.error) {
          if (response.error === 'access_denied') {
            reject(
              new Error(
                'คุณยกเลิกการอนุญาตสิทธิ์ Google Drive — กรุณากดยืนยันสิทธิ์เพื่อใช้งานการสแกนและอัปโหลดไฟล์ครับ'
              )
            );
            return;
          }
          reject(
            new Error(
              `เชื่อมต่อ Google OAuth ไม่สำเร็จ: ${
                response.error_description || response.error
              }`
            )
          );
          return;
        }

        if (!response.access_token) {
          reject(new Error('ไม่ได้รับ Access Token จาก Google OAuth'));
          return;
        }

        resolve({
          accessToken: response.access_token,
          expiresInSec:
            typeof response.expires_in === 'number' && response.expires_in > 0
              ? response.expires_in
              : 3500,
        });
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err.type === 'popup_closed') {
          reject(
            new Error('คุณปิดหน้าต่างเลือกบัญชี Google ก่อนดำเนินการเสร็จสิ้น')
          );
          return;
        }
        if (err.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'เบราว์เซอร์บล็อกหน้าต่าง Popup ของ Google — กรุณาอนุญาต Popup แล้วกดเชื่อมต่ออีกครั้งครับ'
            )
          );
          return;
        }
        reject(
          new Error(
            err.message ||
              'ไม่สามารถเปิดหน้าต่างเชื่อมต่อ Google OAuth ได้ — โปรดตรวจสอบ Authorized JavaScript origins ใน Google Cloud Console'
          )
        );
      },
    });

    tokenClient.requestAccessToken({ prompt: 'select_account' });
  });

  // Subtract 120s safety margin before actual expiry
  const safeTtlMs = Math.max(60_000, (tokenResult.expiresInSec - 120) * 1000);
  const expiresAt = Date.now() + safeTtlMs;
  const userInfo = await fetchGoogleDriveAccountInfo(tokenResult.accessToken);

  return {
    accessToken: tokenResult.accessToken,
    expiresAt,
    userInfo,
    persistentRefreshEnabled: false,
  };
}

/**
 * Revokes an active Google OAuth Access Token via GIS when signing out.
 */
export function revokeGoogleDriveTokenViaGis(accessToken: string | null): void {
  if (!accessToken || typeof window === 'undefined') return;
  try {
    window.google?.accounts?.oauth2?.revoke(accessToken, () => {
      // revoked cleanly
    });
  } catch {
    // ignore revoke errors
  }
}
