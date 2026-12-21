import React, { useEffect, useState } from 'react';
import { AlertTriangle, RotateCcw, Sparkles, X } from 'lucide-react';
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
 * Unified Pastel Version Update Banner:
 * Detects newly deployed builds via both:
 *  1) Live Server /version.json & PWA Service Worker updates, and
 *  2) Outbox-First safe update flow before purging browser caches.
 *
 * Shows the new release headline directly in the banner whenever the server
 * carries a newer releaseId, while minor hotfixes stay compact.
 */
export const PWAUpdateBanner: React.FC = () => {
  const { syncHealth, setIsSyncCenterModalOpen, flushOutboxNow } = useCMS();
  const {
    appVersionLabel,
    cloudRequiredVersion,
    cloudRequiredVersionLabel,
    cloudReleaseHeadline,
    hasNewReleaseAnnouncement,
    isOutdatedVersion,
    isOnline,
    outbox,
  } = syncHealth;

  const [swReady, setSwReady] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateHoldMessage, setUpdateHoldMessage] = useState<string | null>(null);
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
    setUpdateHoldMessage(null);
    setIsUpdating(true);

    // Outbox-First Guard: flush pending unsynced records before purging caches and reloading
    if (outbox.count > 0) {
      if (!isOnline) {
        setIsUpdating(false);
        setUpdateHoldMessage(
          `ยังมีงานค้างส่ง ${outbox.count.toLocaleString('th-TH')} รายการขณะออฟไลน์ — เปิดศูนย์ซิงก์เพื่อสำรองก่อนอัปเดต`
        );
        setIsSyncCenterModalOpen(true);
        return;
      }

      const flushRes = await flushOutboxNow();
      if (flushRes.remainingCount > 0) {
        setIsUpdating(false);
        setUpdateHoldMessage(
          `ยังส่งคิวไม่ครบ (${flushRes.remainingCount.toLocaleString('th-TH')} รายการ) — เปิดศูนย์ซิงก์เพื่อตรวจสอบหรือสำรองก่อนอัปเดต`
        );
        setIsSyncCenterModalOpen(true);
        return;
      }
    }

    await hardReloadAndPurgeBrowserCaches(cloudRequiredVersion || APP_VERSION);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-gradient-to-r from-sky-50/95 via-indigo-50/90 to-pink-50/90 border-b border-indigo-200/80 text-indigo-950 text-xs px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 shrink-0 z-40"
    >
      <div className="flex items-center gap-2 min-w-0">
        {hasNewReleaseAnnouncement ? (
          <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-indigo-600 shrink-0" />
        )}
        <div className="min-w-0 leading-snug">
          <span className="font-medium">
            <strong className="font-bold text-indigo-950">
              มีเวอร์ชันระบบใหม่พร้อมใช้งาน:
            </strong>{' '}
            ล่าสุดคือ{' '}
            <span className="font-mono tabular-nums font-bold text-indigo-900">
              {latestLabel}
            </span>{' '}
            <span className="text-slate-600">
              (เบราว์เซอร์นี้กำลังเปิด{' '}
              <span className="font-mono tabular-nums font-semibold">
                {currentLabel}
              </span>
              )
            </span>
          </span>
          {hasNewReleaseAnnouncement && cloudReleaseHeadline && (
            <div className="text-[11px] font-semibold text-indigo-700 truncate mt-0.5">
              ไฮไลต์รอบนี้: {cloudReleaseHeadline}
            </div>
          )}
          {updateHoldMessage && (
            <div className="text-[11px] font-semibold text-rose-700 mt-0.5">
              {updateHoldMessage}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <button
          type="button"
          onClick={() => void handleManualUpdate()}
          disabled={isUpdating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
        >
          <RotateCcw
            className={`w-3.5 h-3.5 shrink-0 ${isUpdating ? 'animate-spin' : ''}`}
          />
          <span>
            {isUpdating
              ? outbox.count > 0
                ? 'กำลังส่งคิวก่อนอัปเดต...'
                : 'กำลังอัปเดตเวอร์ชัน...'
              : 'อัปเดตเป็นเวอร์ชันล่าสุด'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsSyncCenterModalOpen(true)}
          className="px-2.5 py-1.5 rounded-xl bg-white/90 hover:bg-indigo-50 text-indigo-800 border border-indigo-200/80 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap hidden sm:inline-flex"
        >
          ศูนย์ซิงก์
        </button>

        <button
          type="button"
          onClick={() => setDismissedForVersion(targetVersionKey || 'dismissed')}
          aria-label="ซ่อนป้ายเตือนเวอร์ชันใหม่ชั่วคราว"
          title="ซ่อนชั่วคราว (ยังกดอัปเดตจากศูนย์ซิงก์ได้ทุกเมื่อ)"
          className="p-1.5 rounded-lg hover:bg-indigo-100/70 text-indigo-700 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
