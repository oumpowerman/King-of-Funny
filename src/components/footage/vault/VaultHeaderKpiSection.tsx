import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Film,
  CheckCircle2,
  Sparkles,
  Clock,
  FileSpreadsheet,
  ChevronDown,
  Wrench,
  MessageSquare,
  FolderCheck,
  Link2Off,
} from 'lucide-react';
import { CooldownStatus } from '../../../types/footage.types';
import { SystemSettings } from '../../../types/tag.types';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';
import { CleanPrefixedTitlesButton } from '../CleanPrefixedTitlesButton';
import { AnimatedMetricNumber } from './AnimatedMetricNumber';
import { ActiveScopeDescription, VaultMetricsSummary } from './vault.types';

export interface VaultHeaderKpiSectionProps {
  totalVaultCount: number;
  missingDriveCount?: number;
  brokenDriveCount?: number;
  vaultMetrics: VaultMetricsSummary;
  activeScopeDescription: ActiveScopeDescription;
  hasHierarchySelection: boolean;
  statusFilter: CooldownStatus | 'ALL';
  settings: SystemSettings;
  onStatusFilterChange: (status: CooldownStatus | 'ALL') => void;
  onClearHierarchySelection: () => void;
  onOpenStatusRuleModal?: () => void;
  onOpenThreeTierManager?: () => void;
  onOpenSourceSplitter?: () => void;
  onOpenDirectFootageModal?: () => void;
  onOpenGoogleDriveBatchModal?: () => void;
  onOpenSheetTagImportModal?: () => void;
  onOpenYouTubeDateSyncModal?: () => void;
  onOpenLineOaModal?: () => void;
  onOpenQuickDriveLinker?: () => void;
  onOpenDriveLinkAudit?: () => void;
}

