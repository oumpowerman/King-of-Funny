import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Download,
  Radio,
  RefreshCw,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { SyncHealthState } from '../../context/cms/useCMSSyncHealth';

interface OutboxNotice {
  ok: boolean;
  text: string;
}

interface SyncOverviewTabProps {
  syncHealth: SyncHealthState;
  currentDisplayVersion: string;
  latestDisplayVersion: string;
  isBusy: boolean;
  isBroadcastingForceSync: boolean;
  isHardReloading: boolean;
  outboxNotice: OutboxNotice | null;
  onSmartDelta: () => Promise<void>;
  onFullPull: () => Promise<void>;
  onBroadcastForceSyncAll: () => Promise<void>;
  onHardReloadBrowser: () => Promise<void>;
  onFlushOutbox: () => Promise<void>;
  onClearOutbox: () => Promise<void>;
  formatDateTimeThai: (iso: string | null) => string;
}

const COLLECTION_THAI_LABELS: Record<string, string> = {
  footages: 'ฟุตเทจ',
  episodes: 'ตอน 5 อันดับ',
  sources: 'คลิปต้นฉบับ',
  categories: 'หมวดหมู่/แท็ก',
  category_groups: 'กลุ่มหมวดหมู่',
  settings: 'ตั้งค่าระบบ',
};

function formatDiffLabel(diff: number | null): string {
  if (diff === null) return '—';
  if (diff === 0) return 'ตรงกัน';
  return diff > 0
    ? `Cloud +${diff.toLocaleString('th-TH')}`
    : `เครื่อง +${Math.abs(diff).toLocaleString('th-TH')}`;
}

