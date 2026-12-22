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
import {
  getCmsSupabaseClient,
  isCmsSupabaseConfigured,
  loadCmsSupabaseDbConfig,
  subscribeCmsSupabaseDbConfig,
} from '../firebase/cmsSupabaseConfig';
import { checkServerDriveAuthStatus } from '../services/googleIdentityAuthService';
import {
  fetchApprovedMemberProfile,
  requestStudioPasswordReset,
  signInStudioAccount,
  signOutStudioAccount,
  StudioAuthStatus,
  StudioMemberProfile,
  updateStudioOwnAvatar,
  updateStudioOwnPassword,
} from '../services/studioAuthService';
import { parseAppRouteFromLocation } from '../utils/appRouteUrl';

const PROACTIVE_REFRESH_BUFFER_MS = 4 * 60 * 1000;

interface AuthContextType {
  // Real Studio Auth & Database-Enforced RBAC
  authStatus: StudioAuthStatus;
  authErrorMessage: string | null;
  isPasswordRecoveryMode: boolean;
  studioMember: StudioMemberProfile | null;
  isAuthenticated: boolean;
  currentUser: AppAuthUser | null;
  userProfile: UserProfile | null;
  role: UserRole;
  isAdmin: boolean;
  isEditor: boolean;
  isLoading: boolean;
  isLoggingOut: boolean;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  loginWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  changeOwnPassword: (
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  updateOwnAvatar: (
    avatarUrl: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  clearPasswordRecoveryMode: () => void;
  recheckStudioSession: () => Promise<void>;
  logout: () => Promise<void>;

  // Shared Studio Google Drive OAuth (decoupled from personal login)
  signInWithGoogle: () => Promise<string>;
  disconnectGoogleDrive: () => Promise<void>;
  refreshDriveTokenSilently: () => Promise<string | null>;
  driveAccessToken: string | null;
  connectedDriveEmail: string | null;
  isGoogleDriveConnected: boolean;
  isPersistentRefreshEnabled: boolean;
  isServerRefreshConfigured: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapMemberToAppUser(member: StudioMemberProfile): AppAuthUser {
  return {
    uid: member.userId,
    email: member.email,
    displayName: member.displayName,
    photoURL: member.avatarUrl || null,
    isAnonymous: false,
  };
}

function mapMemberToUserProfile(member: StudioMemberProfile): UserProfile {
  return {
    id: member.userId,
    email: member.email,
    displayName: member.displayName,
    role: member.role,
    createdAt: member.createdAt,
    lastLoginAt: member.updatedAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [authStatus, setAuthStatus] = useState<StudioAuthStatus>(() =>
    isCmsSupabaseConfigured() ? 'LOADING' : 'UNCONFIGURED'
  );
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState(false);
  const [studioMember, setStudioMember] = useState<StudioMemberProfile | null>(
    null
  );
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(
    () => parseAppRouteFromLocation().modalSlug === 'auth'
  );

  // Shared Studio Google Drive OAuth state
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(() =>
    authService.getDriveAccessToken()
  );
  const [connectedDriveEmail, setConnectedDriveEmail] = useState<string | null>(
    () => loadPersistedDriveTokenPayload()?.connectedEmail ?? null
  );
  const [isServerRefreshConfigured, setIsServerRefreshConfigured] =
    useState(false);
  const [isPersistentRefreshEnabled, setIsPersistentRefreshEnabled] =
    useState(false);

  const [cloudBackendKey, setCloudBackendKey] = useState<string>(() => {
    const cfg = loadCmsSupabaseDbConfig();
    return isCmsSupabaseConfigured(cfg)
      ? `supabase::${cfg.url}::${cfg.anonKey}`
      : 'unconfigured';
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

  const verifyCurrentSupabaseSession = useCallback(async () => {
    if (!isCmsSupabaseConfigured()) {
      setStudioMember(null);
      setAuthStatus('UNCONFIGURED');
      setAuthErrorMessage(null);
      return;
    }

    const client = getCmsSupabaseClient();
    if (!client) {
      setStudioMember(null);
      setAuthStatus('UNCONFIGURED');
      setAuthErrorMessage(null);
      return;
    }

    try {
      const { data, error } = await client.auth.getSession();
      if (error || !data.session?.user) {
        setStudioMember(null);
        setAuthStatus('UNAUTHENTICATED');
        return;
      }

      const check = await fetchApprovedMemberProfile(data.session.user.id);
      if (check.status === 'APPROVED') {
        setStudioMember(check.member);
        setAuthErrorMessage(null);
        setAuthStatus('AUTHENTICATED');
        return;
      }

      // Sign out immediately if user is not allowlisted or suspended
      await client.auth.signOut().catch(() => {});
      setStudioMember(null);

      if (check.status === 'TABLE_MISSING') {
        setAuthErrorMessage(check.message);
        setAuthStatus('TABLE_MISSING');
      } else if (check.status === 'SUSPENDED' || check.status === 'NOT_ALLOWLISTED') {
        setAuthErrorMessage(check.message);
        setAuthStatus('DENIED');
      } else {
        setAuthErrorMessage(check.message);
        setAuthStatus('UNAUTHENTICATED');
      }
    } catch {
      setStudioMember(null);
      setAuthStatus('UNAUTHENTICATED');
    }
  }, []);

  // Track Supabase CMS config changes (Dev setup or Vercel ENV)
  useEffect(() => {
    return subscribeCmsSupabaseDbConfig((cfg) => {
      const nextKey = isCmsSupabaseConfigured(cfg)
        ? `supabase::${cfg.url}::${cfg.anonKey}`
        : 'unconfigured';
      setCloudBackendKey((prev) => (prev === nextKey ? prev : nextKey));
    });
  }, []);

  // Subscribe to Supabase Auth session & Allowlist verification
  useEffect(() => {
    if (!isCmsSupabaseConfigured()) {
      setStudioMember(null);
      setAuthStatus('UNCONFIGURED');
      return;
    }

    const client = getCmsSupabaseClient();
    if (!client) {
      setStudioMember(null);
      setAuthStatus('UNCONFIGURED');
      return;
    }

    setAuthStatus('LOADING');
    void verifyCurrentSupabaseSession();

    const { data: subscription } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecoveryMode(true);
      }
      if (event === 'SIGNED_OUT') {
        setStudioMember(null);
        setAuthStatus('UNAUTHENTICATED');
        return;
      }
      if (
        event === 'SIGNED_IN' ||
        event === 'TOKEN_REFRESHED' ||
        event === 'USER_UPDATED' ||
        event === 'INITIAL_SESSION'
      ) {
        void verifyCurrentSupabaseSession();
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [cloudBackendKey, verifyCurrentSupabaseSession]);

  const isAuthenticated = authStatus === 'AUTHENTICATED' && studioMember !== null;

  const refreshDriveTokenSilently = useCallback(async (): Promise<
    string | null
  > => {
    if (!isAuthenticated) return null;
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
    setConnectedDriveEmail(refreshed.connectedEmail);
    return refreshed.accessToken;
  }, [isAuthenticated]);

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

  // Probe server-side persistent Refresh Token ONLY after studio authentication succeeds
  useEffect(() => {
    if (!isAuthenticated) {
      clearScheduledTimer();
      return;
    }

    let active = true;
    void checkServerDriveAuthStatus().then(async (status) => {
      if (!active) return;
      setIsServerRefreshConfigured(status.serverConfigured);
      if (status.connectedEmail) {
        setConnectedDriveEmail(status.connectedEmail);
      }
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
  }, [
    isAuthenticated,
    cloudBackendKey,
    clearScheduledTimer,
    refreshDriveTokenSilently,
    scheduleTokenLifecycle,
  ]);

  // Auto-refresh shared Drive token silently when waking a sleeping tab
  useEffect(() => {
    if (typeof document === 'undefined' || !isAuthenticated) return;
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
  }, [isAuthenticated, refreshDriveTokenSilently, scheduleTokenLifecycle]);

  // Real-time Cloud Sync for Shared Studio Google Drive OAuth Token (ONLY when authenticated)
  useEffect(() => {
    if (!isAuthenticated) return;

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
          if (cloudAuth.connectedEmail) {
            setConnectedDriveEmail(cloudAuth.connectedEmail);
          }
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
          if (localPayload.connectedEmail) {
            setConnectedDriveEmail(localPayload.connectedEmail);
          }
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
    isAuthenticated,
    cloudBackendKey,
    clearScheduledTimer,
    refreshDriveTokenSilently,
    scheduleTokenLifecycle,
  ]);

  const currentRole: UserRole = studioMember?.role ?? 'EDITOR';
  const isAdmin = isAuthenticated && studioMember?.role === 'ADMIN';
  const isEditor = isAuthenticated;

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    setIsActionLoading(true);
    setAuthErrorMessage(null);
    try {
      const res = await signInStudioAccount(email, password);
      if (res.ok) {
        setStudioMember(res.member);
        setAuthStatus('AUTHENTICATED');
        return { ok: true };
      }
      setAuthErrorMessage(res.error);
      if (res.code === 'TABLE_MISSING') {
        setAuthStatus('TABLE_MISSING');
      } else if (res.code === 'DENIED') {
        setAuthStatus('DENIED');
      } else {
        setAuthStatus('UNAUTHENTICATED');
      }
      return { ok: false, error: res.error };
    } finally {
      setIsActionLoading(false);
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    return requestStudioPasswordReset(email);
  }, []);

  const changeOwnPassword = useCallback(async (newPassword: string) => {
    const res = await updateStudioOwnPassword(newPassword);
    if (res.ok) {
      setIsPasswordRecoveryMode(false);
    }
    return res;
  }, []);

  const clearPasswordRecoveryMode = useCallback(() => {
    setIsPasswordRecoveryMode(false);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<string> => {
    if (!isAuthenticated) {
      throw new Error('กรุณาเข้าสู่ระบบสตูดิโอก่อนเชื่อมต่อ Google Drive');
    }

    // If persistent refresh is enabled on server, allow any approved member to silently renew first
    if (!isAdmin) {
      if (isPersistentRefreshEnabledRef.current) {
        const refreshed = await refreshDriveTokenSilently();
        if (refreshed) return refreshed;
      }
      throw new Error(
        'การเชื่อมต่อบัญชี Google Drive กลางของสตูดิโอสงวนสิทธิ์เฉพาะ Admin กรุณาแจ้ง Admin เพื่อเชื่อมต่อสิทธิ์ Drive'
      );
    }

    setIsActionLoading(true);
    try {
      const {
        accessToken,
        expiresAt,
        connectedEmail,
        persistentRefreshEnabled,
      } = await authService.connectStudioGoogleDrive();
      setDriveAccessToken(accessToken);
      setConnectedDriveEmail(connectedEmail);
      isPersistentRefreshEnabledRef.current = persistentRefreshEnabled;
      setIsPersistentRefreshEnabled(persistentRefreshEnabled);
      if (persistentRefreshEnabled) {
        setIsServerRefreshConfigured(true);
      }
      scheduleTokenLifecycle(expiresAt);
      return accessToken;
    } finally {
      setIsActionLoading(false);
    }
  }, [isAuthenticated, isAdmin, refreshDriveTokenSilently, scheduleTokenLifecycle]);

  const disconnectGoogleDrive = useCallback(async (): Promise<void> => {
    if (!isAdmin) {
      throw new Error('เฉพาะ Admin เท่านั้นที่สามารถถอดการเชื่อมต่อ Google Drive กลางได้');
    }
    setIsActionLoading(true);
    try {
      clearScheduledTimer();
      isPersistentRefreshEnabledRef.current = false;
      setIsPersistentRefreshEnabled(false);
      tokenExpiresAtRef.current = 0;
      await authService.disconnectStudioGoogleDrive();
      setDriveAccessToken(null);
      setConnectedDriveEmail(null);
    } finally {
      setIsActionLoading(false);
    }
  }, [isAdmin, clearScheduledTimer]);

  const logout = useCallback(async () => {
    setIsActionLoading(true);
    setIsLoggingOut(true);
    try {
      clearScheduledTimer();
      isPersistentRefreshEnabledRef.current = false;
      setIsPersistentRefreshEnabled(false);
      tokenExpiresAtRef.current = 0;
      authService.clearLocalDriveTokenOnly();
      setDriveAccessToken(null);
      setConnectedDriveEmail(null);
      setIsAuthModalOpen(false);
      await signOutStudioAccount();
      setStudioMember(null);
      setAuthErrorMessage(null);
      setIsPasswordRecoveryMode(false);
      setAuthStatus(
        isCmsSupabaseConfigured() ? 'UNAUTHENTICATED' : 'UNCONFIGURED'
      );
    } finally {
      setIsActionLoading(false);
      setIsLoggingOut(false);
    }
  }, [clearScheduledTimer]);

  const updateOwnAvatar = useCallback(
    async (avatarUrl: string | null): Promise<{ ok: boolean; error?: string }> => {
      const res = await updateStudioOwnAvatar(avatarUrl);
      if (res.ok) {
        setStudioMember((prev) =>
          prev ? { ...prev, avatarUrl: res.avatarUrl ?? null } : prev
        );
      }
      return { ok: res.ok, error: res.error };
    },
    []
  );

  const currentUser = studioMember ? mapMemberToAppUser(studioMember) : null;
  const userProfile = studioMember ? mapMemberToUserProfile(studioMember) : null;
  const isLoading = authStatus === 'LOADING' || isActionLoading;
  const isGoogleDriveConnected = Boolean(driveAccessToken);

  return (
    <AuthContext.Provider
      value={{
        authStatus,
        authErrorMessage,
        isPasswordRecoveryMode,
        studioMember,
        isAuthenticated,
        currentUser,
        userProfile,
        role: currentRole,
        isAdmin,
        isEditor,
        isLoading,
        isLoggingOut,
        isAuthModalOpen,
        setIsAuthModalOpen,
        loginWithEmail,
        sendPasswordReset,
        changeOwnPassword,
        updateOwnAvatar,
        clearPasswordRecoveryMode,
        recheckStudioSession: verifyCurrentSupabaseSession,
        logout,
        signInWithGoogle,
        disconnectGoogleDrive,
        refreshDriveTokenSilently,
        driveAccessToken,
        connectedDriveEmail,
        isGoogleDriveConnected,
        isPersistentRefreshEnabled,
        isServerRefreshConfigured,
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
