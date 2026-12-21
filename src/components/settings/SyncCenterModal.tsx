import React, { useEffect, useState } from 'react';
import { MotionConfig, motion } from 'motion/react';
import {
  Activity,
  Cloud,
  CloudOff,
  History,
  SlidersHorizontal,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { useAuth } from '../../context/AuthContext';
import {
  APP_BUILD_LABEL,
  APP_VERSION,
  hardReloadAndPurgeBrowserCaches,
} from '../../constants/appVersion';
import { BaseModal } from '../ui/BaseModal';
import { SyncOverviewTab } from './SyncOverviewTab';
import { CloudRecoveryPanel } from './CloudRecoveryPanel';
import { SyncHistoryCard } from './SyncHistoryCard';
import { SyncAdvancedTab } from './SyncAdvancedTab';

type SyncCenterTab = 'overview' | 'recovery' | 'advanced';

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
    clearOutboxNow,
    seedToCloud,
    isSeedingToCloud,
  } = useCMS();
  const { isAdmin } = useAuth();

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
    setIsHardReloading(true);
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
        text: `ส่งคิวขึ้น Cloud สำเร็จ ${res.flushedCount} รายการ`,
      });
    } else {
      setOutboxNotice({ ok: true, text: 'ไม่มีรายการค้างส่งแล้ว' });
    }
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
      : isOutdatedVersion
      ? `เวอร์ชันเก่า (${currentDisplayVersion} → ${latestDisplayVersion})`
      : outbox.count > 0
      ? `รอส่ง ${outbox.count} รายการ`
      : drift.hasDrift
      ? `ยอดต่างจาก Cloud ${drift.totalAbsDiff} รายการ`
      : 'ตรงกับ Cloud แล้ว';

  const attentionCount = outbox.count > 0 ? outbox.count : drift.hasDrift ? drift.totalAbsDiff : 0;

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
        ) : (
          <Cloud className="w-4 h-4 text-indigo-600" />
        )
      }
      headerContent={
        <div
          role="tablist"
          aria-label="หมวดหมู่ศูนย์ซิงก์ข้อมูล"
          className="flex items-center gap-1 border-t border-indigo-100/70 pt-2 overflow-x-auto scrollbar-thin"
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
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/75'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      isActive ? 'text-indigo-100' : 'text-amber-700'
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
      heightClass="h-[82dvh] max-h-[82dvh] sm:h-[min(590px,85dvh)] sm:max-h-[85dvh]"
      bodyClassName="p-3.5 sm:p-4 bg-white/45 [scrollbar-gutter:stable]"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 truncate font-mono tabular-nums">
            {currentDisplayVersion}
          </span>
          <button
            type="button"
            onClick={() => setIsSyncCenterModalOpen(false)}
            className="px-4 py-2 text-xs font-bold text-slate-700 bg-white/90 hover:bg-indigo-50/80 border border-indigo-100/90 rounded-xl shadow-2xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