export const SyncOverviewTab: React.FC<SyncOverviewTabProps> = ({
  syncHealth,
  currentDisplayVersion,
  latestDisplayVersion,
  isBusy,
  isBroadcastingForceSync,
  isHardReloading,
  outboxNotice,
  onSmartDelta,
  onFullPull,
  onBroadcastForceSyncAll,
  onHardReloadBrowser,
  onFlushOutbox,
  onClearOutbox,
  formatDateTimeThai,
}) => {
  const [confirmFullPull, setConfirmFullPull] = useState(false);
  const [confirmClearOutbox, setConfirmClearOutbox] = useState(false);

  const {
    isOnline,
    isQuotaExhausted,
    isManualSyncing,
    isOutdatedVersion,
    outbox,
    drift,
    lastReport,
  } = syncHealth;

  const estimatedFullPullReads =
    (drift.cloudFootage ?? drift.localFootage) +
    (drift.cloudEpisodes ?? drift.localEpisodes) +
    (drift.cloudSources ?? drift.localSources) +
    (drift.cloudCategories ?? drift.localCategories) +
    20;

  const comparisonRows = [
    {
      key: 'footage',
      label: 'ฟุตเทจทั้งหมด',
      local: drift.localFootage,
      cloud: drift.cloudFootage,
      diff: drift.cloudFootage === null ? null : drift.footageDiff,
    },
    {
      key: 'episodes',
      label: 'ตอน 5 อันดับ (EP)',
      local: drift.localEpisodes,
      cloud: drift.cloudEpisodes,
      diff: drift.cloudEpisodes === null ? null : drift.episodeDiff,
    },
    {
      key: 'sources',
      label: 'คลิปต้นฉบับ',
      local: drift.localSources,
      cloud: drift.cloudSources,
      diff: drift.cloudSources === null ? null : drift.sourceDiff,
    },
    {
      key: 'categories',
      label: 'หมวดหมู่แท็ก',
      local: drift.localCategories,
      cloud: drift.cloudCategories,
      diff: drift.cloudCategories === null ? null : drift.categoryDiff,
    },
  ];

  return (
    <div className="space-y-3.5">
      {/* Contextual Alerts (only shown when actionable) */}
      {(!isOnline || isQuotaExhausted) && (
        <div className="rounded-xl bg-rose-50/90 border border-rose-200 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-rose-900">
          <CloudOff className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="min-w-0 leading-snug">
            {!isOnline
              ? 'กำลังออฟไลน์ — งานที่แก้จะบันทึกในคิวเครื่องและส่งขึ้น Cloud อัตโนมัติเมื่อต่อเน็ต'
              : 'โควตาอ่านข้อมูลชั่วคราวเต็ม — ข้อมูลในเครื่องยังใช้งานได้ปกติ'}
          </span>
        </div>
      )}

      {isOutdatedVersion && (
        <div className="rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-semibold truncate font-mono tabular-nums">
              พบเวอร์ชันใหม่ ({currentDisplayVersion} → {latestDisplayVersion})
            </span>
          </div>
          <button
            type="button"
            onClick={() => void onHardReloadBrowser()}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw
              className={`w-3.5 h-3.5 ${isHardReloading ? 'animate-spin' : ''}`}
            />
            <span>{isHardReloading ? 'กำลังอัปเดต...' : 'อัปเดตตอนนี้'}</span>
          </button>
        </div>
      )}

      {(outbox.count > 0 || outboxNotice) && (
        <div className="rounded-xl bg-amber-50/80 border border-amber-200/90 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
              <UploadCloud className="w-4 h-4 text-amber-700 shrink-0" />
              <span className="font-mono tabular-nums">
                คิวรอส่งขึ้น Cloud ({outbox.count.toLocaleString('th-TH')} รายการ)
              </span>
            </div>

            {outbox.count > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void onFlushOutbox()}
                  disabled={isBusy || !isOnline}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-[11px] font-bold transition-colors cursor-pointer"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>{outbox.isFlushing ? 'กำลังส่ง...' : 'ส่งคิวตอนนี้'}</span>
                </button>

                {!confirmClearOutbox ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClearOutbox(true)}
                    disabled={isBusy}
                    title="ล้างรายการค้างส่งในเครื่อง"
                    aria-label="ล้างรายการค้างส่งในเครื่อง"
                    className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-700 border border-amber-200 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClearOutbox(false);
                        void onClearOutbox();
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      ยืนยันล้าง
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearOutbox(false)}
                      className="px-2 py-1 rounded-lg bg-white text-slate-600 border border-slate-200 text-[11px] font-semibold cursor-pointer"
                    >
                      ยกเลิก
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {outbox.items.length > 0 && (
            <div className="divide-y divide-amber-200/60 border-t border-amber-200/70 pt-1.5 max-h-24 overflow-y-auto scrollbar-thin">
              {outbox.items.slice(0, 6).map((item) => (
                <div
                  key={item.opKey}
                  className="py-1 flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="text-slate-700 truncate min-w-0">
                    <span className="font-semibold">
                      {item.action === 'delete' ? 'ลบ' : 'บันทึก'}
                    </span>{' '}
                    {COLLECTION_THAI_LABELS[item.collection] || item.collection}{' '}
                    · <span className="font-mono text-slate-500">{item.entityId}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[10px] text-amber-800 shrink-0">
                    {item.retryCount}x
                  </span>
                </div>
              ))}
              {outbox.items.length > 6 && (
                <div className="pt-1 text-[11px] text-amber-800 font-medium text-center font-mono tabular-nums">
                  +{outbox.items.length - 6} รายการ
                </div>
              )}
            </div>
          )}

          {outbox.lastFlushError && (
            <div className="text-[11px] text-rose-700 truncate" title={outbox.lastFlushError}>
              {outbox.lastFlushError}
            </div>
          )}

          {outboxNotice && (
            <div
              className={`text-[11px] font-semibold ${
                outboxNotice.ok ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {outboxNotice.text}
            </div>
          )}
        </div>
      )}

      {/* Flat Single-Elevation Comparison Table */}
      <div className="bg-white/85 border border-slate-200/90 rounded-2xl overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800">
            ยอดข้อมูลเทียบ Cloud
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
              drift.hasDrift ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {drift.hasDrift ? (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{drift.hasDrift ? 'พบส่วนต่าง' : 'ตรงกัน'}</span>
          </span>
        </div>

        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-slate-500 bg-slate-50/60">
              <th className="text-left font-semibold px-3.5 py-2">หมวดข้อมูล</th>
              <th className="text-right font-semibold px-2.5 py-2">ในเครื่อง</th>
              <th className="text-right font-semibold px-2.5 py-2">Cloud</th>
              <th className="text-right font-semibold px-3.5 py-2">ส่วนต่าง</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {comparisonRows.map((row) => {
              const isMismatch = row.diff !== null && row.diff !== 0;
              return (
                <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-3.5 py-2.5 font-medium text-slate-800">
                    {row.label}
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {row.local.toLocaleString('th-TH')}
                  </td>
                  <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-slate-600">
                    {row.cloud === null ? '—' : row.cloud.toLocaleString('th-TH')}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold ${
                      isMismatch ? 'text-amber-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatDiffLabel(row.diff)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Sync Controls — Single Canonical Button per Action */}
      <div className="bg-white/85 border border-slate-200/90 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirmFullPull(false);
              void onSmartDelta();
            }}
            disabled={isBusy || !isOnline}
            title="ดึงเฉพาะรายการที่เปลี่ยนแปลงล่าสุด (ประหยัดและเร็วที่สุด)"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl ios-primary-btn disabled:opacity-50 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${
                isManualSyncing ? 'animate-spin' : ''
              }`}
            />
            <span>{isManualSyncing ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลล่าสุด'}</span>
          </button>

          <div className="grid grid-cols-3 sm:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmFullPull((prev) => !prev)}
              disabled={isBusy || !isOnline}
              title="ดึงข้อมูลทั้งหมดจาก Cloud มาทับแคชเครื่องนี้ใหม่"
              aria-label="ดึงข้อมูลทั้งหมดจาก Cloud"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 disabled:opacity-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ดึงทั้งหมด</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setConfirmFullPull(false);
                void onBroadcastForceSyncAll();
              }}
              disabled={isBusy || !isOnline}
              title="ส่งสัญญาณให้ทุกเบราว์เซอร์ที่เปิดอยู่ดึงข้อมูลล่าสุดพร้อมกัน"
              aria-label="สั่งทุกเครื่องซิงก์พร้อมกัน"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100/80 disabled:opacity-50 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Radio
                className={`w-3.5 h-3.5 shrink-0 ${
                  isBroadcastingForceSync ? 'animate-spin' : ''
                }`}
              />
              <span className="truncate">
                {isBroadcastingForceSync ? 'กำลังส่ง...' : 'ซิงก์ทุกเครื่อง'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void onHardReloadBrowser()}
              disabled={isBusy}
              title="ล้างแคชเบราว์เซอร์นี้และโหลดแอปเวอร์ชันล่าสุดใหม่"
              aria-label="ล้างแคชและโหลดใหม่"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw
                className={`w-3.5 h-3.5 shrink-0 ${
                  isHardReloading ? 'animate-spin' : ''
                }`}
              />
              <span className="truncate">
                {isHardReloading ? 'รีโหลด...' : 'ล้างแคช'}
              </span>
            </button>
          </div>
        </div>

        {/* Inline Full Pull Confirmation */}
        {confirmFullPull && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-amber-900 min-w-0">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="leading-snug">
                อ่าน{' '}
                <strong className="font-mono tabular-nums">
                  ~{estimatedFullPullReads.toLocaleString('th-TH')}
                </strong>{' '}
                รายการจาก Cloud มาแทนที่แคชเครื่องนี้
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setConfirmFullPull(false);
                  void onFullPull();
                }}
                disabled={isBusy}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                ยืนยัน
              </button>
              <button
                type="button"
                onClick={() => setConfirmFullPull(false)}
                className="px-2.5 py-1.5 rounded-lg bg-white text-slate-600 border border-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {/* Last Manual Sync Result */}
        {lastReport && (
          <div
            className={`rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs ${
              lastReport.ok
                ? 'bg-emerald-50/75 border-emerald-200 text-emerald-900'
                : 'bg-rose-50/75 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {lastReport.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span className="font-medium truncate">{lastReport.message}</span>
            </div>
            <span className="text-[11px] opacity-75 font-mono tabular-nums shrink-0">
              {formatDateTimeThai(lastReport.syncedAt)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
