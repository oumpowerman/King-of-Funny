import React, { useState, useEffect } from 'react';
import {
  Database,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Trash2,
  Tv,
  ExternalLink,
  Sliders,
  ShieldCheck,
  Cloud,
  Check,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  SupabaseConnectionConfig,
  SupabaseChannelPreset,
  SUPABASE_CONTENT_STATUSES,
  SUPABASE_TARGET_PLATFORMS,
} from '../../types/supabaseSync.types';
import {
  getSafeKontentSupabaseHost,
  isKontentSupabaseEnvConfigured,
  loadSupabaseConfig,
  normalizeSupabaseConfig,
  saveSupabaseConfig,
  testSupabaseConnection,
} from '../../services/supabaseService';
import { isCmsSupabaseConfigured } from '../../firebase/cmsSupabaseConfig';
import { firestoreService } from '../../firebase/firestoreService';
import { isValidUUID } from '../../utils/supabasePayloadMapper';

interface SupabaseConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved?: (config: SupabaseConnectionConfig) => void;
}

export const SupabaseConfigModal: React.FC<SupabaseConfigModalProps> = ({
  isOpen,
  onClose,
  onConfigSaved,
}) => {
  const [config, setConfig] =
    useState<SupabaseConnectionConfig>(loadSupabaseConfig);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    message: string;
    detectedChannels?: Array<{ id: string; name: string }>;
  } | null>(null);

  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelId, setNewChannelId] = useState('');
  const [showAddChannel, setShowAddChannel] = useState(false);

  const isEnvLocked = isKontentSupabaseEnvConfigured();
  const safeHost = getSafeKontentSupabaseHost(config);

  useEffect(() => {
    if (isOpen) {
      const current = loadSupabaseConfig();
      setConfig(current);
      setTestResult(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (!isCmsSupabaseConfigured() && isKontentSupabaseEnvConfigured()) {
      return;
    }
    const unsub = firestoreService.subscribeSupabaseConfig(
      (cloudConfig) => {
        if (
          cloudConfig &&
          (cloudConfig.url ||
            cloudConfig.anonKey ||
            isKontentSupabaseEnvConfigured())
        ) {
          const normalized = normalizeSupabaseConfig(cloudConfig);
          saveSupabaseConfig(normalized, false);
          setConfig(normalized);
        }
      },
      (err) => {
        console.warn('Supabase cloud config subscription warning:', err);
      }
    );
    return () => unsub();
  }, [isOpen]);

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await testSupabaseConnection(config);
      setTestResult(res);

      if (res.detectedChannels && res.detectedChannels.length > 0) {
        setConfig((prev) => {
          const existingIds = new Set(prev.channels.map((c) => c.id));
          const newChannels: SupabaseChannelPreset[] = [...prev.channels];
          res.detectedChannels?.forEach((dc) => {
            if (!existingIds.has(dc.id)) {
              newChannels.push({ id: dc.id, name: dc.name });
            }
          });
          return { ...prev, channels: newChannels };
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = () => {
    saveSupabaseConfig(config, true);
    onConfigSaved?.(config);
    onClose();
  };

  const handleAddChannel = () => {
    if (!newChannelId.trim()) return;
    const item: SupabaseChannelPreset = {
      id: newChannelId.trim(),
      name: newChannelName.trim() || `ช่อง ${newChannelId.trim().slice(0, 8)}`,
    };
    setConfig((prev) => ({
      ...prev,
      channels: [...prev.channels, item],
      targetChannelId: prev.targetChannelId || item.id,
    }));
    setNewChannelName('');
    setNewChannelId('');
    setShowAddChannel(false);
  };

  const handleRemoveChannel = (channelId: string) => {
    setConfig((prev) => ({
      ...prev,
      channels: prev.channels.filter((c) => c.id !== channelId),
      targetChannelId:
        prev.targetChannelId === channelId ? '' : prev.targetChannelId,
    }));
  };

  const isChannelIdValid =
    !config.targetChannelId || isValidUUID(config.targetChannelId);

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      icon={<Database className="w-4 h-4 text-indigo-600" />}
      title="ตั้งค่าเชื่อมต่อ Kontent OS"
      badge={
        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/80 font-semibold">
          <Cloud className="w-3 h-3 text-sky-500" />
          <span>ซิงก์ทีมอัตโนมัติ</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-between w-full gap-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={isTesting || !config.url || !config.anonKey}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-sky-50 hover:bg-sky-100/80 text-sky-700 border border-sky-200/80 transition-colors cursor-pointer disabled:opacity-45"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`}
            />
            <span>{isTesting ? 'กำลังทดสอบ...' : 'ทดสอบเชื่อมต่อ'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white shadow-xs transition-colors cursor-pointer"
            >
              บันทึกการตั้งค่า
            </button>
          </div>
        </div>
      }
    >
      <div className="p-4 sm:p-5 space-y-4 text-sm text-slate-700">
        {/* Test Connection Result */}
        {testResult && (
          <div
            className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
              testResult.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {testResult.success ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="font-bold">{testResult.message}</div>
              {testResult.detectedChannels && (
                <div className="mt-0.5 text-[11px] opacity-80 font-mono tabular-nums">
                  พบ {testResult.detectedChannels.length} ช่องในตาราง channels
                </div>
              )}
            </div>
          </div>
        )}

        {/* 1. API Credentials */}
        <section className="p-4 rounded-2xl bg-stone-50/75 border border-stone-200/80 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">ข้อมูลเชื่อมต่อ Supabase</span>
            </span>
            <a
              href="https://supabase.com/dashboard"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1 shrink-0"
            >
              <span>Dashboard</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {isEnvLocked && (
            <div className="px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="font-medium truncate">
                ใช้ค่าจาก Vercel ENV อัตโนมัติ
                {safeHost ? (
                  <span className="font-mono text-emerald-700"> · {safeHost}</span>
                ) : null}
              </span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-stone-500 block">
              Project URL
            </label>
            <input
              type="text"
              readOnly={isEnvLocked}
              value={config.url}
              onChange={(e) => {
                if (isEnvLocked) return;
                setConfig((prev) => ({ ...prev, url: e.target.value }));
              }}
              placeholder="https://your-project.supabase.co"
              className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                isEnvLocked
                  ? 'border-stone-200 bg-stone-100/80 text-stone-600 cursor-not-allowed'
                  : 'border-indigo-100 bg-white text-slate-800 focus:ring-2 focus:ring-indigo-200/70'
              }`}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-stone-500 block">
              API Key (Anon / Service Role)
            </label>
            <input
              type="password"
              readOnly={isEnvLocked}
              value={isEnvLocked ? '••••••••••••••••••••••••••••••••' : config.anonKey}
              onChange={(e) => {
                if (isEnvLocked) return;
                setConfig((prev) => ({ ...prev, anonKey: e.target.value }));
              }}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
              className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                isEnvLocked
                  ? 'border-stone-200 bg-stone-100/80 text-stone-600 cursor-not-allowed'
                  : 'border-indigo-100 bg-white text-slate-800 focus:ring-2 focus:ring-indigo-200/70'
              }`}
            />
          </div>
        </section>

        {/* 2. Target Channels */}
        <section className="p-4 rounded-2xl bg-slate-50/70 border border-indigo-100/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Tv className="w-4 h-4 text-sky-500" />
              <span>ช่องปลายทาง (channel_id)</span>
            </span>
            <button
              type="button"
              onClick={() => setShowAddChannel((prev) => !prev)}
              className="text-xs text-indigo-600 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มช่อง</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {config.channels.map((ch) => {
              const isSelected = config.targetChannelId === ch.id;
              return (
                <div
                  key={ch.id || 'none'}
                  onClick={() =>
                    setConfig((prev) => ({
                      ...prev,
                      targetChannelId: ch.id,
                    }))
                  }
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-50/80 border-indigo-300 text-indigo-800 font-semibold'
                      : 'bg-white border-indigo-100/80 text-slate-700 hover:bg-indigo-50/30'
                  }`}
                >
                  <div className="truncate min-w-0 pr-2">
                    <div className="truncate">{ch.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {ch.id || 'ยังไม่ระบุ UUID'}
                    </div>
                  </div>
                  {config.channels.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveChannel(ch.id);
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer shrink-0"
                      title="ลบช่องนี้"
                      aria-label={`ลบช่อง ${ch.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {showAddChannel && (
            <div className="p-3 rounded-xl bg-white border border-indigo-100 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="ชื่อช่อง"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-indigo-100 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-200/70"
                />
                <input
                  type="text"
                  placeholder="Channel UUID"
                  value={newChannelId}
                  onChange={(e) => setNewChannelId(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-indigo-100 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-200/70"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddChannel(false)}
                  className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  onClick={handleAddChannel}
                  disabled={!newChannelId.trim()}
                  className="px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-45 cursor-pointer"
                >
                  เพิ่มช่อง
                </button>
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-500 block">
              Channel UUID หลัก
            </label>
            <input
              type="text"
              value={config.targetChannelId}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  targetChannelId: e.target.value,
                }))
              }
              placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none focus:ring-2 ${
                isChannelIdValid
                  ? 'border-indigo-100 bg-white text-slate-800 focus:ring-indigo-200/70'
                  : 'border-rose-300 bg-rose-50/50 text-rose-800 focus:ring-rose-200'
              }`}
            />
            {!isChannelIdValid && (
              <span className="text-[10.5px] text-rose-600 block">
                รูปแบบ UUID ไม่ถูกต้อง
              </span>
            )}
          </div>
        </section>

        {/* 3. Field Defaults */}
        <section className="p-4 rounded-2xl bg-slate-50/70 border border-indigo-100/80 space-y-3.5">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-pink-500" />
            <span>ค่าเริ่มต้นการส่งออก</span>
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 block">
                สถานะเริ่มต้น
              </label>
              <select
                value={config.defaultStatus}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultStatus: e.target.value,
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-indigo-100 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200/70"
              >
                {SUPABASE_CONTENT_STATUSES.map((statusVal) => (
                  <option key={statusVal} value={statusVal}>
                    {statusVal}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-500 block">
                โหมดคำบรรยาย
              </label>
              <select
                value={config.defaultDescriptionMode}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultDescriptionMode: e.target
                      .value as SupabaseConnectionConfig['defaultDescriptionMode'],
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-indigo-100 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-200/70"
              >
                <option value="AUTO">AUTO (สรุปหมวดหมู่/แท็กอัตโนมัติ)</option>
                <option value="EMPTY">EMPTY (เว้นว่างเป็น null)</option>
              </select>
            </div>
          </div>

          {/* Default Platforms */}
          <div className="space-y-1.5 pt-2.5 border-t border-indigo-100/70">
            <span className="text-[11px] font-semibold text-slate-500 block">
              แพลตฟอร์มปลายทางเริ่มต้น
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SUPABASE_TARGET_PLATFORMS.map((plat) => {
                const isSelected = (
                  config.defaultTargetPlatforms || []
                ).includes(plat.id);
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() => {
                      setConfig((prev) => {
                        const currentList = prev.defaultTargetPlatforms || [];
                        const newList = isSelected
                          ? currentList.filter((p) => p !== plat.id)
                          : [...currentList, plat.id];
                        return {
                          ...prev,
                          defaultTargetPlatforms:
                            newList.length > 0 ? newList : [plat.id],
                        };
                      });
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                      isSelected
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3" />}
                    <span>{plat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Switches */}
          <div className="pt-2.5 border-t border-indigo-100/70 divide-y divide-indigo-100/60">
            <div className="py-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">
                แนบฟุตเทจ 5 อันดับใน assets
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={config.defaultIncludeAssets}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultIncludeAssets: !prev.defaultIncludeAssets,
                  }))
                }
                className={`w-10 h-5.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors shrink-0 ${
                  config.defaultIncludeAssets ? 'bg-indigo-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${
                    config.defaultIncludeAssets
                      ? 'translate-x-4.5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="py-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">
                ส่งค่า Pillar เริ่มต้น
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={config.defaultIncludePillar}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultIncludePillar: !prev.defaultIncludePillar,
                  }))
                }
                className={`w-10 h-5.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors shrink-0 ${
                  config.defaultIncludePillar ? 'bg-indigo-500' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${
                    config.defaultIncludePillar
                      ? 'translate-x-4.5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="py-2 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700">
                ส่งค่า Category เริ่มต้น
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={config.defaultIncludeCategory}
                onClick={() =>
                  setConfig((prev) => ({
                    ...prev,
                    defaultIncludeCategory: !prev.defaultIncludeCategory,
                  }))
                }
                className={`w-10 h-5.5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors shrink-0 ${
                  config.defaultIncludeCategory
                    ? 'bg-indigo-500'
                    : 'bg-slate-300'
                }`}
              >
                <span
                  className={`bg-white w-4 h-4 rounded-full shadow-xs transition-transform ${
                    config.defaultIncludeCategory
                      ? 'translate-x-4.5'
                      : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>
      </div>
    </BaseModal>
  );
};
