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

  // Keep selected channel synced when switching episodes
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

  // Sync draft folder URLs when opening channel folder settings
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

        setSuccessNotice(
          `อัปโหลดปกเข้า ${result.targetFolderLabel} แล้ว`
        );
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

  // Global Ctrl+V / Cmd+V image paste inside EpisodeDetailModal (ignored while typing in text inputs)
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
      setUploadError('กรุณาวางลิงก์รูปภาพหรือลิงก์ Google Drive ที่ขึ้นต้นด้วย https://');
      return;
    }

    updateEpisodeMasterInfo(episode.id, {
      coverImageUrl: parsed.coverImageUrl,
      coverDriveFileId: parsed.coverDriveFileId || '',
      coverFileName: episode.masterVideoInfo?.coverFileName || `${episode.id}_cover.png`,
      coverChannelId: activeChannel.channelId,
      coverChannelName: activeChannel.channelName,
      coverUpdatedAt: new Date().toISOString(),
    });
    setManualLinkInput('');
    setIsManualLinkOpen(false);
    setUploadError(null);
    setSuccessNotice('บันทึกลิงก์ปกคลิปเรียบร้อยแล้ว');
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
    setSuccessNotice('บันทึกโฟลเดอร์ปกคลิปตามช่องทางขึ้น Cloud แล้ว');
    window.setTimeout(() => setSuccessNotice(null), 3000);
  };

  const targetFolderHint = activeChannel.folderConfig?.folderId
    ? `โฟลเดอร์เฉพาะช่อง ${activeChannel.channelName}`
    : fallbackRootFolder
    ? `สร้างอัตโนมัติ: ปกคลิป / ${activeChannel.channelName}`
    : 'ยังไม่ได้ตั้งค่าโฟลเดอร์ Drive ปลายทาง';

  return (
    <section className="bg-[#FAF7F2] border border-[#E8DFD3] rounded-2xl p-4 sm:p-5 space-y-3.5">
      {/* Header Row: Title + Channel Picker + Folder Mapping Button */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <ImagePlus className="w-4 h-4 text-[#8A5A22] shrink-0" />
          <h4 className="text-sm font-bold text-[#2D2926] truncate">
            ปกคลิปประจำตอน (ส่งเข้า Drive ตามช่องทาง)
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5349] bg-white border border-[#E2D8C9] rounded-xl px-2.5 py-1.5">
            <Tv className="w-3.5 h-3.5 text-[#3B6845] shrink-0" />
            <span className="sr-only">เลือกช่องทางปลายทาง</span>
            <select
              value={activeChannel.channelId}
              onChange={(e) => setSelectedChannelId(e.target.value)}
              aria-label="เลือกช่องทางสำหรับเก็บปกคลิปใน Google Drive"
              className="bg-transparent text-xs font-bold text-[#2D2926] focus:outline-hidden cursor-pointer max-w-[180px]"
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
            aria-label="ตั้งค่าโฟลเดอร์ Google Drive รายช่องทาง"
            title="ตั้งค่าโฟลเดอร์ Google Drive แยกตามช่องทาง"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              isChannelFolderPanelOpen
                ? 'bg-[#2D2926] text-white border-[#2D2926]'
                : 'bg-white hover:bg-[#F3EDE2] text-[#5C5349] border-[#E2D8C9]'
            }`}
          >
            <FolderCog className="w-3.5 h-3.5 shrink-0" />
            <span>โฟลเดอร์รายช่อง</span>
          </button>

          <button
            type="button"
            onClick={() => setIsManualLinkOpen((prev) => !prev)}
            aria-label="วางลิงก์รูปปกเอง"
            title="วางลิงก์รูปภาพหรือ Google Drive โดยตรง"
            className="p-2 rounded-xl bg-white hover:bg-[#F3EDE2] text-[#5C5349] border border-[#E2D8C9] transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collapsible Channel Folder Mapping Config (Cloud Synced) */}
      <AnimatePresence initial={false}>
        {isChannelFolderPanelOpen && (
          <motion.div
            key="channel-folder-config"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E2D8C9] rounded-xl p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2D2926]">
                ผูกโฟลเดอร์ Google Drive ของแต่ละช่องทาง (ซิงก์ทั้งทีม)
              </span>
              <button
                type="button"
                onClick={() => setIsChannelFolderPanelOpen(false)}
                aria-label="ปิดการตั้งค่าโฟลเดอร์"
                className="p-1 rounded-lg text-[#787066] hover:bg-[#FAF7F2] cursor-pointer"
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
                  <span className="sm:col-span-4 text-xs font-semibold text-[#2D2926] truncate">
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
                    placeholder="วางลิงก์โฟลเดอร์ Google Drive (เว้นว่าง = สร้างใน ปกคลิป/ชื่อช่อง)"
                    className="sm:col-span-8 px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E2D8C9] rounded-lg focus:outline-hidden focus:bg-white focus:border-[#8A5A22] text-[#2D2926]"
                  />
                </div>
              ))}

              {/* Add new channel quick row */}
              <div className="pt-2 border-t border-[#EFE8DC] grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="+ เพิ่มชื่อช่องใหม่..."
                  className="sm:col-span-4 px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E2D8C9] rounded-lg focus:outline-hidden focus:bg-white focus:border-[#3B6845] text-[#2D2926]"
                />
                <input
                  type="url"
                  value={newChannelFolderUrl}
                  onChange={(e) => setNewChannelFolderUrl(e.target.value)}
                  placeholder="ลิงก์โฟลเดอร์ Google Drive ของช่องใหม่ (ไม่บังคับ)"
                  className="sm:col-span-8 px-3 py-1.5 text-xs bg-[#FAF7F2] border border-[#E2D8C9] rounded-lg focus:outline-hidden focus:bg-white focus:border-[#3B6845] text-[#2D2926]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleSaveChannelFolders}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#3B6845] hover:bg-[#2C5234] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>บันทึกโฟลเดอร์รายช่อง</span>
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
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-[#E2D8C9] rounded-xl focus:outline-hidden focus:border-[#8A5A22]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#3B6845] hover:bg-[#2C5234] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>ใช้ลิงก์นี้</span>
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Content Split: 16:9 Cover Preview/Dropzone + Metadata & Actions */}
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
          aria-label="วางหรือเลือกไฟล์รูปปกคลิปเพื่ออัปโหลดเข้า Google Drive"
          className={`md:col-span-5 relative aspect-video rounded-xl overflow-hidden border transition-colors cursor-pointer flex items-center justify-center ${
            isDragging
              ? 'border-[#3B6845] bg-[#EEF5EE] ring-2 ring-[#3B6845]/20'
              : coverPreview.hasCover
              ? 'border-[#E2D8C9] bg-[#F3EFE8]'
              : 'border-dashed border-[#D3C4AE] bg-white hover:border-[#8A5A22] hover:bg-[#FDFBF7]'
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
            emptyLabel="ลากไฟล์ · Ctrl+V วางรูป · คลิกเลือกปก"
            showEmptyAddHint
          />

          {isUploading && (
            <div className="absolute inset-0 bg-[#2D2926]/65 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white px-4 text-center">
              <Loader2 className="w-6 h-6 animate-spin" />
              <span className="text-xs font-bold">
                กำลังอัปโหลดเข้า {activeChannel.channelName}...
              </span>
            </div>
          )}
        </div>

        {/* Right Info & Controls */}
        <div className="md:col-span-7 flex flex-col justify-between gap-3 min-w-0">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6E665E]">
              <span className="font-semibold text-[#2D2926] truncate">
                ปลายทาง: {targetFolderHint}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[11px]">
                {isGoogleDriveConnected ? 'Drive พร้อมใช้งาน' : 'ยังไม่เชื่อม Drive'}
              </span>
            </div>

            {coverPreview.hasCover ? (
              <div className="space-y-1 text-xs text-[#5C5349] min-w-0">
                <div className="font-mono text-[11px] text-[#2D2926] truncate" title={episode.masterVideoInfo?.coverFileName}>
                  {episode.masterVideoInfo?.coverFileName || 'ปกคลิปประจำตอน'}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#787066]">
                  {episode.masterVideoInfo?.coverChannelName && (
                    <span>ช่อง: {episode.masterVideoInfo.coverChannelName}</span>
                  )}
                  {episode.masterVideoInfo?.coverUpdatedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        อัปเดต{' '}
                        {new Date(
                          episode.masterVideoInfo.coverUpdatedAt
                        ).toLocaleDateString('th-TH')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#787066]">
                กด <span className="font-mono font-bold text-[#2D2926]">Ctrl+V</span> เพื่อวางรูปจากคลิปบอร์ด หรือลากไฟล์ภาพวางในกรอบซ้ายเพื่อส่งเข้าโฟลเดอร์ช่องบน Google Drive ทันที
              </p>
            )}

            {successNotice && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#244B2F]">
                <Check className="w-3.5 h-3.5 text-[#3B6845] shrink-0" />
                <span>{successNotice}</span>
              </div>
            )}

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-[#FFF5F5] border border-[#F3C7C7] text-xs text-[#9E2A2B] flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span className="break-words">{uploadError}</span>
                </span>
                {needsDriveConnect && (
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="px-2.5 py-1 rounded-lg bg-[#9E2A2B] text-white text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    เชื่อม Google Drive
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Single Row Action Controls */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#3B6845] hover:bg-[#2C5234] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{coverPreview.hasCover ? 'เปลี่ยนรูปปกเข้า Drive' : 'อัปโหลดปกเข้า Drive'}</span>
            </button>

            {coverPreview.externalUrl && (
              <a
                href={coverPreview.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="เปิดไฟล์ปกใน Google Drive"
                title="เปิดไฟล์ปกใน Google Drive"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F3EDE2] text-[#5C5349] border border-[#E2D8C9] text-xs font-bold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>เปิดไฟล์ปก</span>
              </a>
            )}

            {coverPreview.hasCover && (
              <button
                type="button"
                onClick={handleRemoveCover}
                aria-label="ลบปกคลิปออกจากตอนนี้"
                title="ลบปกคลิปออกจากตอนนี้"
                className="p-2 rounded-xl bg-white hover:bg-[#FFF5F5] text-[#787066] hover:text-[#9E2A2B] border border-[#E2D8C9] hover:border-[#F3C7C7] transition-colors cursor-pointer"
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
