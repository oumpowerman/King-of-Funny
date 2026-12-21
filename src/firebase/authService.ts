import { firestoreService } from './firestoreService';
import {
  requestGoogleDriveTokenViaGis,
  requestServerRefreshedDriveToken,
  revokeGoogleDriveTokenViaGis,
  revokeServerDriveAuth,
} from '../services/googleIdentityAuthService';

export type UserRole = 'ADMIN' | 'EDITOR' | 'PRODUCER';

export interface AppAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt?: string;
  lastLoginAt?: string;
}

const DRIVE_TOKEN_STORAGE_KEY = 'rrl_google_drive_token_v1';
const DRIVE_TOKEN_TTL_MS = 50 * 60 * 1000; // 50 minutes (Google OAuth access tokens last 60 mins)

export interface PersistedDriveTokenPayload {
  token: string;
  expiresAt: number;
  connectedEmail?: string;
}

export function loadPersistedDriveTokenPayload(): PersistedDriveTokenPayload | null {
  try {
    const raw =
      localStorage.getItem(DRIVE_TOKEN_STORAGE_KEY) ||
      sessionStorage.getItem(DRIVE_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedDriveTokenPayload;
    if (!parsed.token || Date.now() > parsed.expiresAt) {
      localStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function loadPersistedDriveToken(): string | null {
  const payload = loadPersistedDriveTokenPayload();
  return payload ? payload.token : null;
}

export function savePersistedDriveToken(
  token: string | null,
  options?: {
    expiresAt?: number;
    connectedEmail?: string;
    syncToCloud?: boolean;
  }
): void {
  const syncToCloud = options?.syncToCloud ?? true;
  try {
    if (!token) {
      localStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(DRIVE_TOKEN_STORAGE_KEY);
      if (syncToCloud) {
        void firestoreService.saveGoogleDriveAuthToCloud({
          token: null,
          expiresAt: 0,
        });
      }
      return;
    }
    const expiresAt = options?.expiresAt || Date.now() + DRIVE_TOKEN_TTL_MS;
    const payload: PersistedDriveTokenPayload = {
      token,
      expiresAt,
      connectedEmail: options?.connectedEmail,
    };
    localStorage.setItem(DRIVE_TOKEN_STORAGE_KEY, JSON.stringify(payload));
    if (syncToCloud) {
      void firestoreService.saveGoogleDriveAuthToCloud(payload);
    }
  } catch {
    // ignore storage errors
  }
}

let cachedDriveAccessToken: string | null = loadPersistedDriveToken();

export const authService = {
  getDriveAccessToken(): string | null {
    const validToken = loadPersistedDriveToken();
    cachedDriveAccessToken = validToken;
    return validToken;
  },

  setDriveAccessToken(
    token: string | null,
    options?: {
      expiresAt?: number;
      connectedEmail?: string;
      syncToCloud?: boolean;
    }
  ) {
    cachedDriveAccessToken = token;
    savePersistedDriveToken(token, options);
  },

  /**
   * Connects or switches the shared studio Google Drive OAuth account (Admin only).
   * Auto-upgrades to Popup Code Flow + encrypted Server Refresh Token when configured.
   */
  async connectStudioGoogleDrive(): Promise<{
    accessToken: string;
    expiresAt: number;
    connectedEmail: string;
    persistentRefreshEnabled: boolean;
  }> {
    const { accessToken, expiresAt, userInfo, persistentRefreshEnabled } =
      await requestGoogleDriveTokenViaGis();

    cachedDriveAccessToken = accessToken;
    savePersistedDriveToken(accessToken, {
      expiresAt,
      connectedEmail: userInfo.email,
      syncToCloud: !persistentRefreshEnabled,
    });

    return {
      accessToken,
      expiresAt,
      connectedEmail: userInfo.email,
      persistentRefreshEnabled,
    };
  },

  /**
   * Silently renews the short-lived Drive Access Token from the encrypted server Refresh Token.
   */
  async refreshDriveTokenViaServer(): Promise<{
    accessToken: string;
    expiresAt: number;
    connectedEmail: string;
    persistentRefreshEnabled: boolean;
  } | null> {
    const refreshed = await requestServerRefreshedDriveToken();
    if (!refreshed) return null;

    cachedDriveAccessToken = refreshed.accessToken;
    savePersistedDriveToken(refreshed.accessToken, {
      expiresAt: refreshed.expiresAt,
      connectedEmail: refreshed.userInfo.email,
      syncToCloud: false,
    });

    return {
      accessToken: refreshed.accessToken,
      expiresAt: refreshed.expiresAt,
      connectedEmail: refreshed.userInfo.email,
      persistentRefreshEnabled: refreshed.persistentRefreshEnabled,
    };
  },

  /**
   * Disconnects and revokes the shared studio Google Drive OAuth token (Admin only).
   */
  async disconnectStudioGoogleDrive(): Promise<void> {
    const tokenToRevoke = cachedDriveAccessToken || loadPersistedDriveToken();
    revokeGoogleDriveTokenViaGis(tokenToRevoke);
    await revokeServerDriveAuth();
    cachedDriveAccessToken = null;
    savePersistedDriveToken(null, { syncToCloud: true });
  },

  /**
   * Clears only local browser Drive token copy on personal sign-out
   * (preserves shared studio Refresh Token on server for teammates).
   */
  clearLocalDriveTokenOnly(): void {
    cachedDriveAccessToken = null;
    savePersistedDriveToken(null, { syncToCloud: false });
  },
};
