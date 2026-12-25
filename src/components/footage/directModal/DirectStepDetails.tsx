import React, { useRef, useState } from 'react';
import { Clock, Copy, Check, FileText, Quote, X } from 'lucide-react';
import { DuplicateMatch } from '../../../utils/duplicateDetector';
import { SimilarFootageResult } from '../../../utils/footageSimilarityIndex';
import { DuplicateWarningBanner } from '../DuplicateWarningBanner';

interface DirectStepDetailsProps {
  title: string;
  setTitle: (val: string) => void;
  punchlineNote: string;
  setPunchlineNote: (val: string) => void;
  durationSec: number;
  setDurationSec: (val: number) => void;
  previewFileName: string;
  duplicateMatch?: DuplicateMatch | null;
  similarResult?: SimilarFootageResult | null;
  onViewFootage?: (footageId: string) => void;
  onOpenCompare?: () => void;
  suppressCompareAction?: boolean;
  onNext: () => void;
}

export const DirectStepDetails: React.FC<DirectStepDetailsProps> = ({
  title,
  setTitle,
  punchlineNote,
  setPunchlineNote,
  durationSec,
  setDurationSec,
  previewFileName,
  duplicateMatch,
  similarResult,
  onViewFootage,
  onOpenCompare,
  suppressCompareAction = false,
  onNext,
}) => {
  const [copied, setCopied] = useState(false);
  const punchlineInputRef = useRef<HTMLInputElement>(null);
  const hasTitle = Boolean(title.trim());

  const handleCopyFileName = () => {
    navigator.clipboard?.writeText(previewFileName);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && hasTitle) {
      e.preventDefault();
      if (!punchlineNote.trim()) {
        punchlineInputRef.current?.focus();
      } else {
        onNext();
      }
    }
  };

  const handlePunchlineKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && hasTitle) {
      e.preventDefault();
      onNext();
    }
  };

  return (
    <div className="space-y-3">
      {/* Title & Catchphrase Primary Pastel Card */}
      <div className="p-3 sm:p-3.5 rounded-2xl bg-white/85 border border-indigo-100/90 shadow-2xs space-y-3">
        {/* Title Input */}
        <div>
          <label className="text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>
                ชื่อช็อตฟุตเทจ <span className="text-rose-500">*</span>
              </span>
            </span>
            <span className="text-[11px] font-normal text-slate-400">
              กด Enter เพื่อไปช่องคำสร้อย
            </span>
          </label>
          <input
            type="text"
            required
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleTitleKeyDown}
            placeholder="เช่น ลุงเปิดไฟเลี้ยวซ้ายแต่เลี้ยวขวา, แมวเต้นมุกกวน..."
            className="w-full px-3 py-2 text-sm bg-sky-50/35 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 transition-colors text-slate-900 font-medium placeholder:text-slate-400"
          />

          {/* Duplicate Footage Warning Banner */}
          <DuplicateWarningBanner
            match={duplicateMatch || null}
            similarResult={similarResult || null}
            onViewFootage={onViewFootage}
            onOpenCompare={onOpenCompare}
            suppressActions={suppressCompareAction}
          />
        </div>

        {/* Catchphrase / Punchline Input (Optional) */}
        <div className="pt-2.5 border-t border-indigo-100/70">
          <label className="text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Quote className="w-3.5 h-3.5 text-pink-500 shrink-0" />
              <span>คำสร้อย</span>
              <span className="text-[11px] font-normal text-slate-400">· ไม่บังคับ</span>
            </span>
            <span className="text-[11px] font-normal text-slate-400">
              กด Enter ไปขั้นหมวดหมู่
            </span>
          </label>
          <div className="relative flex items-center">
            <input
              ref={punchlineInputRef}
              type="text"
              value={punchlineNote}
              onChange={(e) => setPunchlineNote(e.target.value)}
              onKeyDown={handlePunchlineKeyDown}
              placeholder="เช่น ไทยแท้แน่นอน, คิดดีไม่ได้เลย, ไอจีอะไรครับ..."
              className="w-full pl-3 pr-9 py-2 text-sm bg-pink-50/35 focus:bg-white border border-pink-200/70 rounded-xl focus:outline-none focus:border-pink-400 focus:ring-2 focus:ring-pink-400/20 transition-colors text-slate-900 font-medium placeholder:text-slate-400"
            />
            {punchlineNote && (
              <button
                type="button"
                onClick={() => setPunchlineNote('')}
                aria-label="ล้างคำสร้อย"
                title="ล้างคำสร้อย"
                className="absolute right-2 w-6 h-6 rounded-lg text-slate-400 hover:text-pink-600 hover:bg-pink-50 flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Duration and Standard Drive Filename Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-stretch">
        <div className="sm:col-span-4 p-2.5 sm:p-3 rounded-2xl bg-white/85 border border-indigo-100/90 shadow-2xs">
          <label className="text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>ความยาว (วินาที)</span>
          </label>
          <input
            type="number"
            min={3}
            max={600}
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value) || 25)}
            className="w-full px-3 py-1.5 text-sm font-mono tabular-nums font-bold text-slate-800 bg-indigo-50/35 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 transition-colors"
          />
        </div>

        <div className="sm:col-span-8 p-2.5 sm:p-3 rounded-2xl bg-gradient-to-r from-sky-50/65 via-indigo-50/55 to-pink-50/65 border border-indigo-100/90 shadow-2xs flex flex-col justify-between">
          <div className="text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between gap-2">
            <span>ชื่อไฟล์มาตรฐาน Google Drive</span>
            <span className="text-[11px] text-indigo-600 font-medium">พร้อมคัดลอก</span>
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5 bg-white/90 border border-indigo-100/90 rounded-xl min-w-0">
            <span
              className="font-mono tabular-nums text-xs text-slate-700 truncate font-semibold flex-1 min-w-0"
              title={previewFileName}
            >
              {previewFileName}
            </span>
            <button
              type="button"
              onClick={handleCopyFileName}
              aria-label="คัดลอกชื่อไฟล์มาตรฐาน Google Drive"
              title="คัดลอกชื่อไฟล์"
              className="px-2 py-0.5 text-[11px] font-semibold rounded-lg bg-indigo-50/80 hover:bg-indigo-100/80 text-indigo-700 border border-indigo-200/80 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span className="text-emerald-700">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-indigo-500" />
                  <span>คัดลอก</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
