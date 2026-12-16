import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Clapperboard,
  CloudUpload,
  Copy,
  ExternalLink,
  Film,
  Link2,
  Loader2,
  Mic,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Episode } from '../../../types/episode.types';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import { CoverChannelOption } from '../../../services/episodeCoverDriveService';
import {
  EpisodeMediaAssetInfo,
  EpisodeMediaAssetKind,
  EpisodeMediaUploadError,
  EpisodeMediaUploadProgress,
  MAX_INLINE_BLOB_PREVIEW_BYTES,
  fetchAuthenticatedDriveMediaBlobUrl,
  fetchDriveMediaFileMetadata,
  formatMediaBytes,
  parseManualMediaLink,
  uploadEpisodeMediaToDrive,
} from '../../../services/episodeMediaDriveService';
import { copyTextToClipboard } from '../../../utils/episodeShareUrl';
import { isPlaceholderMasterDriveLink } from '../../../utils/episodeValidator';
import {
  MEDIA_ASSET_SLOT_CONFIG,
  buildMediaAssetPatch,
  getFallbackMediaFileName,
} from './episodeMediaAssetSlotConfig';
import { EpisodeMediaInlinePreview } from './EpisodeMediaInlinePreview';

interface EpisodeMediaAssetSlotProps {
  episode: Episode;
  kind: EpisodeMediaAssetKind;
  asset: EpisodeMediaAssetInfo;
  activeChannel: CoverChannelOption;
  fallbackRootFolder: string;
  onRequestOpenFolderConfig: () => void;
}

