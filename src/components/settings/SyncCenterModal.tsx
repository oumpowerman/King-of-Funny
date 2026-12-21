import React, { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  Activity,
  Cloud,
  CloudOff,
  History,
  Palette,
  ShieldAlert,
  SlidersHorizontal,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { useAuth } from '../../context/AuthContext';
import {
  APP_BUILD_LABEL,
  APP_VERSION,
  hardReloadAndPurgeBrowserCaches,
} from '../../constants/appVersion';
import { downloadOutboxBackupJson } from '../../utils/outboxOverlayUtils';
import { BaseModal } from '../ui/BaseModal';
import { SyncOverviewTab } from './SyncOverviewTab';
import { CloudRecoveryPanel } from './CloudRecoveryPanel';
import { SyncHistoryCard } from './SyncHistoryCard';
import { SyncAdvancedTab } from './SyncAdvancedTab';
import { ChannelBrandSettingsTab } from './ChannelBrandSettingsTab';

type SyncCenterTab = 'overview' | 'recovery' | 'brand' | 'advanced';

function formatDateTimeThai(iso: string | null): string {
  if (!iso) return 'ยังไม่มีประวัติ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'ยังไม่มีประวัติ';
  return d.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const SyncCenterModal: React.FC = () => {
  const {
    isSyncCenterModalOpen,
    setIsSyncCenterModalOpen,
    setIsClearClipsModalOpen,
    syncHealth,
    manualDeltaRefresh,
    manualFullPullFromCloud,
    broadcastForceSyncAll,
    flushOutboxNow,
    refreshAuthAndFlushOutboxNow,
    clearOutboxNow,
    seedToCloud,
    isSeedingToCloud,
  } = useCMS();
  const { isAdmin, setIsAuthModalOpen } = useAuth();

  const [activeTab, setActiveTab] = useState<SyncCenterTab>('overview');
  const [isBroadcastingForceSync, setIsBroadcastingForceSync] = useState(false);
  const [isHardReloading, setIsHardReloading] = useState(false);
  const [outboxNotice, setOutboxNotice] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isSyncCenterModalOpen) {
      setActiveTab('overview');
      setOutboxNotice(null);
    }
  }, [isSyncCenterModalOpen]);

  useEffect(() => {
    if (!isAdmin && (activeTab === 'brand' || activeTab === 'advanced')) {
      setActiveTab('overview');
    }
  }, [isAdmin, activeTab]);

  const {
    status,
    isOnline,
    isQuotaExhausted,
    isManualSyncing,
    lastSyncedAt,
    appVersionLabel,
    cloudRequiredVersion,
    cloudRequiredVersionLabel,
    isOutdatedVersion,
    outbox,
    drift,
  } = syncHealth;

  const currentDisplayVersion = appVersionLabel || APP_BUILD_LABEL;
  const latestDisplayVersion =
    cloudRequiredVersionLabel || currentDisplayVersion;

  const isBusy =
    isManualSyncing ||
    outbox.isFlushing ||
    isSeedingToCloud ||
    isBroadcastingForceSync ||
    isHardReloading;

  const handleSmartDelta = async () => {
    setOutboxNotice(null);
    await manualDeltaRefresh();
  };

  const handleFullPull = async () => {
    setOutboxNotice(null);
    await manualFullPullFromCloud();
  };

  const handleBroadcastForceSyncAll = async () => {
    setOutboxNotice(null);
    setIsBroadcastingForceSync(true);
    try {
      await broadcastForceSyncAll();
    } finally {
      setIsBroadcastingForceSync(false);
    }
  };

  const handleHardReloadBrowser = async () => {
    setOutboxNotice(null);
    setIsHardReloading(true);

    // Outbox-First Guard: flush pending unsynced records before purging caches and reloading
    if (outbox.count > 0) {
      if (!isOnline) {
        setIsHardReloading(false);
        setOutboxNotice({
          ok: false,
          text: `ยังมีคิวรอส่ง ${outbox.count.toLocaleString('th-TH')} รายการขณะออฟไลน์ — แนะนำให้กดสำรองเป็น JSON ก่อนรีโหลด`,
        });
        return;
      }

      const flushRes = outbox.authBlocked
        ? await refreshAuthAndFlushOutboxNow()
        : await flushOutboxNow();

      if (flushRes.remainingCount > 0) {
        setIsHardReloading(false);
        setOutboxNotice({
          ok: false,
          text:
            flushRes.error ||
            `ยังมีคิวส่งไม่ครบ ${flushRes.remainingCount.toLocaleString('th-TH')} รายการ — พักการล้างแคชไว้ให้ก่อนเพื่อความปลอดภัย`,
        });
        return;
      }
    }

    await hardReloadAndPurgeBrowserCaches(cloudRequiredVersion || APP_VERSION);
  };

  const handleFlushOutbox = async () => {
    setOutboxNotice(null);
    const res = await flushOutboxNow();
    if (res.error) {
      setOutboxNotice({ ok: false, text: res.error });
    } else if (res.flushedCount > 0) {
      setOutboxNotice({
        ok: true,
        text: `ส่งคิวขึ้น Cloud สำเร็จ ${res.flushedCount.toLocaleString('th-TH')} รายการ`,
      });
      void manualDeltaRefresh();
    } else {
      setOutboxNotice({ ok: true, text: 'ไม่มีรายการค้างส่งแล้ว' });
    }
  };

  const handleRefreshAuthAndFlush = async () => {
    setOutboxNotice(null);
    const res = await refreshAuthAndFlushOutboxNow();
    if (res.error) {
      setOutboxNotice({ ok: false, text: res.error });
    } else if (res.flushedCount > 0) {
      setOutboxNotice({
        ok: true,
        text: `รีเฟรชสิทธิ์และส่งคิวขึ้น Cloud สำเร็จ ${res.flushedCount.toLocaleString('th-TH')} รายการ`,
      });
      void manualDeltaRefresh();
    } else {
      setOutboxNotice({ ok: true, text: 'สิทธิ์การเชื่อมต่อพร้อมใช้งานแล้ว ไม่มีรายการค้างส่ง' });
    }
  };

  const handleExportOutboxJson = () => {
    const exported = downloadOutboxBackupJson(outbox.items);
    if (exported > 0) {
      setOutboxNotice({
        ok: true,
        text: `ดาวน์โหลดไฟล์สำรองคิวค้างส่งเรียบร้อยแล้ว (${exported.toLocaleString('th-TH')} รายการ)`,
      });
    }
  };

  const handleOpenAccountModal = () => {
    setIsSyncCenterModalOpen(false);
    setIsAuthModalOpen(true);
  };

  const handleClearOutbox = async () => {
    await clearOutboxNow();
    setOutboxNotice({
      ok: true,
      text: 'ล้างคิวในเครื่องเรียบร้อยแล้ว',
    });
  };

  const handleConfirmPushSeed = async () => {
    await seedToCloud();
  };

  const statusText =
    status === 'syncing'
      ? 'กำลังซิงก์'
      : !isOnline
      ? 'ออฟไลน์'
      : isQuotaExhausted
      ? 'โควตาอ่านชั่วคราวเต็ม'
      : outbox.authBlocked
      ? 'พักคิวรอตรวจสิทธิ์'
      : isOutdatedVersion
      ? `เวอร์ชันเก่า (${currentDisplayVersion} → ${latestDisplayVersion})`
      : outbox.count > 0
      ? `รอส่ง ${outbox.count.toLocaleString('th-TH')} รายการ`
      : drift.hasDrift
      ? `ยอดต่างจาก Cloud ${drift.totalAbsDiff.toLocaleString('th-TH')} รายการ`
      : 'ตรงกับ Cloud แล้ว';

  const attentionCount =
    outbox.count > 0 ? outbox.count : drift.hasDrift ? drift.totalAbsDiff : 0;

  const tabs: Array<{
    id: SyncCenterTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'overview',
      label: 'ภาพรวมซิงก์',
      icon: <Activity className="w-3.5 h-3.5 shrink-0" />,
      count: attentionCount > 0 ? attentionCount : undefined,
    },
    {
      id: 'recovery',
      label: 'กู้คืน & สำรอง',
      icon: <History className="w-3.5 h-3.5 shrink-0" />,
    },
    ...(isAdmin
      ? [
          {
            id: 'brand' as const,
            label: 'แบรนด์ช่อง & สคริปต์',
            icon: <Palette className="w-3.5 h-3.5 shrink-0" />,
          },
          {
            id: 'advanced' as const,
            label: 'ตั้งค่าขั้นสูง',
            icon: <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />,
          },
        ]
      : []),
  ];

  return (
    <BaseModal
      isOpen={isSyncCenterModalOpen}
      onClose={() => setIsSyncCenterModalOpen(false)}
      title="ศูนย์ซิงก์ข้อมูล"
      subtitle={
        <span className="font-mono tabular-nums">
          {statusText} · ซิงก์ล่าสุด {formatDateTimeThai(lastSyncedAt)}
        </span>
      }
      icon={
        !isOnline || isQuotaExhausted ? (
          <CloudOff className="w-4 h-4 text-rose-600" />
        ) : outbox.authBlocked ? (
          <ShieldAlert className="w-4 h-4 text-rose-600" />
        ) : (
          <Cloud className="w-4 h-4 text-indigo-600" />
        )
      }
      headerContent={
        <div
          role="tablist"
          aria-label="หมวดหมู่ศูนย์ซิงก์ข้อมูล"
          className="flex items-center gap-1 border-t border-indigo-100/80 pt-2 overflow-x-auto scrollbar-thin"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'ios-primary-btn text-white shadow-2xs'
                    : 'text-slate-600 hover:text-indigo-900 hover:bg-indigo-50/70'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-white/90' : 'text-indigo-700'
                    }`}
                  >
                    ({tab.count.toLocaleString('th-TH')})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      }
      maxWidthClass="max-w-2xl"
      heightClass="h-[82dvh] max-h-[82dvh] sm:h-[min(600px,85dvh)] sm:max-h-[85dvh]"
      bodyClassName="p-3.5 sm:p-4 bg-gradient-to-b from-sky-50/40 via-white/60 to-pink-50/35 [scrollbar-gutter:stable]"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 truncate font-mono tabular-nums">
            {currentDisplayVersion}
          </span>
          <button
            type="button"
            onClick={() => setIsSyncCenterModalOpen(false)}
            className="px-4 py-2 text-xs font-bold text-indigo-800 bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 rounded-xl shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            ปิด
          </button>
        </div>
      }
    >
      <MotionConfig reducedMotion="user">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
        >
          {activeTab === 'overview' && (
            <SyncOverviewTab
              syncHealth={syncHealth}
              currentDisplayVersion={currentDisplayVersion}
              latestDisplayVersion={latestDisplayVersion}
              isBusy={isBusy}
              isBroadcastingForceSync={isBroadcastingForceSync}
              isHardReloading={isHardReloading}
              outboxNotice={outboxNotice}
              onSmartDelta={handleSmartDelta}
              onFullPull={handleFullPull}
              onBroadcastForceSyncAll={handleBroadcastForceSyncAll}
              onHardReloadBrowser={handleHardReloadBrowser}
              onFlushOutbox={handleFlushOutbox}
              onRefreshAuthAndFlush={handleRefreshAuthAndFlush}
              onExportOutboxJson={handleExportOutboxJson}
              onOpenAccountModal={handleOpenAccountModal}
              onClearOutbox={handleClearOutbox}
              formatDateTimeThai={formatDateTimeThai}
            />
          )}

          {activeTab === 'recovery' && (
            <div className="space-y-3.5">
              <CloudRecoveryPanel />
              <SyncHistoryCard
                currentLocalCounts={{
                  footage: drift.localFootage,
                  episodes: drift.localEpisodes,
                  sources: drift.localSources,
                }}
                currentCloudCounts={{
                  footage: drift.cloudFootage,
                  episodes: drift.cloudEpisodes,
                  sources: drift.cloudSources,
                }}
                hasActiveDrift={drift.hasDrift}
              />
            </div>
          )}

          {activeTab === 'brand' && isAdmin && <ChannelBrandSettingsTab />}

          {activeTab === 'advanced' && isAdmin && (
            <SyncAdvancedTab
              localCounts={{
                footage: drift.localFootage,
                episodes: drift.localEpisodes,
                sources: drift.localSources,
                categories: drift.localCategories,
              }}
              isBusy={isBusy}
              isOnline={isOnline}
              isSeedingToCloud={isSeedingToCloud}
              onMigrateLocalToSupabase={seedToCloud}
              onRefreshAfterSetup={manualDeltaRefresh}
              onConfirmSeedToCloud={handleConfirmPushSeed}
              onOpenClearClips={() => {
                setIsSyncCenterModalOpen(false);
                setIsClearClipsModalOpen(true);
              }}
            />
          )}
        </motion.div>
      </MotionConfig>
    </BaseModal>
  );
};
