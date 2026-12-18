import React, { useEffect, useState } from 'react';
import { Film } from 'lucide-react';
import type { Footage } from '../../../../../types/footage.types';
import { getFootageVideoPreviewInfo } from '../../../../../utils/videoPreviewUtils';

interface PickerClipThumbnailProps {
  title: string;
  thumbnailUrl?: string;
  driveFileUrl?: string;
  originalUrl?: string;
}

/**
 * Resilient non-button thumbnail for draggable picker cards:
 * - Resolves Drive / YouTube / Social preview URLs even when stored thumbnailUrl is empty
 * - Automatically falls back to secondary URL on load error
 * - Renders clean <Film> placeholder instead of broken browser image frame
 */
export const PickerClipThumbnail: React.FC<PickerClipThumbnailProps> = ({
  title,
  thumbnailUrl,
  driveFileUrl,
  originalUrl,
}) => {
  const preview = getFootageVideoPreviewInfo({
    thumbnailUrl,
    driveFileUrl: driveFileUrl || '',
    originalUrl: originalUrl || '',
  });

  const resolvedPrimary = preview.thumbnailUrl || thumbnailUrl || null;
  const [imgSrc, setImgSrc] = useState<string | null>(resolvedPrimary);
  const [triedFallback, setTriedFallback] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setImgSrc(resolvedPrimary);
    setTriedFallback(false);
    setHasError(false);
  }, [resolvedPrimary]);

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

  return (
    <div className="w-12 h-8 rounded-lg bg-slate-100 border border-slate-200/80 overflow-hidden flex items-center justify-center shrink-0">
      {imgSrc && !hasError ? (
        <img
          src={imgSrc}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={handleImageError}
          className="w-full h-full object-cover pointer-events-none select-none"
        />
      ) : (
        <Film className="w-4 h-4 text-slate-400" />
      )}
    </div>
  );
};
