import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  CloudUpload,
  ExternalLink,
  FolderCog,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Tv,
  X,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { ChannelCoverDriveFolderConfig } from '../../../types/tag.types';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import {
  DEFAULT_COVER_CHANNEL_ID,
  EpisodeCoverUploadError,
  getEpisodeCoverPreviewUrls,
  parseManualCoverLink,
  resolveAvailableCoverChannels,
  resolveFallbackDriveRootFolder,
  uploadEpisodeCoverToDrive,
} from '../../../services/episodeCoverDriveService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { EpisodeCoverImage } from './EpisodeCoverImage';

interface EpisodeCoverManagerPanelProps {
  episode: Episode;
}

export const EpisodeCoverManagerPanel: React.FC<
  EpisodeCoverManagerPanelProps
> = ({ episode }) => {
  const prefersReducedMotion = useReducedMotion();
  const { driveAccessToken, isGoogleDriveConnected, signInWithGoogle } =
    useAuth();
  const { settings, updateSettings, updateEpisodeMasterInfo } = useCMS();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const channelOptions = useMemo(
    () => resolveAvailableCoverChannels(settings),
    [settings]
  );

  const [selectedChannelId, setSelectedChannelId] = useState<string>(() => {
    return (
      episode.masterVideoInfo?.coverChannelId ||
      episode.supabaseSyncInfo?.channelId ||
      channelOptions[0]?.channelId ||
      DEFAULT_COVER_CHANNEL_ID
    );
  });

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [needsDriveConnect, setNeedsDriveConnect] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const [isChannelFolderPanelOpen, setIsChannelFolderPanelOpen] =
    useState(false);
  const [folderUrlDrafts, setFolderUrlDrafts] = useState<
    Record<string, string>
  >({});
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelFolderUrl, setNewChannelFolderUrl] = useState('');

  const [isManualLinkOpen, setIsManualLinkOpen] = useState(false);
  const [manualLinkInput, setManualLinkInput] = useState('');

  useEffect(() => {
    const preferred =
      episode.masterVideoInfo?.coverChannelId ||
      episode.supabaseSyncInfo?.channelId ||
      channelOptions[0]?.channelId ||
      DEFAULT_COVER_CHANNEL_ID;
    setSelectedChannelId(preferred);
    setUploadError(null);
    setNeedsDriveConnect(false);
    setSuccessNotice(null);
    setIsManualLinkOpen(false);
    setManualLinkInput('');
  }, [
    episode.id,
    episode.masterVideoInfo?.coverChannelId,
    episode.supabaseSyncInfo?.channelId,
    channelOptions,
  ]);

  useEffect(() => {
    if (!isChannelFolderPanelOpen) return;
    const nextDrafts: Record<string, string> = {};
    for (const ch of channelOptions) {
      nextDrafts[ch.channelId] = ch.folderConfig?.folderUrl || '';
    }
    setFolderUrlDrafts(nextDrafts);
  }, [isChannelFolderPanelOpen, channelOptions]);

  const activeChannel = useMemo(() => {
    return (
      channelOptions.find((c) => c.channelId === selectedChannelId) ||
      channelOptions[0] || {
        channelId: DEFAULT_COVER_CHANNEL_ID,
        channelName: settings.channelName || 'ช่องหลัก',
      }
    );
  }, [channelOptions, selectedChannelId, settings.channelName]);

  const fallbackRootFolder = useMemo(
    () => resolveFallbackDriveRootFolder(settings),
    [settings]
  );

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
            setIsChannelFolderPanelOpen(true);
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

  const handleSaveChannelFolders = () => {
    const existing = { ...(settings.channelCoverDriveFolders || {}) };
    const nowIso = new Date().toISOString();

    for (const ch of channelOptions) {
      const rawUrl = (folderUrlDrafts[ch.channelId] || '').trim();
      if (!rawUrl) {
        delete existing[ch.channelId];
        continue;
      }
      const folderId = extractGoogleDriveFolderId(rawUrl);
      if (!folderId) {
        setUploadError(`ลิงก์โฟลเดอร์ของช่อง "${ch.channelName}" ไม่ถูกต้อง`);
        return;
      }
      existing[ch.channelId] = {
        channelId: ch.channelId,
        channelName: ch.channelName,
        folderId,
        folderUrl: rawUrl,
        updatedAt: nowIso,
      };
    }

    if (newChannelName.trim()) {
      const cleanName = newChannelName.trim();
      const rawNewUrl = newChannelFolderUrl.trim();
      const folderId = rawNewUrl ? extractGoogleDriveFolderId(rawNewUrl) : '';
      if (rawNewUrl && !folderId) {
        setUploadError(`ลิงก์โฟลเดอร์ของช่อง "${cleanName}" ไม่ถูกต้อง`);
        return;
      }
      const customId = `CH-${Date.now().toString(36).toUpperCase()}`;
      const newEntry: ChannelCoverDriveFolderConfig = {
        channelId: customId,
        channelName: cleanName,
        folderId: folderId || '',
        folderUrl: rawNewUrl,
        updatedAt: nowIso,
      };
      existing[customId] = newEntry;
      setSelectedChannelId(customId);
      setNewChannelName('');
      setNewChannelFolderUrl('');
    }

    updateSettings({ channelCoverDriveFolders: existing });
    setUploadError(null);
    setIsChannelFolderPanelOpen(false);
    setSuccessNotice('บันทึกโฟลเดอร์รายช่องแล้ว');
    window.setTimeout(() => setSuccessNotice(null), 3000);
  };

  const targetFolderHint = activeChannel.folderConfig?.folderId
    ? `โฟลเดอร์ช่อง ${activeChannel.channelName}`
    : fallbackRootFolder
    ? `ปกคลิป / ${activeChannel.channelName}`
    : 'ยังไม่ได้ตั้งค่าโฟลเดอร์ Drive';

  return (
    <section className="bg-white/95 border border-indigo-100/90 rounded-2xl p-3.5 sm:p-4 space-y-3.5 shadow-2xs">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <ImagePlus className="w-4 h-4 text-indigo-600 shrink-0" />
          <h4 className="text-sm font-bold text-slate-900 truncate">
            ปกคลิปประจำตอน
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-50/90 border border-indigo-100/90 rounded-xl px-2.5 py-1.5">
            <Tv className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="sr-only">เลือกช่องทางปลายทาง</span>
            <select
              value={activeChannel.channelId}
              onChange={(e) => setSelectedChannelId(e.target.value)}
              aria-label="เลือกช่องทางเก็บปกคลิป"
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer max-w-[160px]"
            >
              {channelOptions.map((ch) => (
                <option key={ch.channelId} value={ch.channelId}>
                  {ch.channelName}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setIsChannelFolderPanelOpen((prev) => !prev)}
            aria-label="ตั้งค่าโฟลเดอร์ Google Drive รายช่อง"
            title="ตั้งค่าโฟลเดอร์ Drive แยกตามช่อง"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              isChannelFolderPanelOpen
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 border-indigo-100/90'
            }`}
          >
            <FolderCog className="w-3.5 h-3.5 shrink-0" />
            <span>โฟลเดอร์ช่อง</span>
          </button>

          <button
            type="button"
            onClick={() => setIsManualLinkOpen((prev) => !prev)}
            aria-label="วางลิงก์รูปปกเอง"
            title="วางลิงก์รูปปกเอง"
            className={`p-2 rounded-xl border transition-colors cursor-pointer ${
              isManualLinkOpen
                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                : 'bg-white hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border-indigo-100/90'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Channel Folder Mapping */}
      <AnimatePresence initial={false}>
        {isChannelFolderPanelOpen && (
          <motion.div
            key="channel-folder-config"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="bg-sky-50/55 border border-indigo-100/90 rounded-xl p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                โฟลเดอร์ Google Drive รายช่อง
              </span>
              <button
                type="button"
                onClick={() => setIsChannelFolderPanelOpen(false)}
                aria-label="ปิดการตั้งค่าโฟลเดอร์"
                className="p-1 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              {channelOptions.map((ch) => (
                <div
                  key={ch.channelId}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                >
                  <span className="sm:col-span-4 text-xs font-semibold text-slate-700 truncate">
                    {ch.channelName}
                  </span>
                  <input
                    type="url"
                    value={folderUrlDrafts[ch.channelId] ?? ''}
                    onChange={(e) =>
                      setFolderUrlDrafts((prev) => ({
                        ...prev,
                        [ch.channelId]: e.target.value,
                      }))
                    }
                    placeholder="ลิงก์โฟลเดอร์ Google Drive (เว้นว่าง = ปกคลิป/ชื่อช่อง)"
                    className="sm:col-span-8 px-3 py-1.5 text-xs bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                  />
                </div>
              ))}

              <div className="pt-2 border-t border-indigo-100/80 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="+ เพิ่มช่องใหม่..."
                  className="sm:col-span-4 px-3 py-1.5 text-xs bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                />
                <input
                  type="url"
                  value={newChannelFolderUrl}
                  onChange={(e) => setNewChannelFolderUrl(e.target.value)}
                  placeholder="ลิงก์โฟลเดอร์ Drive (ไม่บังคับ)"
                  className="sm:col-span-8 px-3 py-1.5 text-xs bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                />
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleSaveChannelFolders}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>บันทึกโฟลเดอร์</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collapsible Manual Cover Link Input */}
      <AnimatePresence initial={false}>
        {isManualLinkOpen && (
          <motion.form
            key="manual-cover-link"
            onSubmit={handleSaveManualLink}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="flex items-center gap-2"
          >
            <input
              type="url"
              value={manualLinkInput}
              onChange={(e) => setManualLinkInput(e.target.value)}
              placeholder="วางลิงก์รูปปก (Google Drive หรือ https://...)"
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-xl focus:outline-hidden focus:border-indigo-400"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ใช้ลิงก์นี้</span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* 16:9 Dropzone + Metadata & Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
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
          className={`md:col-span-5 relative aspect-video rounded-xl overflow-hidden border transition-colors cursor-pointer flex items-center justify-center ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/90 ring-2 ring-indigo-300/40'
              : coverPreview.hasCover
              ? 'border-indigo-100/90 bg-slate-100'
              : 'border-dashed border-indigo-200/90 bg-gradient-to-br from-sky-50/50 via-white to-pink-50/50 hover:border-indigo-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileInputChange}
            className="hidden"
          />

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

        <div className="md:col-span-7 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-semibold text-slate-800 truncate">
                {targetFolderHint}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-mono text-[11px] tabular-nums">
                {isGoogleDriveConnected ? 'Drive พร้อม' : 'ยังไม่เชื่อม Drive'}
              </span>
            </div>

            {coverPreview.hasCover && (
              <div className="space-y-0.5 text-xs text-slate-500 min-w-0">
                <div
                  className="font-mono text-[11px] text-slate-700 truncate"
                  title={episode.masterVideoInfo?.coverFileName}
                >
                  {episode.masterVideoInfo?.coverFileName || 'ปกคลิปประจำตอน'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  {episode.masterVideoInfo?.coverChannelName && (
                    <span>{episode.masterVideoInfo.coverChannelName}</span>
                  )}
                  {episode.masterVideoInfo?.coverUpdatedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(
                          episode.masterVideoInfo.coverUpdatedAt
                        ).toLocaleDateString('th-TH')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            )}

            {successNotice && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex flex-wrap items-center justify-between gap-2">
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
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-indigo-200/80 text-xs font-bold transition-colors whitespace-nowrap"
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
                className="p-2 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/90 hover:border-rose-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
