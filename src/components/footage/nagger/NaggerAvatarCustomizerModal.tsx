import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Image as ImageIcon,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { NaggerAvatarConfig, NaggerAvatarMode } from '../../../types/tag.types';
import { BaseModal } from '../../ui/BaseModal';
import {
  compressUploadedPortraitToWebP,
  DEFAULT_NAGGER_CONFIG,
  NAGGER_3D_PRESETS,
  NAGGER_REAL_PRESETS,
  type NaggerAngerLevel,
} from './naggerConfig';

interface NaggerAvatarCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: NaggerAvatarConfig;
  onSave: (nextConfig: NaggerAvatarConfig) => void;
}

const LEVELS: NaggerAngerLevel[] = [1, 2, 3];

export const NaggerAvatarCustomizerModal: React.FC<
  NaggerAvatarCustomizerModalProps
> = ({ isOpen, onClose, config, onSave }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [draftMode, setDraftMode] = useState<NaggerAvatarMode>(
    config.mode || '3D_ANGRY'
  );
  const [draftCustomDataUrl, setDraftCustomDataUrl] = useState<string>(
    config.customImageDataUrl || ''
  );
  const [draftCustomLine, setDraftCustomLine] = useState<string>(
    config.customAngryLine || ''
  );
  const [uploadedSizeKb, setUploadedSizeKb] = useState<number | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDraftMode(config.mode || '3D_ANGRY');
    setDraftCustomDataUrl(config.customImageDataUrl || '');
    setDraftCustomLine(config.customAngryLine || '');
    setUploadedSizeKb(null);
    setUploadError(null);
  }, [isOpen, config]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsCompressing(true);
    setUploadError(null);
    try {
      const result = await compressUploadedPortraitToWebP(file);
      setDraftCustomDataUrl(result.dataUrl);
      setUploadedSizeKb(result.sizeKb);
      setDraftMode('CUSTOM');
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'ไม่สามารถบีบอัดรูปภาพได้'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleSave = () => {
    const resolvedMode: NaggerAvatarMode =
      draftMode === 'CUSTOM' && !draftCustomDataUrl ? '3D_ANGRY' : draftMode;
    onSave({
      mode: resolvedMode,
      customImageDataUrl: draftCustomDataUrl || undefined,
      customAngryLine: draftCustomLine.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const handleResetDefault = () => {
    setDraftMode(DEFAULT_NAGGER_CONFIG.mode);
    setDraftCustomLine('');
    setUploadError(null);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="ปรับแต่งตัวละคร 2.5D เตือนเคลียร์งาน"
      subtitle="ซิงก์ให้เห็นเหมือนกันทั้งทีม · รูปทั้งหมดบีบอัด WebP น้ำหนักเบา"
      icon={<Sparkles className="w-4 h-4" />}
      maxWidthClass="max-w-xl"
      zIndexClass="z-[54]"
      footer={
        <div className="flex items-center justify-between gap-2 w-full">
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>คืนค่าเริ่มต้น</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 transition-colors cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isCompressing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-orange-500 hover:from-rose-700 hover:to-orange-600 disabled:opacity-50 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>บันทึกใช้ทั้งทีม</span>
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Mode 1: Built-in Stylized 3D Angry Set */}
        <button
          type="button"
          onClick={() => setDraftMode('3D_ANGRY')}
          className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
            draftMode === '3D_ANGRY'
              ? 'bg-rose-50/75 border-rose-300 ring-1 ring-rose-300/60'
              : 'bg-white/90 border-indigo-100/90 hover:border-indigo-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                โมเดล 3D หน้าโกรธ 3 ระดับ (แนะนำ)
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
              39 KB
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((lvl) => (
              <div key={lvl} className="space-y-1 text-center">
                <img
                  src={NAGGER_3D_PRESETS[lvl]}
                  alt={`3D โกรธระดับ ${lvl}`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square object-contain pt-1.5 rounded-xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-amber-50/70 to-white"
                />
                <span className="block text-[10px] font-bold text-slate-500">
                  ระดับ {lvl}
                </span>
              </div>
            ))}
          </div>
        </button>

        {/* Mode 2: Optimized Real-Photo 2.5D Set */}
        <button
          type="button"
          onClick={() => setDraftMode('REAL_25D')}
          className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
            draftMode === 'REAL_25D'
              ? 'bg-orange-50/75 border-orange-300 ring-1 ring-orange-300/60'
              : 'bg-white/90 border-indigo-100/90 hover:border-indigo-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Camera className="w-4 h-4 text-orange-600 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                รูปจริง 2.5D 3 สีหน้า (บีบอัด WebP แล้ว)
              </span>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
              52 KB
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {LEVELS.map((lvl) => (
              <div key={lvl} className="space-y-1 text-center">
                <img
                  src={NAGGER_REAL_PRESETS[lvl]}
                  alt={`รูปจริงระดับ ${lvl}`}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square object-cover rounded-xl border border-orange-200/80 bg-slate-50"
                />
                <span className="block text-[10px] font-bold text-slate-500">
                  ระดับ {lvl}
                </span>
              </div>
            ))}
          </div>
        </button>

        {/* Mode 3: Upload Custom Portrait */}
        <div
          className={`p-3.5 rounded-2xl border transition-colors ${
            draftMode === 'CUSTOM'
              ? 'bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-300/50'
              : 'bg-white/90 border-indigo-100/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => {
                if (draftCustomDataUrl) {
                  setDraftMode('CUSTOM');
                } else {
                  fileInputRef.current?.click();
                }
              }}
              className="flex items-center gap-2 min-w-0 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                อัปโหลดรูปหน้าใหม่เอง
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isCompressing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{draftCustomDataUrl ? 'เปลี่ยนรูป' : 'เลือกรูป'}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {uploadError && (
            <div
              role="alert"
              className="mb-2.5 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="min-w-0">{uploadError}</span>
            </div>
          )}

          {draftCustomDataUrl ? (
            <div className="flex items-center gap-3">
              <img
                src={draftCustomDataUrl}
                alt="พรีวิวรูปที่อัปโหลด"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-xl object-cover border border-indigo-200 shrink-0"
              />
              <div className="min-w-0 text-xs text-slate-600 space-y-0.5">
                <p className="font-bold text-slate-800 truncate">
                  พร้อมใช้งานในกรอบ 2.5D
                </p>
                {uploadedSizeKb !== null && (
                  <p className="font-mono tabular-nums text-[11px] text-emerald-700 font-semibold">
                    บีบอัดแล้ว {uploadedSizeKb} KB (WebP 320×320)
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              ระบบจะครอปและบีบอัดเป็น WebP 320×320 อัตโนมัติ ไม่ทำให้แอปหนักครับ
            </p>
          )}
        </div>

        {/* Optional Custom Catchphrase */}
        <div>
          <label
            htmlFor="nagger-custom-line"
            className="block text-[11px] font-bold text-slate-600 mb-1"
          >
            คำบ่นประจำตัว (ไม่บังคับ)
          </label>
          <input
            id="nagger-custom-line"
            type="text"
            maxLength={120}
            value={draftCustomLine}
            onChange={(e) => setDraftCustomLine(e.target.value)}
            placeholder="เช่น เคลียร์คลิปให้เสร็จก่อนค่อยไปกินข้าว!!"
            className="w-full px-3 py-2 text-xs bg-slate-50/80 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </div>
    </BaseModal>
  );
};
