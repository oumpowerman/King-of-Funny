import React, { useState } from 'react';
import { AlertCircle, FolderOpen, Loader2, RefreshCw } from 'lucide-react';
import { Modal } from '../../ui/Modal';

interface EpisodeDeepLinkFallbackModalProps {
  episodeId: string;
  isCloudSynced: boolean;
  onRefreshFromCloud: () => Promise<unknown>;
  onClose: () => void;
}

export const EpisodeDeepLinkFallbackModal: React.FC<
  EpisodeDeepLinkFallbackModalProps
> = ({ episodeId, isCloudSynced, onRefreshFromCloud, onClose }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefreshFromCloud();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      zIndexClass="z-[52]"
      maxWidthClass="max-w-xl"
      title={
        isCloudSynced
          ? `ไม่พบคลิปหลัก — ${episodeId}`
          : `กำลังเปิดตอน ${episodeId}`
      }
    >
      {!isCloudSynced ? (
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-gradient-to-r from-sky-50/80 via-indigo-50/60 to-pink-50/70 border border-indigo-100/90">
            <Loader2 className="w-5 h-5 text-indigo-600 animate-spin shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 truncate">
                กำลังดึงข้อมูล {episodeId} จาก Cloud...
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                พร้อมเปิดไฟล์และสคริปต์ให้อัตโนมัติเมื่อซิงก์เสร็จ
              </div>
            </div>
          </div>

          <div className="space-y-3 animate-pulse">
            <div className="h-20 rounded-2xl bg-indigo-50/70 border border-indigo-100/60" />
            <div className="grid grid-cols-3 gap-2.5">
              <div className="h-9 rounded-xl bg-sky-50/80" />
              <div className="h-9 rounded-xl bg-indigo-50/70" />
              <div className="h-9 rounded-xl bg-pink-50/70" />
            </div>
            <div className="h-36 rounded-2xl bg-slate-100/80 border border-indigo-100/50" />
          </div>
        </div>
      ) : (
        <div className="py-4 space-y-4 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>

          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-slate-900">
              ไม่พบคลังคลิปหลัก{' '}
              <span className="font-mono text-indigo-700">{episodeId}</span>
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              คลิปนี้อาจเพิ่งถูกสร้างใหม่หรือถูกลบออกจากคลังแล้ว
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>
                {isRefreshing ? 'กำลังซิงก์...' : 'ดึงข้อมูลล่าสุด'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-indigo-50 text-slate-600 border border-indigo-200/80 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>ดูคลังคลิปหลัก</span>
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
