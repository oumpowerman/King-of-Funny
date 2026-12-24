import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ImagePlus,
  Loader2,
  Palette,
  Trash2,
  Upload,
} from 'lucide-react';
import { PARTICLE_KIND_LABELS } from '../../constants/seasonalThemes';
import { uploadSeasonalAssetFile } from '../../services/seasonalAssetStorageService';
import { CustomSeasonalThemeConfig } from '../../types/seasonalTheme.types';
import { isSafeBrandLogoUrl } from '../../utils/channelBrandUtils';
import { SeasonalBrandCharm } from '../seasonal/SeasonalBrandCharm';

interface SeasonalCustomThemeEditorProps {
  value: CustomSeasonalThemeConfig;
  onChange: (next: CustomSeasonalThemeConfig) => void;
  logoSrc: string;
  channelName: string;
}

export const SeasonalCustomThemeEditor: React.FC<
  SeasonalCustomThemeEditorProps
> = ({ value, onChange, logoSrc, channelName }) => {
  const stickerInputRef = useRef<HTMLInputElement | null>(null);
  const bannerInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingSticker, setIsUploadingSticker] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUploadAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'sticker' | 'banner'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    if (kind === 'sticker') setIsUploadingSticker(true);
    else setIsUploadingBanner(true);

    try {
      const uploaded = await uploadSeasonalAssetFile(file, kind);
      onChange({
        ...value,
        [kind === 'sticker' ? 'stickerUrl' : 'bannerUrl']: uploaded.url,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'อัปโหลดรูปกิมมิกไม่สำเร็จ'
      );
    } finally {
      if (kind === 'sticker') setIsUploadingSticker(false);
      else setIsUploadingBanner(false);
    }
  };

  const hasSafeBanner =
    Boolean(value.bannerUrl?.trim()) && isSafeBrandLogoUrl(value.bannerUrl);

  return (
    <div className="pt-3 border-t border-stone-200/80 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-800">
          <Palette className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>ปรับแต่งกิมมิกเฉพาะช่อง (Custom Slot)</span>
        </span>
        <span className="text-[11px] text-stone-500">
          รองรับ PNG พื้นใส, WebP, JPG · เก็บบน Storage อัตโนมัติ
        </span>
      </div>

      {/* Live Preview Banner + Corner Charm */}
      <div
        className="relative rounded-xl border border-stone-200/90 px-3.5 py-2.5 flex items-center justify-between gap-3 overflow-hidden"
        style={{
          backgroundImage: hasSafeBanner
            ? undefined
            : `linear-gradient(90deg, ${value.primaryHex}18 0%, ${value.secondaryHex}10 60%, transparent 100%)`,
        }}
      >
        {hasSafeBanner && (
          <>
            <img
              src={value.bannerUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/70 to-slate-950/35"
            />
          </>
        )}

        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 rounded-xl bg-white border border-stone-200/90 p-1 flex items-center justify-center shrink-0 overflow-visible">
            <img
              src={logoSrc}
              alt={channelName}
              className="w-full h-full object-contain rounded-lg"
            />
            <SeasonalBrandCharm
              festival="CUSTOM"
              size="sm"
              customStickerUrl={value.stickerUrl}
            />
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-bold truncate ${
                hasSafeBanner ? 'text-white' : 'text-stone-900'
              }`}
            >
              {value.dashboardGreeting || 'เทศกาลพิเศษประจำช่อง'}
            </div>
            <div
              className={`text-[11px] truncate ${
                hasSafeBanner ? 'text-white/85' : 'text-stone-600'
              }`}
            >
              {value.dashboardSubtext || 'คำโปรยบนแถบ Dashboard'}
            </div>
          </div>
        </div>

        <div className="relative z-10 hidden sm:flex items-center gap-1.5 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/50"
            style={{ backgroundColor: value.primaryHex }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/50"
            style={{ backgroundColor: value.secondaryHex }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/50"
            style={{ backgroundColor: value.accentHex }}
          />
        </div>
      </div>

      {/* Sticker & Banner Upload Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200/80">
          <div className="min-w-0">
            <div className="text-xs font-bold text-stone-800 truncate">
              สติกเกอร์มุมโลโก้ (PNG พื้นใส)
            </div>
            <div className="text-[10px] text-stone-500 truncate">
              ย่อพอดี 192×192px รักษาพื้นใส
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={stickerInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={(e) => handleUploadAsset(e, 'sticker')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => stickerInputRef.current?.click()}
              disabled={isUploadingSticker}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-stone-200 text-[11px] font-bold text-stone-700 cursor-pointer disabled:opacity-50"
            >
              {isUploadingSticker ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5 text-indigo-600" />
              )}
              <span>อัปโหลด</span>
            </button>
            {value.stickerUrl && (
              <button
                type="button"
                onClick={() => onChange({ ...value, stickerUrl: '' })}
                aria-label="ลบสติกเกอร์มุมโลโก้"
                title="ลบสติกเกอร์มุมโลโก้"
                className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 border border-stone-200 text-stone-500 hover:text-rose-700 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200/80">
          <div className="min-w-0">
            <div className="text-xs font-bold text-stone-800 truncate">
              แบนเนอร์ Dashboard (ตัวเลือก)
            </div>
            <div className="text-[10px] text-stone-500 truncate">
              แนวนอน 1200×360px พร้อม Scrim อ่านชัด
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <input
              ref={bannerInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              onChange={(e) => handleUploadAsset(e, 'banner')}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => bannerInputRef.current?.click()}
              disabled={isUploadingBanner}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-indigo-50 border border-stone-200 text-[11px] font-bold text-stone-700 cursor-pointer disabled:opacity-50"
            >
              {isUploadingBanner ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-indigo-600" />
              )}
              <span>อัปโหลด</span>
            </button>
            {value.bannerUrl && (
              <button
                type="button"
                onClick={() => onChange({ ...value, bannerUrl: '' })}
                aria-label="ลบแบนเนอร์"
                title="ลบแบนเนอร์"
                className="w-7 h-7 rounded-lg bg-white hover:bg-rose-50 border border-stone-200 text-stone-500 hover:text-rose-700 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {uploadError && (
        <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {/* 3 Palette Color Pickers + Particle Kind */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { key: 'primaryHex', label: 'สีหลัก (Primary)' },
            { key: 'secondaryHex', label: 'สีรอง (Secondary)' },
            { key: 'accentHex', label: 'สีไฮไลต์ (Accent)' },
          ] as const
        ).map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-stone-200 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-stone-500 truncate">
                {label}
              </div>
              <div className="text-xs font-mono tabular-nums font-bold text-stone-800">
                {value[key]}
              </div>
            </div>
            <input
              type="color"
              value={value[key]}
              onChange={(e) =>
                onChange({ ...value, [key]: e.target.value.toUpperCase() })
              }
              className="w-7 h-7 rounded-lg border border-stone-200 cursor-pointer bg-transparent shrink-0"
            />
          </label>
        ))}

        <label className="block space-y-1">
          <span className="text-[10px] font-semibold text-stone-600">
            รูปแบบโปรยปราย
          </span>
          <select
            value={value.particleKind}
            onChange={(e) =>
              onChange({
                ...value,
                particleKind: e.target.value as CustomSeasonalThemeConfig['particleKind'],
              })
            }
            className="w-full h-9 px-2.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-800 focus:border-emerald-600 focus:outline-none"
          >
            {PARTICLE_KIND_LABELS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Custom Labels & Celebration Copy */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-stone-700">
            ชื่อธีม (แสดงในป้าย)
          </span>
          <input
            type="text"
            value={value.label}
            maxLength={40}
            onChange={(e) => onChange({ ...value, label: e.target.value })}
            className="w-full h-8 px-2.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-stone-700">
            ข้อความฉลองตอนบันทึก EP
          </span>
          <input
            type="text"
            value={value.celebrationTitle}
            maxLength={80}
            onChange={(e) =>
              onChange({ ...value, celebrationTitle: e.target.value })
            }
            className="w-full h-8 px-2.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-stone-700">
            คำทักทายบน Dashboard
          </span>
          <input
            type="text"
            value={value.dashboardGreeting}
            maxLength={80}
            onChange={(e) =>
              onChange({ ...value, dashboardGreeting: e.target.value })
            }
            className="w-full h-8 px-2.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-semibold text-stone-700">
            คำโปรยรองบน Dashboard
          </span>
          <input
            type="text"
            value={value.dashboardSubtext}
            maxLength={140}
            onChange={(e) =>
              onChange({ ...value, dashboardSubtext: e.target.value })
            }
            className="w-full h-8 px-2.5 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
          />
        </label>
      </div>
    </div>
  );
};
