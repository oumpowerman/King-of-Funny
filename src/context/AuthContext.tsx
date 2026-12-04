import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppAuthUser,
  authService,
  loadPersistedDriveTokenPayload,
  UserProfile,
  UserRole,
} from '../firebase/authService';
import { firestoreService } from '../firebase/firestoreService';
import { testFirestoreConnection } from '../firebase/config';
import {
  isCmsSupabaseConfigured,
  loadCmsSupabaseDbConfig,
  subscribeCmsSupabaseDbConfig,
} from '../firebase/cmsSupabaseConfig';

interface AuthContextType {
  currentUser: AppAuthUser | null;
  userProfile: UserProfile | null;
  role: UserRole;
  isAdmin: boolean;
  isEditor: boolean;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  quickLoginAsRole: (role: UserRole, customName?: string) => Promise<void>;
  signInWithGoogle: () => Promise<string>;
  driveAccessToken: string | null;
  isGoogleDriveConnected: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<AppAuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    authService.getDriveAccessToken()
  );
  const [cloudBackendKey, setCloudBackendKey] = useState<string>(() => {
    const cfg = loadCmsSupabaseDbConfig();
    return isCmsSupabaseConfigured(cfg)
      ? `supabase::${cfg.url}::${cfg.anonKey}`
      : 'firestore';
  });

  useEffect(() => {
    return subscribeCmsSupabaseDbConfig((cfg) => {
      const nextKey = isCmsSupabaseConfigured(cfg)
        ? `supabase::${cfg.url}::${cfg.anonKey}`
        : 'firestore';
      setCloudBackendKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, []);

  useEffect(() => {
    testFirestoreConnection();

    // Listen to direct Google Identity Services (GIS) auth session state
    const unsubscribe = authService.onAuthChange(async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const profile = await authService.getUserProfile(user);
          setUserProfile(profile);
        } catch (err) {
          console.warn('Failed to load user profile:', err);
        }
      } else {
        const savedRole = authService.getPersistedRole();
        setUserProfile({
          id: `session-${savedRole.toLowerCase()}`,
          email: savedRole === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
          displayName:
            savedRole === 'ADMIN'
              ? 'หัวหน้าโปรดิวเซอร์ (Admin)'
              : 'ผู้ตัดต่อคลิป (Team Editor)',
          role: savedRole,
        });
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Real-time Cloud Sync for Google Drive OAuth Token (50-minute valid window across tabs & devices)
  useEffect(() => {
    let expiryTimeout: ReturnType<typeof setTimeout> | null = null;

    const scheduleExpiry = (expiresAt: number) => {
      if (expiryTimeout) clearTimeout(expiryTimeout);
      const remainingMs = expiresAt - Date.now();
      if (remainingMs <= 0) {
        authService.setDriveAccessToken(null, { syncToCloud: false });
        setDriveAccessToken(null);
        return;
      }
      expiryTimeout = setTimeout(() => {
        authService.setDriveAccessToken(null, { syncToCloud: false });
        setDriveAccessToken(null);
      }, remainingMs);
    };

    const unsubDriveAuth = firestoreService.subscribeGoogleDriveAuth(
      (cloudAuth) => {
        const now = Date.now();
        const localPayload = loadPersistedDriveTokenPayload();

        if (cloudAuth && cloudAuth.token && cloudAuth.expiresAt > now) {
          authService.setDriveAccessToken(cloudAuth.token, {
            expiresAt: cloudAuth.expiresAt,
            connectedEmail: cloudAuth.connectedEmail,
            syncToCloud: false,
          });
          setDriveAccessToken(cloudAuth.token);
          scheduleExpiry(cloudAuth.expiresAt);
        } else if (
          localPayload &&
          localPayload.token &&
          localPayload.expiresAt > now
        ) {
          authService.setDriveAccessToken(localPayload.token, {
            expiresAt: localPayload.expiresAt,
            connectedEmail: localPayload.connectedEmail,
            syncToCloud: true,
          });
          setDriveAccessToken(localPayload.token);
          scheduleExpiry(localPayload.expiresAt);
        } else {
          authService.setDriveAccessToken(null, { syncToCloud: false });
          setDriveAccessToken(null);
        }
      },
      (err) => {
        console.warn('Google Drive auth Cloud subscription warning:', err);
      }
    );

    return () => {
      unsubDriveAuth();
      if (expiryTimeout) clearTimeout(expiryTimeout);
    };
  }, [cloudBackendKey]);

  const quickLoginAsRole = async (role: UserRole, customName?: string) => {
    setIsLoading(true);
    try {
      const profile = await authService.quickLoginAs(role, customName);
      setUserProfile(profile);
    } finally {
      setIsLoading(false);
    }
  };

  const signInWithGoogle = async (): Promise<string> => {
    setIsLoading(true);
    try {
      const { user, accessToken, profile } =
        await authService.signInWithGoogle();
      setCurrentUser(user);
      setUserProfile(profile);
      setDriveAccessToken(accessToken);
      return accessToken;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    await authService.logout();
    setDriveAccessToken(null);
    const savedRole = authService.getPersistedRole();
    setUserProfile({
      id: `session-${savedRole.toLowerCase()}`,
      email: savedRole === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
      displayName:
        savedRole === 'ADMIN'
          ? 'หัวหน้าโปรดิวเซอร์ (Admin)'
          : 'ผู้ตัดต่อ (Editor)',
      role: savedRole,
    });
  };

  const currentRole: UserRole = userProfile?.role || 'EDITOR';
  const isAdmin = currentRole === 'ADMIN' || currentRole === 'PRODUCER';
  const isEditor = currentRole === 'EDITOR' || isAdmin;
  const isGoogleDriveConnected = Boolean(driveAccessToken);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        role: currentRole,
        isAdmin,
        isEditor,
        isLoading,
        isAuthModalOpen,
        setIsAuthModalOpen,
        quickLoginAsRole,
        signInWithGoogle,
        driveAccessToken,
        isGoogleDriveConnected,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
