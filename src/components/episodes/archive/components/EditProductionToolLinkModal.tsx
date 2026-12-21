import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clapperboard,
  Copy,
  Database,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mic,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { BaseModal } from '../../../ui/BaseModal';
import {
  DEFAULT_PRODUCTION_TOOL_LINKS,
  extractSafeHostname,
  normalizeProductionToolUrl,
  PRODUCTION_TOOL_ORDER,
  type ProductionToolKey,
  type ProductionToolLinksMap,
} from '../../../../types/productionTools.types';
import { PRODUCTION_TOOL_LINKS_SQL } from '../../../../constants/productionToolLinksSql';

interface EditProductionToolLinkModalProps {
  isOpen: boolean;
  initialToolKey: ProductionToolKey;
  links: ProductionToolLinksMap;
  needsSqlMigration: boolean;
  onClose: () => void;
  onSave: (params: {
    toolKey: ProductionToolKey;
    url: string | null;
    label: string;
    expectedVersion: number;
  }) => Promise<void>;
  onReload: () => Promise<ProductionToolLinksMap | void>;
}

const TOOL_UI_META: Record<
  ProductionToolKey,
  {
    defaultLabel: string;
    placeholderUrl: string;
    icon: React.ReactNode;
    activeTabClass: string;
  }
> = {
  VOICEOVER: {
    defaultLabel: 'เจนเสียง',
    placeholderUrl: 'https://elevenlabs.io',
    icon: <Mic className="w-3.5 h-3.5 shrink-0" />,
    activeTabClass: 'bg-sky-50/95 text-sky-900 border-sky-200/90',
  },
  COVER: {
    defaultLabel: 'ทำปก',
    placeholderUrl: 'https://www.canva.com',
    icon: <ImageIcon className="w-3.5 h-3.5 shrink-0" />,
    activeTabClass: 'bg-pink-50/95 text-pink-900 border-pink-200/90',
  },
  INTRO: {
    defaultLabel: 'ทำ Intro',
    placeholderUrl: 'https://www.capcut.com',
    icon: <Clapperboard className="w-3.5 h-3.5 shrink-0" />,
    activeTabClass: 'bg-emerald-50/95 text-emerald-900 border-emerald-200/90',
  },
};

function formatThaiTimestamp(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('th-TH', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return null;
  }
}

export const EditProductionToolLinkModal: React.FC<
  EditProductionToolLinkModalProps
