import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  Film,
  History,
  LayoutDashboard,
  ListOrdered,
  Palette,
  RotateCcw,
  Scissors,
  Settings2,
  ShieldCheck,
  Sparkles,
  Tv,
  X,
  Zap,
  FolderTree,
} from 'lucide-react';
import { ActiveNavTab, useCMS } from '../../context/CMSContext';
import { LATEST_RELEASE_NOTE } from '../../constants/releaseNotes';
import { useAuth } from '../../context/AuthContext';
import {
  APP_BUILD_LABEL,
  APP_VERSION,
  hardReloadAndPurgeBrowserCaches,
} from '../../constants/appVersion';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import {
  buildVaultTriageSummary,
  VaultTriageCornerDot,
  VaultTriageNotiStrip,
} from './MissingDriveNotiIndicator';
import { CountUpNumber } from '../ui/CountUpNumber';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';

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
    settings,
    syncHealth,
    setIsDirectFootageModalOpen,
    openSourceSplitterFor,
    setIsTagManagerOpen,
    setIsThreeTierManagerOpen,
    setIsStatusRuleModalOpen,
    setIsSyncCenterModalOpen,
    setIsWhatsNewModalOpen,
    hasUnreadReleaseNotes,
  } = useCMS();

  const missingDriveCount = missingDriveFootages.length;
  const untaggedCount = untaggedFootages.length;
  const totalTriageAlerts =
    missingDriveCount + untaggedCount + missingPunchlineCount;
  const triageSummary = buildVaultTriageSummary({
    missingDriveCount,
    untaggedCount,
    missingPunchlineCount,
  });

  const { role, studioMember, setIsAuthModalOpen } = useAuth();

  const readyTotal = computedFootage.filter(
    (f) => f.cooldownStatus === 'NEW_UNTOUCHED' || f.cooldownStatus === 'READY_FRESH'
  ).length;

  const navItems: {
    id: ActiveNavTab;
    label: string;
    shortLabel: string;
    sublabel: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'DASHBOARD',
      label: 'ภาพรวมช่อง',
      shortLabel: 'ภาพรวม',
      sublabel: 'Matrix & สต็อกฟุต',
      icon: <LayoutDashboard className="w-5 h-5" />,
    },
    {
      id: 'FOOTAGE_LIBRARY',
      label: 'คลังฟุตเทจ',
      shortLabel: 'ฟุตเทจ',
      sublabel: '1:1 & 1:N Vault',
      count: computedFootage.length,
      icon: <Film className="w-5 h-5" />,
    },
    {
      id: 'SOURCE_SPLITTER',
      label: 'หั่นคลิปยาว',
      shortLabel: 'หั่นคลิป',
      sublabel: '1:N Splitter',
      count: sources.length,
      icon: <Scissors className="w-5 h-5" />,
    },
    {
      id: 'EPISODE_BUILDER',
      label: 'จัด 5 อันดับ',
      shortLabel: 'จัดอันดับ',
      sublabel: 'Smart Mix 5→1',
      icon: <ListOrdered className="w-5 h-5" />,
    },
    {
      id: 'MASTER_ARCHIVE',
      label: 'คลังคลิปหลัก',
      shortLabel: 'คลังหลัก',
      sublabel: 'สัดส่วนหมวด & ความคุ้มค่า',
      count: episodes.length,
      icon: <Archive className="w-5 h-5" />,
    },
  ];

  const drawerNavItems: typeof navItems = [
    ...navItems,
    {
      id: 'FOOTAGE_ACTIVITY',
      label: 'ประวัติหาฟุต',
      shortLabel: 'ประวัติ',
      sublabel: 'Transaction & ยอดรายคน',
      icon: <History className="w-5 h-5" />,
    },
  ];

  const handleSelectTab = (tabId: ActiveNavTab) => {
    setActiveTab(tabId);
    onClose();
  };

  return (
    <>
      {/* 1. Slide-Out Hamburger Drawer (Mobile Only: md:hidden) */}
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
              className="fixed inset-0 bg-indigo-950/30 backdrop-blur-xs"
            />

            {/* Slide-Out Drawer Panel */}
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 w-[86vw] max-w-[330px] h-full ios-glass-modal text-slate-800 border-r border-white/85 flex flex-col justify-between overflow-y-auto"
            >
              <div className="p-4 space-y-5">
                {/* Drawer Header: Brand + Ready Status + Close Button */}
                <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-indigo-100/70">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 flex items-center justify-center shrink-0">
                      <img
                        src={logoSrc}
                        alt={`โลโก้${brand.channelName}`}
                        className="w-full h-full object-contain drop-shadow-xs rounded-xl"
                        onError={(e) => {
                          e.currentTarget.src = '/logo.png';
                        }}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 tracking-tight truncate">
                        {brand.channelName}
                      </div>
                      <div className="text-[11px] text-emerald-700 font-semibold font-mono tabular-nums truncate">
                        <CountUpNumber
                          value={readyTotal}
                          prefix="พร้อมใช้ + ใหม่ "
                          suffix=" ฟุตเทจ"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="ปิดเมนูมือถือ"
                    className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/80 hover:bg-white text-slate-600 border border-indigo-100/80 shadow-2xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Section 1: Quick Footage Import Actions */}
                <div className="space-y-2">
                  <div className="px-1 text-xs font-bold text-indigo-400">
                    นำเข้าฟุตเทจเข้าคลัง
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openSourceSplitterFor(null);
                      }}
                      className="flex flex-col items-start gap-1.5 p-3 rounded-2xl bg-gradient-to-br from-sky-50/90 to-indigo-100/75 hover:from-sky-100/90 hover:to-indigo-100 border border-white/90 shadow-2xs text-left transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-xl ios-primary-btn text-white flex items-center justify-center">
                        <Scissors className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-indigo-950">
                          หั่นคลิปยาว 1:N
                        </div>
                        <div className="text-[10px] text-indigo-700/80 leading-tight mt-0.5">
                          แตกคลิปไลฟ์เป็นฟุตย่อย
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setIsDirectFootageModalOpen(true);
                      }}
                      className="flex flex-col items-start gap-1.5 p-3 rounded-2xl bg-gradient-to-br from-purple-50/90 to-pink-100/75 hover:from-purple-100/90 hover:to-pink-100 border border-white/90 shadow-2xs text-left transition-colors cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 text-white shadow-xs flex items-center justify-center">
                        <Zap className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-purple-950">
                          เพิ่มฟุตเดี่ยว 1:1
                        </div>
                        <div className="text-[10px] text-purple-800/80 leading-tight mt-0.5">
                          บันทึกฟุตพร้อมใช้ทันที
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Section 2: Main Navigation Pages */}
                <div className="space-y-1.5">
                  <div className="px-1 text-xs font-bold text-indigo-400">
                    เมนูหน้าหลัก (6 ส่วนงาน)
                  </div>
                  <nav className="space-y-1">
                    {drawerNavItems.map((item) => {
                      const isActive = activeTab === item.id;
                      const isFootageTab = item.id === 'FOOTAGE_LIBRARY';
                      const hasTriageAlerts =
                        isFootageTab && totalTriageAlerts > 0;

                      return (
                        <div
                          key={item.id}
                          className={`w-full min-h-[48px] rounded-2xl transition-colors ${
                            isActive
                              ? 'bg-gradient-to-r from-sky-100/90 via-indigo-100/85 to-pink-100/80 border border-white/95 text-indigo-950 font-bold shadow-xs'
                              : 'text-slate-700 hover:bg-white/75 border border-transparent'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectTab(item.id)}
                            aria-label={
                              hasTriageAlerts
                                ? `${item.label} (${triageSummary})`
                                : item.label
                            }
                            className="w-full min-h-[48px] flex flex-col items-stretch px-3.5 py-2.5 text-left cursor-pointer focus-visible:outline-none"
                          >
                            <div className="w-full flex items-center justify-between gap-2">
                              <div className="flex-1 min-w-0 flex items-center gap-3">
                                <span
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                                    isActive
                                      ? 'ios-primary-btn text-white'
                                      : 'bg-white/80 border border-indigo-100/60 text-slate-600'
                                  }`}
                                  aria-hidden="true"
                                >
                                  {item.icon}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-xs font-bold truncate">
                                    {item.label}
                                  </div>
                                  <div
                                    className={`text-[11px] truncate ${
                                      isActive ? 'text-indigo-700' : 'text-slate-400'
                                    }`}
                                  >
                                    {item.sublabel}
                                  </div>
                                </div>
                              </div>

                              {item.count !== undefined && (
                                <span
                                  className={`text-xs font-mono tabular-nums px-2 py-0.5 rounded-lg shrink-0 ${
                                    isActive
                                      ? 'bg-white/90 text-indigo-700 border border-indigo-200/70 font-bold'
                                      : 'bg-white/70 text-slate-600'
                                  }`}
                                >
                                  <CountUpNumber value={item.count} />
                                </span>
                              )}
                            </div>

                            <AnimatePresence initial={false}>
                              {hasTriageAlerts && (
                                <VaultTriageNotiStrip
                                  key="mobile-drawer-triage-strip"
                                  missingDriveCount={missingDriveCount}
                                  untaggedCount={untaggedCount}
                                  missingPunchlineCount={missingPunchlineCount}
                                  className="mt-2 pl-11"
                                />
                              )}
                            </AnimatePresence>
                          </button>
                        </div>
                      );
                    })}
                  </nav>
                </div>

                {/* Section 3: System Settings & Cloud Tools (Hidden from Mobile Top Bar) */}
                <div className="space-y-2 pt-2 border-t border-indigo-100/70">
                  <div className="px-1 text-xs font-bold text-indigo-400">
                    ตั้งค่าระบบและเครื่องมือจัดการ
                  </div>

                  {/* Color Threshold Rules */}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setIsStatusRuleModalOpen(true);
                    }}
                    className="w-full min-h-[46px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-sky-50/75 hover:bg-sky-100/80 border border-sky-200/70 text-sky-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Palette className="w-4 h-4 text-sky-600 shrink-0" />
                      <span className="truncate">ตั้งค่าเกณฑ์สี ฟ้า·เขียว·เหลือง·แดง</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-sky-700 shrink-0">
                      ≥{settings.greenReadyDays ?? 21}ว.
                    </span>
                  </button>

                  {/* Unified 3-Tier Tag Studio & Cooldown Rules */}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setIsThreeTierManagerOpen(true);
                    }}
                    className="w-full min-h-[46px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-indigo-50/75 hover:bg-indigo-100/80 border border-indigo-200/70 text-indigo-950 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <FolderTree className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span className="truncate">สตูดิโอแท็ก 3 ชั้น &amp; ตั้งค่ากฎพักฟุต</span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-indigo-700 shrink-0">
                      <CountUpNumber value={tags.length} suffix=" หมวด" />
                    </span>
                  </button>

                  {/* User Role Switcher Row */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setIsAuthModalOpen(true);
                      }}
                      className={`w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        role === 'ADMIN'
                          ? 'bg-purple-50/85 text-purple-950 border-purple-200/80 hover:bg-purple-100/80'
                          : 'bg-sky-50/85 text-sky-950 border-sky-200/80 hover:bg-sky-100/80'
                      }`}
                    >
                      {studioMember ? (
                        <StudioMemberAvatar
                          name={studioMember.displayName}
                          avatarUrl={studioMember.avatarUrl}
                          size="xs"
                        />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {studioMember?.displayName || 'บัญชีผู้ใช้งาน'} ·{' '}
                        {role === 'ADMIN' ? 'Admin' : 'Editor'}
                      </span>
                    </button>
                  </div>

                  {/* Automatic Deploy Version & Cloud Sync Status Row */}
                  <div className="pt-1 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        setIsWhatsNewModalOpen(true);
                      }}
                      className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-sky-50/85 via-indigo-50/80 to-pink-50/80 hover:from-sky-100/85 hover:to-pink-100/80 border border-indigo-100/90 text-slate-800 text-xs transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 truncate font-semibold">
                        <span className="relative inline-flex items-center justify-center shrink-0">
                          <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          {hasUnreadReleaseNotes && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-indigo-500 ring-2 ring-white"
                            />
                          )}
                        </span>
                        <span>มีอะไรใหม่</span>
                      </span>
                      <span
                        className={`font-mono tabular-nums text-[10px] px-2 py-0.5 rounded-md border font-bold shrink-0 ${
                          hasUnreadReleaseNotes
                            ? 'bg-white/95 text-indigo-700 border-indigo-200/80'
                            : 'bg-white/80 text-slate-600 border-indigo-100/70'
                        }`}
                      >
                        {hasUnreadReleaseNotes ? 'ใหม่' : LATEST_RELEASE_NOTE.version}
                      </span>
                    </button>
                    {syncHealth.isOutdatedVersion ? (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          void hardReloadAndPurgeBrowserCaches(
                            syncHealth.cloudRequiredVersion || APP_VERSION
                          );
                        }}
                        className="w-full min-h-[48px] flex flex-col items-start justify-center gap-0.5 px-3.5 py-2.5 rounded-2xl bg-amber-50/90 hover:bg-amber-100 border border-amber-300 text-amber-950 transition-colors cursor-pointer text-left"
                      >
                        <div className="w-full flex items-center justify-between gap-2 text-xs font-bold text-amber-900">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>มีเวอร์ชันใหม่ · แตะเพื่ออัปเดต</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-bold shrink-0">
                            อัปเดตทันที
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-amber-800 truncate w-full">
                          เครื่องนี้: {syncHealth.appVersionLabel || APP_BUILD_LABEL} → ล่าสุด:{' '}
                          {syncHealth.cloudRequiredVersionLabel || 'ใหม่กว่า'}
                        </div>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          setIsSyncCenterModalOpen(true);
                        }}
                        className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/75 hover:bg-white border border-indigo-100/80 text-slate-700 text-xs transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2 truncate font-medium">
                          <RotateCcw className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>เวอร์ชันระบบ</span>
                        </span>
                        <span className="font-mono tabular-nums font-bold text-slate-800 shrink-0">
                          {syncHealth.appVersionLabel || APP_BUILD_LABEL}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* 2. Fixed Bottom Navigation Bar for 5 Core Tabs (Mobile Only: md:hidden) */}
      <nav
        aria-label="แถบเมนูหลักด้านล่างสำหรับมือถือ"
        className="fixed bottom-0 inset-x-0 z-30 md:hidden ios-glass-shell border-t border-white/85 px-1.5 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          {navItems.map((item) => {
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
                    ? 'text-indigo-800 font-bold'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-bottom-nav-pill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 bg-gradient-to-br from-sky-100/90 via-indigo-100/85 to-pink-100/80 border border-white/95 shadow-xs rounded-2xl"
                  />
                )}

                <div className="relative z-10 flex items-center justify-center">
                  <span
                    className={`relative flex items-center justify-center ${
                      isActive ? 'text-indigo-600' : 'text-slate-500'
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
                          : 'bg-white/80 text-slate-600 border border-indigo-100/60'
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
