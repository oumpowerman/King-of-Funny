import React, { useEffect, useState } from 'react';
import { getPastelAvatarMeta } from '../activity/transactionDisplayHelpers';
import { isSafeAvatarDisplayUrl } from '../../utils/avatarImageProcessor';

export type StudioAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface StudioMemberAvatarProps {
  name: string | null | undefined;
  avatarUrl?: string | null;
  size?: StudioAvatarSize;
  className?: string;
  title?: string;
}

const SIZE_CLASSES: Record<StudioAvatarSize, string> = {
  xs: 'w-5 h-5 rounded-md text-[9px]',
  sm: 'w-7 h-7 rounded-lg text-[11px]',
  md: 'w-9 h-9 rounded-xl text-xs',
  lg: 'w-11 h-11 rounded-xl text-sm',
  xl: 'w-14 h-14 rounded-2xl text-base',
};

export const StudioMemberAvatar: React.FC<StudioMemberAvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  className = '',
  title,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const safeUrl =
    !imgFailed && isSafeAvatarDisplayUrl(avatarUrl) ? avatarUrl : null;
  const pastel = getPastelAvatarMeta(name);
  const sizeClass = SIZE_CLASSES[size];

  if (safeUrl) {
    return (
      <div
        title={title}
        className={`relative overflow-hidden border border-white/95 shadow-2xs shrink-0 bg-indigo-50/70 ${sizeClass} ${className}`}
      >
        <img
          src={safeUrl}
          alt={name ? `รูปโปรไฟล์ของ ${name}` : 'รูปโปรไฟล์สมาชิก'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      title={title}
      aria-hidden={!title}
      className={`border shadow-2xs flex items-center justify-center font-extrabold shrink-0 select-none ${sizeClass} ${pastel.avatarClass} ${className}`}
    >
      {pastel.initials}
    </div>
  );
};
