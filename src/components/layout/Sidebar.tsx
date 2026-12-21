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
import { LATEST_RELEASE_NOTE } from '../../constants/releaseNotes';
import { useAuth } from '../../context/AuthContext';
import { useChannelBrand } from '../../hooks/useChannelBrand';
import {
  buildVaultTriageSummary,
  VaultTriageCornerDot,
  VaultTriageNotiStrip,
} from './MissingDriveNotiIndicator';
import { computeSidebarSyncMeta } from './sidebarSyncMeta';
import { CountUpNumber } from '../ui/CountUpNumber';
import { StudioMemberAvatar } from '../ui/StudioMemberAvatar';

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

  const handleToggleImportMenu = useCallback(() => {
    clearHoverTimer();
    if (!isHovered) {
      setIsHovered(true);
      setIsImportMenuOpen(true);
      return;
    }
    setIsImportMenuOpen((prev) => !prev);
  }, [clearHoverTimer, isHovered]);

  // Unified Cloud Sync + Deploy Version Presentation State
  const syncMeta = useMemo(() => computeSidebarSyncMeta(syncHealth), [syncHealth]);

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
      sublabel: '1:1 & 1:N Vault',
      count: computedFootage.length,
      icon: <Film className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'SOURCE_SPLITTER',
      label: 'หั่นคลิปยาว',
      sublabel: '1:N Splitter',
      count: sources.length,
      icon: <Scissors className="w-4 h-4 shrink-0" />,
    },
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
            className="hidden md:block fixed inset-0 z-30 bg-indigo-950/10 backdrop-blur-[3px]"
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
        className={`hidden md:flex fixed top-0 left-0 h-dvh z-40 text-slate-700 flex-col justify-between shrink-0 select-none overflow-hidden ${
          isHovered
            ? 'bg-white/92 backdrop-blur-2xl border-r border-white/95 shadow-[14px_0_40px_-10px_rgba(99,102,241,0.22)]'
            : 'ios-glass-shell border-r border-white/80'
        }`}
      >
        {/* Top Brand Identity */}
        <div className="h-16 flex items-center border-b border-indigo-100/70 px-3 shrink-0">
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
              className="w-11 h-11 flex items-center justify-center shrink-0 cursor-pointer"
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
                  <div className="text-base font-bold text-slate-900 tracking-tight truncate">
                    {brand.channelName}
                  </div>
                  <div className="text-xs text-indigo-500/85 font-medium truncate">
                    {brand.channelSubtitle}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Primary Focal Action: "+ นำเข้าฟุตเทจ" with Inline 1:N / 1:1 Picker */}
        <div className="px-3 pt-3 pb-1.5 shrink-0 flex flex-col items-center">
          <motion.button
            type="button"
            whileHover={{ scale: isHovered ? 1.01 : 1.05 }}
            whileTap={{ scale: 0.97 }}
            onClick={handleToggleImportMenu}
            aria-expanded={isImportMenuOpen}
            aria-label="นำเข้าฟุตเทจ (เลือก 1:1 หรือ 1:N)"
            title="นำเข้าฟุตเทจ (คลิกเพื่อเลือกหั่นไลฟ์ 1:N หรือเพิ่มฟุตเดี่ยว 1:1)"
            className={`h-11 rounded-2xl ios-primary-btn text-white font-bold flex items-center cursor-pointer overflow-hidden ${
              isHovered
                ? 'w-full justify-between gap-2 px-3.5'
                : 'w-12 justify-center px-0'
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

            {isHovered && (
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
            {isHovered && isImportMenuOpen && (
              <motion.div
                key="sidebar-import-options"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.18, ease: TEXT_EASE }}
                className="w-full overflow-hidden"
              >
                <div className="mt-2 p-1.5 rounded-2xl bg-indigo-50/70 border border-indigo-100/90 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      openSourceSplitterFor(null);
                      handleCollapseImmediate();
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-white/90 hover:border-indigo-200/90 transition-colors flex items-center gap-2.5 cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-sky-100 to-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 group-hover:from-sky-500 group-hover:to-indigo-600 group-hover:text-white transition-colors">
                      <Scissors className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          หั่นจากไลฟ์ / คลิปยาว
                        </span>
                        <span className="text-[10px] font-mono font-bold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded shrink-0">
                          1:N
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate mt-0.5">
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
                    className="w-full text-left px-2.5 py-2 rounded-xl bg-white/80 hover:bg-white border border-white/90 hover:border-purple-200/90 transition-colors flex items-center gap-2.5 cursor-pointer group"
                  >
                    <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-purple-100 to-pink-100 text-purple-600 flex items-center justify-center shrink-0 group-hover:from-indigo-500 group-hover:to-pink-500 group-hover:text-white transition-colors">
                      <Zap className="w-3.5 h-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          เพิ่มฟุตเดี่ยว / Social
                        </span>
                        <span className="text-[10px] font-mono font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded shrink-0">
                          1:1
                        </span>
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate mt-0.5">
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
        <div className="flex-1 px-3 py-2 space-y-4 overflow-y-auto no-scrollbar">
          <nav className="space-y-1.5 flex flex-col items-center">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isFootageTab = item.id === 'FOOTAGE_LIBRARY';
              const hasTriageAlerts = isFootageTab && totalTriageAlerts > 0;
              const showExpandedTriageRow = isHovered && hasTriageAlerts;
              const collapsedTitle = hasTriageAlerts
                ? `${item.label} · ${triageSummary}`
                : item.label;

              return (
                <motion.div
                  key={item.id}
                  whileHover={{ x: isHovered ? 2 : 0, scale: !isHovered ? 1.04 : 1 }}
                  whileTap={{ scale: 0.98 }}
                  className={`relative rounded-2xl overflow-hidden flex ${
                    isHovered
                      ? showExpandedTriageRow
                        ? 'w-full min-h-12 flex-col items-stretch'
                        : 'w-full h-12 items-center justify-between'
                      : 'w-12 h-12 items-center justify-center'
                  } ${
                    isActive
                      ? 'text-indigo-950 font-semibold'
                      : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layout
                      layoutId="sidebar-active-pill"
                      transition={SIDEBAR_SPRING}
                      className="pointer-events-none absolute inset-0 bg-gradient-to-r from-sky-100/90 via-indigo-100/85 to-pink-100/80 border border-white/95 shadow-xs rounded-2xl"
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
                    className={`relative z-10 flex cursor-pointer focus-visible:outline-none ${
                      isHovered
                        ? showExpandedTriageRow
                          ? 'w-full flex-col items-stretch px-2.5 py-2 text-left'
                          : 'w-full h-full items-center justify-between gap-2 px-2.5 text-left'
                        : 'w-full h-full items-center justify-center px-0'
                    }`}
                  >
                    <div
                      className={`flex items-center ${
                        isHovered ? 'w-full justify-between gap-2 min-w-0' : 'justify-center'
                      }`}
                    >
                      <div
                        className={`flex items-center ${
                          isHovered ? 'min-w-0 flex-1 gap-2.5' : 'justify-center'
                        }`}
                      >
                        <span
                          className={`relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'text-white ios-primary-btn'
                              : 'text-slate-500 bg-white/60 border border-white/80'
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

                        <AnimatePresence initial={false}>
                          {isHovered && (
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
                                  isActive ? 'text-indigo-700' : 'text-slate-500'
                                }`}
                              >
                                {item.sublabel}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {isHovered && item.count !== undefined && (
                        <AnimatePresence initial={false}>
                          <motion.span
                            key="nav-count"
                            initial={{ opacity: 0, scale: 0.8, x: 4 }}
                            animate={{ opacity: 1, scale: 1, x: 0 }}
                            exit={{ opacity: 0, scale: 0.8, x: 4 }}
                            transition={{ duration: 0.18, ease: TEXT_EASE }}
                            className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-lg shrink-0 ${
                              isActive
                                ? 'bg-white/90 text-indigo-700 border border-indigo-200/70 font-bold shadow-2xs'
                                : 'bg-white/75 text-slate-600 border border-white/80 font-semibold'
                            }`}
                          >
                            <CountUpNumber value={item.count} />
                          </motion.span>
                        </AnimatePresence>
                      )}
                    </div>

                    <AnimatePresence initial={false}>
                      {showExpandedTriageRow && (
                        <VaultTriageNotiStrip
                          key="sidebar-vault-triage-strip"
                          missingDriveCount={missingDriveCount}
                          untaggedCount={untaggedCount}
                          missingPunchlineCount={missingPunchlineCount}
                          className="pt-1.5 pl-0.5"
                        />
                      )}
                    </AnimatePresence>
                  </button>
                </motion.div>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Compact Ready Footage Status + System Tools + Unified Sync & Version */}
        <div className="p-2 border-t border-indigo-100/70 bg-white/45 space-y-1 flex flex-col items-center shrink-0">
          {/* Ready Footage Counter (Compact Pill Row) */}
          <button
            type="button"
            onClick={() => {
              setIsStatusRuleModalOpen(true);
              handleCollapseImmediate();
            }}
            aria-label={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต (รวมคลิปพักครบกำหนดและคลิปใหม่) — คลิกเพื่อดูหรือตั้งค่าเกณฑ์สีสถานะ`}
            title={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต (รวมคลิปพักครบกำหนดและคลิปใหม่ · คลิกเพื่อดูหรือตั้งค่าเกณฑ์สีสถานะ)`}
            className={`rounded-xl bg-emerald-50/75 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-900 transition-colors cursor-pointer overflow-hidden flex items-center ${
              isHovered
                ? 'w-full h-8 justify-between gap-2 px-2.5'
                : 'w-11 flex-col justify-center gap-0.5 py-1 px-1'
            }`}
          >
            <span
              className={`inline-flex items-center min-w-0 whitespace-nowrap ${
                isHovered ? 'gap-1.5' : 'justify-center'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              {isHovered && (
                <span className="text-xs font-bold text-emerald-950 truncate">
                  พร้อมใช้ + ใหม่
                </span>
              )}
            </span>
            <span
              className={`font-mono tabular-nums font-extrabold shrink-0 ${
                isHovered
                  ? 'text-xs text-emerald-800'
                  : 'text-[10px] leading-none text-emerald-900'
              }`}
            >
              <CountUpNumber value={readyTotal} />
              {isHovered && (
                <span className="font-sans font-semibold text-[11px] text-emerald-700 ml-1">
                  ฟุต
                </span>
              )}
            </span>
          </button>

          {/* Unified 3-Tier Tag Studio & Cooldown Rules Manager */}
          <button
            type="button"
            onClick={() => {
              setIsThreeTierManagerOpen(true);
              handleCollapseImmediate();
            }}
            title="สตูดิโอกลุ่มแท็ก 3 ชั้น & ตั้งค่าเกณฑ์สีพักฟุต (ครบจบในหน้าต่างเดียว)"
            className={`h-8 flex items-center text-xs font-medium text-slate-600 hover:bg-white/80 hover:text-indigo-900 rounded-xl transition-colors overflow-hidden cursor-pointer ${
              isHovered
                ? 'w-full justify-between gap-2 px-2.5'
                : 'w-10 justify-center px-0'
            }`}
          >
            <span
              className={`inline-flex items-center whitespace-nowrap min-w-0 ${
                isHovered ? 'gap-2.5' : 'justify-center'
              }`}
            >
              <span className="w-5 flex items-center justify-center shrink-0">
                <FolderTree className="w-4 h-4 text-indigo-500 shrink-0" />
              </span>
              <AnimatePresence initial={false}>
                {isHovered && (
                  <motion.span
                    key="label-3tier"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.18, ease: TEXT_EASE }}
                    className="truncate font-semibold"
                  >
                    สตูดิโอแท็ก &amp; กฎพักฟุต
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <AnimatePresence initial={false}>
              {isHovered && (
                <motion.span
                  key="badge-3tier"
                  initial={{ opacity: 0, x: 4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 4 }}
                  transition={{ duration: 0.18, ease: TEXT_EASE }}
                  className="font-mono tabular-nums text-[10px] text-indigo-600 font-semibold shrink-0"
                >
                  <CountUpNumber value={tags.length} suffix=" หมวด" />
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          {/* What's New / Release Notes */}
          <button
            type="button"
            onClick={() => {
              setIsWhatsNewModalOpen(true);
              handleCollapseImmediate();
            }}
            aria-label={`มีอะไรใหม่ (${LATEST_RELEASE_NOTE.version})`}
            title={`มีอะไรใหม่ (${LATEST_RELEASE_NOTE.version}) · ดูรายการอัปเดตล่าสุด`}
            className={`h-8 flex items-center text-xs font-medium text-slate-600 hover:bg-white/80 hover:text-indigo-900 rounded-xl transition-colors overflow-hidden cursor-pointer ${
              isHovered
                ? 'w-full justify-between gap-2 px-2.5'
                : 'w-10 justify-center px-0'
            }`}
          >
            <span
              className={`inline-flex items-center whitespace-nowrap min-w-0 ${
                isHovered ? 'gap-2.5' : 'justify-center'
              }`}
            >
              <span className="relative w-5 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-indigo-500 shrink-0" />
                {hasUnreadReleaseNotes && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-0 w-1.5 h-1.5 rounded-full bg-indigo-500 ring-2 ring-white"
                  />
                )}
              </span>
              {isHovered && <span className="truncate font-semibold">มีอะไรใหม่</span>}
            </span>
            {isHovered && (
              <span
                className={`font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-md border font-bold shrink-0 ${
                  hasUnreadReleaseNotes
                    ? 'bg-sky-50/95 text-indigo-700 border-indigo-200/80'
                    : 'bg-white/80 text-slate-500 border-indigo-100/70'
                }`}
              >
                {hasUnreadReleaseNotes ? 'ใหม่' : LATEST_RELEASE_NOTE.version}
              </span>
            )}
          </button>

          {/* Verified User Account & Role */}
          <button
            type="button"
            onClick={() => {
              setIsAuthModalOpen(true);
              handleCollapseImmediate();
            }}
            title={`${studioMember?.displayName || 'บัญชีผู้ใช้งาน'} (${role === 'ADMIN' ? 'Admin' : 'Editor'}) · จัดการบัญชีและ Google Drive`}
            className={`h-8 flex items-center text-xs font-medium text-slate-600 hover:bg-white/80 hover:text-indigo-900 rounded-xl transition-colors overflow-hidden cursor-pointer ${
              isHovered
                ? 'w-full justify-between gap-2 px-2.5'
                : 'w-10 justify-center px-0'
            }`}
          >
            <span
              className={`inline-flex items-center whitespace-nowrap min-w-0 ${
                isHovered ? 'gap-2.5' : 'justify-center'
              }`}
            >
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
                  <Lock className="w-4 h-4 text-sky-600 shrink-0" />
                )}
              </span>
              <AnimatePresence initial={false}>
                {isHovered && (
                  <motion.span
                    key="label-role"
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.18, ease: TEXT_EASE }}
                    className="truncate font-semibold"
                  >
                    {studioMember?.displayName || 'บัญชีผู้ใช้งาน'}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <AnimatePresence initial={false}>
              {isHovered && (
                <motion.span
                  key="badge-role"
                  initial={{ opacity: 0, x: 4 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 4 }}
                  transition={{ duration: 0.18, ease: TEXT_EASE }}
                  className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-purple-50/90 text-purple-700 border border-purple-200/70 font-bold shrink-0"
                >
                  {role === 'ADMIN' ? 'Admin' : 'Editor'}
                </motion.span>
              )}
            </AnimatePresence>
          </button>

          {/* Unified Cloud Sync Status + Automatic Deploy Version Button */}
          <button
            type="button"
            onClick={() => {
              setIsSyncCenterModalOpen(true);
              handleCollapseImmediate();
            }}
            aria-label={syncMeta.tooltip}
            title={syncMeta.tooltip}
            className={`rounded-xl border transition-colors overflow-hidden cursor-pointer flex items-center ${
              syncMeta.toneClass
            } ${
              isHovered
                ? 'w-full justify-between gap-2 px-3 py-2 text-left'
                : 'w-12 flex-col justify-center gap-0.5 py-1.5 px-1'
            }`}
          >
            {isHovered ? (
              <>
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
              </>
            ) : (
              <>
                {syncMeta.icon}
                <span className="font-mono tabular-nums text-[9px] font-bold leading-none tracking-tight">
                  {syncMeta.shortBadge}
                </span>
              </>
            )}
          </button>
        </div>
      </motion.aside>
    </>
  );
};
