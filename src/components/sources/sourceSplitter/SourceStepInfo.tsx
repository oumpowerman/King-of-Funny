import React from 'react';
import { Link2, Clock, User, Clipboard, ArrowRight, FileText, Check, HardDrive } from 'lucide-react';
import { SourcePlatform } from '../../../types/source.types';
import { detectPlatformFromUrl } from '../../../utils/platformDetector';
import { PlatformIcon } from '../../footage/directModal/PlatformIcons';
import { TagSelectorInput } from '../../tags/TagSelectorInput';

interface SourceStepInfoProps {
  title: string;
  setTitle: (val: string) => void;
  originalUrl: string;
  setOriginalUrl: (val: string) => void;
  driveFolderUrl: string;
  setDriveFolderUrl: (val: string) => void;
  platform: SourcePlatform;
  setPlatform: (val: SourcePlatform) => void;
  channelOrCreator: string;
  setChannelOrCreator: (val: string) => void;
  totalDuration: string;
  setTotalDuration: (val: string) => void;
  sourceTags: string[];
  setSourceTags: (tags: string[]) => void;
  isExistingSource: boolean;
  onNext: () => void;
}

export const SourceStepInfo: React.FC<SourceStepInfoProps> = ({
  title,
  setTitle,
  originalUrl,
  setOriginalUrl,
  driveFolderUrl,
  setDriveFolderUrl,
  platform,
  setPlatform,
  channelOrCreator,
  setChannelOrCreator,
  totalDuration,
  setTotalDuration,
  sourceTags,
  setSourceTags,
  isExistingSource,
  onNext,
}) => {
  const detected = detectPlatformFromUrl(originalUrl);
  const hasTitle = Boolean(title.trim());
  const hasUrl = Boolean(originalUrl.trim());
  const canProceed = isExistingSource || (hasTitle && hasUrl);

  const platformsList: { id: SourcePlatform; label: string; iconPlatform: 'YOUTUBE' | 'FACEBOOK' | 'TIKTOK' | 'INSTAGRAM' | 'GENERIC_WEB' }[] = [
    { id: 'YOUTUBE', label: 'YouTube', iconPlatform: 'YOUTUBE' },
    { id: 'FACEBOOK', label: 'Facebook', iconPlatform: 'FACEBOOK' },
    { id: 'TIKTOK', label: 'TikTok', iconPlatform: 'TIKTOK' },
    { id: 'INSTAGRAM', label: 'Instagram', iconPlatform: 'INSTAGRAM' },
    { id: 'TWITCH', label: 'Twitch', iconPlatform: 'GENERIC_WEB' },
  ];

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setOriginalUrl(text.trim());
        const autoP = detectPlatformFromUrl(text.trim());
        if (autoP) {
          if (autoP.type === 'FACEBOOK') setPlatform('FACEBOOK');
          else if (autoP.type === 'YOUTUBE') setPlatform('YOUTUBE');
          else if (autoP.type === 'TIKTOK') setPlatform('TIKTOK');
          else if (autoP.type === 'INSTAGRAM') setPlatform('INSTAGRAM');
        }
      }
    } catch {
      // Fallback
    }
  };

  const handlePasteDriveUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setDriveFolderUrl(text.trim());
      }
    } catch {
      // ignore
    }
  };

  const handleUrlChange = (val: string) => {
    setOriginalUrl(val);
    const autoP = detectPlatformFromUrl(val);
    if (autoP) {
      if (autoP.type === 'FACEBOOK') setPlatform('FACEBOOK');
      else if (autoP.type === 'YOUTUBE') setPlatform('YOUTUBE');
      else if (autoP.type === 'TIKTOK') setPlatform('TIKTOK');
      else if (autoP.type === 'INSTAGRAM') setPlatform('INSTAGRAM');
    }
  };

  const handleSelectPlatform = (selected: SourcePlatform) => {
    if (isExistingSource) return;
    setPlatform(selected);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-800">1. ข้อมูลต้นฉบับ</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isExistingSource
              ? 'ข้อมูลของคลิปต้นฉบับที่เลือกไว้สำหรับหั่นช็อต'
              : 'ระบุข้อมูลคลิปยาวหรือไลฟ์สดสำหรับใช้ตัดแบ่งช็อต'}
          </p>
        </div>

        {canProceed && (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
            <Check className="w-3.5 h-3.5 text-emerald-600" />
            <span>ข้อมูลพร้อม</span>
          </span>
        )}
      </div>

      <div className="space-y-3">
        {/* Source URL & Interactive Platform Selector */}
        <div className="p-3.5 rounded-2xl border border-indigo-100/90 bg-white space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Link2 className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>ลิงก์ต้นฉบับ <span className="text-rose-500">*</span></span>
            </label>

            {/* Clickable Platform Quick Selector Badges */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-0.5">คลิกเลือก:</span>
              {platformsList.map((p) => {
                const isSelected = platform === p.id;
                const isDetected = detected && (
                  (detected.type === 'YOUTUBE' && p.id === 'YOUTUBE') ||
                  (detected.type === 'FACEBOOK' && p.id === 'FACEBOOK') ||
                  (detected.type === 'TIKTOK' && p.id === 'TIKTOK') ||
                  (detected.type === 'INSTAGRAM' && p.id === 'INSTAGRAM')
                );

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isExistingSource}
                    onClick={() => handleSelectPlatform(p.id)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      isSelected || isDetected
                        ? p.id === 'YOUTUBE'
                          ? 'bg-rose-50 text-rose-700 border border-rose-300 ring-2 ring-rose-500/20'
                          : p.id === 'FACEBOOK'
                          ? 'bg-sky-50 text-sky-700 border border-sky-300 ring-2 ring-sky-500/20'
                          : p.id === 'TIKTOK'
                          ? 'bg-slate-100 text-slate-800 border border-slate-300 ring-2 ring-slate-500/15'
                          : p.id === 'INSTAGRAM'
                          ? 'bg-pink-50 text-pink-700 border border-pink-300 ring-2 ring-pink-500/20'
                          : 'bg-indigo-50 text-indigo-700 border border-indigo-300'
                        : 'bg-sky-50/40 text-slate-600 border border-indigo-100/80 hover:bg-indigo-50/70'
                    }`}
                  >
                    <PlatformIcon platform={p.iconPlatform} className="w-3.5 h-3.5" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative flex items-center">
            <input
              type="url"
              required
              disabled={isExistingSource}
              value={originalUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="วางลิงก์ เช่น https://www.youtube.com/watch?v=... หรือ facebook.com/live/..."
              className="w-full pl-3.5 pr-20 py-2.5 text-xs sm:text-sm font-mono bg-sky-50/35 focus:bg-white border border-indigo-200/80 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all text-slate-800 placeholder:text-slate-400 disabled:opacity-75"
            />
            {!isExistingSource && (
              <button
                type="button"
                onClick={handlePasteUrl}
                className="absolute right-2 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200/80 rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
              >
                <Clipboard className="w-3 h-3" />
                <span>วาง</span>
              </button>
            )}
          </div>
        </div>

        {/* Google Drive Folder or Master Recording URL */}
        <div className="p-3.5 rounded-2xl border border-indigo-100/90 bg-white space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>โฟลเดอร์ Google Drive หรือไฟล์เต็ม <span className="text-slate-400 font-normal">(ถ้ามี)</span></span>
            </label>
            <span className="text-[11px] text-slate-400">สำหรับดาวน์โหลด</span>
          </div>

          <div className="relative flex items-center">
            <input
              type="url"
              disabled={isExistingSource}
              value={driveFolderUrl}
              onChange={(e) => setDriveFolderUrl(e.target.value)}
              placeholder="วางลิงก์ https://drive.google.com/drive/folders/... หรือไฟล์ไดรฟ์"
              className="w-full pl-3.5 pr-20 py-2.5 text-xs sm:text-sm font-mono bg-sky-50/35 focus:bg-white border border-indigo-200/80 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all text-slate-800 placeholder:text-slate-400 disabled:opacity-75"
            />
            {!isExistingSource && (
              <button
                type="button"
                onClick={handlePasteDriveUrl}
                className="absolute right-2 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-indigo-700 bg-white hover:bg-indigo-50 border border-indigo-200/80 rounded-lg flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
              >
                <Clipboard className="w-3 h-3" />
                <span>วาง</span>
              </button>
            )}
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>ชื่อคลิปต้นฉบับยาว / ไลฟ์สด <span className="text-rose-500">*</span></span>
          </label>
          <input
            type="text"
            required
            disabled={isExistingSource}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="เช่น ไลฟ์สดพี่แจ๊สงานวัด 2 ชม., สัมภาษณ์คนดัง..."
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-indigo-200/80 rounded-xl focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-all text-slate-800 placeholder:text-slate-400 disabled:opacity-75"
          />
        </div>

        {/* Creator & Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7">
            <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <User className="w-4 h-4 text-slate-400 shrink-0" />
              <span>ช่อง / ผู้สร้างคลิป</span>
            </label>
            <input
              type="text"
              disabled={isExistingSource}
              value={channelOrCreator}
              onChange={(e) => setChannelOrCreator(e.target.value)}
              placeholder="เช่น Jazz Chuanchuen"
              className="w-full px-3.5 py-2 text-sm bg-white border border-indigo-200/80 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800 placeholder:text-slate-400 disabled:opacity-75"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs sm:text-sm font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>ความยาวรวม</span>
            </label>
            <input
              type="text"
              disabled={isExistingSource}
              value={totalDuration}
              onChange={(e) => setTotalDuration(e.target.value)}
              placeholder="01:30:00"
              className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-white border border-indigo-200/80 rounded-xl focus:outline-none focus:border-indigo-500 text-slate-800 disabled:opacity-75"
            />
          </div>
        </div>

        {/* Category Tags */}
        <div className="bg-sky-50/40 p-3 rounded-2xl border border-indigo-100/90">
          <TagSelectorInput
            selectedTagIds={sourceTags}
            onChange={setSourceTags}
            label="หมวดหมู่หลักของต้นฉบับ"
            helperText="ช็อตที่หั่นย่อยจะได้รับแท็กเหล่านี้เป็นค่าเริ่มต้น"
          />
        </div>
      </div>

      <div className="pt-2 flex items-center justify-end">
        <button
          type="button"
          disabled={!canProceed}
          onClick={onNext}
          className={`inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold rounded-xl transition-all cursor-pointer ${
            canProceed
              ? 'bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white shadow-xs'
              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
          }`}
        >
          <span>ถัดไป: หั่นช็อตฮา</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
