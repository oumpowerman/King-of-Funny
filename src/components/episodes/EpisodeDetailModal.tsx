import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Edit3,
  FileText,
  Film,
  ImagePlus,
  Save,
  Trash2,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { generateMasterEpisodeFileName } from '../../utils/fileNameGenerator';
import {
  deriveSeriesTitleFromEpisodeTitle,
  hasRealMasterDriveLink,
} from '../../utils/episodeValidator';
import { extractGoogleDriveFileId } from '../../services/driveScannerService';
import {
  extractDefaultRankFields,
  resolveSlotScriptValues,
} from '../../utils/episodeScriptGenerator';
import { findEpisodeByIdCaseInsensitive } from '../../utils/episodeShareUrl';
import { Modal } from '../ui/Modal';
import { EpisodeHeaderEditor } from './detail/EpisodeHeaderEditor';
import { EpisodeReadOnlyHeaderCard } from './detail/EpisodeReadOnlyHeaderCard';
import { EpisodeRankingsReadOnlyTable } from './detail/EpisodeRankingsReadOnlyTable';
import { EpisodeRankingsEditor } from './detail/EpisodeRankingsEditor';
import { EpisodeScriptExporterPanel } from './detail/EpisodeScriptExporterPanel';
import {
  EpisodeMasterLinksForm,
  normalizeAndValidateMasterLinkUrl,
} from './detail/EpisodeMasterLinksForm';
import { EpisodeDeleteConfirmModal } from './detail/EpisodeDeleteConfirmModal';
import { FootagePickerSubModal } from './detail/FootagePickerSubModal';
import { EpisodeDeepLinkFallbackModal } from './detail/EpisodeDeepLinkFallbackModal';
import { EpisodeProductionAssetsHub } from './cover/EpisodeProductionAssetsHub';
import { getEpisodeCoverPreviewUrls } from '../../services/episodeCoverDriveService';
import { getEpisodeMediaAssetsInfo } from '../../services/episodeMediaDriveService';
import { EpisodeZipActionButton } from './archive/components/EpisodeZipActionButton';
import { EpisodeShareLinkButton } from './archive/components/EpisodeShareLinkButton';
import { EpisodePublishToggleButton } from './archive/components/EpisodePublishToggleButton';
import { SoftPresenceBanner } from '../concurrency/SoftPresenceBanner';
import { useEpisodeDetailConcurrency } from './detail/useEpisodeDetailConcurrency';
import type { EpisodeRankingSlot, PublishSlot } from '../../types/episode.types';
import type { RankNumber } from './builder/builder.types';

type EpisodeDetailTab = 'FOOTAGES' | 'SCRIPTS' | 'COVER_LINKS';

