import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  SyncConflictRecord,
  SyncHistoryEntry,
  syncHistoryService,
} from '../../services/syncHistoryService';

interface SyncHistoryCardProps {
  currentLocalCounts?: {
    footage: number;
    episodes: number;
    sources: number;
  };
  currentCloudCounts?: {
    footage: number | null;
    episodes: number | null;
    sources: number | null;
  };
  hasActiveDrift?: boolean;
}

const SYNC_TYPE_LABELS: Record<SyncHistoryEntry['type'], string> = {
  push_seed: 'Master Push',
  full: 'Full Pull',
  smart_sync: 'Sync Pulse',
  delta: 'Delta Sync',
  outbox_flush: 'Outbox Flush',
};

export const SyncHistoryCard: React.FC<SyncHistoryCardProps> = ({
  currentLocalCounts,
  currentCloudCounts,
  hasActiveDrift = false,
}) => {
  const [activeTab, setActiveTab] = useState<'success' | 'conflicts'>('success');
  const [last5Syncs, setLast5Syncs] = useState<SyncHistoryEntry[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const loadData = () => {
    setLast5Syncs(syncHistoryService.getLast5SuccessfulSyncs());
    setConflicts(syncHistoryService.getConflicts());
  };

  useEffect(() => {
    loadData();
    const unsub = syncHistoryService.subscribe(loadData);
    return () => unsub();
  }, []);

  const formatDateTimeThai = (isoString: string): string => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString('th-TH', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const activeConflicts = conflicts.filter((c) => !c.isResolved);

  const handleCopyDebugData = () => {
    const debugPayload = {
      timestamp: new Date().toISOString(),
      currentLocalCounts,
      currentCloudCounts,
      hasActiveDrift,
      last5Syncs,
      conflicts,
    };
    void navigator.clipboard.writeText(JSON.stringify(debugPayload, null, 2));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleConfirmClear = () => {
    syncHistoryService.clearAll();
    setConfirmClear(false);
  };

  return (
    <div className="bg-white/85 border border-slate-200/90 rounded-2xl overflow-hidden">
      {/* Slim Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800 truncate">
          ประวัติซิงก์ล่าสุด &amp; ข้อขัดแย้ง
        </span>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCopyDebugData}
            title="คัดลอกข้อมูลดีบั๊ก (JSON)"
            aria-label="คัดลอกข้อมูลดีบั๊ก"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 border border-transparent hover:border-slate-200 transition-colors cursor-pointer"
          >
            {isCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              title="ล้างประวัติซิงก์ทั้งหมด"
              aria-label="ล้างประวัติซิงก์ทั้งหมด"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
              >
                ยืนยันล้าง
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2 py-1 rounded-lg bg-white text-slate-600 border border-slate-200 text-[11px] font-semibold cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex border-b border-slate-100 bg-slate-50/50 px-3.5 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('success')}
          className={`flex items-center gap-1.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'success'
              ? 'border-indigo-500 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>ซิงก์ล่าสุด</span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500">
            ({last5Syncs.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('conflicts')}
          className={`flex items-center gap-1.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'conflicts'
              ? 'border-indigo-500 text-indigo-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <AlertTriangle
            className={`w-3.5 h-3.5 shrink-0 ${
              activeConflicts.length > 0 || hasActiveDrift
                ? 'text-amber-600'
                : 'text-slate-400'
            }`}
          />
          <span>ข้อขัดแย้ง</span>
          <span
            className={`font-mono tabular-nums text-[11px] ${
              activeConflicts.length > 0
                ? 'text-rose-700 font-bold'
                : 'text-slate-500'
            }`}
          >
            ({activeConflicts.length})
          </span>
        </button>
      </div>

      {/* Tab 1: Last 5 Successful Syncs */}
      {activeTab === 'success' && (
        <div className="divide-y divide-slate-100">
          {last5Syncs.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-xs">
              ยังไม่มีประวัติการซิงก์
            </div>
          ) : (
            last5Syncs.map((item) => (
              <div
                key={item.id}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-slate-800 truncate">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-slate-400">·</span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {SYNC_TYPE_LABELS[item.type]}
                    </span>
                    {item.durationMs !== undefined && (
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                        {item.durationMs}ms
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {item.message}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-mono tabular-nums text-[11px] text-slate-700">
                    {formatDateTimeThai(item.timestamp)}
                  </div>
                  {(item.upsertedCount > 0 || item.deletedCount > 0) && (
                    <div className="font-mono tabular-nums text-[10px] space-x-1.5">
                      {item.upsertedCount > 0 && (
                        <span className="text-emerald-700 font-semibold">
                          +{item.upsertedCount}
                        </span>
                      )}
                      {item.deletedCount > 0 && (
                        <span className="text-rose-700 font-semibold">
                          -{item.deletedCount}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 2: Conflicts & Consistency */}
      {activeTab === 'conflicts' && (
        <div className="p-3.5 space-y-3">
          {!hasActiveDrift && activeConflicts.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-emerald-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-semibold">
                ข้อมูลในเครื่องตรงกับ Cloud 100%
              </span>
            </div>
          ) : (
            <div className="flex items-start gap-2 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-semibold">
                  ยอดในเครื่องต่างจาก Cloud ชั่วคราว
                </div>
                {currentLocalCounts && currentCloudCounts && (
                  <div className="text-[11px] font-mono tabular-nums text-amber-800 mt-0.5">
                    ฟุตเทจ {currentLocalCounts.footage}/{currentCloudCounts.footage ?? '—'} · EP{' '}
                    {currentLocalCounts.episodes}/{currentCloudCounts.episodes ?? '—'} · ต้นฉบับ{' '}
                    {currentLocalCounts.sources}/{currentCloudCounts.sources ?? '—'}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="border-t border-slate-100 pt-2.5">
            {conflicts.length === 0 ? (
              <div className="text-center py-3 text-slate-400 text-xs">
                ไม่เคยมีประวัติข้อขัดแย้ง
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {conflicts.map((conf) => (
                  <div key={conf.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {conf.isResolved ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        )}
                        <span className="font-semibold text-slate-800 truncate">
                          {conf.diffSummary}
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0">
                        {formatDateTimeThai(conf.detectedAt)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-600 pl-5">
                      <span>
                        เครื่อง {conf.localCounts.footage} / {conf.localCounts.episodes} EP
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-300 shrink-0" />
                      <span>
                        Cloud {conf.cloudCounts.footage ?? '—'} /{' '}
                        {conf.cloudCounts.episodes ?? '—'} EP
                      </span>
                    </div>

                    {conf.resolutionNote && (
                      <div className="text-[11px] text-emerald-700 pl-5 truncate">
                        แก้ไขแล้ว: {conf.resolutionNote}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
