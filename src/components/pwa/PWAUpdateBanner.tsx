import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';
import { useCMS } from '../../context/CMSContext';
import {
  APP_BUILD_LABEL,
  APP_VERSION,
  compareAppVersions,
  hardReloadAndPurgeBrowserCaches,
  isPreviewOrDevRuntime,
  markServiceWorkerUpdateAvailable,
  probeServerDeployVersion,
} from '../../constants/appVersion';

const PERIODIC_SW_CHECK_MS = 3 * 60 * 1000; // Check Service Worker & /version.json every 3 minutes

/**
 * Unified Orange Version Update Banner:
 * Detects newly deployed builds via both:
 *  1) Live Server /version.json & PWA Service Worker updates, and
 *  2) Cloud Firestore Sync Pulse (minRequiredAppVersion / latestDeployLabel).
 *
 * Per user preference, never forces an unexpected mid-work auto-reload; instead
 * displays a clear orange warning banner with a 1-click "อัปเดตเป็นเวอร์ชันล่าสุด" button.
 */
export const PWAUpdateBanner: React.FC = () => {
  const { syncHealth, setIsSyncCenterModalOpen } = useCMS();
  const {
    appVersionLabel,
    cloudRequiredVersion,
    cloudRequiredVersionLabel,
    isOutdatedVersion,
  } = syncHealth;

  const [swReady, setSwReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [dismissedForVersion, setDismissedForVersion] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    // In Vite Dev / AI Studio Preview, never register a Service Worker so cached bundles cannot cause blank screens.
    // Proactively unregister any leftover preview SW & Workbox CacheStorage without touching production deploys.
    if (isPreviewOrDevRuntime()) {
      void (async () => {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(
            registrations.map((reg) => reg.unregister().catch(() => false))
          );
        } catch {
          // Ignore SW cleanup errors in restricted iframes
        }
        try {
          if ('caches' in window) {
            const keys = await window.caches.keys();
            await Promise.all(
              keys
                .filter((k) => /workbox|vite-pwa|precache/i.test(k))
                .map((k) => window.caches.delete(k).catch(() => false))
            );
          }
        } catch {
          // Ignore CacheStorage cleanup errors
        }
      })();
      return;
    }

    const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);
    let registrationRef: ServiceWorkerRegistration | undefined;
    let intervalId: number | null = null;

    const triggerUpdateCheck = () => {
      if (!navigator.onLine) return;
      void probeServerDeployVersion();
      if (registrationRef) {
        registrationRef.update().catch(() => {
          // Ignore transient offline SW check errors
        });
      }
    };

    const verifyAndFlagSwUpdate = async () => {
      const serverMeta = await probeServerDeployVersion();
      if (serverMeta && compareAppVersions(APP_VERSION, serverMeta.version) >= 0) {
        // Already running the latest version deployed on this host — do not show a stuck banner
        return;
      }
      markServiceWorkerUpdateAvailable();
      setSwReady(true);
    };

    const handleControllerChange = () => {
      if (!hadControllerOnLoad) return;
      void verifyAndFlagSwUpdate();
    };

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      handleControllerChange
    );

    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        registrationRef = registration;
        if (registration) {
          triggerUpdateCheck();
          intervalId = window.setInterval(
            triggerUpdateCheck,
            PERIODIC_SW_CHECK_MS
          );
        }
      },
      onNeedRefresh() {
        void verifyAndFlagSwUpdate();
      },
      onRegisterError(err) {
        console.warn('[PWA] Service Worker registration note:', err);
      },
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerUpdateCheck();
      }
    };

    const handleOnline = () => {
      triggerUpdateCheck();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange
      );
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      if (intervalId !== null) window.clearInterval(intervalId);
    };
  }, []);

  const hasNewVersion = isOutdatedVersion;
  const targetVersionKey = cloudRequiredVersion || (swReady ? 'sw_update' : null);

  if (!hasNewVersion || (targetVersionKey && dismissedForVersion === targetVersionKey)) {
    return null;
  }

  const latestLabel = cloudRequiredVersionLabel || 'เวอร์ชัน Deploy ล่าสุด';
  const currentLabel = appVersionLabel || APP_BUILD_LABEL;

  const handleManualUpdate = async () => {
    setIsUpdating(true);
    await hardReloadAndPurgeBrowserCaches(cloudRequiredVersion || APP_VERSION);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-amber-50 border-b border-amber-300 text-amber-950 text-xs px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-40"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="font-medium leading-snug">
          <strong className="font-bold text-amber-900">
            มีเวอร์ชันระบบใหม่พร้อมใช้งาน:
          </strong>{' '}
          ล่าสุดคือ{' '}
          <span className="font-mono tabular-nums font-bold text-amber-900">
            {latestLabel}
          </span>{' '}
          <span className="text-amber-800/90">
            (เบราว์เซอร์นี้กำลังเปิด{' '}
            <span className="font-mono tabular-nums font-semibold">
              {currentLabel}
            </span>
            )
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          onClick={handleManualUpdate}
          disabled={isUpdating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw
            className={`w-3.5 h-3.5 shrink-0 ${isUpdating ? 'animate-spin' : ''}`}
          />
          <span>
            {isUpdating ? 'กำลังล้างแคชและอัปเดต...' : 'อัปเดตเป็นเวอร์ชันล่าสุด'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsSyncCenterModalOpen(true)}
          className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-100/70 text-amber-900 border border-amber-300 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap hidden sm:inline-flex"
        >
          ศูนย์ซิงก์
        </button>

        <button
          type="button"
          onClick={() => setDismissedForVersion(targetVersionKey || 'dismissed')}
          aria-label="ซ่อนป้ายเตือนเวอร์ชันใหม่ชั่วคราว"
          title="ซ่อนชั่วคราว (ยังกดอัปเดตจากปุ่มซิงก์ด้านบนหรือเมนูซ้ายได้ทุกเมื่อ)"
          className="p-1.5 rounded-lg hover:bg-amber-200/60 text-amber-800 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
