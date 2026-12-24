import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  Film,
  FolderTree,
  History,
  LayoutDashboard,
  ListOrdered,
  Lock,
  Plus,
  Scissors,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ActiveNavTab, useCMS } from '../../context/CMSContext';
import { FEATURE_FLAGS } from '../../constants/featureFlags';
import { LATEST_RELEASE_NOTE } from '../../constants/releaseNotes';
import { useAuth } from '../../context/AuthContext';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import {
  buildVaultTriageSummary,
  getVaultTriageRowMetrics,
  VaultTriageCornerDot,
  VaultTriageNotiStrip,
} from './MissingDriveNotiIndicator';
import { computeSidebarSyncMeta } from './sidebarSyncMeta';
import { CountUpNumber } from '../ui/CountUpNumber';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';
import { ThemeAndSeasonalControls } from './ThemeAndSeasonalControls';
import { SeasonalSlot } from '../seasonal/SeasonalSlot';

const SIDEBAR_SPRING = {
  type: 'spring' as const,
  stiffness: 340,
  damping: 30,
  mass: 0.8,
};

const HOVER_INTENT_DELAY_MS = 90;

const TEXT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const Sidebar: React.FC = () => {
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
    setIsDirectFootageModalOpen,
    openSourceSplitterFor,
    setIsThreeTierManagerOpen,
    setIsStatusRuleModalOpen,
    setIsSyncCenterModalOpen,
    setIsWhatsNewModalOpen,
    hasUnreadReleaseNotes,
  } = useCMS();

  const missingDriveCount = missingDriveFootages.length;
  const untaggedCount = untaggedFootages.length;
  const vaultTriageMetrics = useMemo(
    () =>
      getVaultTriageRowMetrics({
        missingDriveCount,
        untaggedCount,
        missingPunchlineCount,
      }),
    [missingDriveCount, untaggedCount, missingPunchlineCount]
  );
  const totalTriageAlerts = vaultTriageMetrics.totalCount;
  const triageSummary = useMemo(
    () =>
      buildVaultTriageSummary({
        missingDriveCount,
        untaggedCount,
        missingPunchlineCount,
      }),
    [missingDriveCount, untaggedCount, missingPunchlineCount]
  );

  const { role, studioMember, setIsAuthModalOpen } = useAuth();
  const { brand, logoSrc } = useChannelBrand();
  const [isHovered, setIsHovered] = useState(false);
  const [isImportMenuOpen, setIsImportMenuOpen] = useState(false);
  const hoverTimerRef = useRef<number | null>(null);

  const readyTotal = useMemo(
    () =>
      computedFootage.filter(
        (f) =>
          f.cooldownStatus === 'NEW_UNTOUCHED' || f.cooldownStatus === 'READY_FRESH'
      ).length,
    [computedFootage]
  );

  const clearHoverTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      setIsHovered(true);
      hoverTimerRef.current = null;
    }, HOVER_INTENT_DELAY_MS);
  }, [clearHoverTimer]);

  const handleCollapseImmediate = useCallback(() => {
    clearHoverTimer();
    setIsImportMenuOpen(false);
    setIsHovered(false);
  }, [clearHoverTimer]);

  useEffect(() => {
    return () => {
      clearHoverTimer();
    };
  }, [clearHoverTimer]);

  const isSourceSplitterEnabled = FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED;

  const handlePrimaryImportClick = useCallback(() => {
    clearHoverTimer();
    if (!isSourceSplitterEnabled) {
      setIsDirectFootageModalOpen(true);
      handleCollapseImmediate();
      return;
    }
    if (!isHovered) {
      setIsHovered(true);
      setIsImportMenuOpen(true);
      return;
    }
    setIsImportMenuOpen((prev) => !prev);
  }, [
    clearHoverTimer,
    handleCollapseImmediate,
    isHovered,
    isSourceSplitterEnabled,
    setIsDirectFootageModalOpen,
  ]);

  // Unified Cloud Sync + Deploy Version Presentation State
  const syncMeta = useMemo(() => computeSidebarSyncMeta(syncHealth), [syncHealth]);
  const syncNeedsAttention =
    syncHealth.isOutdatedVersion ||
    syncHealth.status === 'offline_or_quota' ||
    syncHealth.status === 'outbox_pending' ||
    syncHealth.status === 'drift_detected';

  const navItems: {
    id: ActiveNavTab;
    label: string;
    sublabel: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'DASHBOARD',
      label: 'ภาพรวมช่อง',
      sublabel: 'Matrix & สต็อกฟุต',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'FOOTAGE_LIBRARY',
      label: 'คลังฟุตเทจ',
      sublabel: isSourceSplitterEnabled ? '1:1 & 1:N Vault' : 'คลังคลิป & แท็ก',
      count: computedFootage.length,
      icon: <Film className="w-4 h-4 shrink-0" />,
    },
    ...(isSourceSplitterEnabled
      ? [
          {
            id: 'SOURCE_SPLITTER' as ActiveNavTab,
            label: 'หั่นคลิปยาว',
            sublabel: '1:N Splitter',
            count: sources.length,
            icon: <Scissors className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    {
      id: 'EPISODE_BUILDER',
      label: 'จัด 5 อันดับ',
      sublabel: 'Smart Mix 5→1',
      icon: <ListOrdered className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'MASTER_ARCHIVE',
      label: 'คลังคลิปหลัก',
      sublabel: 'สัดส่วนหมวด & ความคุ้มค่า',
      count: episodes.length,
      icon: <Archive className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'FOOTAGE_ACTIVITY',
      label: 'ประวัติหาฟุต',
      sublabel: 'Transaction & ยอดรายคน',
      icon: <History className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <>
      {/* Fixed-Width Layout Footprint: Keeps main viewport completely steady (zero reflow) */}
      <div className="hidden md:block w-[74px] shrink-0" aria-hidden="true" />

      {/* Subtle iOS Frosted Backdrop Scrim covering right workspace */}
      <AnimatePresence>
        {isHovered && (
          <motion.div
            key="sidebar-backdrop-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: TEXT_EASE }}
            onClick={handleCollapseImmediate}
            aria-hidden="true"
            className="hidden md:block fixed inset-0 z-30 bg-indigo-950/10 wood:bg-[#3A2818]/14 backdrop-blur-[3px]"
          />
        )}
      </AnimatePresence>

      {/* Floating Overlay Sidebar Panel (z-40 above backdrop, below z-50 modals) */}
      <motion.aside
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleCollapseImmediate}
        initial={false}
        animate={{ width: isHovered ? 280 : 74 }}
        transition={SIDEBAR_SPRING}
        className={`hidden md:flex fixed top-0 left-0 h-dvh z-40 text-slate-700 wood:text-[#4A3B2E] flex-col justify-between shrink-0 select-none overflow-hidden ${
          isHovered
            ? 'bg-white/92 backdrop-blur-2xl border-r border-white/95 shadow-[14px_0_40px_-10px_rgba(99,102,241,0.22)] wood:bg-[#FCF8F1]/97 wood:border-[#DFD2C0] wood:shadow-[14px_0_38px_-12px_rgba(84,56,30,0.20)]'
            : 'ios-glass-shell border-r border-white/80 wood:border-[#DFD2C0]'
        }`}
      >
        {/* Top Brand Identity */}
        <div className="h-16 flex items-center border-b border-indigo-100/70 wood:border-[#E5D9C8] px-3 shrink-0">
          <div
            className={`w-full flex items-center ${
              isHovered ? 'gap-3 px-1' : 'justify-center'
            }`}
          >
            <motion.div
              whileHover={{ rotate: -4, scale: 1.06 }}
              onClick={() => {
                setActiveTab('DASHBOARD');
                handleCollapseImmediate();
              }}
              className="relative w-10 h-10 flex items-center justify-center shrink-0 cursor-pointer overflow-visible"
              title="กลับหน้าภาพรวม"
            >
              <img
                src={logoSrc}
                alt={`โลโก้${brand.channelName}`}
                className="w-full h-full object-contain drop-shadow-xs rounded-xl"
                onError={(e) => {
                  e.currentTarget.src = '/logo.png';
                }}
              />
              <SeasonalSlot slot="sidebar-brand-charm" />
            </motion.div>

            <AnimatePresence initial={false}>
              {isHovered && (
                <motion.div
                  key="brand-text"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2, ease: TEXT_EASE }}
                  onClick={() => {
                    setActiveTab('DASHBOARD');
                    handleCollapseImmediate();
                  }}
                  className="min-w-0 flex-1 overflow-hidden whitespace-nowrap cursor-pointer"
                >
                  <div className="text-base font-bold text-slate-900 wood:text-[#2C221A] tracking-tight truncate">
                    {brand.channelName}
                  </div>
                  <div className="text-xs text-indigo-500/85 wood:text-[#8C5A32] font-medium truncate">
                    {brand.channelSubtitle}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Primary Focal Action: "+ นำเข้าฟุตเทจ" (Direct 1:1 when 1:N is archived) */}
        <div className="px-3 pt-3 pb-1.5 shrink-0 flex flex-col items-center">
          <motion.button
            type="button"
            whileHover={{ scale: isHovered ? 1.01 : 1.05 }}
            whileTap={{ scale: 0.97 }}
            onClick={handlePrimaryImportClick}
            aria-expanded={isSourceSplitterEnabled ? isImportMenuOpen : undefined}
            aria-label={
              isSourceSplitterEnabled
                ? 'นำเข้าฟุตเทจ (เลือก 1:1 หรือ 1:N)'
                : 'นำเข้าฟุตเทจ (เพิ่มฟุตเดี่ยว 1:1)'
            }
            title={
              isSourceSplitterEnabled
                ? 'นำเข้าฟุตเทจ (คลิกเพื่อเลือกหั่นไลฟ์ 1:N หรือเพิ่มฟุตเดี่ยว 1:1)'
                : 'นำเข้าฟุตเทจ (เปิดฟอร์มเพิ่มฟุตเดี่ยว 1:1)'
            }
            className={`ios-primary-btn text-white font-bold flex items-center cursor-pointer overflow-hidden h-10 ${
              isHovered
                ? `w-full rounded-2xl ${
                    isSourceSplitterEnabled ? 'justify-between' : 'justify-center'
                  } gap-2 px-3.5`
                : 'w-10 rounded-xl justify-center px-0'
            }`}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0 whitespace-nowrap">
              <Plus className="w-4 h-4 text-white shrink-0" />
              <AnimatePresence initial={false}>
                {isHovered && (
                  <motion.span
                    key="import-cta-label"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.18, ease: TEXT_EASE }}
                    className="text-sm tracking-tight truncate"
                  >
                    นำเข้าฟุตเทจ
                  </motion.span>
                )}
              </AnimatePresence>
            </span>

            {isHovered && isSourceSplitterEnabled && (
              <motion.span
                animate={{ rotate: isImportMenuOpen ? 180 : 0 }}
                transition={{ duration: 0.18, ease: TEXT_EASE }}
                className="inline-flex shrink-0 text-white/90"
              >
                <ChevronDown className="w-4 h-4" />
              </motion.span>
            )}
          </motion.button>

          {/* Inline 1:N & 1:1 Import Sub-Options inside Expanded Sidebar */}
          <AnimatePresence initial={false}>
            {isSourceSplitterEnabled && isHovered && isImportMenuOpen && (
              <motion.div
                key="sidebar-import-options"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: TEXT_EASE }}
                className="w-full overflow-hidden"
              >
                <div className="mt-2 p-1.5 rounded-2xl bg-indigo-50/70 border border-indigo-100/90 wood:bg-[#F3EADD] wood:border-[#E2D4C0] space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      openSourceSplitterFor(null);
                      handleCollapseImmediate();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-white/90 hover:border-indigo-200/90 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#E5D9C8] wood:hover:border-[#C8B294] transition-colors flex items-center gap-2.5 cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-100 to-indigo-100 text-indigo-600 wood:from-[#EFE4D3] wood:to-[#E4D4BE] wood:text-[#8C5A32] flex items-center justify-center shrink-0 group-hover:from-sky-500 group-hover:to-indigo-600 wood:group-hover:from-[#528761] wood:group-hover:to-[#3F6F4B] group-hover:text-white transition-colors">
                      <Scissors className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] truncate">
                          หั่นจากไลฟ์ / คลิปยาว
                        </span>
                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 wood:text-[#7A4E29] wood:bg-[#F3E7D6] px-1.5 py-0.5 rounded shrink-0">
                          1:N
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 wood:text-[#6B5B4D] truncate mt-0.5">
                        แตกคลิปยาวเป็นหลายชิ้น
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsDirectFootageModalOpen(true);
                      handleCollapseImmediate();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-white/90 hover:border-purple-200/90 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#E5D9C8] wood:hover:border-[#C8B294] transition-colors flex items-center gap-2.5 cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-100 to-pink-100 text-purple-600 wood:from-[#E5EFE7] wood:to-[#D5E6D9] wood:text-[#3B6845] flex items-center justify-center shrink-0 group-hover:from-indigo-500 group-hover:to-pink-500 wood:group-hover:from-[#8C5A32] wood:group-hover:to-[#704524] group-hover:text-white transition-colors">
                      <Zap className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 wood:text-[#2C221A] truncate">
                          เพิ่มฟุตเดี่ยว / Social
                        </span>
                        <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 wood:text-[#355E3E] wood:bg-[#E7F0E9] px-1.5 py-0.5 rounded shrink-0">
                          1:1
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 wood:text-[#6B5B4D] truncate mt-0.5">
                        วางลิงก์คลิปหรือ Drive ด่วน
                      </span>
                    </span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Primary Navigation Links */}
        <div className="flex-1 px-3 py-2.5 space-y-4 overflow-y-auto no-scrollbar">
          <nav className="flex flex-col items-center space-y-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isFootageTab = item.id === 'FOOTAGE_LIBRARY';
              const hasTriageAlerts =
                isFootageTab && vaultTriageMetrics.activeCount > 0;
              const rowHeightClass = isFootageTab
                ? vaultTriageMetrics.rowHeightClass
                : 'h-12';
              const expandedIconSizeClass = isFootageTab
                ? vaultTriageMetrics.expandedIconSizeClass
                : 'w-8 h-8';
              const collapsedTitle = hasTriageAlerts
                ? `${item.label} · ${triageSummary}`
                : item.label;

              return (
                <motion.div
                  key={item.id}
                  whileHover={{ x: isHovered ? 2 : 0, scale: !isHovered ? 1.04 : 1 }}
                  whileTap={{ scale: 0.98 }}
                  className={`relative flex items-center ${rowHeightClass} ${
                    isHovered
                      ? `w-full rounded-2xl overflow-hidden ${
                          isActive
                            ? 'text-indigo-950 wood:text-[#2C221A] font-semibold'
                            : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 wood:text-[#635243] wood:hover:bg-[#F3EADD] wood:hover:text-[#2C221A]'
                        }`
                      : 'w-10 rounded-xl overflow-visible justify-center'
                  }`}
                >
                  {isActive && isHovered && (
                    <motion.div
                      layout
                      layoutId="sidebar-active-pill"
                      transition={SIDEBAR_SPRING}
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-100/90 via-indigo-100/85 to-pink-100/80 border border-white/95 shadow-xs rounded-2xl wood:from-[#F4EAD8] wood:via-[#EFE3CF] wood:to-[#E9DBC5] wood:border-[#D8C5AB]"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      handleCollapseImmediate();
                    }}
                    title={!isHovered ? collapsedTitle : undefined}
                    aria-label={
                      hasTriageAlerts
                        ? `${item.label} (${triageSummary})`
                        : item.label
                    }
                    className={`relative z-10 flex w-full h-full items-center cursor-pointer focus-visible:outline-none ${
                      isHovered
                        ? `gap-2.5 px-2.5 text-left ${hasTriageAlerts ? 'py-2' : ''}`
                        : 'justify-center px-0'
                    }`}
                  >
                    <span
                      className={`relative rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isHovered ? expandedIconSizeClass : 'w-10 h-10'
                      } ${
                        isActive
                          ? 'text-white ios-primary-btn'
                          : 'text-slate-500 bg-white/70 hover:bg-white border border-white/85 wood:text-[#786555] wood:bg-[#FFFDF9]/90 wood:hover:bg-[#FFFDF9] wood:border-[#E4D7C5]'
                      }`}
                      aria-hidden="true"
                    >
                      {item.icon}
                      {isFootageTab && (
                        <VaultTriageCornerDot
                          visible={hasTriageAlerts && !isHovered}
                          totalCount={totalTriageAlerts}
                          className="absolute -top-1.5 -right-1.5"
                        />
                      )}
                    </span>

                    {isHovered && (
                      <div className="min-w-0 flex-1 flex flex-col justify-center">
                        <div
                          className={`flex items-center justify-between gap-2 min-w-0 ${
                            hasTriageAlerts ? 'h-[34px]' : ''
                          }`}
                        >
                          <AnimatePresence initial={false}>
                            <motion.div
                              key="nav-label"
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: -8 }}
                              transition={{ duration: 0.2, ease: TEXT_EASE }}
                              className="min-w-0 flex-1 overflow-hidden whitespace-nowrap"
                            >
                              <div className="text-sm font-bold truncate leading-tight">
                                {item.label}
                              </div>
                              <div
                                className={`text-[11px] truncate leading-tight mt-0.5 ${
                                  isActive
                                    ? 'text-indigo-700 wood:text-[#85542D]'
                                    : 'text-slate-500 wood:text-[#7A6859]'
                                }`}
                              >
                                {item.sublabel}
                              </div>
                            </motion.div>
                          </AnimatePresence>

                          {item.count !== undefined && (
                            <AnimatePresence initial={false}>
                              <motion.span
                                key="nav-count"
                                initial={{ opacity: 0, scale: 0.8, x: 4 }}
                                animate={{ opacity: 1, scale: 1, x: 0 }}
                                exit={{ opacity: 0, scale: 0.8, x: 4 }}
                                transition={{ duration: 0.18, ease: TEXT_EASE }}
                                className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-lg shrink-0 ${
                                  isActive
                                    ? 'bg-white/90 text-indigo-700 border border-indigo-200/70 font-bold shadow-2xs wood:bg-[#FFFDF9] wood:text-[#7A4E29] wood:border-[#D7C3A8]'
                                    : 'bg-white/75 text-slate-600 border border-white/80 font-semibold wood:bg-[#FFFDF9]/80 wood:text-[#6B5B4D] wood:border-[#E5D9C8]'
                                }`}
                              >
                                <CountUpNumber value={item.count} />
                              </motion.span>
                            </AnimatePresence>
                          )}
                        </div>

                        {hasTriageAlerts && (
                          <AnimatePresence initial={false}>
                            <VaultTriageNotiStrip
                              key="sidebar-vault-triage-strip"
                              missingDriveCount={missingDriveCount}
                              untaggedCount={untaggedCount}
                              missingPunchlineCount={missingPunchlineCount}
                              stacked
                              className="mt-1.5"
                            />
                          </AnimatePresence>
                        )}
                      </div>
                    )}
                  </button>
                </motion.div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Aligned Uniform 40px Rail (Collapsed) & 3-Row Footer (Expanded) */}
        <div
          className={`border-t border-indigo-100/70 bg-white/45 wood:border-[#E5D9C8] wood:bg-[#F5ECE0]/70 flex flex-col items-center shrink-0 ${
            isHovered ? 'p-2.5 space-y-1.5' : 'py-2.5 px-3 space-y-2'
          }`}
        >
          {isHovered ? (
            <>
              <SeasonalSlot slot="sidebar-festive-3d" />

              {/* Row 1: Compact 2-Column Pair (Ready Count + Tag Studio & Rules) */}
              <div className="w-full grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsStatusRuleModalOpen(true);
                    handleCollapseImmediate();
                  }}
                  aria-label={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต — คลิกเพื่อดูหรือตั้งค่าเกณฑ์สีสถานะ`}
                  title={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต (รวมคลิปพักครบกำหนดและคลิปใหม่ · คลิกตั้งค่าเกณฑ์สี)`}
                  className="h-8 px-2 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/85 border border-emerald-200/80 text-emerald-950 transition-colors cursor-pointer flex items-center justify-between gap-1 min-w-0"
                >
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span className="text-[11px] font-bold truncate">พร้อมใช้</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] font-extrabold text-emerald-800 shrink-0">
                    <CountUpNumber value={readyTotal} />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsThreeTierManagerOpen(true);
                    handleCollapseImmediate();
                  }}
                  aria-label={`สตูดิโอแท็กและกฎพักฟุต (${tags.length} หมวด)`}
                  title={`สตูดิโอกลุ่มแท็ก 3 ชั้น & กฎพักฟุต (${tags.length} หมวด)`}
                  className="h-8 px-2 rounded-xl bg-white/80 hover:bg-white border border-indigo-100/80 text-slate-700 hover:text-indigo-950 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#4A3B2E] wood:hover:text-[#2C221A] transition-colors cursor-pointer flex items-center justify-between gap-1 min-w-0"
                >
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <FolderTree className="w-3.5 h-3.5 text-indigo-500 wood:text-[#8C5A32] shrink-0" />
                    <span className="text-[11px] font-bold truncate">แท็ก &amp; กฎ</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-indigo-600 wood:text-[#8C5A32] shrink-0">
                    <CountUpNumber value={tags.length} />
                  </span>
                </button>
              </div>

              {/* Row 2: Unified Cloud Sync Status + Automatic Deploy Version Button */}
              <button
                type="button"
                onClick={() => {
                  setIsSyncCenterModalOpen(true);
                  handleCollapseImmediate();
                }}
                aria-label={syncMeta.tooltip}
                title={syncMeta.tooltip}
                className={`w-full rounded-xl border transition-colors overflow-hidden cursor-pointer flex items-center justify-between gap-2 px-3 py-2 text-left ${syncMeta.toneClass}`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
                  {syncMeta.icon}
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold leading-tight truncate">
                      {syncMeta.label}
                    </span>
                    <span className="block text-[10px] font-mono tabular-nums opacity-80 truncate mt-0.5">
                      {syncMeta.versionLabel}
                    </span>
                  </span>
                </span>
                <span
                  className={`text-[10px] font-sans font-bold shrink-0 ${syncMeta.badgeClass}`}
                >
                  {syncMeta.badgeTag}
                </span>
              </button>

              {/* Row 3 (Bottom Anchor): Account Profile + Inline Theme Toggle & What's New */}
              <div className="w-full flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsAuthModalOpen(true);
                    handleCollapseImmediate();
                  }}
                  title={`${studioMember?.displayName || 'บัญชีผู้ใช้งาน'} (${role === 'ADMIN' ? 'Admin' : 'Editor'}) · จัดการบัญชีและ Google Drive`}
                  className="flex-1 min-w-0 h-8 px-2 rounded-xl flex items-center justify-between gap-1.5 text-xs font-medium text-slate-700 hover:bg-white/85 hover:text-indigo-950 wood:text-[#4A3B2E] wood:hover:bg-[#FFFDF9] wood:hover:text-[#2C221A] transition-colors cursor-pointer overflow-hidden"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span className="w-5 flex items-center justify-center shrink-0">
                      {studioMember ? (
                        <StudioMemberAvatar
                          name={studioMember.displayName}
                          avatarUrl={studioMember.avatarUrl}
                          size="xs"
                        />
                      ) : role === 'ADMIN' ? (
                        <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <Lock className="w-4 h-4 text-sky-600 wood:text-[#3F6F4B] shrink-0" />
                      )}
                    </span>
                    <span className="truncate font-semibold">
                      {studioMember?.displayName || 'บัญชีผู้ใช้งาน'}
                    </span>
                  </span>
                  <span className="font-mono text-[10px] text-indigo-600/90 wood:text-[#8C5A32] font-bold shrink-0">
                    {role === 'ADMIN' ? 'Admin' : 'Editor'}
                  </span>
                </button>

                <ThemeAndSeasonalControls variant="icon" />

                <button
                  type="button"
                  onClick={() => {
                    setIsWhatsNewModalOpen(true);
                    handleCollapseImmediate();
                  }}
                  aria-label={`มีอะไรใหม่ (${LATEST_RELEASE_NOTE.version})`}
                  title={`มีอะไรใหม่ (${LATEST_RELEASE_NOTE.version}) · ดูรายการอัปเดตล่าสุด`}
                  className="relative w-8 h-8 rounded-xl flex items-center justify-center border cursor-pointer transition-colors shrink-0 bg-white/75 hover:bg-white border-indigo-100/80 text-indigo-600 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#8C5A32]"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  {hasUnreadReleaseNotes && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 w-2 h-2 rounded-full bg-indigo-500 wood:bg-[#3F6F4B] ring-2 ring-white wood:ring-[#FFFDF9]"
                    />
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Collapsed Uniform 40x40px Squares (Matches Expanded Vertical Order) */}
              {/* 1. Ready Footage Status */}
              <button
                type="button"
                onClick={() => {
                  setIsStatusRuleModalOpen(true);
                  handleCollapseImmediate();
                }}
                aria-label={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต — คลิกเพื่อดูหรือตั้งค่าเกณฑ์สีสถานะ`}
                title={`พร้อมใช้ + ใหม่ ${readyTotal.toLocaleString()} ฟุต (คลิกตั้งค่าเกณฑ์สี)`}
                className="w-10 h-10 rounded-xl bg-emerald-50/80 hover:bg-emerald-100/85 border border-emerald-200/80 text-emerald-700 transition-colors cursor-pointer flex items-center justify-center shrink-0"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </button>

              {/* 2. Cloud Sync Status */}
              <button
                type="button"
                onClick={() => {
                  setIsSyncCenterModalOpen(true);
                  handleCollapseImmediate();
                }}
                aria-label={syncMeta.tooltip}
                title={syncMeta.tooltip}
                className={`relative w-10 h-10 rounded-xl border transition-colors cursor-pointer flex items-center justify-center shrink-0 ${syncMeta.toneClass}`}
              >
                {syncMeta.icon}
                {syncNeedsAttention && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white"
                  />
                )}
              </button>

              {/* 3. Workspace Theme & Local Seasonal Hide Toggle (40x40px) */}
              <ThemeAndSeasonalControls variant="sidebar-collapsed" />

              {/* 4. User Profile Avatar (Bottom Anchor 40x40px) */}
              <button
                type="button"
                onClick={() => {
                  setIsAuthModalOpen(true);
                  handleCollapseImmediate();
                }}
                aria-label={`${studioMember?.displayName || 'บัญชีผู้ใช้งาน'} (${role === 'ADMIN' ? 'Admin' : 'Editor'})`}
                title={`${studioMember?.displayName || 'บัญชีผู้ใช้งาน'} (${role === 'ADMIN' ? 'Admin' : 'Editor'}) · จัดการบัญชีและ Google Drive`}
                className="w-10 h-10 rounded-xl flex items-center justify-center border bg-white/75 hover:bg-white border-indigo-100/80 text-slate-600 wood:bg-[#FFFDF9] wood:hover:bg-white wood:border-[#DFD2C0] wood:text-[#5C4B3D] transition-colors cursor-pointer shrink-0"
              >
                {studioMember ? (
                  <StudioMemberAvatar
                    name={studioMember.displayName}
                    avatarUrl={studioMember.avatarUrl}
                    size="sm"
                  />
                ) : role === 'ADMIN' ? (
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-sky-600 wood:text-[#3F6F4B] shrink-0" />
                )}
              </button>
            </>
          )}
        </div>
      </motion.aside>
    </>
  );
};
