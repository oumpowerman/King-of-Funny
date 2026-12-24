import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { useAuth } from '../../context/AuthContext';
import {
  ChannelBrandPreset,
  ChannelBrandProfile,
  ChannelScriptTemplate,
} from '../../types/channelBrand.types';
import {
  CHANNEL_BRAND_PRESETS,
  resolveBrandProfile,
  resolveEffectiveLogoSrc,
  resolveScriptTemplate,
  sanitizeBrandProfileInput,
  sanitizeScriptTemplateInput,
} from '../../utils/channelBrandUtils';
import { uploadStudioAvatarBlob } from '../../services/studioAvatarStorageService';
import {
  AvatarCropConfirmModal,
  AvatarCropConfirmResult,
} from '../ui/AvatarCropConfirmModal';
import { ChannelScriptLivePreviewCard } from './ChannelScriptLivePreviewCard';
import { PublicBrandRpcBox } from './PublicBrandRpcBox';
import { SeasonalThemeAdminSection } from './SeasonalThemeAdminSection';
import {
  resolveSeasonalSlotConfigFromSettings,
  sanitizeSeasonalSlotConfigInput,
} from '../../utils/seasonalThemeUtils';
import { SeasonalSlotConfig } from '../../types/seasonalTheme.types';

export const ChannelBrandSettingsTab: React.FC = () => {
  const { settings, updateSettings } = useCMS();
  const { isAdmin, studioMember, currentUser } = useAuth();

  const savedBrand = useMemo(() => resolveBrandProfile(settings), [settings]);
  const savedTemplate = useMemo(() => resolveScriptTemplate(settings), [settings]);
  const savedDriveUrl = settings.driveRootFolderUrl || '';
  const savedSeasonalConfig = useMemo(
    () => resolveSeasonalSlotConfigFromSettings(settings),
    [settings]
  );

  const [brandDraft, setBrandDraft] = useState<ChannelBrandProfile>(savedBrand);
  const [templateDraft, setTemplateDraft] =
    useState<ChannelScriptTemplate>(savedTemplate);
  const [driveUrlDraft, setDriveUrlDraft] = useState<string>(savedDriveUrl);
  const [seasonalConfigDraft, setSeasonalConfigDraft] =
    useState<SeasonalSlotConfig>(savedSeasonalConfig);

  const [saveNotice, setSaveNotice] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [logoCropFile, setLogoCropFile] = useState<File | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isDirty = useMemo(() => {
    return (
      brandDraft.channelName !== savedBrand.channelName ||
      brandDraft.channelSubtitle !== savedBrand.channelSubtitle ||
      brandDraft.channelLogoUrl !== savedBrand.channelLogoUrl ||
      brandDraft.defaultFileNameSlug !== savedBrand.defaultFileNameSlug ||
      driveUrlDraft.trim() !== savedDriveUrl.trim() ||
      JSON.stringify(seasonalConfigDraft) !==
        JSON.stringify(savedSeasonalConfig) ||
      templateDraft.dateEra !== savedTemplate.dateEra ||
      templateDraft.seriesPrefix !== savedTemplate.seriesPrefix ||
      templateDraft.episodePrefix !== savedTemplate.episodePrefix ||
      templateDraft.fallbackCategoryLabel !== savedTemplate.fallbackCategoryLabel ||
      templateDraft.editorScriptHeaderPrefix !==
        savedTemplate.editorScriptHeaderPrefix ||
      templateDraft.editorSeriesLabel !== savedTemplate.editorSeriesLabel ||
      templateDraft.editorClipLabel !== savedTemplate.editorClipLabel ||
      templateDraft.editorPunchlineLabel !== savedTemplate.editorPunchlineLabel ||
      templateDraft.voiceoverRankPrefix !== savedTemplate.voiceoverRankPrefix ||
      templateDraft.defaultIntroScript !== savedTemplate.defaultIntroScript ||
      templateDraft.defaultOutroScript !== savedTemplate.defaultOutroScript ||
      templateDraft.exportCreditLine !== savedTemplate.exportCreditLine
    );
  }, [
    brandDraft,
    savedBrand,
    driveUrlDraft,
    savedDriveUrl,
    seasonalConfigDraft,
    savedSeasonalConfig,
    templateDraft,
    savedTemplate,
  ]);

  // Sync draft when Cloud settings refresh and user has no unsaved edits
  useEffect(() => {
    if (!isDirty) {
      setBrandDraft(savedBrand);
      setTemplateDraft(savedTemplate);
      setDriveUrlDraft(savedDriveUrl);
      setSeasonalConfigDraft(savedSeasonalConfig);
    }
  }, [savedBrand, savedTemplate, savedDriveUrl, savedSeasonalConfig, isDirty]);

  if (!isAdmin) {
    return null;
  }

  const handleApplyPreset = (preset: ChannelBrandPreset) => {
    setBrandDraft((prev) => ({
      ...preset.brandProfile,
      // Keep any custom uploaded logo unless user explicitly clears it
      channelLogoUrl: prev.channelLogoUrl,
    }));
    setTemplateDraft({ ...preset.scriptTemplate });
    setSaveNotice({
      ok: true,
      text: `เติมชุดตั้งต้น "${preset.label}" ลงฟอร์มแล้ว · ตรวจสอบและกดบันทึก`,
    });
  };

  const handlePickLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    setLogoUploadError(null);
    setLogoCropFile(picked);
  };

  const handleConfirmLogoCrop = async (result: AvatarCropConfirmResult) => {
    setIsUploadingLogo(true);
    setLogoUploadError(null);
    try {
      const uploaded = await uploadStudioAvatarBlob(result.processed, {
        ownerFolder: 'brand-logo',
        fallbackSourceFile: logoCropFile || undefined,
      });
      setBrandDraft((prev) => ({
        ...prev,
        channelLogoUrl: uploaded.url,
      }));
      setLogoCropFile(null);
      setSaveNotice({
        ok: true,
        text: uploaded.storageBacked
          ? 'อัปโหลดโลโก้ขึ้น Storage แล้ว · กดบันทึกเพื่อใช้งานทั้งทีม'
          : 'เตรียมโลโก้เรียบร้อย · กดบันทึกเพื่อใช้งานทั้งทีม',
      });
    } catch (err) {
      setLogoUploadError(
        err instanceof Error ? err.message : 'อัปโหลดโลโก้ไม่สำเร็จ'
      );
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleResetDraft = () => {
    setBrandDraft(savedBrand);
    setTemplateDraft(savedTemplate);
    setDriveUrlDraft(savedDriveUrl);
    setSeasonalConfigDraft(savedSeasonalConfig);
    setSaveNotice(null);
  };

  const handleSaveSettings = () => {
    const actorName =
      studioMember?.displayName?.trim() ||
      currentUser?.email?.trim() ||
      'Admin';
    const nowIso = new Date().toISOString();

    const cleanBrand = sanitizeBrandProfileInput({
      ...brandDraft,
      updatedAt: nowIso,
      updatedBy: actorName,
    });
    const cleanTemplate = sanitizeScriptTemplateInput({
      ...templateDraft,
      updatedAt: nowIso,
      updatedBy: actorName,
    });
    const cleanDriveUrl = driveUrlDraft.trim();
    const cleanSeasonalConfig = sanitizeSeasonalSlotConfigInput({
      ...seasonalConfigDraft,
      updatedAt: nowIso,
      updatedBy: actorName,
    });

    if (cleanDriveUrl && !/^https:\/\/.+/i.test(cleanDriveUrl)) {
      setSaveNotice({
        ok: false,
        text: 'ลิงก์โฟลเดอร์ Google Drive ต้องขึ้นต้นด้วย https://',
      });
      return;
    }

    updateSettings({
      channelName: cleanBrand.channelName,
      driveRootFolderUrl: cleanDriveUrl,
      brandProfile: cleanBrand,
      scriptTemplate: cleanTemplate,
      seasonalTheme: cleanSeasonalConfig.manualTheme,
      seasonalConfig: cleanSeasonalConfig,
    });

    setBrandDraft(cleanBrand);
    setTemplateDraft(cleanTemplate);
    setDriveUrlDraft(cleanDriveUrl);
    setSeasonalConfigDraft(cleanSeasonalConfig);
    setSaveNotice({
      ok: true,
      text: 'บันทึกแบรนด์ช่อง เทมเพลต และระบบเทศกาลขึ้น Supabase แล้ว',
    });
  };

  const effectiveLogoSrc = resolveEffectiveLogoSrc(brandDraft.channelLogoUrl);

  return (
    <div className="space-y-3.5">
      {/* 1-Click Starter Presets */}
      <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800">
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>ชุดตั้งต้นสำเร็จรูป</span>
          </span>
          {savedBrand.updatedAt && (
            <span className="text-[10px] font-mono tabular-nums text-stone-500 truncate">
              อัปเดตล่าสุดโดย {savedBrand.updatedBy || 'Admin'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CHANNEL_BRAND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset)}
              className="p-2.5 rounded-xl bg-[#FAF8F5] hover:bg-amber-50/70 border border-stone-200/90 hover:border-amber-300/80 text-left transition-colors cursor-pointer"
            >
              <div className="text-xs font-bold text-stone-800 truncate">
                {preset.label}
              </div>
              <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                {preset.description}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Section 1: Brand Identity & Logo */}
      <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 p-3.5 sm:p-4 space-y-3.5">
        <h3 className="text-xs font-bold text-stone-800">อัตลักษณ์ช่อง & โลโก้</h3>

        {/* Logo Uploader Row */}
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-stone-200/80">
          <div className="w-14 h-14 rounded-2xl bg-white border border-stone-200/90 flex items-center justify-center p-1.5 overflow-hidden shrink-0">
            <img
              src={effectiveLogoSrc}
              alt={brandDraft.channelName}
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-stone-800 truncate">
              {brandDraft.channelName || 'ชื่อช่อง'}
            </div>
            <div className="text-[11px] text-stone-500 truncate">
              {brandDraft.channelSubtitle || 'คำโปรยใต้ชื่อช่อง'}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handlePickLogoFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingLogo}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50/70 border border-stone-200 hover:border-emerald-300 text-xs font-bold text-stone-700 hover:text-emerald-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {isUploadingLogo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-emerald-700" />
              )}
              <span>เปลี่ยนโลโก้</span>
            </button>

            {brandDraft.channelLogoUrl && (
              <button
                type="button"
                onClick={() =>
                  setBrandDraft((prev) => ({ ...prev, channelLogoUrl: '' }))
                }
                aria-label="กลับไปใช้โลโก้เริ่มต้น"
                title="กลับไปใช้โลโก้เริ่มต้น"
                className="w-8 h-8 rounded-xl bg-white hover:bg-rose-50 border border-stone-200 hover:border-rose-200 text-stone-500 hover:text-rose-700 flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ชื่อช่องหลัก
            </span>
            <input
              type="text"
              value={brandDraft.channelName}
              maxLength={80}
              onChange={(e) =>
                setBrandDraft((prev) => ({ ...prev, channelName: e.target.value }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              คำโปรยใต้ชื่อช่อง / แท็บเบราว์เซอร์
            </span>
            <input
              type="text"
              value={brandDraft.channelSubtitle}
              maxLength={120}
              onChange={(e) =>
                setBrandDraft((prev) => ({
                  ...prev,
                  channelSubtitle: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ชื่อไฟล์สำรอง (Slug)
            </span>
            <input
              type="text"
              value={brandDraft.defaultFileNameSlug}
              maxLength={48}
              onChange={(e) =>
                setBrandDraft((prev) => ({
                  ...prev,
                  defaultFileNameSlug: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs font-mono text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              โฟลเดอร์ Google Drive หลักของช่อง
            </span>
            <input
              type="url"
              value={driveUrlDraft}
              placeholder="https://drive.google.com/drive/folders/..."
              onChange={(e) => setDriveUrlDraft(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs font-mono text-stone-900"
            />
          </label>
        </div>
      </section>

      {/* Section 2: Seasonal Gimmick Slot Control (Admin Global Switch) */}
      <SeasonalThemeAdminSection
        value={seasonalConfigDraft}
        onChange={setSeasonalConfigDraft}
        logoSrc={effectiveLogoSrc}
        channelName={brandDraft.channelName || 'โลโก้ช่อง'}
      />

      {/* Section 3: Script & Episode Template */}
      <section className="rounded-2xl bg-[#FFFDF9] border border-stone-200/90 p-3.5 sm:p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-stone-800">
            เทมเพลตสคริปต์และหัวข้อ EP
          </h3>

          {/* Date Era Switch */}
          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-stone-100/90 border border-stone-200/80">
            <button
              type="button"
              onClick={() =>
                setTemplateDraft((prev) => ({ ...prev, dateEra: 'BE' }))
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                templateDraft.dateEra === 'BE'
                  ? 'bg-white text-emerald-800 border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              พ.ศ. (041169)
            </button>
            <button
              type="button"
              onClick={() =>
                setTemplateDraft((prev) => ({ ...prev, dateEra: 'AD' }))
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono tabular-nums transition-colors cursor-pointer ${
                templateDraft.dateEra === 'AD'
                  ? 'bg-white text-amber-800 border border-stone-200/80'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              ค.ศ. (041126)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              คำนำหน้าซีรีส์
            </span>
            <input
              type="text"
              value={templateDraft.seriesPrefix}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  seriesPrefix: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              คำนำหน้าเลขตอน
            </span>
            <input
              type="text"
              value={templateDraft.episodePrefix}
              maxLength={20}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  episodePrefix: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs font-mono text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ชื่อหมวดสำรอง
            </span>
            <input
              type="text"
              value={templateDraft.fallbackCategoryLabel}
              maxLength={60}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  fallbackCategoryLabel: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              คำขึ้นต้นวันที่ (ตัดต่อ)
            </span>
            <input
              type="text"
              value={templateDraft.editorScriptHeaderPrefix}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  editorScriptHeaderPrefix: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ป้ายชื่อซีรีส์ (ตัดต่อ)
            </span>
            <input
              type="text"
              value={templateDraft.editorSeriesLabel}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  editorSeriesLabel: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              คำนำหน้าอันดับ (เสียงพากย์)
            </span>
            <input
              type="text"
              value={templateDraft.voiceoverRankPrefix}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  voiceoverRankPrefix: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ป้ายชื่อฟุตแต่ละอันดับ
            </span>
            <input
              type="text"
              value={templateDraft.editorClipLabel}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  editorClipLabel: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ป้ายคำสร้อยแต่ละอันดับ
            </span>
            <input
              type="text"
              value={templateDraft.editorPunchlineLabel}
              maxLength={40}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  editorPunchlineLabel: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              ข้อความเครดิตตอนส่งออก
            </span>
            <input
              type="text"
              value={templateDraft.exportCreditLine}
              maxLength={100}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  exportCreditLine: e.target.value,
                }))
              }
              className="w-full h-9 px-3 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              บทพูดเปิดตอนตั้งต้น (Intro)
            </span>
            <textarea
              rows={2}
              maxLength={500}
              value={templateDraft.defaultIntroScript}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  defaultIntroScript: e.target.value,
                }))
              }
              className="w-full p-2.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900 resize-y"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-stone-700">
              บทพูดปิดตอนตั้งต้น (Outro)
            </span>
            <textarea
              rows={2}
              maxLength={500}
              value={templateDraft.defaultOutroScript}
              onChange={(e) =>
                setTemplateDraft((prev) => ({
                  ...prev,
                  defaultOutroScript: e.target.value,
                }))
              }
              className="w-full p-2.5 rounded-xl bg-white border border-stone-200 focus:border-emerald-600 focus:outline-none text-xs text-stone-900 resize-y"
            />
          </label>
        </div>
      </section>

      {/* Section 3: Live Script Preview */}
      <ChannelScriptLivePreviewCard template={templateDraft} />

      {/* Section 4: Optional Pre-Login Public Brand RPC */}
      <PublicBrandRpcBox />

      {/* Status Notice & Canonical Save Bar */}
      {saveNotice && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
            saveNotice.ok
              ? 'bg-emerald-50/90 border-emerald-200/90 text-emerald-900'
              : 'bg-rose-50/90 border-rose-200/90 text-rose-900'
          }`}
        >
          {saveNotice.ok ? (
            <Check className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="min-w-0 flex-1">{saveNotice.text}</span>
        </div>
      )}

      <div className="sticky bottom-0 z-10 flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-[#FFFDF9]/95 border border-stone-200/90 backdrop-blur-xs">
        <span className="text-[11px] font-semibold text-stone-500 px-1 truncate">
          {isDirty ? 'มีการแก้ไขที่ยังไม่บันทึก' : 'ตรงกับข้อมูลบน Supabase แล้ว'}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {isDirty && (
            <button
              type="button"
              onClick={handleResetDraft}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-stone-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ยกเลิก</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={!isDirty}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-45 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>บันทึกการตั้งค่า</span>
          </button>
        </div>
      </div>

      {/* Reusable Square Logo Crop Modal */}
      <AvatarCropConfirmModal
        isOpen={Boolean(logoCropFile)}
        file={logoCropFile}
        previewName={brandDraft.channelName || 'โลโก้ช่อง'}
        confirmLabel="ใช้รูปนี้เป็นโลโก้ช่อง"
        isSubmitting={isUploadingLogo}
        errorMessage={logoUploadError}
        onChangeFile={(file) => {
          setLogoUploadError(null);
          setLogoCropFile(file);
        }}
        onClose={() => {
          if (!isUploadingLogo) {
            setLogoCropFile(null);
            setLogoUploadError(null);
          }
        }}
        onConfirm={handleConfirmLogoCrop}
      />
    </div>
  );
};
