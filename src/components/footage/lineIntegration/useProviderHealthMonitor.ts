import { useCallback, useEffect, useState } from 'react';
import {
  SocialDriveServerProxyStatus,
  checkSocialDriveServerProxyStatus,
  runZeroQuotaProviderHealthProbe,
} from '../../../services/socialDriveAutoUploadService';
import {
  ProviderCloudSyncMeta,
  SocialProviderHealthSnapshot,
  getProviderCloudSyncMeta,
  hydrateSocialProviderHealthFromCloud,
  loadSocialProviderHealth,
  resetSocialProviderHealth,
  subscribeProviderCloudSyncMeta,
  subscribeSocialProviderHealth,
} from '../../../services/socialProviderHealthService';

export interface ProviderHealthMonitorController {
  serverStatus: SocialDriveServerProxyStatus;
  healthSnapshot: SocialProviderHealthSnapshot;
  cloudSyncMeta: ProviderCloudSyncMeta;
  isCheckingServer: boolean;
  isProbingHealth: boolean;
  refreshServerStatus: () => Promise<void>;
  runZeroQuotaProbe: (cobaltApiUrl: string) => Promise<void>;
  syncFromSupabase: () => Promise<void>;
  resetHealthStats: () => void;
}

export function useProviderHealthMonitor(
  isOpen: boolean
): ProviderHealthMonitorController {
  const [isCheckingServer, setIsCheckingServer] = useState(false);
  const [isProbingHealth, setIsProbingHealth] = useState(false);
  const [healthSnapshot, setHealthSnapshot] =
    useState<SocialProviderHealthSnapshot>(() => loadSocialProviderHealth());
  const [cloudSyncMeta, setCloudSyncMeta] = useState<ProviderCloudSyncMeta>(() =>
    getProviderCloudSyncMeta()
  );
  const [serverStatus, setServerStatus] =
    useState<SocialDriveServerProxyStatus>({
      checked: false,
      proxyReady: false,
      rapidApiConfigured: false,
      cobaltConfigured: false,
    });

  const refreshServerStatus = useCallback(async () => {
    setIsCheckingServer(true);
    try {
      const st = await checkSocialDriveServerProxyStatus();
      setServerStatus(st);
    } finally {
      setIsCheckingServer(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setHealthSnapshot(loadSocialProviderHealth());
    setCloudSyncMeta(getProviderCloudSyncMeta());
    const unsubHealth = subscribeSocialProviderHealth(setHealthSnapshot);
    const unsubMeta = subscribeProviderCloudSyncMeta(setCloudSyncMeta);
    void hydrateSocialProviderHealthFromCloud();
    void refreshServerStatus();
    return () => {
      unsubHealth();
      unsubMeta();
    };
  }, [isOpen, refreshServerStatus]);

  const runZeroQuotaProbe = useCallback(async (cobaltApiUrl: string) => {
    setIsProbingHealth(true);
    try {
      const result = await runZeroQuotaProviderHealthProbe(cobaltApiUrl);
      setServerStatus(result.serverStatus);
      setHealthSnapshot(loadSocialProviderHealth());
    } finally {
      setIsProbingHealth(false);
    }
  }, []);

  const syncFromSupabase = useCallback(async () => {
    await hydrateSocialProviderHealthFromCloud();
  }, []);

  const resetHealthStats = useCallback(() => {
    setHealthSnapshot(resetSocialProviderHealth());
  }, []);

  return {
    serverStatus,
    healthSnapshot,
    cloudSyncMeta,
    isCheckingServer,
    isProbingHealth,
    refreshServerStatus,
    runZeroQuotaProbe,
    syncFromSupabase,
    resetHealthStats,
  };
}
