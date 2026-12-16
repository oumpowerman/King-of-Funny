import React, { useEffect, useMemo, useState } from 'react';
import { Episode } from '../../../types/episode.types';
import { ChannelCoverDriveFolderConfig } from '../../../types/tag.types';
import { useAuth } from '../../../context/AuthContext';
import { useCMS } from '../../../context/CMSContext';
import {
  DEFAULT_COVER_CHANNEL_ID,
  resolveAvailableCoverChannels,
  resolveFallbackDriveRootFolder,
} from '../../../services/episodeCoverDriveService';
import { getEpisodeMediaAssetsInfo } from '../../../services/episodeMediaDriveService';
import { EpisodeDriveDestinationHeader } from './EpisodeDriveDestinationHeader';
import { EpisodeCoverSlot } from './EpisodeCoverSlot';
import { EpisodeMediaAssetSlot } from './EpisodeMediaAssetSlot';

interface EpisodeProductionAssetsHubProps {
  episode: Episode;
}

export const EpisodeProductionAssetsHub: React.FC<
  EpisodeProductionAssetsHubProps
> = ({ episode }) => {
  const { isGoogleDriveConnected, signInWithGoogle } = useAuth();
  const { settings, updateSettings } = useCMS();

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

  const [isFolderPanelOpen, setIsFolderPanelOpen] = useState(false);

  useEffect(() => {
    const preferred =
      episode.masterVideoInfo?.coverChannelId ||
      episode.supabaseSyncInfo?.channelId ||
      channelOptions[0]?.channelId ||
      DEFAULT_COVER_CHANNEL_ID;
    setSelectedChannelId(preferred);
    setIsFolderPanelOpen(false);
  }, [
    episode.id,
    episode.masterVideoInfo?.coverChannelId,
    episode.supabaseSyncInfo?.channelId,
    channelOptions,
  ]);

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

  const mediaAssets = getEpisodeMediaAssetsInfo(episode.masterVideoInfo);

  const handleSaveChannelFolders = (
    folders: Record<string, ChannelCoverDriveFolderConfig>,
    createdChannelId?: string
  ) => {
    updateSettings({ channelCoverDriveFolders: folders });
    if (createdChannelId) {
      setSelectedChannelId(createdChannelId);
    }
  };

  return (
    <section
      aria-label="ชุดไฟล์งานประจำตอน (ปก เสียงพากย์ Intro MP4 คลิปหลังตัดเสร็จ)"
      className="bg-white/95 border border-indigo-100/90 rounded-2xl overflow-hidden shadow-2xs divide-y divide-indigo-100/80"
    >
      {/* Shared Top Bar across Cover, Voiceover, Intro & Final Master Clip */}
      <EpisodeDriveDestinationHeader
        channelOptions={channelOptions}
        activeChannel={activeChannel}
        fallbackRootFolder={fallbackRootFolder}
        isGoogleDriveConnected={isGoogleDriveConnected}
        isFolderPanelOpen={isFolderPanelOpen}
        onToggleFolderPanel={() => setIsFolderPanelOpen((prev) => !prev)}
        onCloseFolderPanel={() => setIsFolderPanelOpen(false)}
        onSelectChannelId={setSelectedChannelId}
        existingFolders={settings.channelCoverDriveFolders}
        onSaveChannelFolders={handleSaveChannelFolders}
        onConnectDrive={signInWithGoogle}
      />

      {/* Asymmetric Split: Left 16:9 Cover | Right Stacked Voiceover, Intro & Master Clip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-indigo-100/80 items-stretch">
        <div className="lg:col-span-5 flex flex-col min-w-0">
          <EpisodeCoverSlot
            episode={episode}
            activeChannel={activeChannel}
            fallbackRootFolder={fallbackRootFolder}
            onRequestOpenFolderConfig={() => setIsFolderPanelOpen(true)}
          />
        </div>

        <div className="lg:col-span-7 flex flex-col divide-y divide-indigo-100/80 min-w-0">
          <EpisodeMediaAssetSlot
            episode={episode}
            kind="VOICEOVER"
            asset={mediaAssets.voiceover}
            activeChannel={activeChannel}
            fallbackRootFolder={fallbackRootFolder}
            onRequestOpenFolderConfig={() => setIsFolderPanelOpen(true)}
          />

          <EpisodeMediaAssetSlot
            episode={episode}
            kind="INTRO"
            asset={mediaAssets.intro}
            activeChannel={activeChannel}
            fallbackRootFolder={fallbackRootFolder}
            onRequestOpenFolderConfig={() => setIsFolderPanelOpen(true)}
          />

          <EpisodeMediaAssetSlot
            episode={episode}
            kind="MASTER_VIDEO"
            asset={mediaAssets.masterVideo}
            activeChannel={activeChannel}
            fallbackRootFolder={fallbackRootFolder}
            onRequestOpenFolderConfig={() => setIsFolderPanelOpen(true)}
          />
        </div>
      </div>
    </section>
  );
};