export const VaultHeaderKpiSection: React.FC<VaultHeaderKpiSectionProps> = ({
  totalVaultCount,
  missingDriveCount = 0,
  brokenDriveCount = 0,
  vaultMetrics,
  activeScopeDescription,
  hasHierarchySelection,
  statusFilter,
  settings,
  onStatusFilterChange,
  onOpenGoogleDriveBatchModal,
  onOpenSheetTagImportModal,
  onOpenLineOaModal,
  onOpenQuickDriveLinker,
  onOpenDriveLinkAudit,
}) => {
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const mobileToolsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        mobileToolsRef.current &&
        !mobileToolsRef.current.contains(e.target as Node)
      ) {
        setIsMobileToolsOpen(false);
      }
    };
    if (isMobileToolsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileToolsOpen]);

  return (
    <div className="ios-glass-panel border border-white/90 rounded-2xl p-3 sm:p-4 space-y-2.5 sm:space-y-3">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        {/* Left: Mobile Scope Title + Desktop Clean Prefixed Titles Utility */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:hidden min-w-0">
            <Film className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="text-xs font-extrabold text-slate-800 truncate">
              {hasHierarchySelection ? activeScopeDescription.label : 'สรุปคลังฟุตเทจ'}
            </span>
          </div>
          <div className="hidden sm:block">
            <CleanPrefixedTitlesButton />
          </div>
        </div>

        {/* Right: Desktop Sync/Drive Buttons + Unified Vault Tools Menu */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop Primary Sync Buttons (sm:flex) */}
          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSheetTagImportModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-[#1C4824] bg-[#EEF5EE] hover:bg-[#E2EFE2] border border-[#BAD8BF] rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
              title="สตูดิโอซิงก์ตารางหลัก 10 คอลัมน์ (A–J): ฟุตเทจ + แท็ก 3 ชั้น + จัดอันดับ EP + วันที่เผยแพร่"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#3B6845] shrink-0" />
              <span>ซิงก์ Google Sheet</span>
            </button>

            <button
              type="button"
              onClick={onOpenGoogleDriveBatchModal}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-bold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200/90 hover:border-slate-300 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
              title="ดึงข้อมูลคลิปจากโฟลเดอร์ Google Drive"
            >
              <GoogleDriveIcon className="w-4 h-4 shrink-0" />
              <span>ดึงข้อมูลจาก Drive</span>
            </button>
          </div>

          {/* Unified Vault Tools Menu (Desktop & Mobile) */}
          <div className="relative" ref={mobileToolsRef}>
            <button
              type="button"
              onClick={() => setIsMobileToolsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer whitespace-nowrap shadow-2xs ${
                brokenDriveCount > 0
                  ? 'text-rose-900 bg-rose-50/90 hover:bg-rose-100/80 border-rose-200'
                  : 'text-slate-800 bg-slate-50 hover:bg-slate-100 border-slate-200/90'
              }`}
              aria-expanded={isMobileToolsOpen}
              aria-haspopup="menu"
              title="เครื่องมือจัดการคลังฟุตเทจ"
            >
              <Wrench
                className={`w-3.5 h-3.5 shrink-0 ${
                  brokenDriveCount > 0 ? 'text-rose-600' : 'text-indigo-600'
                }`}
              />
              <span>เครื่องมือคลัง</span>
              {brokenDriveCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-extrabold font-mono tabular-nums leading-none">
                  {brokenDriveCount.toLocaleString()}
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                  isMobileToolsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence>
              {isMobileToolsOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-1.5 w-68 ios-glass-popover rounded-2xl border border-white/95 p-1.5 z-40 space-y-1"
                >
                  {onOpenDriveLinkAudit && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileToolsOpen(false);
                        onOpenDriveLinkAudit();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-50 text-xs font-bold text-rose-900 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Link2Off className="w-4 h-4 text-rose-600 shrink-0" />
                        <span className="truncate">ตรวจลิงก์ Drive เสีย</span>
                      </span>
                      {brokenDriveCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-extrabold font-mono tabular-nums shrink-0">
                          {brokenDriveCount.toLocaleString()}
                        </span>
                      )}
                    </button>
                  )}

                  {onOpenLineOaModal && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileToolsOpen(false);
                        onOpenLineOaModal();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-emerald-50 text-xs font-bold text-emerald-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>เชื่อม LINE OA (Apps Script)</span>
                    </button>
                  )}

                  {missingDriveCount > 0 && onOpenQuickDriveLinker && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileToolsOpen(false);
                        onOpenQuickDriveLinker();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-amber-50 text-xs font-bold text-amber-900 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <FolderCheck className="w-4 h-4 text-amber-600 shrink-0" />
                      <span className="font-mono tabular-nums">
                        คิววางลิงก์ Drive ด่วน ({missingDriveCount})
                      </span>
                    </button>
                  )}

                  <div className="sm:hidden space-y-1 pt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileToolsOpen(false);
                        onOpenSheetTagImportModal?.();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#EEF5EE] text-xs font-bold text-[#1C4824] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#3B6845] shrink-0" />
                      <span>ซิงก์ Google Sheet</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsMobileToolsOpen(false);
                        onOpenGoogleDriveBatchModal?.();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <GoogleDriveIcon className="w-4 h-4 shrink-0" />
                      <span>ดึงข้อมูลจาก Google Drive</span>
                    </button>

                    <div className="pt-1 border-t border-slate-100 px-1">
                      <CleanPrefixedTitlesButton compact />
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 4 Clean KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
        {/* KPI 1: Total */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() => onStatusFilterChange('ALL')}
          className={`text-left p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border cursor-pointer ${
            statusFilter === 'ALL'
              ? 'bg-gradient-to-br from-sky-50/90 via-indigo-50/90 to-pink-50/80 text-indigo-950 border-indigo-300 ring-2 ring-indigo-200/60 shadow-xs'
              : 'bg-white/75 hover:bg-white border-white/90 text-slate-900 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`text-[11px] sm:text-xs font-bold flex items-center gap-1.5 min-w-0 ${
                statusFilter === 'ALL' ? 'text-indigo-800' : 'text-slate-600'
              }`}
            >
              <Film className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate whitespace-nowrap">
                {hasHierarchySelection ? activeScopeDescription.label : 'ทั้งหมด'}
              </span>
            </span>
            {hasHierarchySelection && (
              <span className="hidden sm:inline text-[11px] font-mono text-slate-400 tabular-nums shrink-0">
                <AnimatedMetricNumber value={totalVaultCount} prefix="/" />
              </span>
            )}
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline justify-between gap-1">
            <AnimatedMetricNumber
              value={vaultMetrics.total}
              className="text-xl sm:text-2xl font-extrabold tabular-nums"
            />
            <span className="text-[10px] sm:text-[11px] text-slate-500 whitespace-nowrap">
              คลิป
            </span>
          </div>
        </motion.button>

        {/* KPI 2: Ready Fresh */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() =>
            onStatusFilterChange(
              statusFilter === 'READY_FRESH' ? 'ALL' : 'READY_FRESH'
            )
          }
          className={`text-left p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border cursor-pointer ${
            statusFilter === 'READY_FRESH'
              ? 'bg-emerald-600 text-white border-emerald-600 ring-2 ring-emerald-300/60 shadow-sm'
              : 'bg-emerald-50/65 hover:bg-emerald-50/90 border-emerald-200/75 text-slate-900 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === 'READY_FRESH' ? 'text-white' : 'text-emerald-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>พร้อมใช้</span>
            </span>
            <span
              className={`hidden sm:inline text-[11px] font-mono tabular-nums whitespace-nowrap ${
                statusFilter === 'READY_FRESH' ? 'text-emerald-100' : 'text-emerald-700'
              }`}
            >
              พัก ≥{settings.greenReadyDays ?? 21}ว.
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline justify-between gap-1">
            <AnimatedMetricNumber
              value={vaultMetrics.readyFresh}
              className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                statusFilter === 'READY_FRESH' ? 'text-white' : 'text-emerald-700'
              }`}
            />
            <span
              className={`text-[10px] sm:text-[11px] font-mono tabular-nums whitespace-nowrap ${
                statusFilter === 'READY_FRESH' ? 'text-emerald-100' : 'text-emerald-700'
              }`}
            >
              <AnimatedMetricNumber value={vaultMetrics.usable} prefix="รวม " />
            </span>
          </div>
        </motion.button>

        {/* KPI 3: New Untouched */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() =>
            onStatusFilterChange(
              statusFilter === 'NEW_UNTOUCHED' ? 'ALL' : 'NEW_UNTOUCHED'
            )
          }
          className={`text-left p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border cursor-pointer ${
            statusFilter === 'NEW_UNTOUCHED'
              ? 'bg-sky-600 text-white border-sky-600 ring-2 ring-sky-300/60 shadow-sm'
              : 'bg-sky-50/65 hover:bg-sky-50/90 border-sky-200/75 text-slate-900 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === 'NEW_UNTOUCHED' ? 'text-white' : 'text-sky-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>คลิปใหม่</span>
            </span>
            <span
              className={`hidden sm:inline text-[11px] whitespace-nowrap ${
                statusFilter === 'NEW_UNTOUCHED' ? 'text-sky-100' : 'text-sky-700'
              }`}
            >
              ยังไม่เคยใช้
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline justify-between gap-1">
            <AnimatedMetricNumber
              value={vaultMetrics.newUntouched}
              className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                statusFilter === 'NEW_UNTOUCHED' ? 'text-white' : 'text-sky-700'
              }`}
            />
            <span
              className={`text-[10px] sm:text-[11px] whitespace-nowrap ${
                statusFilter === 'NEW_UNTOUCHED' ? 'text-sky-100' : 'text-sky-700'
              }`}
            >
              คลิป
            </span>
          </div>
        </motion.button>

        {/* KPI 4: In Cooldown */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.985 }}
          onClick={() =>
            onStatusFilterChange(
              statusFilter === 'RECENT_COOLDOWN' ? 'ALL' : 'RECENT_COOLDOWN'
            )
          }
          className={`text-left p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border cursor-pointer ${
            statusFilter === 'RECENT_COOLDOWN'
              ? 'bg-rose-600 text-white border-rose-600 ring-2 ring-rose-300/60 shadow-sm'
              : 'bg-rose-50/65 hover:bg-rose-50/90 border-rose-200/75 text-slate-900 shadow-2xs'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              className={`text-[11px] sm:text-xs font-bold flex items-center gap-1.5 whitespace-nowrap ${
                statusFilter === 'RECENT_COOLDOWN' ? 'text-white' : 'text-rose-800'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>ติดคูลดาวน์</span>
            </span>
            <span
              className={`hidden sm:inline text-[11px] font-mono tabular-nums whitespace-nowrap ${
                statusFilter === 'RECENT_COOLDOWN' ? 'text-rose-100' : 'text-rose-700'
              }`}
            >
              พัก &lt;{settings.cooldownDays}ว.
            </span>
          </div>
          <div className="mt-1 sm:mt-1.5 flex items-baseline justify-between gap-1">
            <AnimatedMetricNumber
              value={vaultMetrics.inCooldown}
              className={`text-xl sm:text-2xl font-extrabold tabular-nums ${
                statusFilter === 'RECENT_COOLDOWN' ? 'text-white' : 'text-rose-700'
              }`}
            />
            <span
              className={`text-[10px] sm:text-[11px] whitespace-nowrap ${
                statusFilter === 'RECENT_COOLDOWN' ? 'text-rose-100' : 'text-rose-700'
              }`}
            >
              คลิป
            </span>
          </div>
        </motion.button>
      </div>
    </div>
  );
};
