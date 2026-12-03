import React from 'react';
import { Sparkles } from 'lucide-react';
import { GoogleDriveIcon } from '../../ui/GoogleDriveIcon';

interface SourceStudioHeaderProps {
  onOpenDrive1ToN: () => void;
  onOpenSourceSplitter?: () => void;
}

export const SourceStudioHeader: React.FC<SourceStudioHeaderProps> = ({
  onOpenDrive1ToN,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 ios-glass-panel bg-gradient-to-r from-sky-50/75 via-white/80 to-pink-50/70 border border-white/90 rounded-2xl px-4 py-3">
      <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
        <span className="w-7 h-7 rounded-xl ios-primary-btn text-white flex items-center justify-center shrink-0">
          <Sparkles className="w-3.5 h-3.5" />
        </span>
        <span>จัดการไลฟ์ต้นฉบับ & หั่นคลิปย่อย (1:N)</span>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenDrive1ToN}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-800 bg-white/85 hover:bg-white border border-indigo-100/90 rounded-xl shadow-2xs transition-colors whitespace-nowrap cursor-pointer"
        >
          <GoogleDriveIcon className="w-4 h-4 shrink-0" />
          <span>ดึงไลฟ์จากไดร์ฟ</span>
        </button>
      </div>
    </div>
  );
};
