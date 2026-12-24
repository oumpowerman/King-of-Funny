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
  Clapperboard,
  type LucideIcon,
} from 'lucide-react';
import { ActiveNavTab, useCMS } from '../../context/CMSContext';
import { SeasonalSlot } from '../seasonal/SeasonalSlot';

const TAB_LABELS: Record<
  ActiveNavTab,
  { icon: LucideIcon; title: string; subtitle: string }
> = {
  DASHBOARD: {
    icon: LayoutDashboard,
    title: 'ภาพรวมระบบ',
    subtitle: 'สถิติภาพรวม & KPIs ช่อง',
  },
  E2E_PIPELINE: {
    icon: Zap,
    title: 'สายพานผลิต E2E',
    subtitle: 'Pipeline ควบคุมการผลิต',
  },
  FOOTAGE_LIBRARY: {
    icon: Film,
    title: 'คลังฟุตเทจ',
    subtitle: 'คลังคลิป & แท็ก',
  },
  SOURCE_SPLITTER: {
    icon: Scissors,
    title: 'คลังไลฟ์ / คลิปยาว',
    subtitle: 'Live Source & Video Clipper',
  },
  EPISODE_BUILDER: {
    icon: ListOrdered,
    title: 'จัดคลิป 5 อันดับ',
    subtitle: 'Episode Builder & Cooldown',
  },
  MASTER_ARCHIVE: {
    icon: Archive,
    title: 'คลังคลิปหลัก',
    subtitle: 'ภาพรวมสัดส่วนหมวดหมู่ & ความคุ้มค่าฟุตเทจ',
  },
  FOOTAGE_ACTIVITY: {
    icon: History,
    title: 'ประวัติหาฟุต',
    subtitle: 'Transaction & ยอดรายคน',
  },
};

interface NavbarProps {
  onOpenMobileMenu?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenMobileMenu }) => {
  const { activeTab, setIsDirectFootageModalOpen, syncHealth } = useCMS();

  const syncNeedsAttention =
    syncHealth.isOutdatedVersion ||
    syncHealth.status === 'offline_or_quota' ||
    syncHealth.status === 'outbox_pending' ||
    syncHealth.status === 'drift_detected';

  const currentTab = TAB_LABELS[activeTab] || {
    icon: Clapperboard,
    title: 'ห้องทำงาน',
    subtitle: 'ระบบจัดการคอนเทนต์',
  };
  const CurrentIcon = currentTab.icon;

  return (
    <header className="relative flex md:hidden sticky top-0 z-20 w-full max-w-full h-14 ios-glass-shell border-b border-white/80 wood:border-[#DFD2C0] px-3 items-center justify-between gap-2.5 shrink-0 overflow-x-clip">
      <SeasonalSlot slot="mobile-navbar-accent" />
      {/* Zone 1 (Left): Tools & Settings Drawer Trigger (with attention dot only when sync/version needs action) */}
      <button
        type="button"
        onClick={onOpenMobileMenu}
        aria-label={
          syncNeedsAttention
            ? 'เปิดแผงเครื่องมือและการตั้งค่า (มีสถานะซิงก์หรือเวอร์ชันที่ต้องตรวจสอบ)'
            : 'เปิดแผงเครื่องมือและการตั้งค่า'
        }
        className="relative w-10 h-10 rounded-xl bg-white/80 hover:bg-white text-slate-700 border border-indigo-100/90 wood:bg-[#FFFDF9] wood:hover:bg-white wood:text-[#2C221A] wood:border-[#DFD2C0] shadow-2xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
      >
        <Menu className="w-4 h-4 text-indigo-600 wood:text-[#8C5A32]" />
        {syncNeedsAttention && (
          <span
            aria-hidden="true"
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white wood:ring-[#FFFDF9]"
          />
        )}
      </button>

      {/* Zone 2 (Center): Full Readable Page Title */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <CurrentIcon className="w-4 h-4 text-indigo-600 wood:text-[#8C5A32] shrink-0" />
        <h1 className="text-sm font-bold text-slate-900 wood:text-[#2C221A] tracking-tight truncate">
          {currentTab.title}
        </h1>
      </div>

      {/* Zone 3 (Right): Single Primary Action */}
      <button
        type="button"
        onClick={() => setIsDirectFootageModalOpen(true)}
        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 text-xs font-bold text-white ios-primary-btn rounded-xl cursor-pointer whitespace-nowrap shrink-0"
        title="นำเข้าฟุตเทจ (เพิ่มฟุตเดี่ยว 1:1)"
      >
        <Plus className="w-4 h-4 text-white shrink-0" />
        <span>นำเข้า</span>
      </button>
    </header>
  );
};
