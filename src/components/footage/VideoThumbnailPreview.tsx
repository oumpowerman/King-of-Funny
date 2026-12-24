import React, { useState } from 'react';
import { Film, Globe, Play, Youtube } from 'lucide-react';
import { Footage } from '../../types/footage.types';
import {
  formatClipDurationBadge,
  getFootageVideoPreviewInfo,
  VideoPreviewProvider,
} from '../../utils/videoPreviewUtils';
import { GoogleDriveIcon } from '../ui/GoogleDriveIcon';

interface VideoThumbnailPreviewProps {
  footage: Pick<
    Footage,
    | 'id'
    | 'title'
    | 'driveFileUrl'
    | 'originalUrl'
    | 'thumbnailUrl'
    | 'timestampRange'
    | 'durationSec'
  >;
  onClick?: (e: React.MouseEvent) => void;
  size?: 'xs' | 'sm' | 'md';
  fill?: boolean;
  hideProviderBadge?: boolean;
  asDiv?: boolean;
}

const renderProviderBadgeIcon = (
  provider: VideoPreviewProvider,
  mode: 'badge' | 'fallback',
  size: 'xs' | 'sm' | 'md'
) => {
  const iconSizeClass =
    mode === 'badge'
      ? 'w-2.5 h-2.5'
      : size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
      ? 'w-4 h-4'
      : 'w-5 h-5';

  switch (provider) {
    case 'DRIVE':
      return <GoogleDriveIcon className={iconSizeClass} />;
    case 'YOUTUBE':
      return <Youtube className={`${iconSizeClass} text-[#c95b48]`} />;
    case 'TIKTOK':
      return (
        <span
          className={`font-mono font-extrabold leading-none ${
            mode === 'badge' ? 'text-[8px]' : 'text-[10px]'
          } text-slate-900`}
        >
          TT
        </span>
      );
    case 'FACEBOOK':
      return (
        <span
          className={`font-sans font-extrabold leading-none ${
            mode === 'badge' ? 'text-[8px]' : 'text-[10px]'
          } text-[#1877F2]`}
        >
          FB
        </span>
      );
    case 'INSTAGRAM':
      return (
        <span
          className={`font-sans font-extrabold leading-none ${
            mode === 'badge' ? 'text-[8px]' : 'text-[10px]'
          } text-[#E1306C]`}
        >
          IG
        </span>
      );
    case 'SOCIAL':
      return <Globe className={`${iconSizeClass} text-indigo-600`} />;
    default:
      return <Film className={`${iconSizeClass} text-slate-400`} />;
  }
};

export const VideoThumbnailPreview: React.FC<VideoThumbnailPreviewProps> = ({
  footage,
  onClick,
  size = 'md',
  fill = false,
  hideProviderBadge = false,
  asDiv = false,
}) => {
  const preview = getFootageVideoPreviewInfo(footage);
  const durationBadge = formatClipDurationBadge(footage);

  const [imgSrc, setImgSrc] = useState<string | null>(preview.thumbnailUrl);
  const [triedFallback, setTriedFallback] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Sync if footage link changes
  React.useEffect(() => {
    setImgSrc(preview.thumbnailUrl);
    setTriedFallback(false);
    setHasError(false);
  }, [preview.thumbnailUrl]);

  const handleImageError = () => {
    if (
      !triedFallback &&
      preview.fallbackThumbnailUrl &&
      imgSrc !== preview.fallbackThumbnailUrl
    ) {
      setTriedFallback(true);
      setImgSrc(preview.fallbackThumbnailUrl);
    } else {
      setHasError(true);
    }
  };

  const sizeClasses = fill
    ? 'absolute inset-0 w-full h-full border-0 rounded-none shadow-none'
    : size === 'xs'
    ? 'relative w-12 sm:w-14 aspect-video rounded-lg border border-indigo-100/90 hover:border-indigo-400 shadow-2xs'
    : size === 'sm'
    ? 'relative w-16 sm:w-20 aspect-video rounded-lg border border-indigo-100/90 hover:border-indigo-400 shadow-2xs'
    : 'relative w-24 sm:w-28 aspect-video rounded-xl border border-indigo-100/90 hover:border-indigo-400 shadow-2xs';

  const playButtonSizeClass =
    size === 'xs' && fill
      ? 'w-5 h-5 sm:w-6 sm:h-6'
      : size === 'xs'
      ? 'w-4 h-4'
      : size === 'sm'
      ? 'w-5 h-5'
      : 'w-6 h-6';

  const playIconSizeClass =
    size === 'xs' && fill
      ? 'w-2 h-2 sm:w-2.5 sm:h-2.5 fill-current ml-0.5'
      : size === 'xs'
      ? 'w-2 h-2 fill-current ml-0.5'
      : size === 'sm'
      ? 'w-2.5 h-2.5 fill-current ml-0.5'
      : 'w-3 h-3 fill-current ml-0.5';

  const canShowImage = Boolean(imgSrc && !hasError);
  const sharedClassName = `group/thumb block ${sizeClasses} overflow-hidden shrink-0 bg-gradient-to-br from-sky-50/75 via-white to-pink-50/60 transition-all ${
    asDiv
      ? ''
      : 'cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400/40'
  }`;

  const innerContent = (
    <>
      {canShowImage ? (
        <img
          src={imgSrc!}
          alt={footage.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={handleImageError}
          className="block w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-200"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-slate-400">
          {renderProviderBadgeIcon(preview.provider, 'fallback', size)}
        </div>
      )}

      {/* Subtle pastel overlay + centered Play icon */}
      <div className="absolute inset-0 bg-slate-900/10 group-hover/thumb:bg-indigo-900/25 transition-colors flex items-center justify-center">
        <span
          className={`${playButtonSizeClass} rounded-full bg-white/95 text-indigo-600 border border-indigo-200/80 shadow-2xs flex items-center justify-center group-hover/thumb:scale-110 group-hover/thumb:bg-indigo-600 group-hover/thumb:text-white transition-all`}
        >
          <Play className={playIconSizeClass} />
        </span>
      </div>

      {/* Top-left mini provider indicator when provider is available */}
      {!hideProviderBadge && preview.provider !== 'NONE' && (
        <span
          className={`absolute top-0.5 left-0.5 ${
            size === 'xs' ? 'px-0.5 py-0.2' : 'p-0.5'
          } rounded bg-white/95 border border-indigo-100/90 shadow-2xs backdrop-blur-xs flex items-center justify-center`}
        >
          {renderProviderBadgeIcon(preview.provider, 'badge', size)}
        </span>
      )}

      {/* Bottom-right duration / timestamp pill in crisp pastel slate */}
      {durationBadge && size !== 'xs' && (
        <span className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded bg-white/95 text-slate-700 border border-indigo-100/90 font-mono text-[9px] font-bold leading-tight tabular-nums shadow-2xs">
          {durationBadge}
        </span>
      )}
    </>
  );

  if (asDiv) {
    return <div className={sharedClassName}>{innerContent}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={
        preview.provider !== 'NONE'
          ? `คลิกเพื่อเปิดดูวิดีโอตัวอย่าง (${preview.providerLabel})`
          : 'ดูรายละเอียดวิดีโอตัวอย่าง'
      }
      className={sharedClassName}
    >
      {innerContent}
    </button>
  );
};