export const EpisodeDetailModal: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const {
    selectedEpisodeDetailId,
    setSelectedEpisodeDetailId,
    episodes,
    tagMap,
    computedFootageMap,
    settings,
    saveEpisode,
    updateEpisodeMasterInfo,
    deleteEpisode,
    traceabilityFootageId,
    setTraceabilityFootageId,
    previewFootageId,
    setPreviewFootageId,
    isCloudSynced,
    manualDeltaRefresh,
  } = useCMS();

  const episode = findEpisodeByIdCaseInsensitive(episodes, selectedEpisodeDetailId);

  const [activeTab, setActiveTab] = useState<EpisodeDetailTab>('FOOTAGES');
  const [isEditMode, setIsEditMode] = useState(false);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeletingEpisode, setIsDeletingEpisode] = useState(false);
  const [deleteEpisodeError, setDeleteEpisodeError] = useState<string | null>(null);

  // Edit mode drafts
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSeriesTitle, setDraftSeriesTitle] = useState('');
  const [draftPublishDate, setDraftPublishDate] = useState('');
  const [draftPublishSlot, setDraftPublishSlot] =
    useState<PublishSlot>('MORNING_0600');
  const [draftRankings, setDraftRankings] = useState<EpisodeRankingSlot[]>([]);
  const [pickerTargetRank, setPickerTargetRank] = useState<RankNumber | null>(null);

  // Links form state
  const [masterDriveUrl, setMasterDriveUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [performanceNote, setPerformanceNote] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [linksSavedNotice, setLinksSavedNotice] = useState(false);
  const [linksValidationError, setLinksValidationError] = useState<string | null>(
    null
  );
  const savedNoticeTimerRef = useRef<number | null>(null);
  const linksSavedTimerRef = useRef<number | null>(null);

  const episodeId = episode?.id || null;
  const masterDriveUrlFromEp = episode?.masterVideoInfo?.masterDriveUrl || '';
  const youtubeUrlFromEp = episode?.masterVideoInfo?.youtubeUrl || '';
  const facebookUrlFromEp = episode?.masterVideoInfo?.facebookUrl || '';
  const tiktokUrlFromEp = episode?.masterVideoInfo?.tiktokUrl || '';
  const instagramUrlFromEp = episode?.masterVideoInfo?.instagramUrl || '';
  const performanceNoteFromEp =
    episode?.masterVideoInfo?.performanceNote || '';

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (savedNoticeTimerRef.current !== null) {
        window.clearTimeout(savedNoticeTimerRef.current);
      }
      if (linksSavedTimerRef.current !== null) {
        window.clearTimeout(linksSavedTimerRef.current);
      }
    };
  }, []);

  // Reset modal navigation/edit/notice states ONLY when opening or switching episodes
  useEffect(() => {
    if (!episode) return;

    setDraftTitle(episode.title || '');
    setDraftSeriesTitle(episode.seriesTitle || '');
    setDraftPublishDate(episode.publishDate || '');
    setDraftPublishSlot(episode.publishSlot || 'MORNING_0600');
    setDraftRankings(JSON.parse(JSON.stringify(episode.rankings || [])));

    setSavedNotice(false);
    setLinksSavedNotice(false);
    setLinksValidationError(null);
    setIsEditMode(false);
    setPickerTargetRank(null);
    setIsDeleteConfirmOpen(false);
    setIsDeletingEpisode(false);
    setDeleteEpisodeError(null);
    setActiveTab('FOOTAGES');

    if (selectedEpisodeDetailId && selectedEpisodeDetailId !== episode.id) {
      setSelectedEpisodeDetailId(episode.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episodeId]);

  // Keep links form synced when the underlying episode's media slots change (without clearing notices)
  useEffect(() => {
    if (!episodeId) return;
    setMasterDriveUrl(masterDriveUrlFromEp);
    setYoutubeUrl(youtubeUrlFromEp);
    setFacebookUrl(facebookUrlFromEp);
    setTiktokUrl(tiktokUrlFromEp);
    setInstagramUrl(instagramUrlFromEp);
    setPerformanceNote(performanceNoteFromEp);
  }, [
    episodeId,
    masterDriveUrlFromEp,
    youtubeUrlFromEp,
    facebookUrlFromEp,
    tiktokUrlFromEp,
    instagramUrlFromEp,
    performanceNoteFromEp,
  ]);

  const hasUnsavedMasterLinks = Boolean(
    episode &&
      (masterDriveUrl !== masterDriveUrlFromEp ||
        youtubeUrl !== youtubeUrlFromEp ||
        facebookUrl !== facebookUrlFromEp ||
        tiktokUrl !== tiktokUrlFromEp ||
        instagramUrl !== instagramUrlFromEp ||
        performanceNote !== performanceNoteFromEp)
  );
  const { presencePeers, hasCloudDrift, markBaseVersion, getExpectedVersion } =
    useEpisodeDetailConcurrency({ episode, isEditMode, hasUnsavedMasterLinks });

  if (!episode) {
    if (!selectedEpisodeDetailId) return null;
    return (
      <EpisodeDeepLinkFallbackModal
        episodeId={selectedEpisodeDetailId}
        isCloudSynced={isCloudSynced}
        onRefreshFromCloud={manualDeltaRefresh}
        onClose={() => setSelectedEpisodeDetailId(null)}
      />
    );
  }

  const rankingFootages = episode.rankings.map((slot) => ({
    slot,
    footage: slot.footageId ? computedFootageMap[slot.footageId] || null : null,
  }));

  const filledRankingFootages = rankingFootages.filter(
    (item) => item.slot.footageId !== null
  );

  const newCountInEp = filledRankingFootages.filter(
    (item) =>
      (item.slot.snapshotNote || '').includes('ใหม่') ||
      (item.footage && item.footage.totalUsageCount <= 1)
  ).length;
  const recycledCountInEp = Math.max(
    0,
    filledRankingFootages.length - newCountInEp
  );
  const multiUsedCount = filledRankingFootages.filter(
    (item) => item.footage && item.footage.totalUsageCount >= 2
  ).length;

  const triggerSavedNotice = () => {
    setSavedNotice(true);
    if (savedNoticeTimerRef.current !== null) {
      window.clearTimeout(savedNoticeTimerRef.current);
    }
    savedNoticeTimerRef.current = window.setTimeout(() => {
      setSavedNotice(false);
      savedNoticeTimerRef.current = null;
    }, 2600);
  };

  const triggerLinksSavedNotice = () => {
    setLinksSavedNotice(true);
    if (linksSavedTimerRef.current !== null) {
      window.clearTimeout(linksSavedTimerRef.current);
    }
    linksSavedTimerRef.current = window.setTimeout(() => {
      setLinksSavedNotice(false);
      linksSavedTimerRef.current = null;
    }, 2600);
  };

  const handleSaveMasterLinks = (e: React.FormEvent) => {
    e.preventDefault();
    setLinksValidationError(null);

    const driveCheck = normalizeAndValidateMasterLinkUrl(masterDriveUrl, 'Google Drive');
    const ytCheck = normalizeAndValidateMasterLinkUrl(youtubeUrl, 'YouTube');
    const fbCheck = normalizeAndValidateMasterLinkUrl(facebookUrl, 'Facebook');
    const ttCheck = normalizeAndValidateMasterLinkUrl(tiktokUrl, 'TikTok');
    const igCheck = normalizeAndValidateMasterLinkUrl(instagramUrl, 'Instagram');

    const failedCheck = [driveCheck, ytCheck, fbCheck, ttCheck, igCheck].find((c) => !c.ok);
    if (failedCheck) {
      setLinksValidationError(failedCheck.error || 'รูปแบบลิงก์ไม่ถูกต้อง');
      return;
    }

    const normalizedDriveUrl = driveCheck.value;
    const normalizedNote = performanceNote.trim();
    setMasterDriveUrl(normalizedDriveUrl);
    setYoutubeUrl(ytCheck.value);
    setFacebookUrl(fbCheck.value);
    setTiktokUrl(ttCheck.value);
    setInstagramUrl(igCheck.value);
    setPerformanceNote(normalizedNote);

    const prevDriveUrl = (episode.masterVideoInfo?.masterDriveUrl || '').trim();
    const prevDriveFileId = (episode.masterVideoInfo?.masterDriveFileId || '').trim();
    const didDriveUrlChange = normalizedDriveUrl !== prevDriveUrl;

    let masterMediaPatch: Partial<typeof episode.masterVideoInfo> = {};
    if (didDriveUrlChange) {
      if (!normalizedDriveUrl || !hasRealMasterDriveLink(normalizedDriveUrl)) {
        masterMediaPatch = {
          masterDriveFileId: '',
          masterVideoFileName: '',
          masterSizeBytes: 0,
          masterUpdatedAt: '',
        };
      } else {
        const extractedId = extractGoogleDriveFileId(normalizedDriveUrl) || '';
        const isDifferentFile = !prevDriveFileId || extractedId !== prevDriveFileId;
        masterMediaPatch = isDifferentFile
          ? {
              masterDriveFileId: extractedId,
              masterVideoFileName: '',
              masterSizeBytes: 0,
              masterUpdatedAt: new Date().toISOString(),
            }
          : { masterDriveFileId: extractedId };
      }
    }

    updateEpisodeMasterInfo(
      episode.id,
      {
        masterDriveUrl: normalizedDriveUrl,
        ...masterMediaPatch,
        youtubeUrl: ytCheck.value,
        facebookUrl: fbCheck.value,
        tiktokUrl: ttCheck.value,
        instagramUrl: igCheck.value,
        viewsCount: episode.masterVideoInfo?.viewsCount || 0,
        performanceNote: normalizedNote,
      },
      { expectedVersion: getExpectedVersion() }
    );
    triggerLinksSavedNotice();
    triggerSavedNotice();
  };

  const handleSlotChange = (
    rank: RankNumber,
    field:
      | 'rankTitle'
      | 'punchlineNote'
      | 'mascotScript'
      | 'snapshotNote'
      | 'isCustomOverride',
    value: string | boolean
  ) => {
    setDraftRankings((prev) =>
      prev.map((slot) => {
        if (slot.rank !== rank) return slot;
        const ft = slot.footageId ? computedFootageMap[slot.footageId] : null;
        const defaults = extractDefaultRankFields(ft);
        const currentResolved = resolveSlotScriptValues(slot, ft);

        if (field === 'isCustomOverride') {
          const nextCustom = Boolean(value);
          return {
            ...slot,
            isCustomOverride: nextCustom,
            rankTitle: nextCustom
              ? currentResolved.rankTitle
              : defaults.rankTitle,
            punchlineNote: nextCustom
              ? currentResolved.punchlineNote
              : defaults.punchlineNote,
          };
        }

        return { ...slot, [field]: String(value) };
      })
    );
  };

  const handleSelectFootageForRank = (rank: RankNumber, footageId: string) => {
    const pickedFt = computedFootageMap[footageId] || null;
    const defaults = extractDefaultRankFields(pickedFt);
    setDraftRankings((prev) =>
      prev.map((slot) =>
        slot.rank === rank
          ? {
              ...slot,
              footageId,
              isCustomOverride: false,
              rankTitle: defaults.rankTitle,
              punchlineNote: defaults.punchlineNote,
            }
          : slot
      )
    );
  };

  const handleSwapRanks = (rankA: RankNumber, rankB: RankNumber) => {
    setDraftRankings((prev) => {
      const copy = [...prev];
      const idxA = copy.findIndex((s) => s.rank === rankA);
      const idxB = copy.findIndex((s) => s.rank === rankB);
      if (idxA === -1 || idxB === -1) return prev;

      const slotA = { ...copy[idxA] };
      const slotB = { ...copy[idxB] };

      copy[idxA] = { ...slotB, rank: rankA };
      copy[idxB] = { ...slotA, rank: rankB };
      return copy;
    });
  };

  const handleRemoveFootageFromRank = (rank: RankNumber) => {
    setDraftRankings((prev) =>
      prev.map((slot) =>
        slot.rank === rank
          ? {
              rank: slot.rank,
              footageId: null,
              rankTitle: '',
              punchlineNote: '',
              mascotScript: '',
              snapshotNote: '',
              isCustomOverride: false,
            }
          : slot
      )
    );
  };

  const handleConfirmDeleteEpisode = async () => {
    if (!episode || isDeletingEpisode) return;
    setIsDeletingEpisode(true);
    setDeleteEpisodeError(null);
    const result = await deleteEpisode(episode.id);
    setIsDeletingEpisode(false);
    if (result.ok) {
      setIsDeleteConfirmOpen(false);
      setIsEditMode(false);
      setSelectedEpisodeDetailId(null);
    } else {
      setDeleteEpisodeError(
        result.error || 'ไม่สามารถลบคลิปหลักได้ กรุณาลองใหม่อีกครั้ง'
      );
    }
  };

  const handleSaveAllEdits = () => {
    const cleanTitle = draftTitle.trim() || episode.title;
    const cleanSeriesTitle =
      draftSeriesTitle.trim() ||
      deriveSeriesTitleFromEpisodeTitle(cleanTitle, episode.seriesTitle);
    const cleanPublishDate = /^\d{4}-\d{2}-\d{2}$/.test(draftPublishDate)
      ? draftPublishDate
      : episode.publishDate;
    const nextMasterFileName = generateMasterEpisodeFileName(
      episode.id,
      cleanPublishDate,
      draftPublishSlot,
      cleanTitle
    );

    const resolvedDraftRankings = draftRankings.map((slot) => {
      const ft = slot.footageId ? computedFootageMap[slot.footageId] : null;
      const resolved = resolveSlotScriptValues(slot, ft);
      return {
        ...slot,
        isCustomOverride: resolved.isCustomOverride,
        rankTitle: resolved.rankTitle,
        punchlineNote: resolved.punchlineNote,
      };
    });

    saveEpisode(
      {
        ...episode,
        title: cleanTitle,
        seriesTitle: cleanSeriesTitle,
        publishDate: cleanPublishDate,
        publishSlot: draftPublishSlot,
        rankings: resolvedDraftRankings,
        masterVideoInfo: {
          ...episode.masterVideoInfo,
          masterFileName: nextMasterFileName,
        },
      },
      { expectedVersion: getExpectedVersion() }
    );
    setIsEditMode(false);
    triggerSavedNotice();
  };

  const handleReloadLatestEpisode = () => {
    setDraftTitle(episode.title || '');
    setDraftSeriesTitle(episode.seriesTitle || '');
    setDraftPublishDate(episode.publishDate || '');
    setDraftPublishSlot(episode.publishSlot || 'MORNING_0600');
    setDraftRankings(JSON.parse(JSON.stringify(episode.rankings || [])));
    setMasterDriveUrl(masterDriveUrlFromEp);
    setYoutubeUrl(youtubeUrlFromEp);
    setFacebookUrl(facebookUrlFromEp);
    setTiktokUrl(tiktokUrlFromEp);
    setInstagramUrl(instagramUrlFromEp);
    setPerformanceNote(performanceNoteFromEp);
    markBaseVersion(episode.version ?? null);
  };

  const handleCancelEdits = () => {
    handleReloadLatestEpisode();
    setIsEditMode(false);
  };

  const makeLinkInputHandler =
    (setter: React.Dispatch<React.SetStateAction<string>>) => (val: string) => {
      setter(val);
      setLinksValidationError(null);
      setLinksSavedNotice(false);
    };

  const currentPickingSlot = draftRankings.find(
    (s) => s.rank === pickerTargetRank
  );

  const coverPreviewInfo = getEpisodeCoverPreviewUrls(episode.masterVideoInfo);
  const mediaAssetsInfo = getEpisodeMediaAssetsInfo(episode.masterVideoInfo);
  const attachedAssetsCount =
    (coverPreviewInfo.hasCover ? 1 : 0) +
    (mediaAssetsInfo.voiceover.hasAsset ? 1 : 0) +
    (mediaAssetsInfo.intro.hasAsset ? 1 : 0) +
    (mediaAssetsInfo.masterVideo.hasAsset ? 1 : 0);

  const detailTabs: Array<{
    id: EpisodeDetailTab;
    label: string;
    countLabel?: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'FOOTAGES',
      label: 'ฟุตเทจ 5 อันดับ',
      countLabel: `${filledRankingFootages.length}/5`,
      icon: <Film className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'SCRIPTS',
      label: 'สคริปต์',
      countLabel: '2',
      icon: <FileText className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'COVER_LINKS',
      label: 'ปกและไฟล์',
      countLabel: `${attachedAssetsCount}/4`,
      icon: <ImagePlus className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <>
      <Modal
        isOpen={Boolean(episode)}
        onClose={() => {
          if (isDeletingEpisode) return;
          if (isEditMode) {
            handleCancelEdits();
          }
          setSelectedEpisodeDetailId(null);
        }}
        zIndexClass="z-[52]"
        closeOnEsc={
          !isDeleteConfirmOpen &&
          pickerTargetRank === null &&
          !isDeletingEpisode &&
          !previewFootageId &&
          !traceabilityFootageId
        }
        title={isEditMode ? `แก้ไข ${episode.id}` : `${episode.id} · ${episode.title}`}
        maxWidthClass="max-w-5xl"
        bodyClassName="p-3.5 sm:p-4 bg-gradient-to-b from-white/75 via-sky-50/25 to-pink-50/25"
        headerContent={
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {!isEditMode ? (
                <>
                  <EpisodePublishToggleButton
                    episode={episode}
                    variant="detail"
                    expectedVersion={getExpectedVersion()}
                  />
                  <EpisodeZipActionButton episode={episode} variant="detail" />
                  <EpisodeShareLinkButton episode={episode} variant="detail" />
                  <button
                    type="button"
                    onClick={() => setIsEditMode(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/90 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 border border-indigo-200/80 shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-indigo-500" />
                    <span>แก้ไข</span>
                  </button>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-700">
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>โหมดแก้ไขข้อมูลและส่วนผสม 5 อันดับ</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setDeleteEpisodeError(null);
                setIsDeleteConfirmOpen(true);
              }}
              aria-label={`ลบคลิปหลัก ${episode.id}`}
              title="ลบคลิปหลัก (EP)"
              className="p-1.5 rounded-xl bg-white/90 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200/80 hover:border-rose-200 transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        }
        footer={
          isEditMode ? (
            <div className="flex items-center justify-end gap-2 w-full text-xs">
              <button
                type="button"
                onClick={handleCancelEdits}
                className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 font-bold transition-colors cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleSaveAllEdits}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white font-bold transition-colors shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>บันทึกการแก้ไข</span>
              </button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-4">
          <SoftPresenceBanner
            peers={presencePeers}
            hasCloudDrift={hasCloudDrift}
            cloudVersion={episode.version}
            cloudUpdatedAt={episode.updatedAt}
            cloudUpdatedByName={episode.updatedByName}
            onReloadLatest={handleReloadLatestEpisode}
          />

          {savedNotice && (
            <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center justify-between">
              <span>บันทึกข้อมูลเรียบร้อยแล้ว</span>
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>
          )}

          {isEditMode ? (
            <div className="space-y-4">
              <EpisodeHeaderEditor
                title={draftTitle}
                onChangeTitle={setDraftTitle}
                seriesTitle={draftSeriesTitle}
                onChangeSeriesTitle={setDraftSeriesTitle}
                publishDate={draftPublishDate}
                onChangePublishDate={setDraftPublishDate}
                publishSlot={draftPublishSlot}
                onChangePublishSlot={setDraftPublishSlot}
                episode={episode}
                mainTag={tagMap[episode.mainCategoryTagId]}
              />

              <EpisodeRankingsEditor
                rankings={draftRankings}
                onChangeSlot={handleSlotChange}
                onOpenFootagePicker={(rank) => setPickerTargetRank(rank)}
                onSwapRanks={handleSwapRanks}
                onRemoveSlotFootage={handleRemoveFootageFromRank}
              />
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Compact Pinned Summary Strip */}
              <EpisodeReadOnlyHeaderCard
                episode={episode}
                mainTag={tagMap[episode.mainCategoryTagId]}
                newCountInEp={newCountInEp}
                recycledCountInEp={recycledCountInEp}
                multiUsedCount={multiUsedCount}
                filledCount={filledRankingFootages.length}
                onClickCover={() => setActiveTab('COVER_LINKS')}
              />

              {/* 3-Tab Segmented Navigation */}
              <div
                role="tablist"
                aria-label="ส่วนเนื้อหาคลิปหลัก"
                className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/85 border border-indigo-100/80"
              >
                {detailTabs.map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-w-0 ${
                        isActive
                          ? 'bg-white text-indigo-700 shadow-2xs border border-indigo-100/90'
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      <span
                        className={isActive ? 'text-indigo-600' : 'text-slate-400'}
                      >
                        {tab.icon}
                      </span>
                      <span className="truncate">{tab.label}</span>
                      {tab.countLabel && (
                        <span
                          className={`font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ${
                            isActive
                              ? 'bg-indigo-50 text-indigo-700'
                              : 'bg-white/75 text-slate-500'
                          }`}
                        >
                          {tab.countLabel}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Panel */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeTab === 'FOOTAGES' && (
                    <EpisodeRankingsReadOnlyTable
                      rankingFootages={rankingFootages}
                      cooldownDays={settings.cooldownDays}
                      onPreviewFootage={setPreviewFootageId}
                      onInspectFootage={(footageId) => {
                        setTraceabilityFootageId(footageId);
                      }}
                    />
                  )}

                  {activeTab === 'SCRIPTS' && (
                    <EpisodeScriptExporterPanel
                      episode={episode}
                      computedFootageMap={computedFootageMap}
                      tagMap={tagMap}
                    />
                  )}

                  {activeTab === 'COVER_LINKS' && (
                    <div className="space-y-4">
                      <EpisodeProductionAssetsHub episode={episode} />

                      <EpisodeMasterLinksForm
                        masterDriveUrl={masterDriveUrl}
                        onChangeMasterDriveUrl={makeLinkInputHandler(setMasterDriveUrl)}
                        youtubeUrl={youtubeUrl}
                        onChangeYoutubeUrl={makeLinkInputHandler(setYoutubeUrl)}
                        facebookUrl={facebookUrl}
                        onChangeFacebookUrl={makeLinkInputHandler(setFacebookUrl)}
                        tiktokUrl={tiktokUrl}
                        onChangeTiktokUrl={makeLinkInputHandler(setTiktokUrl)}
                        instagramUrl={instagramUrl}
                        onChangeInstagramUrl={makeLinkInputHandler(setInstagramUrl)}
                        performanceNote={performanceNote}
                        onChangePerformanceNote={makeLinkInputHandler(setPerformanceNote)}
                        onSubmit={handleSaveMasterLinks}
                        isSaved={linksSavedNotice}
                        validationError={linksValidationError}
                      />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </div>
      </Modal>

      {pickerTargetRank !== null && (
        <FootagePickerSubModal
          isOpen={pickerTargetRank !== null}
          onClose={() => setPickerTargetRank(null)}
          targetRank={pickerTargetRank}
          currentFootageId={currentPickingSlot?.footageId || null}
          onSelectFootage={handleSelectFootageForRank}
        />
      )}

      <EpisodeDeleteConfirmModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        episode={episode}
        linkedFootagesCount={filledRankingFootages.length}
        onConfirmDelete={handleConfirmDeleteEpisode}
        isDeleting={isDeletingEpisode}
        deleteError={deleteEpisodeError}
      />
    </>
  );
};
