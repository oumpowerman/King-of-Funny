import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  FolderCog,
  FolderOpen,
  Tv,
  X,
} from 'lucide-react';
import { ChannelCoverDriveFolderConfig } from '../../../types/tag.types';
import { CoverChannelOption } from '../../../services/episodeCoverDriveService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';

interface EpisodeDriveDestinationHeaderProps {
  channelOptions: CoverChannelOption[];
  activeChannel: CoverChannelOption;
  fallbackRootFolder: string;
  isGoogleDriveConnected: boolean;
  isFolderPanelOpen: boolean;
  onToggleFolderPanel: () => void;
  onCloseFolderPanel: () => void;
  onSelectChannelId: (channelId: string) => void;
  existingFolders?: Record<string, ChannelCoverDriveFolderConfig>;
  onSaveChannelFolders: (
    folders: Record<string, ChannelCoverDriveFolderConfig>,
    createdChannelId?: string
  ) => void;
  onConnectDrive: () => Promise<string>;
}

export const EpisodeDriveDestinationHeader: React.FC<
  EpisodeDriveDestinationHeaderProps
> = ({
  channelOptions,
  activeChannel,
  fallbackRootFolder,
  isGoogleDriveConnected,
  isFolderPanelOpen,
  onToggleFolderPanel,
  onCloseFolderPanel,
  onSelectChannelId,
  existingFolders,
  onSaveChannelFolders,
  onConnectDrive,
}) => {
  const prefersReducedMotion = useReducedMotion();

  const [folderUrlDrafts, setFolderUrlDrafts] = useState<
    Record<string, string>
  >({});
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelFolderUrl, setNewChannelFolderUrl] = useState('');
  const [folderError, setFolderError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);

  useEffect(() => {
    if (!isFolderPanelOpen) return;
    const nextDrafts: Record<string, string> = {};
    for (const ch of channelOptions) {
      nextDrafts[ch.channelId] = ch.folderConfig?.folderUrl || '';
    }
    setFolderUrlDrafts(nextDrafts);
    setFolderError(null);
  }, [isFolderPanelOpen, channelOptions]);

  const targetFolderHint = activeChannel.folderConfig?.folderId
    ? `โฟลเดอร์ช่อง ${activeChannel.channelName}`
    : fallbackRootFolder
    ? `ปกคลิป / ${activeChannel.channelName}`
    : 'ยังไม่ได้ตั้งค่าโฟลเดอร์ Drive';

  const handleSave = () => {
    const nextFolders: Record<string, ChannelCoverDriveFolderConfig> = {
      ...(existingFolders || {}),
    };
    const nowIso = new Date().toISOString();

    for (const ch of channelOptions) {
      const rawUrl = (folderUrlDrafts[ch.channelId] || '').trim();
      if (!rawUrl) {
        delete nextFolders[ch.channelId];
        continue;
      }
      const folderId = extractGoogleDriveFolderId(rawUrl);
      if (!folderId) {
        setFolderError(`ลิงก์โฟลเดอร์ของช่อง "${ch.channelName}" ไม่ถูกต้อง`);
        return;
      }
      nextFolders[ch.channelId] = {
        channelId: ch.channelId,
        channelName: ch.channelName,
        folderId,
        folderUrl: rawUrl,
        updatedAt: nowIso,
      };
    }

    let createdId: string | undefined;
    if (newChannelName.trim()) {
      const cleanName = newChannelName.trim();
      const rawNewUrl = newChannelFolderUrl.trim();
      const folderId = rawNewUrl ? extractGoogleDriveFolderId(rawNewUrl) : '';
      if (rawNewUrl && !folderId) {
        setFolderError(`ลิงก์โฟลเดอร์ของช่อง "${cleanName}" ไม่ถูกต้อง`);
        return;
      }
      createdId = `CH-${Date.now().toString(36).toUpperCase()}`;
      nextFolders[createdId] = {
        channelId: createdId,
        channelName: cleanName,
        folderId: folderId || '',
        folderUrl: rawNewUrl,
        updatedAt: nowIso,
      };
      setNewChannelName('');
      setNewChannelFolderUrl('');
    }

    setFolderError(null);
    onSaveChannelFolders(nextFolders, createdId);
    onCloseFolderPanel();
    setSavedBanner('บันทึกโฟลเดอร์รายช่องแล้ว');
    window.setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleQuickConnect = async () => {
    if (isConnectingDrive) return;
    setIsConnectingDrive(true);
    try {
      await onConnectDrive();
    } catch {
      // Auth context handles feedback
    } finally {
      setIsConnectingDrive(false);
    }
  };

  return (
    <div className="bg-gradient-to-r from-indigo-50/60 via-sky-50/40 to-pink-50/45 px-3.5 sm:px-4 py-3 space-y-2.5">
      {/* Unified Shared Bar across Cover, Voiceover & Intro */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/90 border border-indigo-100/90 flex items-center justify-center shrink-0 text-indigo-600 shadow-2xs">
            <FolderOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-slate-900 truncate">
              ไฟล์งานเข้า Google Drive
            </h4>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 min-w-0">
              <span className="font-semibold text-slate-700 truncate">
                {targetFolderHint}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span
                className={`font-mono tabular-nums ${
                  isGoogleDriveConnected ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                {isGoogleDriveConnected ? 'Drive พร้อม' : 'ยังไม่เชื่อม Drive'}
              </span>
              {!isGoogleDriveConnected && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <button
                    type="button"
                    disabled={isConnectingDrive}
                    onClick={() => void handleQuickConnect()}
                    className="font-semibold text-indigo-600 hover:text-indigo-800 hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    {isConnectingDrive ? 'กำลังเชื่อม...' : 'เชื่อม Drive'}
                  </button>
                </>
              )}
              {savedBanner && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <Check className="w-3 h-3 shrink-0" />
                    <span>{savedBanner}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Shared Channel & Folder Controls */}
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 bg-white/95 border border-indigo-100/90 rounded-xl px-2.5 py-1.5 min-h-[36px]">
            <Tv className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="sr-only">เลือกช่องทางปลายทาง</span>
            <select
              value={activeChannel.channelId}
              onChange={(e) => onSelectChannelId(e.target.value)}
              aria-label="เลือกช่องทางเก็บไฟล์งาน"
              className="bg-transparent text-xs font-bold text-slate-800 focus:outline-hidden cursor-pointer max-w-[175px]"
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
            onClick={onToggleFolderPanel}
            aria-expanded={isFolderPanelOpen}
            aria-label="ตั้งค่าโฟลเดอร์ Google Drive รายช่อง"
            title="ตั้งค่าโฟลเดอร์ Drive แยกตามช่อง"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xl text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
              isFolderPanelOpen
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white/95 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border-indigo-100/90'
            }`}
          >
            <FolderCog className="w-3.5 h-3.5 shrink-0" />
            <span>โฟลเดอร์ช่อง</span>
          </button>
        </div>
      </div>

      {/* Collapsible Channel Folder Mapping Drawer */}
      <AnimatePresence initial={false}>
        {isFolderPanelOpen && (
          <motion.div
            key="channel-folder-config"
            initial={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
            }
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }
            }
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white/95 border border-indigo-100/90 rounded-xl p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800">
                โฟลเดอร์ Google Drive รายช่อง (ใช้ร่วมกันทั้งปก เสียงพากย์ และ Intro)
              </span>
              <button
                type="button"
                onClick={onCloseFolderPanel}
                aria-label="ปิดการตั้งค่าโฟลเดอร์"
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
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
                    className="sm:col-span-8 px-3 py-1.5 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                  />
                </div>
              ))}

              <div className="pt-2 border-t border-indigo-100/80 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={newChannelName}
                  onChange={(e) => setNewChannelName(e.target.value)}
                  placeholder="+ เพิ่มช่องใหม่..."
                  className="sm:col-span-4 px-3 py-1.5 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                />
                <input
                  type="url"
                  value={newChannelFolderUrl}
                  onChange={(e) => setNewChannelFolderUrl(e.target.value)}
                  placeholder="ลิงก์โฟลเดอร์ Drive (ไม่บังคับ)"
                  className="sm:col-span-8 px-3 py-1.5 text-xs bg-slate-50/70 focus:bg-white border border-indigo-100/90 rounded-lg focus:outline-hidden focus:border-indigo-400 text-slate-800"
                />
              </div>
            </div>

            {folderError && (
              <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{folderError}</span>
              </div>
            )}

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>บันทึกโฟลเดอร์</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
