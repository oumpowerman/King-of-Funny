import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CloudUpload,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import {
  CoverChannelOption,
  EpisodeCoverUploadError,
  getEpisodeCoverPreviewUrls,
  parseManualCoverLink,
  uploadEpisodeCoverToDrive,
} from '../../../services/episodeCoverDriveService';
import { EpisodeCoverImage } from './EpisodeCoverImage';

interface EpisodeCoverSlotProps {
  episode: Episode;
  activeChannel: CoverChannelOption;
  fallbackRootFolder: string;
  onRequestOpenFolderConfig: () => void;
}

export const EpisodeCoverSlot: React.FC<EpisodeCoverSlotProps> = ({
  episode,
  activeChannel,
  fallbackRootFolder,
  onRequestOpenFolderConfig,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { driveAccessToken, signInWithGoogle } = useAuth();
  const { updateEpisodeMasterInfo } = useCMS();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [needsDriveConnect, setNeedsDriveConnect] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isManualLinkOpen, setIsManualLinkOpen] = useState(false);
  const [manualLinkInput, setManualLinkInput] = useState('');

  useEffect(() => {
    setUploadError(null);
    setNeedsDriveConnect(false);
    setSuccessNotice(null);
    setIsManualLinkOpen(false);
    setManualLinkInput('');
  }, [episode.id]);

  const coverPreview = getEpisodeCoverPreviewUrls(episode.masterVideoInfo, 800);

  const handleUploadImageFile = useCallback(
    async (file: File | Blob) => {
      if (isUploading) return;
      setUploadError(null);
      setNeedsDriveConnect(false);
      setSuccessNotice(null);
      setIsUploading(true);

      try {
        let token = driveAccessToken;
        if (!token) {
          try {
            token = await signInWithGoogle();
          } catch (authErr) {
            setNeedsDriveConnect(true);
            setUploadError(
              authErr instanceof Error
                ? authErr.message
                : 'กรุณาเชื่อมต่อ Google Drive ก่อนอัปโหลดรูปปก'
            );
            return;
          }
        }

        const result = await uploadEpisodeCoverToDrive({
          accessToken: token,
          episode,
          file,
          channelId: activeChannel.channelId,
          channelName: activeChannel.channelName,
          channelFolderConfig: activeChannel.folderConfig,
          fallbackRootFolderUrlOrId: fallbackRootFolder,
        });

        updateEpisodeMasterInfo(episode.id, {
          coverImageUrl: result.webViewLink,
          coverDriveFileId: result.fileId,
          coverFileName: result.fileName,
          coverChannelId: result.channelId,
          coverChannelName: result.channelName,
          coverUpdatedAt: new Date().toISOString(),
        });

        setSuccessNotice(`อัปโหลดเข้า ${result.targetFolderLabel} แล้ว`);
        window.setTimeout(() => setSuccessNotice(null), 3500);
      } catch (err) {
        if (err instanceof EpisodeCoverUploadError) {
          if (
            err.code === 'DRIVE_AUTH_REQUIRED' ||
            err.code === 'DRIVE_AUTH_EXPIRED'
          ) {
            setNeedsDriveConnect(true);
          }
          if (err.code === 'FOLDER_NOT_CONFIGURED') {
            onRequestOpenFolderConfig();
          }
          setUploadError(err.message);
        } else {
          setUploadError(
            err instanceof Error
              ? err.message
              : 'อัปโหลดรูปปกไม่สำเร็จ กรุณาลองใหม่'
          );
        }
      } finally {
        setIsUploading(false);
      }
    },
    [
      isUploading,
      driveAccessToken,
      signInWithGoogle,
      episode,
      activeChannel,
      fallbackRootFolder,
      updateEpisodeMasterInfo,
      onRequestOpenFolderConfig,
    ]
  );

  // Global Ctrl+V / Cmd+V image paste while panel is mounted
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        target?.isContentEditable
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void handleUploadImageFile(blob);
            return;
          }
        }
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleUploadImageFile]);

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      void handleUploadImageFile(droppedFile);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (picked) {
      void handleUploadImageFile(picked);
    }
  };

  const handleSaveManualLink = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseManualCoverLink(manualLinkInput);
    if (!parsed) {
      setUploadError('กรุณาวางลิงก์รูปภาพหรือ Google Drive ที่ขึ้นต้นด้วย https://');
      return;
    }

    updateEpisodeMasterInfo(episode.id, {
      coverImageUrl: parsed.coverImageUrl,
      coverDriveFileId: parsed.coverDriveFileId || '',
      coverFileName:
        episode.masterVideoInfo?.coverFileName || `${episode.id}_cover.png`,
      coverChannelId: activeChannel.channelId,
      coverChannelName: activeChannel.channelName,
      coverUpdatedAt: new Date().toISOString(),
    });
    setManualLinkInput('');
    setIsManualLinkOpen(false);
    setUploadError(null);
    setSuccessNotice('บันทึกลิงก์ปกแล้ว');
    window.setTimeout(() => setSuccessNotice(null), 2500);
  };

  const handleRemoveCover = () => {
    updateEpisodeMasterInfo(episode.id, {
      coverImageUrl: '',
      coverDriveFileId: '',
      coverFileName: '',
      coverChannelId: '',
      coverChannelName: '',
      coverUpdatedAt: '',
    });
    setSuccessNotice(null);
    setUploadError(null);
  };

  return (
    <div className="p-3.5 sm:p-4 flex flex-col gap-3 min-w-0 h-full">
      {/* Sub-header */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <ImagePlus className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <h5 className="text-xs font-bold text-slate-900 truncate">
              ปกคลิปประจำตอน
            </h5>
            <div className="text-[10.5px] text-slate-400 font-mono tabular-nums truncate">
              16:9 · JPG · PNG · WebP
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsManualLinkOpen((prev) => !prev)}
          aria-label="วางลิงก์รูปปกเอง"
          title="วางลิงก์รูปปกเอง"
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            isManualLinkOpen
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
              : 'bg-white hover:bg-slate-50 text-slate-400 hover:text-indigo-700 border-slate-200/80'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Collapsible Manual Cover Link */}
      <AnimatePresence initial={false}>
        {isManualLinkOpen && (
          <motion.form
            key="manual-cover-link"
            onSubmit={handleSaveManualLink}
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
            }
            transition={{ duration: 0.14 }}
            className="flex items-center gap-1.5"
          >
            <input
              type="url"
              value={manualLinkInput}
              onChange={(e) => setManualLinkInput(e.target.value)}
              placeholder="วางลิงก์รูปปก (Google Drive หรือ https://...)"
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-slate-50/80 focus:bg-white border border-indigo-100 rounded-xl focus:outline-hidden focus:border-indigo-300"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ใช้ลิงก์</span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* 16:9 Cover Dropzone / Image */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDropFile}
        onClick={() => {
          if (!isUploading) {
            fileInputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="ลากวางหรือเลือกรูปปกคลิป"
        className={`relative aspect-video w-full rounded-xl overflow-hidden border transition-colors cursor-pointer flex items-center justify-center ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-300/40'
            : coverPreview.hasCover
            ? 'border-indigo-100/90 bg-slate-100'
            : 'border-dashed border-indigo-200/90 bg-gradient-to-br from-sky-50/45 via-white to-pink-50/45 hover:border-indigo-400'
        }`}
      >
        <EpisodeCoverImage
          masterVideoInfo={episode.masterVideoInfo}
          alt={`ปกคลิป ${episode.title}`}
          width={800}
          emptyLabel="ลากไฟล์ · Ctrl+V · เลือกรูป"
          showEmptyAddHint
        />

        {isUploading && (
          <div className="absolute inset-0 bg-slate-900/65 backdrop-blur-xs flex flex-col items-center justify-center gap-2 text-white px-4 text-center">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs font-bold">
              กำลังอัปโหลดเข้า {activeChannel.channelName}...
            </span>
          </div>
        )}
      </div>

      {/* File Metadata + Notices (Compact directly beneath 16:9 box) */}
      {coverPreview.hasCover && (
        <div className="space-y-0.5 min-w-0">
          <div
            className="font-mono text-[11.5px] font-semibold text-slate-800 truncate"
            title={episode.masterVideoInfo?.coverFileName}
          >
            {episode.masterVideoInfo?.coverFileName || 'ปกคลิปประจำตอน'}
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
            {episode.masterVideoInfo?.coverChannelName && (
              <span className="truncate">
                {episode.masterVideoInfo.coverChannelName}
              </span>
            )}
            {episode.masterVideoInfo?.coverChannelName &&
              episode.masterVideoInfo?.coverUpdatedAt && (
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
              )}
            {episode.masterVideoInfo?.coverUpdatedAt && (
              <span className="font-mono tabular-nums">
                {new Date(
                  episode.masterVideoInfo.coverUpdatedAt
                ).toLocaleDateString('th-TH')}
              </span>
            )}
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-emerald-600 font-semibold">
              รวมใน ZIP แล้ว
            </span>
          </div>
        </div>
      )}

      {successNotice && (
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{successNotice}</span>
        </div>
      )}

      {uploadError && (
        <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="break-words">{uploadError}</span>
          </span>
          {needsDriveConnect && (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              เชื่อม Drive
            </button>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="mt-auto pt-0.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
        >
          <CloudUpload className="w-3.5 h-3.5" />
          <span>{coverPreview.hasCover ? 'เปลี่ยนปก' : 'อัปโหลดปก'}</span>
        </button>

        {coverPreview.externalUrl && (
          <a
            href={coverPreview.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="เปิดไฟล์ปกใน Google Drive"
            title="เปิดไฟล์ปกใน Google Drive"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-indigo-200/80 text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>เปิดใน Drive</span>
          </a>
        )}

        {coverPreview.hasCover && (
          <button
            type="button"
            onClick={handleRemoveCover}
            aria-label="ลบปกคลิป"
            title="ลบปกคลิปออกจากตอนนี้"
            className="p-1.5 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 transition-colors cursor-pointer ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
