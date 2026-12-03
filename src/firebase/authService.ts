import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInAnonymously,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './config';
import { firestoreService } from './firestoreService';
import { isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  CMS_TABLES,
  fetchCmsSingleRow,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';

export type UserRole = 'ADMIN' | 'EDITOR' | 'PRODUCER';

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

// Token cache for Google Workspace Drive API (backed by localStorage + Firestore Cloud for 50-minute cross-tab & cross-device reuse)
let cachedDriveAccessToken: string | null = loadPersistedDriveToken();

const googleDriveProvider = new GoogleAuthProvider();
googleDriveProvider.addScope('https://www.googleapis.com/auth/drive.readonly');
googleDriveProvider.setCustomParameters({
  prompt: 'select_account',
});

const ROLE_STORAGE_KEY = 'rrl_active_user_role_v1';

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

export const authService = {
  getPersistedRole(): UserRole {
    return loadPersistedRole();
  },

  // Listen to auth state changes
  onAuthChange(callback: (user: User | null) => void) {
    return onAuthStateChanged(auth, (user) => {
      // Preserve valid local/cloud Drive token within its 50-minute window even across devices
      const validToken = loadPersistedDriveToken();
      if (validToken) {
        cachedDriveAccessToken = validToken;
      }
      callback(user);
    });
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
  },

  // Fetch or create user profile doc in Supabase CMS (if configured) or Firestore
  async getUserProfile(user: User, fallbackRole?: UserRole): Promise<UserProfile> {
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
            email: user.email || existing.email || 'anonymous@studio.local',
            displayName: user.displayName || existing.displayName || 'Team Member',
            role: resolvedRole,
            createdAt: existing.createdAt,
            lastLoginAt: existing.lastLoginAt,
          };
        }

        const newProfile: UserProfile = {
          id: user.uid,
          email: user.email || `${user.uid.slice(0, 8)}@studio.local`,
          displayName: user.displayName || `Editor #${user.uid.slice(0, 4)}`,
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

      const userDocRef = doc(db, 'users', user.uid);
      const snapshot = await getDoc(userDocRef);

      if (snapshot.exists()) {
        const data = snapshot.data();
        const resolvedRole = (data.role as UserRole) || defaultRole;
        savePersistedRole(resolvedRole);
        return {
          id: user.uid,
          email: user.email || data.email || 'anonymous@studio.local',
          displayName: user.displayName || data.displayName || 'Team Member',
          role: resolvedRole,
          createdAt: data.createdAt,
          lastLoginAt: data.lastLoginAt,
        };
      }

      // Create new profile doc
      const newProfile: UserProfile = {
        id: user.uid,
        email: user.email || `${user.uid.slice(0, 8)}@studio.local`,
        displayName: user.displayName || `Editor #${user.uid.slice(0, 4)}`,
        role: defaultRole,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
      };

      await setDoc(userDocRef, {
        ...newProfile,
        serverCreatedAt: serverTimestamp(),
      });

      savePersistedRole(defaultRole);
      return newProfile;
    } catch (err) {
      console.warn('Failed to fetch/save user profile:', err);
      return {
        id: user.uid,
        email: user.email || 'offline@studio.local',
        displayName: user.displayName || 'Team Member',
        role: defaultRole,
      };
    }
  },

  // Sign up with Email & Password
  async register(email: string, pass: string, displayName: string, role: UserRole = 'ADMIN') {
    savePersistedRole(role);
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    if (displayName) {
      await updateProfile(cred.user, { displayName });
    }
    return this.getUserProfile(cred.user, role);
  },

  // Sign in with Email & Password
  async login(email: string, pass: string) {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    return this.getUserProfile(cred.user);
  },

  // Quick 1-Click Team Member Role Switch (Works with Google user or Local Session without requiring Anonymous Auth)
  async quickLoginAs(role: UserRole, customName?: string): Promise<UserProfile> {
    savePersistedRole(role);
    const displayName =
      customName || (role === 'ADMIN' ? 'หัวหน้าโปรดิวเซอร์ (Admin)' : 'ผู้ตัดต่อคลิป (Editor)');

    // 1. If already signed in with a Firebase user (e.g. Google), update their role in Cloud
    if (auth.currentUser) {
      const currentUser = auth.currentUser;
      const updatedProfile: UserProfile = {
        id: currentUser.uid,
        email: currentUser.email || `${role.toLowerCase()}@studio.local`,
        displayName: currentUser.displayName || displayName,
        role,
        lastLoginAt: new Date().toISOString(),
      };
      try {
        if (isCmsSupabaseConfigured()) {
          await upsertCmsSingleRow(
            CMS_TABLES.system_settings,
            `user_profile_${currentUser.uid}`,
            updatedProfile as unknown as Record<string, unknown>,
            true
          );
        } else {
          const userDocRef = doc(db, 'users', currentUser.uid);
          await setDoc(userDocRef, updatedProfile, { merge: true });
        }
      } catch (err) {
        console.warn('Could not update role in Cloud users doc:', err);
      }

      return updatedProfile;
    }

    // 2. Try Anonymous Auth only if enabled; if restricted (auth/admin-restricted-operation), fallback cleanly to local session profile
    try {
      const cred = await signInAnonymously(auth);
      await updateProfile(cred.user, { displayName });
      const anonProfile: UserProfile = {
        id: cred.user.uid,
        email: `${role.toLowerCase()}-${cred.user.uid.slice(0, 5)}@studio.local`,
        displayName,
        role,
        lastLoginAt: new Date().toISOString(),
      };
      if (isCmsSupabaseConfigured()) {
        await upsertCmsSingleRow(
          CMS_TABLES.system_settings,
          `user_profile_${cred.user.uid}`,
          anonProfile as unknown as Record<string, unknown>,
          true
        );
      } else {
        const userDocRef = doc(db, 'users', cred.user.uid);
        await setDoc(userDocRef, anonProfile, { merge: true });
      }
      return this.getUserProfile(cred.user, role);
    } catch {
      // Anonymous auth is disabled in Firebase Console (normal default) -> return instant session profile
      return {
        id: `session-${role.toLowerCase()}`,
        email: role === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
        displayName,
        role,
        lastLoginAt: new Date().toISOString(),
      };
    }
  },

  // Sign in with Google (OAuth with Drive Scope — Primary Firebase Auth Provider)
  async signInWithGoogle(
    role?: UserRole
  ): Promise<{ user: User; accessToken: string; profile: UserProfile }> {
    const targetRole = role || loadPersistedRole();
    const cred = await signInWithPopup(auth, googleDriveProvider);
    const googleCredential = GoogleAuthProvider.credentialFromResult(cred);
    const accessToken = googleCredential?.accessToken || '';
    cachedDriveAccessToken = accessToken;
    savePersistedDriveToken(accessToken, {
      connectedEmail: cred.user.email || undefined,
      syncToCloud: true,
    });

    const profile = await this.getUserProfile(cred.user, targetRole);
    return { user: cred.user, accessToken, profile };
  },

  // Sign out
  async logout() {
    cachedDriveAccessToken = null;
    savePersistedDriveToken(null);
    await signOut(auth);
  },
};