export const EpisodeMediaAssetSlot: React.FC<EpisodeMediaAssetSlotProps> = ({
  episode,
  kind,
  asset,
  activeChannel,
  fallbackRootFolder,
  onRequestOpenFolderConfig,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const { driveAccessToken, signInWithGoogle } = useAuth();
  const { updateEpisodeMasterInfo } = useCMS();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] =
    useState<EpisodeMediaUploadProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsDriveConnect, setNeedsDriveConnect] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const [isManualLinkOpen, setIsManualLinkOpen] = useState(false);
  const [manualLinkInput, setManualLinkInput] = useState('');

  // On-demand inline media preview state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [driveEmbedUrl, setDriveEmbedUrl] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const cfg = MEDIA_ASSET_SLOT_CONFIG[kind];

  useEffect(() => {
    setErrorMessage(null);
    setNeedsDriveConnect(false);
    setSuccessNotice(null);
    setIsManualLinkOpen(false);
    setManualLinkInput('');
    setIsPreviewOpen(false);
    setPreviewSrc(null);
    setDriveEmbedUrl(null);
    setPreviewError(null);
    setCopiedLink(false);
  }, [episode.id, asset.url, asset.driveFileId]);

  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
    };
  }, []);

  const persistAssetPatch = useCallback(
    (payload: {
      url: string;
      driveFileId: string;
      fileName: string;
      sizeBytes?: number;
      updatedAt: string;
    }) => {
      updateEpisodeMasterInfo(
        episode.id,
        buildMediaAssetPatch(kind, payload)
      );
    },
    [episode.id, kind, updateEpisodeMasterInfo]
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (isUploading) return;
      setErrorMessage(null);
      setNeedsDriveConnect(false);
      setSuccessNotice(null);
      setIsUploading(true);
      setUploadProgress({ loadedBytes: 0, totalBytes: file.size, percent: 1 });

      const controller = new AbortController();
      uploadAbortRef.current = controller;

      try {
        let token = driveAccessToken;
        if (!token) {
          try {
            token = await signInWithGoogle();
          } catch (authErr) {
            setNeedsDriveConnect(true);
            setErrorMessage(
              authErr instanceof Error
                ? authErr.message
                : 'กรุณาเชื่อมต่อ Google Drive ก่อนอัปโหลดไฟล์'
            );
            return;
          }
        }

        const result = await uploadEpisodeMediaToDrive({
          accessToken: token,
          episode,
          file,
          kind,
          channelId: activeChannel.channelId,
          channelName: activeChannel.channelName,
          channelFolderConfig: activeChannel.folderConfig,
          fallbackRootFolderUrlOrId: fallbackRootFolder,
          signal: controller.signal,
          onProgress: (p) => setUploadProgress(p),
        });

        persistAssetPatch({
          url: result.webViewLink,
          driveFileId: result.fileId,
          fileName: result.fileName,
          sizeBytes: result.sizeBytes,
          updatedAt: new Date().toISOString(),
        });

        setSuccessNotice(`อัปโหลดเข้า ${result.targetFolderLabel} แล้ว`);
        window.setTimeout(() => setSuccessNotice(null), 3500);
      } catch (err) {
        if (err instanceof EpisodeMediaUploadError) {
          if (err.code === 'ABORTED') return;
          if (
            err.code === 'DRIVE_AUTH_REQUIRED' ||
            err.code === 'DRIVE_AUTH_EXPIRED'
          ) {
            setNeedsDriveConnect(true);
          }
          if (err.code === 'FOLDER_NOT_CONFIGURED') {
            onRequestOpenFolderConfig();
          }
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่'
          );
        }
      } finally {
        if (uploadAbortRef.current === controller) {
          uploadAbortRef.current = null;
        }
        setIsUploading(false);
        setUploadProgress(null);
      }
    },
    [
      isUploading,
      driveAccessToken,
      signInWithGoogle,
      episode,
      kind,
      activeChannel,
      fallbackRootFolder,
      persistAssetPatch,
      onRequestOpenFolderConfig,
    ]
  );

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      void handleUploadFile(dropped);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (picked) {
      void handleUploadFile(picked);
    }
  };

  const handleSaveManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      kind === 'MASTER_VIDEO' &&
      isPlaceholderMasterDriveLink(manualLinkInput)
    ) {
      setErrorMessage('ไม่สามารถใช้ลิงก์จำลองอัตโนมัติได้ กรุณาวางลิงก์ Google Drive จริง');
      return;
    }

    const parsed = parseManualMediaLink(manualLinkInput);
    if (!parsed) {
      setErrorMessage(
        'กรุณาวางลิงก์ Google Drive หรือ URL ที่ขึ้นต้นด้วย https://'
      );
      return;
    }

    const updatedAt = new Date().toISOString();
    const isSameDriveFile =
      Boolean(parsed.driveFileId) && parsed.driveFileId === asset.driveFileId;
    const initialFileName = isSameDriveFile
      ? asset.fileName || getFallbackMediaFileName(episode, kind)
      : getFallbackMediaFileName(episode, kind);
    const initialSizeBytes = isSameDriveFile ? asset.sizeBytes || 0 : 0;

    persistAssetPatch({
      url: parsed.url,
      driveFileId: parsed.driveFileId || '',
      fileName: initialFileName,
      sizeBytes: initialSizeBytes,
      updatedAt,
    });

    setManualLinkInput('');
    setIsManualLinkOpen(false);
    setErrorMessage(null);
    setSuccessNotice('บันทึกลิงก์ไฟล์แล้ว');
    window.setTimeout(() => setSuccessNotice(null), 2500);

    // Enrich real filename and size from Drive API in background when connected
    if (parsed.driveFileId && driveAccessToken) {
      const meta = await fetchDriveMediaFileMetadata(
        parsed.driveFileId,
        driveAccessToken
      );
      if (meta && (meta.name || meta.sizeBytes)) {
        persistAssetPatch({
          url: parsed.url,
          driveFileId: parsed.driveFileId,
          fileName: meta.name || initialFileName,
          sizeBytes: meta.sizeBytes ?? initialSizeBytes,
          updatedAt,
        });
      }
    }
  };

  const handleRemoveAsset = () => {
    persistAssetPatch({
      url: '',
      driveFileId: '',
      fileName: '',
      sizeBytes: 0,
      updatedAt: '',
    });
    setIsPreviewOpen(false);
    setPreviewSrc(null);
    setDriveEmbedUrl(null);
    setPreviewError(null);
    setErrorMessage(null);
    setSuccessNotice(null);
  };

  const handleCopyAssetLink = async () => {
    const link = asset.externalUrl || asset.url;
    if (!link) return;
    const ok = await copyTextToClipboard(link);
    if (!ok) return;
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleTogglePreview = async () => {
    if (isPreviewOpen) {
      setIsPreviewOpen(false);
      return;
    }

    setIsPreviewOpen(true);
    setPreviewError(null);
    if (previewSrc || driveEmbedUrl) return;

    if (asset.driveFileId) {
      // Avoid buffering giant master videos into browser RAM; stream via Google Drive preview iframe
      if (
        asset.sizeBytes &&
        asset.sizeBytes > MAX_INLINE_BLOB_PREVIEW_BYTES
      ) {
        setDriveEmbedUrl(
          `https://drive.google.com/file/d/${asset.driveFileId}/preview`
        );
        return;
      }

      setIsLoadingPreview(true);
      try {
        let token = driveAccessToken;
        if (!token) {
          token = await signInWithGoogle();
        }

        // For large-candidate Master clips without cached size yet, inspect size before downloading blob
        if (kind === 'MASTER_VIDEO' && !asset.sizeBytes) {
          const meta = await fetchDriveMediaFileMetadata(
            asset.driveFileId,
            token
          );
          if (meta?.sizeBytes && meta.sizeBytes > MAX_INLINE_BLOB_PREVIEW_BYTES) {
            setDriveEmbedUrl(
              `https://drive.google.com/file/d/${asset.driveFileId}/preview`
            );
            return;
          }
          if (!meta?.sizeBytes) {
            setDriveEmbedUrl(
              `https://drive.google.com/file/d/${asset.driveFileId}/preview`
            );
            return;
          }
        }

        const blobUrl = await fetchAuthenticatedDriveMediaBlobUrl(
          asset.driveFileId,
          token
        );
        if (!blobUrl) {
          if (kind === 'MASTER_VIDEO') {
            setDriveEmbedUrl(
              `https://drive.google.com/file/d/${asset.driveFileId}/preview`
            );
          } else {
            setPreviewError(
              'โหลดพรีวิวจาก Drive ไม่สำเร็จ สามารถกดเปิดใน Drive แทนได้'
            );
          }
        } else {
          setPreviewSrc(blobUrl);
        }
      } catch (err) {
        if (kind === 'MASTER_VIDEO') {
          setDriveEmbedUrl(
            `https://drive.google.com/file/d/${asset.driveFileId}/preview`
          );
        } else {
          setPreviewError(
            err instanceof Error
              ? err.message
              : 'กรุณาเชื่อมต่อ Google Drive เพื่อเล่นพรีวิวไฟล์นี้'
          );
        }
      } finally {
        setIsLoadingPreview(false);
      }
    } else if (asset.url) {
      setPreviewSrc(asset.url);
    }
  };

  const renderSlotIcon = () => {
    if (kind === 'VOICEOVER') return <Mic className="w-3.5 h-3.5" />;
    if (kind === 'INTRO') return <Clapperboard className="w-3.5 h-3.5" />;
    return <Film className="w-3.5 h-3.5" />;
  };

  const uploadFraction = uploadProgress
    ? Math.min(1, Math.max(0.02, uploadProgress.percent / 100))
    : 0;

  return (
    <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
      {/* Sub-header */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${cfg.iconBgClass}`}
          >
            {renderSlotIcon()}
          </div>
          <div className="min-w-0">
            <h5 className="text-xs font-bold text-slate-900 truncate">
              {cfg.title}
            </h5>
            <div className="text-[10.5px] text-slate-400 font-mono tabular-nums truncate">
              {cfg.formatHint}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsManualLinkOpen((prev) => !prev)}
          aria-label={`วางลิงก์ ${cfg.title}`}
          title="วางลิงก์ Google Drive เอง"
          className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
            isManualLinkOpen
              ? cfg.manualActiveClass
              : 'bg-white hover:bg-slate-50 text-slate-400 hover:text-slate-700 border-slate-200/80'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Collapsible Manual Link Input */}
      <AnimatePresence initial={false}>
        {isManualLinkOpen && (
          <motion.form
            key="manual-media-link"
            onSubmit={(e) => void handleSaveManualLink(e)}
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
              placeholder="วางลิงก์ไฟล์ Google Drive (https://...)"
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
        accept={cfg.acceptAttr}
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Uploading / Populated / Empty Dropzone */}
      {isUploading && uploadProgress ? (
        <div className={`rounded-xl p-2.5 space-y-2 ${cfg.progressBgClass}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 min-w-0 truncate">
              <Loader2
                className={`w-3.5 h-3.5 animate-spin shrink-0 ${cfg.spinnerClass}`}
              />
              <span className="truncate">
                กำลังอัปโหลดเข้า {activeChannel.channelName}...
              </span>
            </span>
            <button
              type="button"
              onClick={() => uploadAbortRef.current?.abort()}
              title="ยกเลิกการอัปโหลด"
              aria-label="ยกเลิกการอัปโหลด"
              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-white cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="w-full h-1.5 rounded-full bg-white/95 overflow-hidden">
            <motion.div
              initial={false}
              animate={{ scaleX: uploadFraction }}
              transition={
                prefersReducedMotion
                  ? { duration: 0 }
                  : { duration: 0.2, ease: 'easeOut' }
              }
              className={`w-full h-full origin-left rounded-full ${cfg.progressFillClass}`}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
            <span className="font-bold text-slate-700">
              {uploadProgress.percent}%
            </span>
            <span>
              {formatMediaBytes(uploadProgress.loadedBytes)} /{' '}
              {formatMediaBytes(uploadProgress.totalBytes)}
            </span>
          </div>
        </div>
      ) : asset.hasAsset ? (
        <div className="space-y-2 min-w-0">
          {/* Populated Soft-Tinted Strip */}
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
            className={`rounded-xl px-3 py-2 transition-colors min-w-0 ${
              isDragging
                ? 'bg-indigo-50/85 ring-1 ring-inset ring-indigo-400'
                : cfg.populatedBgClass
            }`}
          >
            <div
              className="font-mono text-[11.5px] font-semibold text-slate-800 truncate"
              title={asset.fileName || asset.url || undefined}
            >
              {asset.fileName || cfg.fallbackDisplayName}
            </div>

            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
              {asset.sizeBytes ? (
                <span>{formatMediaBytes(asset.sizeBytes)}</span>
              ) : null}
              {asset.sizeBytes && asset.updatedAt ? (
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
              ) : null}
              {asset.updatedAt ? (
                <span>
                  {new Date(asset.updatedAt).toLocaleDateString('th-TH')}
                </span>
              ) : null}
              {(asset.sizeBytes || asset.updatedAt) && (
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
              )}
              <span className="text-emerald-600 font-sans font-semibold">
                {cfg.readyBadgeLabel}
              </span>
            </div>
          </div>

          <EpisodeMediaInlinePreview
            isOpen={isPreviewOpen}
            kind={kind}
            isLoading={isLoadingPreview}
            error={previewError}
            previewSrc={previewSrc}
            driveEmbedUrl={driveEmbedUrl}
            externalUrl={asset.externalUrl}
            title={cfg.title}
          />
        </div>
      ) : (
        /* Compact Horizontal Empty Dropzone */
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
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          aria-label={`ลากวางหรือเลือก ${cfg.title}`}
          className={`flex-1 min-h-[64px] rounded-xl border border-dashed px-3 py-2.5 transition-colors cursor-pointer flex items-center justify-center gap-2 text-center ${
            isDragging ? 'border-indigo-500 bg-indigo-50/80' : cfg.dropzoneClass
          }`}
        >
          <CloudUpload
            className={`w-4 h-4 shrink-0 ${cfg.dropzoneIconClass}`}
          />
          <span className="text-xs font-semibold text-slate-700">
            {cfg.emptyDropLabel}
          </span>
        </div>
      )}

      {/* Feedback Notices */}
      {successNotice && (
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="truncate">{successNotice}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="break-words">{errorMessage}</span>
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

      {/* Compact Action Footer */}
      {asset.hasAsset && !isUploading && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleTogglePreview()}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              isPreviewOpen
                ? 'bg-indigo-600 text-white border-indigo-600'
                : cfg.playBtnClass
            }`}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isPreviewOpen ? 'ซ่อนตัวเล่น' : cfg.playButtonLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-xl bg-white hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-indigo-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>เปลี่ยนไฟล์</span>
          </button>

          {asset.externalUrl && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyAssetLink()}
                aria-label={`คัดลอกลิงก์ ${cfg.title}`}
                title={copiedLink ? 'คัดลอกลิงก์แล้ว' : `คัดลอกลิงก์ ${cfg.title}`}
                className={`p-1.5 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                  copiedLink
                    ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                    : 'bg-white hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border-indigo-100'
                }`}
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>

              <a
                href={asset.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`เปิด ${cfg.title} ใน Google Drive`}
                title="เปิดใน Google Drive"
                className="p-1.5 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border border-indigo-100 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </>
          )}

          <button
            type="button"
            onClick={handleRemoveAsset}
            aria-label={`ลบ ${cfg.title}`}
            title={`ลบ ${cfg.title} ออกจากตอนนี้`}
            className="p-1.5 min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 transition-colors cursor-pointer ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
