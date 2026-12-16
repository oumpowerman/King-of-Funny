import React from 'react';
import { Scissors, Check, ExternalLink, Video } from 'lucide-react';
import { SourcePlatform } from '../../../types/source.types';
import { detectPlatformFromUrl } from '../../../utils/platformDetector';
import { PlatformIcon } from '../../footage/directModal/PlatformIcons';

interface SourceSplitterTopBarProps {
  sourceId: string;
  sourceTitle: string;
  originalUrl: string;
  platform: SourcePlatform;
  clipCount: number;
  currentStep: number;
  onSelectStep: (step: number) => void;
  isExistingSource: boolean;
  canProceedToStep2: boolean;
}

export const SourceSplitterTopBar: React.FC<SourceSplitterTopBarProps> = ({
  sourceId,
  sourceTitle,
  originalUrl,
  platform,
  clipCount,
  currentStep,
  onSelectStep,
  isExistingSource,
  canProceedToStep2,
}) => {
  const detected = detectPlatformFromUrl(originalUrl);

  const getPlatformLabel = (p: SourcePlatform) => {
    switch (p) {
      case 'FACEBOOK':
        return 'Facebook';
      case 'YOUTUBE':
        return 'YouTube';
      case 'TIKTOK':
        return 'TikTok';
      case 'TWITCH':
        return 'Twitch';
      case 'INSTAGRAM':
        return 'Instagram';
      default:
        return 'ทั่วไป';
    }
  };

  const steps = [
    { num: 1, label: 'ข้อมูลต้นฉบับ', ready: true },
    { num: 2, label: `รายการช็อต (${clipCount})`, ready: canProceedToStep2 || isExistingSource },
  ];

  return (
    <div className="bg-sky-50/60 text-slate-800 rounded-2xl p-3 sm:p-3.5 border border-indigo-100/90 shadow-2xs">
      {/* Upper row: Dynamic Badges & Source Title */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-indigo-100/80">
        <div className="flex flex-wrap items-center gap-2">
          {/* Source ID Badge (Pastel Indigo) */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/90 font-mono tabular-nums font-bold text-xs sm:text-sm select-none shadow-2xs">
            <Video className="w-3.5 h-3.5 text-indigo-600" />
            <span>{sourceId}</span>
          </div>

          {/* Platform Badge (Pastel Sky) */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-white text-slate-700 border border-indigo-100/90">
            {detected ? (
              <PlatformIcon platform={detected.type} className="w-3.5 h-3.5" />
            ) : (
              <PlatformIcon
                platform={
                  platform === 'FACEBOOK'
                    ? 'FACEBOOK'
                    : platform === 'YOUTUBE'
                    ? 'YOUTUBE'
                    : platform === 'TIKTOK'
                    ? 'TIKTOK'
                    : platform === 'INSTAGRAM'
                    ? 'INSTAGRAM'
                    : 'GENERIC_WEB'
                }
                className="w-3.5 h-3.5"
              />
            )}
            <span>{detected ? detected.name : getPlatformLabel(platform)}</span>
            {originalUrl && (
              <a
                href={originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-400 hover:text-indigo-600"
                title="เปิดลิงก์ต้นฉบับ"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          {/* Clips Count Badge (Pastel Pink) */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-pink-50 text-pink-700 border border-pink-200">
            <Scissors className="w-3.5 h-3.5 text-pink-600" />
            <span className="font-mono tabular-nums">{clipCount} ช็อต</span>
          </div>
        </div>

        {/* Source Title preview */}
        {sourceTitle && (
          <div className="hidden md:flex items-center gap-1 text-xs text-slate-600 font-medium truncate max-w-xs">
            <span className="truncate" title={sourceTitle}>
              {sourceTitle}
            </span>
          </div>
        )}
      </div>

      {/* Lower row: Step Navigation Indicators */}
      <div className="grid grid-cols-2 gap-2 pt-2.5">
        {steps.map((s) => {
          const isActive = currentStep === s.num;
          const isPassed = currentStep > s.num;
          const canClick = s.ready || isPassed;

          return (
            <button
              key={s.num}
              type="button"
              disabled={!canClick}
              onClick={() => canClick && onSelectStep(s.num)}
              className={`relative flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-gradient-to-r from-indigo-600 to-sky-600 text-white shadow-xs'
                  : isPassed
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer'
                  : canClick
                  ? 'bg-white/90 text-slate-700 border border-indigo-100 hover:bg-white cursor-pointer'
                  : 'bg-slate-100/70 text-slate-400 border border-slate-200/60 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                  isActive
                    ? 'bg-white text-indigo-700'
                    : isPassed
                    ? 'bg-emerald-600 text-white'
                    : 'bg-indigo-100 text-indigo-700'
                }`}
              >
                {isPassed ? <Check className="w-3 h-3 stroke-[3]" /> : s.num}
              </span>
              <span className="truncate">{s.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
