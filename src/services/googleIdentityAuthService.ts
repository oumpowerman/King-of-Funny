import { googleOAuthClientId } from '../firebase/config';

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

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: GoogleTokenClientError) => void;
  }) => GoogleTokenClient;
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

let gisLoadPromise: Promise<GoogleAccountsOAuth2> | null = null;

/**
 * Ensures the official Google Identity Services (GIS) SDK is loaded in the browser.
 */
function loadGoogleIdentityServices(): Promise<GoogleAccountsOAuth2> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google OAuth ใช้งานได้เฉพาะบนเบราว์เซอร์เท่านั้น'));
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
      const email = data.user?.emailAddress?.trim() || 'google-drive@studio.local';
      const displayName =
        data.user?.displayName?.trim() || email.split('@')[0] || 'Google Drive User';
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
 * Requests a fresh Google Drive OAuth 2.0 Access Token directly via Google Identity Services (GIS)
 * — completely independent of Firebase Authentication.
 */
export async function requestGoogleDriveTokenViaGis(): Promise<{
  accessToken: string;
  expiresAt: number;
  userInfo: GoogleDriveUserInfo;
}> {
  const clientId = (googleOAuthClientId || '').trim();
  if (!clientId) {
    throw new Error(
      'ยังไม่ได้ตั้งค่า Google OAuth Client ID (VITE_GOOGLE_OAUTH_CLIENT_ID) สำหรับเชื่อมต่อ Google Drive ครับ'
    );
  }

  const oauth2 = await loadGoogleIdentityServices();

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
          reject(new Error('คุณปิดหน้าต่างเลือกบัญชี Google ก่อนดำเนินการเสร็จสิ้น'));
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
