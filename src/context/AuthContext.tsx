import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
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
import { checkServerDriveAuthStatus } from '../services/googleIdentityAuthService';
import { parseAppRouteFromLocation } from '../utils/appRouteUrl';

const PROACTIVE_REFRESH_BUFFER_MS = 4 * 60 * 1000; // Refresh 4 minutes before access token expires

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
  refreshDriveTokenSilently: () => Promise<string | null>;
  driveAccessToken: string | null;
  isGoogleDriveConnected: boolean;
  isPersistentRefreshEnabled: boolean;
  isServerRefreshConfigured: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [currentUser, setCurrentUser] = useState<AppAuthUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(
    () => parseAppRouteFromLocation().modalSlug === 'auth'
  );
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    authService.getDriveAccessToken()
  );
  const [isServerRefreshConfigured, setIsServerRefreshConfigured] =
    useState(false);
  const [isPersistentRefreshEnabled, setIsPersistentRefreshEnabled] =
    useState(false);
  const [cloudBackendKey, setCloudBackendKey] = useState<string>(() => {
    const cfg = loadCmsSupabaseDbConfig();
    return isCmsSupabaseConfigured(cfg)
      ? `supabase::${cfg.url}::${cfg.anonKey}`
      : 'firestore';
  });

  const isPersistentRefreshEnabledRef = useRef(false);
  const tokenExpiresAtRef = useRef<number>(
    loadPersistedDriveTokenPayload()?.expiresAt ?? 0
  );
  const expiryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearScheduledTimer = useCallback(() => {
    if (expiryTimeoutRef.current) {
      clearTimeout(expiryTimeoutRef.current);
      expiryTimeoutRef.current = null;
    }
  }, []);

  const refreshDriveTokenSilently = useCallback(async (): Promise<
    string | null
  > => {
    const refreshed = await authService.refreshDriveTokenViaServer();
    if (!refreshed) {
      isPersistentRefreshEnabledRef.current = false;
      setIsPersistentRefreshEnabled(false);
      return null;
    }

    tokenExpiresAtRef.current = refreshed.expiresAt;
    isPersistentRefreshEnabledRef.current = refreshed.persistentRefreshEnabled;
    setIsPersistentRefreshEnabled(refreshed.persistentRefreshEnabled);
    setDriveAccessToken(refreshed.accessToken);
    setCurrentUser((prev) => prev || refreshed.user);
    return refreshed.accessToken;
  }, []);

  const scheduleTokenLifecycle = useCallback(
    (expiresAt: number) => {
      clearScheduledTimer();
      tokenExpiresAtRef.current = expiresAt;
      const remainingMs = expiresAt - Date.now();

      if (remainingMs <= 0) {
        if (isPersistentRefreshEnabledRef.current) {
          void refreshDriveTokenSilently().then((newToken) => {
            if (newToken && tokenExpiresAtRef.current > Date.now()) {
              scheduleTokenLifecycle(tokenExpiresAtRef.current);
            } else if (!newToken) {
              authService.setDriveAccessToken(null, { syncToCloud: false });
              setDriveAccessToken(null);
            }
          });
        } else {
          authService.setDriveAccessToken(null, { syncToCloud: false });
          setDriveAccessToken(null);
        }
        return;
      }

      if (isPersistentRefreshEnabledRef.current) {
        const delayMs = Math.max(5_000, remainingMs - PROACTIVE_REFRESH_BUFFER_MS);
        expiryTimeoutRef.current = setTimeout(() => {
          void refreshDriveTokenSilently().then((newToken) => {
            if (newToken && tokenExpiresAtRef.current > Date.now()) {
              scheduleTokenLifecycle(tokenExpiresAtRef.current);
            } else if (!newToken && Date.now() >= expiresAt) {
              authService.setDriveAccessToken(null, { syncToCloud: false });
              setDriveAccessToken(null);
            }
          });
        }, delayMs);
        return;
      }

      expiryTimeoutRef.current = setTimeout(() => {
        authService.setDriveAccessToken(null, { syncToCloud: false });
        setDriveAccessToken(null);
      }, remainingMs);
    },
    [clearScheduledTimer, refreshDriveTokenSilently]
  );

  useEffect(() => {
    return subscribeCmsSupabaseDbConfig((cfg) => {
      const nextKey = isCmsSupabaseConfigured(cfg)
        ? `supabase::${cfg.url}::${cfg.anonKey}`
        : 'firestore';
      setCloudBackendKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, []);

  useEffect(() => {
    if (!isCmsSupabaseConfigured()) {
      void testFirestoreConnection();
    }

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
          email:
            savedRole === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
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

  // Probe server-side persistent Refresh Token capability on mount & refresh silently if needed
  useEffect(() => {
    let active = true;
    void checkServerDriveAuthStatus().then(async (status) => {
      if (!active) return;
      setIsServerRefreshConfigured(status.serverConfigured);
      const hasPersistent = status.serverConfigured && status.hasRefreshToken;
      isPersistentRefreshEnabledRef.current = hasPersistent;
      setIsPersistentRefreshEnabled(hasPersistent);

      if (!hasPersistent) return;

      const localPayload = loadPersistedDriveTokenPayload();
      const needsImmediateRefresh =
        !localPayload?.token ||
        localPayload.expiresAt - Date.now() <= PROACTIVE_REFRESH_BUFFER_MS;

      if (needsImmediateRefresh) {
        const freshToken = await refreshDriveTokenSilently();
        if (active && freshToken && tokenExpiresAtRef.current > Date.now()) {
          scheduleTokenLifecycle(tokenExpiresAtRef.current);
        }
      } else if (localPayload?.expiresAt) {
        scheduleTokenLifecycle(localPayload.expiresAt);
      }
    });

    return () => {
      active = false;
    };
  }, [cloudBackendKey, refreshDriveTokenSilently, scheduleTokenLifecycle]);

  // Auto-refresh silently when user wakes a sleeping tab and token expired in background
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (
        document.visibilityState !== 'visible' ||
        !isPersistentRefreshEnabledRef.current
      ) {
        return;
      }
      const remainingMs = tokenExpiresAtRef.current - Date.now();
      if (remainingMs <= PROACTIVE_REFRESH_BUFFER_MS) {
        void refreshDriveTokenSilently().then((newToken) => {
          if (newToken && tokenExpiresAtRef.current > Date.now()) {
            scheduleTokenLifecycle(tokenExpiresAtRef.current);
          }
        });
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshDriveTokenSilently, scheduleTokenLifecycle]);

  // Real-time Cloud Sync for Google Drive OAuth Token across tabs & devices
  useEffect(() => {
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
          scheduleTokenLifecycle(cloudAuth.expiresAt);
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
          scheduleTokenLifecycle(localPayload.expiresAt);
        } else if (isPersistentRefreshEnabledRef.current) {
          void refreshDriveTokenSilently().then((newToken) => {
            if (newToken && tokenExpiresAtRef.current > Date.now()) {
              scheduleTokenLifecycle(tokenExpiresAtRef.current);
            } else if (!newToken) {
              authService.setDriveAccessToken(null, { syncToCloud: false });
              setDriveAccessToken(null);
            }
          });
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
      clearScheduledTimer();
    };
  }, [
    cloudBackendKey,
    clearScheduledTimer,
    refreshDriveTokenSilently,
    scheduleTokenLifecycle,
  ]);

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
      const { user, accessToken, expiresAt, profile, persistentRefreshEnabled } =
        await authService.signInWithGoogle();
      setCurrentUser(user);
      setUserProfile(profile);
      setDriveAccessToken(accessToken);
      isPersistentRefreshEnabledRef.current = persistentRefreshEnabled;
      setIsPersistentRefreshEnabled(persistentRefreshEnabled);
      if (persistentRefreshEnabled) {
        setIsServerRefreshConfigured(true);
      }
      scheduleTokenLifecycle(expiresAt);
      return accessToken;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    clearScheduledTimer();
    isPersistentRefreshEnabledRef.current = false;
    setIsPersistentRefreshEnabled(false);
    tokenExpiresAtRef.current = 0;
    await authService.logout();
    setDriveAccessToken(null);
    const savedRole = authService.getPersistedRole();
    setUserProfile({
      id: `session-${savedRole.toLowerCase()}`,
      email:
        savedRole === 'ADMIN' ? 'admin@studio.local' : 'editor@studio.local',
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
        refreshDriveTokenSilently,
        driveAccessToken,
        isGoogleDriveConnected,
        isPersistentRefreshEnabled,
        isServerRefreshConfigured,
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
