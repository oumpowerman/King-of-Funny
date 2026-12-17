import { firestoreService } from './firestoreService';
import { isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  CMS_TABLES,
  fetchCmsSingleRow,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';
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
const AUTH_USER_STORAGE_KEY = 'rrl_google_auth_user_v1';
const ROLE_STORAGE_KEY = 'rrl_active_user_role_v1';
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

function loadPersistedAuthUser(): AppAuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppAuthUser;
    if (!parsed || !parsed.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function savePersistedAuthUser(user: AppAuthUser | null): void {
  try {
    if (!user) {
      localStorage.removeItem(AUTH_USER_STORAGE_KEY);
      return;
    }
    localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore storage errors
  }
}

function loadPersistedRole(): UserRole {
  try {
    const saved = localStorage.getItem(ROLE_STORAGE_KEY);
    if (saved === 'ADMIN' || saved === 'EDITOR' || saved === 'PRODUCER') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'ADMIN';
}

function savePersistedRole(role: UserRole): void {
  try {
    localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // ignore storage errors
  }
}

// Token & auth state listeners (pure Google Identity Services — zero Firebase Auth)
let cachedDriveAccessToken: string | null = loadPersistedDriveToken();
let currentAuthUser: AppAuthUser | null = loadPersistedAuthUser();
const authListeners = new Set<(user: AppAuthUser | null) => void>();

function notifyAuthListeners(user: AppAuthUser | null): void {
  currentAuthUser = user;
  savePersistedAuthUser(user);
  authListeners.forEach((listener) => {
    try {
      listener(user);
    } catch {
      // ignore listener errors
    }
  });
}

function makeStableUidFromEmail(email: string): string {
  return `gis_${email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
}

export const authService = {
  getPersistedRole(): UserRole {
    return loadPersistedRole();
  },

  // Subscribe to local GIS auth session state (zero Firebase Auth)
  onAuthChange(callback: (user: AppAuthUser | null) => void) {
    authListeners.add(callback);
    const validToken = loadPersistedDriveToken();
    if (validToken) {
      cachedDriveAccessToken = validToken;
    }
    // Emit initial state asynchronously to mirror auth lifecycle cleanly
    queueMicrotask(() => {
      callback(currentAuthUser);
    });
    return () => {
      authListeners.delete(callback);
    };
  },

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

    if (token && options?.connectedEmail && !currentAuthUser) {
      const hydratedUser: AppAuthUser = {
        uid: makeStableUidFromEmail(options.connectedEmail),
        email: options.connectedEmail,
        displayName: options.connectedEmail.split('@')[0] || 'Google Drive User',
        isAnonymous: false,
      };
      notifyAuthListeners(hydratedUser);
    }
  },

  // Fetch or create user profile in Supabase CMS (if configured) or local session
  async getUserProfile(
    user: AppAuthUser,
    fallbackRole?: UserRole
  ): Promise<UserProfile> {
    const defaultRole = fallbackRole || loadPersistedRole();
    try {
      if (isCmsSupabaseConfigured()) {
        const profileKey = `user_profile_${user.uid}`;
        const existing = await fetchCmsSingleRow<UserProfile>(
          CMS_TABLES.system_settings,
          profileKey
        );
        if (existing) {
          const resolvedRole = (existing.role as UserRole) || defaultRole;
          savePersistedRole(resolvedRole);
          return {
            id: user.uid,
            email: user.email || existing.email || 'team@studio.local',
            displayName: user.displayName || existing.displayName || 'Team Member',
            role: resolvedRole,
            createdAt: existing.createdAt,
            lastLoginAt: existing.lastLoginAt,
          };
        }

        const newProfile: UserProfile = {
          id: user.uid,
          email: user.email || `${user.uid.slice(0, 8)}@studio.local`,
          displayName: user.displayName || 'Team Member',
          role: defaultRole,
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
        };
        await upsertCmsSingleRow(
          CMS_TABLES.system_settings,
          profileKey,
          newProfile as unknown as Record<string, unknown>,
          true
        );
        savePersistedRole(defaultRole);
        return newProfile;
      }
    } catch (err) {
      console.warn('Failed to fetch/save user profile:', err);
    }

    savePersistedRole(defaultRole);
    return {
      id: user.uid,
      email: user.email || 'team@studio.local',
      displayName: user.displayName || 'Team Member',
      role: defaultRole,
      lastLoginAt: new Date().toISOString(),
    };
  },

  // Quick 1-Click Team Member Role Switch (100% local + Supabase profile sync, zero Firebase Auth)
  async quickLoginAs(role: UserRole, customName?: string): Promise<UserProfile> {
    savePersistedRole(role);
    const displayName =
      customName ||
      (role === 'ADMIN' ? 'หัวหน้าโปรดิวเซอร์ (Admin)' : 'ผู้ตัดต่อคลิป (Editor)');

    if (currentAuthUser) {
      const updatedProfile: UserProfile = {
        id: currentAuthUser.uid,
        email: currentAuthUser.email || `${role.toLowerCase()}@studio.local`,
        displayName: currentAuthUser.displayName || displayName,
        role,
        lastLoginAt: new Date().toISOString(),
      };
      if (isCmsSupabaseConfigured()) {
        try {
          await upsertCmsSingleRow(
            CMS_TABLES.system_settings,
            `user_profile_${currentAuthUser.uid}`,
            updatedProfile as unknown as Record<string, unknown>,
            true
          );
        } catch (err) {
          console.warn('Could not update role in Supabase profile:', err);
        }
      }
      return updatedProfile;
    }

    return {
      id: `session-${role.toLowerCase()}`,
      email: role === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
      displayName,
      role,
      lastLoginAt: new Date().toISOString(),
    };
  },

  // Direct Google OAuth via Google Identity Services (GIS) — auto-upgrades to Server Refresh Token when configured
  async signInWithGoogle(role?: UserRole): Promise<{
    user: AppAuthUser;
    accessToken: string;
    expiresAt: number;
    profile: UserProfile;
    persistentRefreshEnabled: boolean;
  }> {
    const targetRole = role || loadPersistedRole();
    const { accessToken, expiresAt, userInfo, persistentRefreshEnabled } =
      await requestGoogleDriveTokenViaGis();

    const authUser: AppAuthUser = {
      uid: makeStableUidFromEmail(userInfo.email),
      email: userInfo.email,
      displayName: userInfo.displayName,
      photoURL: userInfo.photoURL || null,
      isAnonymous: false,
    };

    cachedDriveAccessToken = accessToken;
    savePersistedDriveToken(accessToken, {
      expiresAt,
      connectedEmail: userInfo.email,
      // When server exchange succeeded, the server already updated the shared access token row
      syncToCloud: !persistentRefreshEnabled,
    });
    notifyAuthListeners(authUser);

    const profile = await this.getUserProfile(authUser, targetRole);
    return {
      user: authUser,
      accessToken,
      expiresAt,
      profile,
      persistentRefreshEnabled,
    };
  },

  // Silently renews the short-lived Drive Access Token from the encrypted server Refresh Token
  async refreshDriveTokenViaServer(): Promise<{
    user: AppAuthUser;
    accessToken: string;
    expiresAt: number;
    persistentRefreshEnabled: boolean;
  } | null> {
    const refreshed = await requestServerRefreshedDriveToken();
    if (!refreshed) return null;

    const authUser: AppAuthUser = {
      uid: makeStableUidFromEmail(refreshed.userInfo.email),
      email: refreshed.userInfo.email,
      displayName: refreshed.userInfo.displayName,
      photoURL: refreshed.userInfo.photoURL || null,
      isAnonymous: false,
    };

    cachedDriveAccessToken = refreshed.accessToken;
    savePersistedDriveToken(refreshed.accessToken, {
      expiresAt: refreshed.expiresAt,
      connectedEmail: refreshed.userInfo.email,
      syncToCloud: false,
    });

    if (!currentAuthUser || currentAuthUser.email !== authUser.email) {
      notifyAuthListeners(authUser);
    }

    return {
      user: authUser,
      accessToken: refreshed.accessToken,
      expiresAt: refreshed.expiresAt,
      persistentRefreshEnabled: refreshed.persistentRefreshEnabled,
    };
  },

  // Sign out & revoke both active GIS token and any stored server Refresh Token
  async logout() {
    const tokenToRevoke = cachedDriveAccessToken || loadPersistedDriveToken();
    revokeGoogleDriveTokenViaGis(tokenToRevoke);
    await revokeServerDriveAuth();
    cachedDriveAccessToken = null;
    savePersistedDriveToken(null);
    notifyAuthListeners(null);
  },
};