> = ({
  isOpen,
  initialToolKey,
  links,
  needsSqlMigration,
  onClose,
  onSave,
  onReload,
}) => {
  const [activeKey, setActiveKey] = useState<ProductionToolKey>(initialToolKey);
  const [urlInput, setUrlInput] = useState<string>('');
  const [labelInput, setLabelInput] = useState<string>('');
  const [isSaving, setIsSaving] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const urlInputRef = useRef<HTMLInputElement>(null);
  const linksRef = useRef(links);
  linksRef.current = links;

  const syncFormForKey = useCallback(
    (key: ProductionToolKey, sourceLinks: ProductionToolLinksMap) => {
      const current = sourceLinks[key] || DEFAULT_PRODUCTION_TOOL_LINKS[key];
      setUrlInput(current.url || '');
      setLabelInput(current.label || DEFAULT_PRODUCTION_TOOL_LINKS[key].label);
      setErrorMessage(null);
      setSavedNotice(null);
    },
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    setActiveKey(initialToolKey);
    syncFormForKey(initialToolKey, linksRef.current);
    const focusTimer = window.setTimeout(() => {
      urlInputRef.current?.focus();
      urlInputRef.current?.select();
    }, 60);
    return () => window.clearTimeout(focusTimer);
  }, [isOpen, initialToolKey, syncFormForKey]);

  const handleSelectTab = (nextKey: ProductionToolKey) => {
    setActiveKey(nextKey);
    syncFormForKey(nextKey, links);
    window.setTimeout(() => {
      urlInputRef.current?.focus();
      urlInputRef.current?.select();
    }, 30);
  };

  const activeRecord = links[activeKey] || DEFAULT_PRODUCTION_TOOL_LINKS[activeKey];
  const activeMeta = TOOL_UI_META[activeKey];
  const liveValidation = normalizeProductionToolUrl(urlInput);
  const previewHostname = liveValidation.valid
    ? extractSafeHostname(liveValidation.normalizedUrl)
    : null;
  const updatedTimeLabel = formatThaiTimestamp(activeRecord.updatedAt);

  const handleCopyUrl = async () => {
    if (!liveValidation.valid || !liveValidation.normalizedUrl) return;
    try {
      await navigator.clipboard.writeText(liveValidation.normalizedUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1600);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(PRODUCTION_TOOL_LINKS_SQL);
      setCopiedSql(true);
      window.setTimeout(() => setCopiedSql(false), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleReloadFresh = async () => {
    setIsReloading(true);
    setErrorMessage(null);
    try {
      const freshLinks = await onReload();
      if (freshLinks) {
        syncFormForKey(activeKey, freshLinks);
      }
    } finally {
      setIsReloading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSavedNotice(null);

    const check = normalizeProductionToolUrl(urlInput);
    if (!check.valid) {
      setErrorMessage(check.error || 'รูปแบบลิงก์ไม่ถูกต้อง');
      return;
    }

    const cleanLabel =
      labelInput.trim().slice(0, 48) || activeMeta.defaultLabel;

    setIsSaving(true);
    try {
      await onSave({
        toolKey: activeKey,
        url: check.normalizedUrl,
        label: cleanLabel,
        expectedVersion: activeRecord.version || 1,
      });
      setSavedNotice(
        check.normalizedUrl ? 'บันทึกลิงก์ลง Supabase แล้ว' : 'ล้างลิงก์เรียบร้อยแล้ว'
      );
      window.setTimeout(() => {
        onClose();
      }, 360);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'บันทึกลิงก์ไม่สำเร็จ';
      setErrorMessage(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidthClass="max-w-md"
      heightClass="max-h-[88dvh]"
      bodyClassName="p-4 bg-gradient-to-b from-sky-50/40 via-white/80 to-pink-50/35"
      icon={<Link2 className="w-4 h-4 text-indigo-600" />}
      title="แก้ไขลิงก์ทางลัดผลิตคลิป"
      subtitle="ซิงก์ให้ทีมทุกคนผ่าน Supabase อัตโนมัติ"
      headerRight={
        <button
          type="button"
          onClick={() => void handleReloadFresh()}
          disabled={isReloading}
          aria-label="โหลดลิงก์ล่าสุดจาก Supabase"
          title="โหลดลิงก์ล่าสุดจาก Supabase"
          className="p-1.5 rounded-xl bg-white/80 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border border-indigo-100/80 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`}
          />
        </button>
      }
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl bg-white/85 hover:bg-slate-100 text-slate-600 border border-slate-200/80 text-xs font-semibold transition-colors cursor-pointer"
          >
            ปิด
          </button>
          <button
            type="submit"
            form="edit-production-tool-link-form"
            disabled={isSaving}
            className="ios-primary-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Check className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกลง Supabase'}</span>
          </button>
        </div>
      }
    >
      <form
        id="edit-production-tool-link-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="space-y-3.5"
      >
        {/* Tool Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-indigo-50/70 border border-indigo-100/80">
          {PRODUCTION_TOOL_ORDER.map((key) => {
            const meta = TOOL_UI_META[key];
            const rec = links[key] || DEFAULT_PRODUCTION_TOOL_LINKS[key];
            const isSelected = key === activeKey;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSelectTab(key)}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer min-w-0 ${
                  isSelected
                    ? `${meta.activeTabClass} shadow-2xs`
                    : 'bg-transparent border-transparent text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                {meta.icon}
                <span className="truncate">{rec.label}</span>
              </button>
            );
          })}
        </div>

        {/* URL Input Field */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="production-tool-url-input"
              className="text-xs font-bold text-slate-700"
            >
              ลิงก์ปลายทาง ({activeRecord.label})
            </label>
            {previewHostname && (
              <span className="text-[11px] font-mono tabular-nums text-indigo-600 truncate max-w-[180px]">
                {previewHostname}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              ref={urlInputRef}
              id="production-tool-url-input"
              type="text"
              inputMode="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder={activeMeta.placeholderUrl}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/95 border border-indigo-100 focus:border-indigo-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-100 text-xs font-mono text-slate-800 placeholder:text-slate-400"
            />

            {liveValidation.valid && liveValidation.normalizedUrl && (
              <>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  aria-label="คัดลอกลิงก์"
                  title="คัดลอกลิงก์"
                  className="p-2 rounded-xl bg-white/90 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer shrink-0"
                >
                  {copiedUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <a
                  href={liveValidation.normalizedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="ทดสอบเปิดลิงก์ในแท็บใหม่"
                  title="ทดสอบเปิดลิงก์ในแท็บใหม่"
                  className="p-2 rounded-xl bg-white/90 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </>
            )}

            {urlInput.trim().length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setUrlInput('');
                  setErrorMessage(null);
                  urlInputRef.current?.focus();
                }}
                aria-label="ล้างลิงก์"
                title="ล้างลิงก์"
                className="p-2 rounded-xl bg-rose-50/80 hover:bg-rose-100/80 text-rose-600 border border-rose-200/70 transition-colors cursor-pointer shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Optional Button Label Field */}
        <div className="space-y-1.5">
          <label
            htmlFor="production-tool-label-input"
            className="text-xs font-bold text-slate-700"
          >
            ชื่อปุ่ม
          </label>
          <input
            id="production-tool-label-input"
            type="text"
            maxLength={48}
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder={activeMeta.defaultLabel}
            className="w-full px-3 py-2 rounded-xl bg-white/95 border border-indigo-100 focus:border-indigo-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-100 text-xs text-slate-800 placeholder:text-slate-400"
          />
        </div>

        {/* Quiet Metadata Line */}
        {(activeRecord.updatedByName || updatedTimeLabel) && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-mono tabular-nums pt-0.5">
            <span>อัปเดตล่าสุด</span>
            {activeRecord.updatedByName && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans text-slate-600 truncate">
                  {activeRecord.updatedByName}
                </span>
              </>
            )}
            {updatedTimeLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>{updatedTimeLabel}</span>
              </>
            )}
          </div>
        )}

        {/* Validation / Conflict Error */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl px-3 py-2 bg-rose-50/90 border border-rose-200/80 text-rose-700 text-xs font-medium"
          >
            {errorMessage}
          </div>
        )}

        {/* Success Feedback */}
        {savedNotice && (
          <div
            role="status"
            className="rounded-xl px-3 py-2 bg-emerald-50/90 border border-emerald-200/80 text-emerald-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {/* Optional SQL Upgrade Notice (Shown when table is missing or RPC needs update) */}
        {needsSqlMigration && (
          <div className="rounded-xl p-2.5 bg-sky-50/85 border border-sky-200/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 text-[11px] text-sky-900">
              <Database className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span className="truncate">
                คัดลอกสคริปต์ SQL ล่าสุดไปวาง Run ใน Supabase SQL Editor
              </span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-sky-100/70 text-sky-800 border border-sky-200/90 text-[11px] font-bold transition-colors cursor-pointer shrink-0"
            >
              {copiedSql ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                  <span>คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 shrink-0" />
                  <span>คัดลอก SQL</span>
                </>
              )}
            </button>
          </div>
        )}
      </form>
    </BaseModal>
  );
};
