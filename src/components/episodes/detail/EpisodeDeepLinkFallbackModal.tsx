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
          : `กำลังเปิดคลิปหลัก — ${episodeId}`
      }
    >
      {!isCloudSynced ? (
        <div className="space-y-4 py-2">
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E8DFD3]">
            <Loader2 className="w-5 h-5 text-[#8A5A22] animate-spin shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#2D2926] truncate">
                กำลังดึงข้อมูลตอน {episodeId} จากฐานข้อมูลทีม...
              </div>
              <div className="text-xs text-[#787066] mt-0.5">
                เมื่อโหลดเสร็จ ระบบจะเปิดหน้าดาวน์โหลดไฟล์และสคริปต์ให้อัตโนมัติ
              </div>
            </div>
          </div>

          {/* Layout-matched Skeleton */}
          <div className="space-y-3 animate-pulse">
            <div className="h-20 rounded-2xl bg-[#F4EEE4]/80 border border-[#E8DFD3]/70" />
            <div className="grid grid-cols-3 gap-3">
              <div className="h-16 rounded-xl bg-[#F4EEE4]/70" />
              <div className="h-16 rounded-xl bg-[#F4EEE4]/70" />
              <div className="h-16 rounded-xl bg-[#F4EEE4]/70" />
            </div>
            <div className="h-32 rounded-2xl bg-[#F4EEE4]/60 border border-[#E8DFD3]/60" />
          </div>
        </div>
      ) : (
        <div className="py-4 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-base font-bold text-[#2D2926]">
              ไม่พบคลังคลิปหลักรหัส{' '}
              <span className="font-mono text-[#6B4616]">{episodeId}</span>
            </h3>
            <p className="text-xs text-[#6E665E] leading-relaxed">
              คลิปนี้อาจเพิ่งถูกสร้างใหม่และยังไม่ได้ซิงก์ หรือถูกลบออกจากคลังแล้ว
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#224A2D] hover:bg-[#1A3A23] text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
              />
              <span>
                {isRefreshing ? 'กำลังดึงข้อมูล...' : 'ดึงข้อมูลล่าสุดจาก Cloud'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#FAF7F2] text-[#5C5349] border border-[#E2D8C9] transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>ดูคลังคลิปหลักทั้งหมด</span>
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};
