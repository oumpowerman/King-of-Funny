import React, { useEffect, useState } from 'react';
import { ImagePlus, Image as ImageIcon } from 'lucide-react';
import { MasterVideoInfo } from '../../../types/episode.types';
import { useAuth } from '../../../context/AuthContext';
import {
  fetchAuthenticatedDriveCoverUrl,
  getEpisodeCoverPreviewUrls,
} from '../../../services/episodeCoverDriveService';

interface EpisodeCoverImageProps {
  masterVideoInfo?: MasterVideoInfo | null;
  alt: string;
  width?: number;
  className?: string;
  emptyLabel?: string;
  showEmptyAddHint?: boolean;
}

export const EpisodeCoverImage: React.FC<EpisodeCoverImageProps> = ({
  masterVideoInfo,
  alt,
  width = 800,
  className = '',
  emptyLabel = 'ยังไม่มีปกคลิป',
  showEmptyAddHint = false,
}) => {
  const { driveAccessToken } = useAuth();
  const preview = getEpisodeCoverPreviewUrls(masterVideoInfo, width);

  const [imgSrc, setImgSrc] = useState<string | null>(preview.primaryUrl);
  const [stage, setStage] = useState<'PRIMARY' | 'FALLBACK' | 'AUTH' | 'FAILED'>(
    preview.primaryUrl ? 'PRIMARY' : 'FAILED'
  );

  useEffect(() => {
    setImgSrc(preview.primaryUrl);
    setStage(preview.primaryUrl ? 'PRIMARY' : 'FAILED');
  }, [preview.primaryUrl, preview.driveFileId]);

  // If public Drive thumbnails failed and user connects Drive later, retry authenticated load
  useEffect(() => {
    let active = true;
    if (stage === 'FAILED' && preview.driveFileId && driveAccessToken) {
      fetchAuthenticatedDriveCoverUrl(preview.driveFileId, driveAccessToken).then(
        (blobUrl) => {
          if (active && blobUrl) {
            setImgSrc(blobUrl);
            setStage('AUTH');
          }
        }
      );
    }
    return () => {
      active = false;
    };
  }, [stage, preview.driveFileId, driveAccessToken]);

  const handleImageError = () => {
    if (stage === 'PRIMARY' && preview.fallbackUrl) {
      setStage('FALLBACK');
      setImgSrc(preview.fallbackUrl);
      return;
    }

    if (
      (stage === 'PRIMARY' || stage === 'FALLBACK') &&
      preview.driveFileId &&
      driveAccessToken
    ) {
      setStage('AUTH');
      fetchAuthenticatedDriveCoverUrl(preview.driveFileId, driveAccessToken).then(
        (blobUrl) => {
          if (blobUrl) {
            setImgSrc(blobUrl);
          } else {
            setStage('FAILED');
          }
        }
      );
      return;
    }

    setStage('FAILED');
  };

  if (preview.hasCover && imgSrc && stage !== 'FAILED') {
    return (
      <img
        src={imgSrc}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={handleImageError}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full flex flex-col items-center justify-center gap-1 text-slate-400 select-none ${className}`}
    >
      {showEmptyAddHint ? (
        <ImagePlus className="w-5 h-5 text-indigo-400" />
      ) : (
        <ImageIcon className="w-4 h-4 opacity-60" />
      )}
      {emptyLabel && (
        <span className="text-[11px] font-semibold text-slate-500 truncate max-w-[90%]">
          {emptyLabel}
        </span>
      )}
    </div>
  );
};
