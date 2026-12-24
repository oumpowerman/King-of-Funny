import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Archive,
  CheckCircle2,
  ChevronRight,
  Film,
  FolderTree,
  History,
  LayoutDashboard,
  ListOrdered,
  Scissors,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ActiveNavTab, useCMS } from '../../context/CMSContext';
import { FEATURE_FLAGS } from '../../constants/featureFlags';
import { LATEST_RELEASE_NOTE } from '../../constants/releaseNotes';
import { useAuth } from '../../context/AuthContext';
import {
  APP_VERSION,
  hardReloadAndPurgeBrowserCaches,
} from '../../constants/appVersion';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import {
  buildVaultTriageSummary,
  VaultTriageCornerDot,
  VaultTriageNotiStrip,
} from './MissingDriveNotiIndicator';
import { computeSidebarSyncMeta } from './sidebarSyncMeta';
import { CountUpNumber } from '../ui/CountUpNumber';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { ThemeAndSeasonalControls } from './ThemeAndSeasonalControls';
import { SeasonalSlot } from '../seasonal/SeasonalSlot';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileNavigation: React.FC<MobileNavigationProps> = ({
  isOpen,
  onClose,
}) => {
  const { brand, logoSrc } = useChannelBrand();
  const {
    activeTab,
    setActiveTab,
    computedFootage,
    missingDriveFootages,
    untaggedFootages,
    missingPunchlineCount,
    sources,
    episodes,
    tags,
    syncHealth,
    setIsThreeTierManagerOpen,
    setIsStatusRuleModalOpen,
    setIsSyncCenterModalOpen,
    setIsWhatsNewModalOpen,
    hasUnreadReleaseNotes,
  } = useCMS();

  const { role, studioMember, setIsAuthModalOpen } = useAuth();

  const missingDriveCount = missingDriveFootages.length;
  const untaggedCount = untaggedFootages.length;
  const totalTriageAlerts =
    missingDriveCount + untaggedCount + missingPunchlineCount;
  const triageSummary = useMemo(
    () =>
      buildVaultTriageSummary({
        missingDriveCount,
        untaggedCount,
        missingPunchlineCount,
      }),
    [missingDriveCount, untaggedCount, missingPunchlineCount]
  );

  const readyTotal = useMemo(
    () =>
      computedFootage.filter(
        (f) =>
          f.cooldownStatus === 'NEW_UNTOUCHED' ||
          f.cooldownStatus === 'READY_FRESH'
      ).length,
    [computedFootage]
  );

  const syncMeta = useMemo(
    () => computeSidebarSyncMeta(syncHealth),
    [syncHealth]
  );

  const isSourceSplitterEnabled = FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED;

  const activityNavItem = {
    id: 'FOOTAGE_ACTIVITY' as ActiveNavTab,
    label: 'ประวัติหาฟุต',
    shortLabel: 'ประวัติ',
    icon: <History className="w-5 h-5" />,
  };

  const bottomNavItems: {
    id: ActiveNavTab;
    label: string;
    shortLabel: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'DASHBOARD',
      label: 'ภาพรวมช่อง',
      shortLabel: 'ภาพรวม',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'FOOTAGE_LIBRARY',
      label: 'คลังฟุตเทจ',
      shortLabel: 'ฟุตเทจ',
      count: computedFootage.length,
      icon: <Film className="w-5 h-5" />,
    },
    ...(isSourceSplitterEnabled
      ? [
          {
            id: 'SOURCE_SPLITTER' as ActiveNavTab,
            label: 'หั่นคลิปยาว',
            shortLabel: 'หั่นคลิป',
            count: sources.length,
            icon: <Scissors className="w-5 h-5" />,
          },
        ]
      : []),
    {
      id: 'EPISODE_BUILDER',
      label: 'จัด 5 อันดับ',
      shortLabel: 'จัดอันดับ',
      icon: <ListOrdered className="w-5 h-5" />,
    },
    {
      id: 'MASTER_ARCHIVE',
      label: 'คลังคลิปหลัก',
      shortLabel: 'คลังหลัก',
      count: episodes.length,
      icon: <Archive className="w-5 h-5" />,
    },
    ...(!isSourceSplitterEnabled ? [activityNavItem] : []),
  ];

  const handleOpenSyncOrUpdate = () => {
    onClose();
    if (syncHealth.isOutdatedVersion) {
      void hardReloadAndPurgeBrowserCaches(
        syncHealth.cloudRequiredVersion || APP_VERSION
      );
      return;
    }
    setIsSyncCenterModalOpen(true);
  };

  return (
    <>
      {/* 1. Slide-Out Tools & Settings Drawer (Zero duplication with Top/Bottom Bars) */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            {/* Backdrop Scrim */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={onClose}
              className="fixed inset-0 bg-indigo-950/30 wood:bg-[#3A2818]/30 backdrop-blur-xs"
            />

            {/* Focused Tools & Settings Drawer */}
            <motion.aside
              aria-label="แผงเครื่องมือและการตั้งค่า"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[86vw] max-w-[330px] h-full ios-glass-modal text-slate-800 wood:text-[#2C221A] border-r border-white/85 wood:border-[#DFD2C0] flex flex-col justify-between overflow-y-auto"
            >
              {/* Top & Middle Section: Brand + Status/Rules + Theme + Sync */}
              <div className="p-4 space-y-4">
                {/* Drawer Header: Brand Identity + Close Button */}
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-indigo-100/70 wood:border-[#E5D9C8]">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative w-10 h-10 flex items-center justify-center shrink-0 overflow-visible">
                      <img
                        src={logoSrc}
                        alt={`โลโก้${brand.channelName}`}
                        className="w-full h-full object-contain drop-shadow-xs rounded-xl"
                        onError={(e) => {
                          e.currentTarget.src = '/logo.png';
                        }}
                      />
                      <SeasonalSlot slot="mobile-drawer-charm" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 wood:text-[#2C221A] tracking-tight truncate">
                        {brand.channelName}
                      </div>
                      <div className="text-xs text-indigo-500/90 wood:text-[#8C5A32] font-medium truncate">
                        {brand.channelSubtitle}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="ปิดแผงเครื่องมือ"
                    className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 hover:bg-white text-slate-600 border border-indigo-100/80 wood:bg-[#F5ECE0] wood:hover:bg-[#FFFDF9] wood:text-[#5C4B3D] wood:border-[#DFD2C0] shadow-2xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Row 1: 2-Column Status & Rules Grid (Matches Desktop Sidebar Footer) */}
                <div className="space-y-2">
                  <div className="px-1 text-xs font-bold text-indigo-400 wood:text-[#8C5A32]">
                    สต็อกและกฎระบบ
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setIsStatusRuleModalOpen(true);
                      }}
                      title="พร้อมใช้ + ใหม่ — แตะเพื่อตั้งค่าเกณฑ์สีและกฎพักฟุต"
                      className="min-h-[54px] flex flex-col items-start justify-center gap-0.5 px-3 py-2 rounded-2xl bg-emerald-50/85 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-950 wood:bg-[#EEF4EF] wood:hover:bg-[#E4EFE6] wood:border-[#CEDECF] wood:text-[#27462F] transition-colors cursor-pointer text-left"
                    >
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 wood:text-[#3F6F4B]">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>พร้อมใช้ + ใหม่</span>
                      </span>
                      <span className="text-sm font-mono tabular-nums font-extrabold">
                        <CountUpNumber value={readyTotal} suffix=" ฟุต" />
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setIsThreeTierManagerOpen(true);
                      }}
                      title="สตูดิโอแท็ก 3 ชั้นและกฎพักฟุต"
                      className="min-h-[54px] flex flex-col items-start justify-center gap-0.5 px-3 py-2 rounded-2xl bg-indigo-50/75 hover:bg-indigo-100/80 border border-indigo-200/70 text-indigo-950 wood:bg-[#F5ECE0] wood:hover:bg-[#EFE3D2] wood:border-[#DFD2C0] wood:text-[#2C221A] transition-colors cursor-pointer text-left"
                    >
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 wood:text-[#8C5A32]">
                        <FolderTree className="w-3.5 h-3.5 shrink-0" />
                        <span>แท็ก &amp; กฎ</span>
                      </span>
                      <span className="text-sm font-mono tabular-nums font-extrabold">
                        <CountUpNumber value={tags.length} suffix=" หมวด" />
                      </span>
                    </button>
                  </div>

                  {/* Optional Vault Triage Alert Shortcut (shown only when items need attention) */}
                  {totalTriageAlerts > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('FOOTAGE_LIBRARY');
                        onClose();
                      }}
                      aria-label={`ตรวจรายการค้างในคลังฟุตเทจ (${triageSummary})`}
                      className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/75 hover:bg-white border border-indigo-100/80 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#E4D7C5] transition-colors cursor-pointer text-left"
                    >
                      <VaultTriageNotiStrip
                        missingDriveCount={missingDriveCount}
                        untaggedCount={untaggedCount}
                        missingPunchlineCount={missingPunchlineCount}
                      />
                      <ChevronRight className="w-4 h-4 text-slate-400 wood:text-[#8C5A32] shrink-0" />
                    </button>
                  )}
                </div>

                {/* Row 2: Workspace Theme Switcher & Per-Device Seasonal Hide Toggle */}
                <div className="space-y-2">
                  <div className="px-1 text-xs font-bold text-indigo-400 wood:text-[#8C5A32]">
                    ธีมหน้าจอ
                  </div>
                  <ThemeAndSeasonalControls variant="mobile-drawer" />
                </div>

                {/* Row 3: Unified Cloud Sync & Deploy Version Card (Single Source of Truth) */}
                <div className="space-y-2">
                  <div className="px-1 text-xs font-bold text-indigo-400 wood:text-[#8C5A32]">
                    ศูนย์ซิงก์และเวอร์ชันระบบ
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenSyncOrUpdate}
                    title={syncMeta.tooltip}
                    className={`w-full min-h-[54px] flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-2xl border transition-colors cursor-pointer text-left ${syncMeta.toneClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {syncMeta.icon}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">
                          {syncMeta.label}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums opacity-80 truncate">
                          {syncMeta.versionLabel}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold shrink-0 ${syncMeta.badgeClass}`}
                    >
                      {syncMeta.badgeTag}
                    </span>
                  </button>
                </div>
              </div>

              {/* Bottom Footer: Account + What's New + Quiet PWA Install Link */}
              <div className="p-4 pt-3 border-t border-indigo-100/70 wood:border-[#E5D9C8] space-y-2">
                {/* Account & Release Notes Row */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setIsAuthModalOpen(true);
                    }}
                    className={`flex-1 min-w-0 min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                      role === 'ADMIN'
                        ? 'bg-purple-50/85 text-purple-950 border-purple-200/80 hover:bg-purple-100/80 wood:bg-[#F5ECE0] wood:text-[#2C221A] wood:border-[#DFD2C0] wood:hover:bg-[#EFE3D2]'
                        : 'bg-sky-50/85 text-sky-950 border-sky-200/80 hover:bg-sky-100/80 wood:bg-[#F5ECE0] wood:text-[#2C221A] wood:border-[#DFD2C0] wood:hover:bg-[#EFE3D2]'
                    }`}
                  >
                    {studioMember ? (
                      <StudioMemberAvatar
                        name={studioMember.displayName}
                        avatarUrl={studioMember.avatarUrl}
                        size="xs"
                      />
                    ) : (
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {studioMember?.displayName || 'บัญชีผู้ใช้งาน'} ·{' '}
                      {role === 'ADMIN' ? 'Admin' : 'Editor'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setIsWhatsNewModalOpen(true);
                    }}
                    aria-label="มีอะไรใหม่"
                    title={`มีอะไรใหม่ (${LATEST_RELEASE_NOTE.version})`}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/80 hover:bg-white border border-indigo-100/90 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] text-slate-700 wood:text-[#4A3B2E] text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <span className="relative inline-flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-indigo-600 wood:text-[#8C5A32]" />
                      {hasUnreadReleaseNotes && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-500 wood:bg-[#528761] ring-2 ring-white"
                        />
                      )}
                    </span>
                    <span className="font-mono tabular-nums text-[11px]">
                      {hasUnreadReleaseNotes
                        ? 'ใหม่'
                        : LATEST_RELEASE_NOTE.version}
                    </span>
                  </button>
                </div>

                {/* Quiet Secondary PWA Install Row (Auto-hidden once installed) */}
                <PWAInstallButton
                  variant="drawer"
                  onAfterDirectImport={onClose}
                />
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Fixed Bottom Navigation Bar for 5 Core Tabs (Mobile Only: md:hidden) */}
      <nav
        aria-label="แถบเมนูหลักด้านล่างสำหรับมือถือ"
        className="fixed bottom-0 inset-x-0 z-30 md:hidden ios-glass-shell border-t border-white/85 wood:border-[#DFD2C0] px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {bottomNavItems.map((item) => {
            const isActive = activeTab === item.id;
            const isFootageTab = item.id === 'FOOTAGE_LIBRARY';
            const hasTriageAlerts = isFootageTab && totalTriageAlerts > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-label={
                  hasTriageAlerts
                    ? `${item.label} (${triageSummary})`
                    : item.label
                }
                className={`relative min-h-[50px] flex flex-col items-center justify-center rounded-2xl py-1 px-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-indigo-800 wood:text-[#2C221A] font-bold'
                    : 'text-slate-500 hover:text-slate-900 wood:text-[#786555] wood:hover:text-[#2C221A]'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-bottom-nav-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 bg-gradient-to-br from-sky-100/90 via-indigo-100/85 to-pink-100/80 border border-white/95 shadow-xs rounded-2xl wood:from-[#F4EAD8] wood:via-[#EFE3CF] wood:to-[#E8D9C3] wood:border-[#D8C5AB]"
                  />
                )}

                <div className="relative z-10 flex items-center justify-center">
                  <span
                    className={`relative flex items-center justify-center ${
                      isActive
                        ? 'text-indigo-600 wood:text-[#8C5A32]'
                        : 'text-slate-500 wood:text-[#786555]'
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                    {isFootageTab && (
                      <VaultTriageCornerDot
                        visible={hasTriageAlerts}
                        size="sm"
                        className="absolute -top-1 -right-1"
                      />
                    )}
                  </span>
                  {item.count !== undefined && (
                    <span
                      className={`ml-0.5 text-[9px] font-mono tabular-nums px-1 rounded-md ${
                        isActive
                          ? 'ios-primary-btn text-white font-bold'
                          : 'bg-white/80 text-slate-600 border border-indigo-100/60 wood:bg-[#FFFDF9] wood:text-[#6B5B4D] wood:border-[#E4D7C5]'
                      }`}
                    >
                      <CountUpNumber value={item.count} />
                    </span>
                  )}
                </div>

                <span className="relative z-10 text-[10px] tracking-tight mt-1 truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
