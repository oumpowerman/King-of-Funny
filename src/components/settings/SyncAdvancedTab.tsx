import React, { useState } from 'react';
import { ChevronDown, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { CmsSupabaseSetupPanel } from './CmsSupabaseSetupPanel';

interface SyncAdvancedTabProps {
  localCounts: {
    footage: number;
    episodes: number;
    sources: number;
    categories: number;
  };
  isBusy: boolean;
  isOnline: boolean;
  isSeedingToCloud: boolean;
  onMigrateLocalToSupabase: () => Promise<unknown>;
  onRefreshAfterSetup: () => Promise<unknown>;
  onConfirmSeedToCloud: () => Promise<void>;
  onOpenClearClips: () => void;
}

export const SyncAdvancedTab: React.FC<SyncAdvancedTabProps> = ({
  localCounts,
  isBusy,
  isOnline,
  isSeedingToCloud,
  onMigrateLocalToSupabase,
  onRefreshAfterSetup,
  onConfirmSeedToCloud,
  onOpenClearClips,
}) => {
  const [showVaultTools, setShowVaultTools] = useState(false);
  const [confirmPushSeed, setConfirmPushSeed] = useState(false);

  return (
    <div className="space-y-3.5">
      <CmsSupabaseSetupPanel
        localCounts={localCounts}
        isSeedingToCloud={isSeedingToCloud}
        onMigrateLocalToSupabase={onMigrateLocalToSupabase}
        onRefreshAfterSetup={onRefreshAfterSetup}
      />

      {/* Collapsible Master Push & Clear Vault (Collapsed by Default) */}
      <div className="bg-white/85 border border-slate-200/90 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => {
            setShowVaultTools((prev) => !prev);
            setConfirmPushSeed(false);
          }}
          className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-700 hover:bg-slate-50/80 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="truncate">จัดการคลังขั้นสูง (ตั้งเครื่องนี้เป็นหลัก / ล้างคลิป)</span>
          </span>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
              showVaultTools ? 'rotate-180' : ''
            }`}
          />
        </button>

        {showVaultTools && (
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {/* Master Local-to-Cloud Push */}
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800">
                  ตั้งเครื่องนี้เป็นหลักขึ้น Cloud
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                  ใช้ข้อมูลในเครื่องนี้ทับข้อมูลบน Cloud ทั้งหมด
                </p>
              </div>

              {!confirmPushSeed ? (
                <button
                  type="button"
                  onClick={() => setConfirmPushSeed(true)}
                  disabled={isBusy || !isOnline}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-50 disabled:opacity-50 text-slate-700 hover:text-rose-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>อัปโหลดทับ Cloud</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmPushSeed(false);
                      void onConfirmSeedToCloud();
                    }}
                    disabled={isBusy}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isSeedingToCloud ? 'กำลังอัปโหลด...' : 'ยืนยันทับ Cloud'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmPushSeed(false)}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-slate-600 border border-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    ยกเลิก
                  </button>
                </div>
              )}
            </div>

            {/* Clear Clips Vault */}
            <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-rose-50/40">
              <div className="min-w-0">
                <div className="text-xs font-bold text-rose-950">
                  ล้างคลังคลิปทั้งหมด
                </div>
                <p className="text-[11px] text-rose-900/75 mt-0.5 font-mono tabular-nums leading-snug">
                  ลบฟุตเทจ {localCounts.footage.toLocaleString('th-TH')} · ต้นฉบับ{' '}
                  {localCounts.sources.toLocaleString('th-TH')} · EP{' '}
                  {localCounts.episodes.toLocaleString('th-TH')} (เก็บแท็ก 3 ชั้นไว้)
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenClearClips}
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-rose-600 disabled:opacity-50 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ล้างคลังคลิป</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
