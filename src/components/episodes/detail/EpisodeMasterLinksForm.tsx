import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  Link2,
} from 'lucide-react';
import {
  hasRealMasterDriveLink,
  isPlaceholderMasterDriveLink,
} from '../../../utils/episodeValidator';

export interface NormalizedMasterLinkResult {
  ok: boolean;
  value: string;
  error?: string;
}

export function normalizeAndValidateMasterLinkUrl(
  rawValue: string,
  fieldLabel: string
): NormalizedMasterLinkResult {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return { ok: true, value: '' };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed);
  const candidate =
    !hasScheme && trimmed.includes('.') && !/\s/.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (
      (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
      !parsed.hostname ||
      !parsed.hostname.includes('.')
    ) {
      return {
        ok: false,
        value: trimmed,
        error: `ลิงก์ ${fieldLabel} ไม่ถูกต้อง กรุณาระบุ URL ที่ขึ้นต้นด้วย https://`,
      };
    }
    return { ok: true, value: candidate };
  } catch {
    return {
      ok: false,
      value: trimmed,
      error: `ลิงก์ ${fieldLabel} ไม่ถูกต้อง กรุณาตรวจสอบรูปแบบ URL (เช่น https://...)`,
    };
  }
}

interface EpisodeMasterLinksFormProps {
  masterDriveUrl: string;
  onChangeMasterDriveUrl: (val: string) => void;
  youtubeUrl: string;
  onChangeYoutubeUrl: (val: string) => void;
  facebookUrl: string;
  onChangeFacebookUrl: (val: string) => void;
  tiktokUrl: string;
  onChangeTiktokUrl: (val: string) => void;
  instagramUrl: string;
  onChangeInstagramUrl: (val: string) => void;
  performanceNote: string;
  onChangePerformanceNote: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSaved?: boolean;
  validationError?: string | null;
}

const INPUT_CLASS =
  'flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-800 placeholder:text-slate-400';

const EXT_LINK_CLASS =
  'p-2 bg-white hover:bg-indigo-50 border border-indigo-100/90 hover:border-indigo-300 rounded-xl text-slate-500 hover:text-indigo-700 transition-colors shrink-0';

export const EpisodeMasterLinksForm: React.FC<EpisodeMasterLinksFormProps> = ({
  masterDriveUrl,
  onChangeMasterDriveUrl,
  youtubeUrl,
  onChangeYoutubeUrl,
  facebookUrl,
  onChangeFacebookUrl,
  tiktokUrl,
  onChangeTiktokUrl,
  instagramUrl,
  onChangeInstagramUrl,
  performanceNote,
  onChangePerformanceNote,
  onSubmit,
  isSaved = false,
  validationError = null,
}) => {
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="bg-white/95 border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Link2 className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>ลิงก์คลิปเต็ม & ช่องทางเผยแพร่</span>
        </h4>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="md:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Google Drive (คลิปหลังตัดเสร็จ / คลิปเต็ม)
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="url"
              value={masterDriveUrl}
              onChange={(e) => onChangeMasterDriveUrl(e.target.value)}
              placeholder="https://drive.google.com/file/d/..."
              className={INPUT_CLASS}
            />
            {hasRealMasterDriveLink(masterDriveUrl) && (
              <a
                href={masterDriveUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดไฟล์คลิปเต็มใน Google Drive"
                title="เปิดไฟล์ใน Google Drive"
                className={EXT_LINK_CLASS}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
          {isPlaceholderMasterDriveLink(masterDriveUrl) && (
            <p className="mt-1.5 text-[11px] font-medium text-amber-700 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>ลิงก์จำลองอัตโนมัติ (วางลิงก์ Drive จริงเพิ่มได้ภายหลัง)</span>
            </p>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            YouTube
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="url"
              value={youtubeUrl}
              onChange={(e) => onChangeYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className={INPUT_CLASS}
            />
            {youtubeUrl && (
              <a
                href={youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดลิงก์ YouTube"
                title="เปิด YouTube"
                className={EXT_LINK_CLASS}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Facebook
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="url"
              value={facebookUrl}
              onChange={(e) => onChangeFacebookUrl(e.target.value)}
              placeholder="https://www.facebook.com/..."
              className={INPUT_CLASS}
            />
            {facebookUrl && (
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดลิงก์ Facebook"
                title="เปิด Facebook"
                className={EXT_LINK_CLASS}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            TikTok
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="url"
              value={tiktokUrl}
              onChange={(e) => onChangeTiktokUrl(e.target.value)}
              placeholder="https://www.tiktok.com/..."
              className={INPUT_CLASS}
            />
            {tiktokUrl && (
              <a
                href={tiktokUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดลิงก์ TikTok"
                title="เปิด TikTok"
                className={EXT_LINK_CLASS}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            Instagram
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="url"
              value={instagramUrl}
              onChange={(e) => onChangeInstagramUrl(e.target.value)}
              placeholder="https://www.instagram.com/reel/..."
              className={INPUT_CLASS}
            />
            {instagramUrl && (
              <a
                href={instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดลิงก์ Instagram"
                title="เปิด Instagram"
                className={EXT_LINK_CLASS}
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>

        <div className="md:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 mb-1">
            หมายเหตุ
          </label>
          <input
            type="text"
            value={performanceNote}
            onChange={(e) => onChangePerformanceNote(e.target.value)}
            placeholder="บันทึกเพิ่มเติมสำหรับตอนนี้..."
            className="w-full px-3 py-2 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400 focus:ring-2 focus:ring-indigo-200/40 text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </div>

      {validationError && (
        <div
          role="alert"
          className="px-3 py-2 rounded-xl bg-rose-50/90 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="min-w-0">{validationError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            {isSaved && (
              <motion.span
                key="saved-inline"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>บันทึกลิงก์และซิงก์ข้อมูลเรียบร้อย</span>
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <button
          type="submit"
          className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-bold text-white rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap shrink-0 ${
            isSaved
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700'
          }`}
        >
          <Check className="w-3.5 h-3.5" />
          <span>{isSaved ? 'บันทึกแล้ว' : 'บันทึกลิงก์'}</span>
        </button>
      </div>
    </form>
  );
};
