import React from 'react';
import {
  Plus,
  Scissors,
  Menu,
  Zap,
  LayoutDashboard,
  Film,
  History,
  ListOrdered,
  Archive,
  CheckCircle2,
  Clapperboard,
  type LucideIcon,
} from 'lucide-react';
import { ActiveNavTab, useCMS } from '../../context/CMSContext';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { NavbarSyncButton } from './NavbarSyncButton';

const TAB_LABELS: Record<ActiveNavTab, { icon: LucideIcon; title: string; subtitle: string }> = {
  DASHBOARD: { icon: LayoutDashboard, title: 'ภาพรวมระบบ', subtitle: 'สถิติภาพรวม & KPIs ช่อง' },
  E2E_PIPELINE: { icon: Zap, title: 'สายพานผลิต E2E', subtitle: 'Pipeline ควบคุมการผลิต' },
  FOOTAGE_LIBRARY: { icon: Film, title: 'คลังฟุตเทจ', subtitle: 'Footage Vault (1:1 & 1:N)' },
  SOURCE_SPLITTER: { icon: Scissors, title: 'คลังไลฟ์ / คลิปยาว', subtitle: 'Live Source & Video Clipper' },
  EPISODE_BUILDER: { icon: ListOrdered, title: 'จัดคลิป 5 อันดับ', subtitle: 'Episode Builder & Cooldown' },
  MASTER_ARCHIVE: { icon: Archive, title: 'คลังคลิปหลัก Master', subtitle: 'ภาพรวมสัดส่วนหมวดหมู่ & ความคุ้มค่าฟุตเทจ' },
  FOOTAGE_ACTIVITY: { icon: History, title: 'ประวัติหาฟุต', subtitle: 'Transaction & ยอดรายคน' },
};

interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const {
    activeTab,
    setIsDirectFootageModalOpen,
    setIsStatusRuleModalOpen,
    computedFootage,
  } = useCMS();

  const readyTotal = computedFootage.filter(
    (f) => f.cooldownStatus === 'NEW_UNTOUCHED' || f.cooldownStatus === 'READY_FRESH'
  ).length;

  const currentTab = TAB_LABELS[activeTab] || {
    icon: Clapperboard,
    title: 'ห้องทำงาน',
    subtitle: 'ระบบจัดการคอนเทนต์',
  };
  const CurrentIcon = currentTab.icon;

  return (
    <header className="flex md:hidden sticky top-0 z-20 w-full max-w-full ios-glass-shell border-b border-white/80 px-3 py-2.5 items-center justify-between gap-2 shrink-0 overflow-x-clip">
      {/* MOBILE HEADER (< md): Compact Menu Trigger + Page Title + Sync + Ready Count + PWA Install + Import */}
      <div className="flex items-center justify-between w-full gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="เปิดเมนูหลักและเครื่องมือจัดการ"
          className="min-w-[36px] min-h-[36px] -ml-1 rounded-xl bg-white/75 hover:bg-white text-slate-700 border border-indigo-100/90 shadow-2xs flex items-center justify-center gap-1 px-2 transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold hidden min-[380px]:inline">เมนู</span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0 flex-1 px-0.5">
          <CurrentIcon className="w-4 h-4 text-indigo-600 shrink-0" />
          <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
            {currentTab.title}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <NavbarSyncButton compact />

          <button
            type="button"
            onClick={() => setIsStatusRuleModalOpen(true)}
            className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums px-2 py-1.5 rounded-xl bg-white/75 hover:bg-white text-slate-700 border border-white/90 shadow-2xs font-semibold cursor-pointer whitespace-nowrap"
            aria-label={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต — คลิกเพื่อดูเกณฑ์สีสถานะ`}
            title={`พร้อมใช้ + ใหม่ ${readyTotal} ฟุต (รวมคลิปพักครบกำหนดและคลิปใหม่ · คลิกเพื่อดูเกณฑ์สีสถานะ)`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="hidden min-[440px]:inline">พร้อมใช้ + ใหม่</span>
            <span className="font-bold text-slate-900">{readyTotal}</span>
          </button>

          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => setIsDirectFootageModalOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-white ios-primary-btn rounded-xl cursor-pointer whitespace-nowrap"
            title="นำเข้าฟุตเทจ"
          >
            <Plus className="w-3.5 h-3.5 text-white shrink-0" />
            <span>นำเข้า</span>
          </button>
        </div>
      </div>
    </header>
  );
};
