import React from 'react';
import { AlertTriangle, Check, ExternalLink, Link2 } from 'lucide-react';
import {
  hasRealMasterDriveLink,
  isPlaceholderMasterDriveLink,
} from '../../../utils/episodeValidator';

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
}) => {
  return (
    <form
      onSubmit={onSubmit}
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
              type="url"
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
              type="url"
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
              type="url"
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
              type="url"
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
              type="url"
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

      <div className="flex items-center justify-end pt-1">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 rounded-xl transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5" />
          <span>บันทึกลิงก์</span>
        </button>
      </div>
    </form>
  );
};
