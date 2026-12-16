import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { useCMS } from '../../../../context/CMSContext';
import { isStagingTagId, STAGING_TAG_ID } from '../../../../services/seedData';
import {
  extractGoogleDriveFileId,
  ScanProgressUpdate,
  scanGoogleDriveFolderRecursive,
} from '../../../../services/driveScannerService';
import {
  DEFAULT_COVER_CHANNEL_ID,
  resolveAvailableCoverChannels,
  resolveFallbackDriveRootFolder,
} from '../../../../services/episodeCoverDriveService';
import {
  EpisodeMediaUploadError,
  EpisodeMediaUploadProgress,
  parseManualMediaLink,
  uploadEpisodeMediaToDrive,
} from '../../../../services/episodeMediaDriveService';
import {
  EpisodeZipExportError,
  EpisodeZipExportProgress,
  EpisodeZipExportResult,
  exportEpisodeProductionZip,
} from '../../../../services/episodeZipExportService';
import type {
  Episode,
  EpisodeRankingSlot,
  EpisodeWorkflowStage,
  MasterVideoInfo,
  PublishSlot,
} from '../../../../types/episode.types';
import type { ComputedFootage, Footage } from '../../../../types/footage.types';
import type { CategoryTag } from '../../../../types/tag.types';
import { getReferenceTodayDate } from '../../../../utils/cooldownCalculator';
import {
  buildCanonicalSeriesKeyFromName,
  buildCanonicalSeriesTitle,
  buildStandardizedSeriesEpisodeTitle,
  cleanSeriesDisplayName,
} from '../../builder/builderSeriesEngine';
import {
  generateMasterEpisodeFileName,
  generateNextId,
} from '../../../../utils/fileNameGenerator';
import {
  buildAutoRankedSlotsFromCandidates,
  buildRankSlotDraftFromCandidate,
  createEmptyDriveRankSlots,
  downloadAuthenticatedDriveFileToDisk,
  DriveCandidateClip,
  DriveRankSlotDraft,
  matchDriveVideosToVault,
  RANK_DISPLAY_ORDER_5_TO_1,
} from '../../../../utils/driveEpisodeImporterHelpers';
import type { RankNumber } from '../../builder/builder.types';
import type { CategoryRankingItem } from './useMasterArchiveMetrics';

export type DriveImporterStep = 'SCAN' | 'RANK' | 'METADATA' | 'DONE';
export type DriveCandidateFilterMode = 'ALL' | 'NEW_ONLY' | 'EXISTING_ONLY';
export type DriveMasterAttachMode = 'NONE' | 'UPLOAD_FILE' | 'DRIVE_LINK';

interface UseDriveEpisodeImporterProps {
  isOpen: boolean;
  initialSeriesKey?: string | null;
  categoryRanking: CategoryRankingItem[];
  onClose: () => void;
}

export function useDriveEpisodeImporter({
  isOpen,
  initialSeriesKey,
  categoryRanking,
  onClose,
}: UseDriveEpisodeImporterProps) {
  const { driveAccessToken, isGoogleDriveConnected, signInWithGoogle } = useAuth();
  const {
    episodes,
    computedFootage,
    computedFootageMap,
    tags,
    settings,
    saveEpisode,
    batchAddDirectFootage,
    setSelectedEpisodeDetailId,
  } = useCMS();

  const [step, setStep] = useState<DriveImporterStep>('SCAN');

  // Step 1: Folder scan state
  const [folderUrlInput, setFolderUrlInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgressUpdate | null>(
    null
  );
  const [scanError, setScanError] = useState<string | null>(null);
  const [scannedFolderName, setScannedFolderName] = useState('');
  const [candidates, setCandidates] = useState<DriveCandidateClip[]>([]);
  const scanAbortRef = useRef<AbortController | null>(null);

  // Step 2: Candidate selection & Ranking 5..1
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateFilter, setCandidateFilter] =
    useState<DriveCandidateFilterMode>('ALL');
  const [rankSlots, setRankSlots] = useState<DriveRankSlotDraft[]>(
    createEmptyDriveRankSlots
  );

  // Step 3: Episode metadata & Master video attachment
  const [selectedSeriesKey, setSelectedSeriesKey] = useState<string>('__NEW__');
  const [customSeriesName, setCustomSeriesName] = useState('');
  const [mainCategoryTagId, setMainCategoryTagId] = useState<string>('');
  const [episodeNo, setEpisodeNo] = useState<number>(1);
  const [title, setTitle] = useState('');
  const [isTitleManuallyEdited, setIsTitleManuallyEdited] = useState(false);
  const [publishDate, setPublishDate] = useState<string>(() =>
    getReferenceTodayDate()
  );
  const [publishSlot, setPublishSlot] = useState<PublishSlot>('MORNING_0600');
  const [workflowStage, setWorkflowStage] =
    useState<EpisodeWorkflowStage>('3_VIDEO_EDITING');

  // Master MP4 Upload / Drive Link
  const [masterMode, setMasterMode] = useState<DriveMasterAttachMode>('NONE');
  const [masterLocalFile, setMasterLocalFile] = useState<File | null>(null);
  const [masterDriveLinkInput, setMasterDriveLinkInput] = useState('');
  const [selectedChannelId, setSelectedChannelId] = useState<string>(
    DEFAULT_COVER_CHANNEL_ID
  );
  const [isSaving, setIsSaving] = useState(false);
  const [savePhaseLabel, setSavePhaseLabel] = useState('');
  const [uploadProgress, setUploadProgress] =
    useState<EpisodeMediaUploadProgress | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  // Step 4: Completion + Downloads
  const [createdEpisode, setCreatedEpisode] = useState<Episode | null>(null);
  const [createdNewFootages, setCreatedNewFootages] = useState<Footage[]>([]);
  const [reusedCountOnSave, setReusedCountOnSave] = useState(0);
  const [isDownloadingMaster, setIsDownloadingMaster] = useState(false);
  const [masterDownloadPercent, setMasterDownloadPercent] = useState<number | null>(
    null
  );
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [zipProgress, setZipProgress] =
    useState<EpisodeZipExportProgress | null>(null);
  const [zipResult, setZipResult] = useState<EpisodeZipExportResult | null>(
    null
  );
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const downloadAbortRef = useRef<AbortController | null>(null);

  const channelOptions = useMemo(
    () => resolveAvailableCoverChannels(settings),
    [settings]
  );

  const fallbackRootFolder = useMemo(
    () => resolveFallbackDriveRootFolder(settings),
    [settings]
  );

  const activeChannel = useMemo(() => {
    return (
      channelOptions.find((c) => c.channelId === selectedChannelId) ||
      channelOptions[0] || {
        channelId: DEFAULT_COVER_CHANNEL_ID,
        channelName: settings.channelName || 'ช่องหลัก',
      }
    );
  }, [channelOptions, selectedChannelId, settings.channelName]);

  const tier1Tags = useMemo(
    () => tags.filter((t) => t.tier === 1 && !isStagingTagId(t.id)),
    [tags]
  );

  const tagMap = useMemo(() => {
    const map: Record<string, CategoryTag> = {};
    for (const t of tags) {
      map[t.id] = t;
    }
    return map;
  }, [tags]);

  const selectedSeriesItem = useMemo(
    () =>
      selectedSeriesKey !== '__NEW__'
        ? categoryRanking.find((c) => c.seriesKey === selectedSeriesKey) || null
        : null,
    [selectedSeriesKey, categoryRanking]
  );

  const applySeriesDefaults = useCallback(
    (seriesKey: string) => {
      setSelectedSeriesKey(seriesKey);
      const found = categoryRanking.find((c) => c.seriesKey === seriesKey);
      if (found) {
        const nextNo = found.sequenceAudit?.recommendedNextEpisodeNo || found.episodeCount + 1;
        setEpisodeNo(nextNo);
        setMainCategoryTagId(
          found.builderTargetTagId || tier1Tags[0]?.id || STAGING_TAG_ID
        );
        setCustomSeriesName(found.seriesName);
        setTitle(buildStandardizedSeriesEpisodeTitle(found.seriesName, nextNo));
        setIsTitleManuallyEdited(false);
      } else {
        setEpisodeNo(1);
        setMainCategoryTagId(tier1Tags[0]?.id || STAGING_TAG_ID);
      }
    },
    [categoryRanking, tier1Tags]
  );

  const resetWorkflow = useCallback(() => {
    scanAbortRef.current?.abort();
    uploadAbortRef.current?.abort();
    downloadAbortRef.current?.abort();
    setStep('SCAN');
    setFolderUrlInput('');
    setIsScanning(false);
    setScanProgress(null);
    setScanError(null);
    setScannedFolderName('');
    setCandidates([]);
    setCandidateSearch('');
    setCandidateFilter('ALL');
    setRankSlots(createEmptyDriveRankSlots());
    setPublishDate(getReferenceTodayDate());
    setPublishSlot('MORNING_0600');
    setWorkflowStage('3_VIDEO_EDITING');
    setMasterMode('NONE');
    setMasterLocalFile(null);
    setMasterDriveLinkInput('');
    setSelectedChannelId(channelOptions[0]?.channelId || DEFAULT_COVER_CHANNEL_ID);
    setIsSaving(false);
    setSavePhaseLabel('');
    setUploadProgress(null);
    setSaveError(null);
    setCreatedEpisode(null);
    setCreatedNewFootages([]);
    setReusedCountOnSave(0);
    setIsDownloadingMaster(false);
    setMasterDownloadPercent(null);
    setIsExportingZip(false);
    setZipProgress(null);
    setZipResult(null);
    setDownloadError(null);

    if (initialSeriesKey && initialSeriesKey.startsWith('SERIES::')) {
      applySeriesDefaults(initialSeriesKey);
    } else {
      setSelectedSeriesKey('__NEW__');
      setCustomSeriesName('');
      setEpisodeNo(1);
      setTitle('');
      setIsTitleManuallyEdited(false);
      setMainCategoryTagId(tier1Tags[0]?.id || STAGING_TAG_ID);
    }
  }, [applySeriesDefaults, channelOptions, initialSeriesKey, tier1Tags]);

  useEffect(() => {
    if (isOpen) {
      resetWorkflow();
    } else {
      scanAbortRef.current?.abort();
      uploadAbortRef.current?.abort();
      downloadAbortRef.current?.abort();
    }
  }, [isOpen, resetWorkflow]);

  const handleSelectSeriesKey = (nextKey: string) => {
    if (nextKey === '__NEW__') {
      setSelectedSeriesKey('__NEW__');
      setEpisodeNo(1);
      if (!isTitleManuallyEdited) {
        const clean = cleanSeriesDisplayName(
          customSeriesName || scannedFolderName || 'รายการใหม่'
        );
        setTitle(clean ? buildStandardizedSeriesEpisodeTitle(clean, 1) : '');
      }
      return;
    }
    applySeriesDefaults(nextKey);
  };

  const handleChangeCustomSeriesName = (val: string) => {
    setCustomSeriesName(val);
    if (!isTitleManuallyEdited && selectedSeriesKey === '__NEW__') {
      const clean = cleanSeriesDisplayName(val);
      setTitle(
        clean ? buildStandardizedSeriesEpisodeTitle(clean, episodeNo) : ''
      );
    }
  };

  const handleChangeEpisodeNo = (nextNoRaw: number) => {
    const safeNo = Math.max(1, Math.floor(nextNoRaw || 1));
    setEpisodeNo(safeNo);
    if (!isTitleManuallyEdited) {
      const baseName =
        selectedSeriesItem?.seriesName ||
        cleanSeriesDisplayName(customSeriesName || scannedFolderName);
      if (baseName) {
        setTitle(buildStandardizedSeriesEpisodeTitle(baseName, safeNo));
      }
    }
  };

  const handleScanFolder = async () => {
    if (!folderUrlInput.trim() || isScanning) return;
    setScanError(null);
    setIsScanning(true);
    setScanProgress(null);

    const controller = new AbortController();
    scanAbortRef.current = controller;

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }

      const fileIdsSet = new Set<string>();
      const titlesSet = new Set<string>();
      for (const ft of computedFootage) {
        const fid = extractGoogleDriveFileId(ft.driveFileUrl || '');
        if (fid) fileIdsSet.add(fid);
        if (ft.title) titlesSet.add(ft.title.toLowerCase().trim());
      }

      const scanResult = await scanGoogleDriveFolderRecursive({
        folderUrlOrId: folderUrlInput.trim(),
        accessToken: token,
        apiKey: settings.driveApiKey || null,
        maxDepth: 5,
        existingClipKeys: { fileIds: fileIdsSet, titles: titlesSet },
        onProgress: setScanProgress,
        signal: controller.signal,
      });

      const matched = matchDriveVideosToVault(scanResult.videos, computedFootage);
      setScannedFolderName(scanResult.rootFolderName || '');
      setCandidates(matched);

      if (matched.length === 0) {
        setScanError('ไม่พบไฟล์วิดีโอในโฟลเดอร์นี้ กรุณาตรวจสอบลิงก์หรือโฟลเดอร์ย่อย');
        return;
      }

      const initialSlots = buildAutoRankedSlotsFromCandidates(matched);
      setRankSlots(initialSlots);

      // Suggest master video if folder already contains one outside the 5 selected slots
      const pickedIds = new Set(
        initialSlots.map((s) => s.candidate?.driveFileId).filter(Boolean)
      );
      const detectedMaster = matched.find(
        (c) => c.looksLikeMasterVideo && !pickedIds.has(c.driveFileId)
      );
      if (detectedMaster) {
        setMasterMode('DRIVE_LINK');
        setMasterDriveLinkInput(detectedMaster.webViewLink);
        setWorkflowStage('4_PUBLISHED');
      }

      // If no series was pre-selected, try matching folder name or pre-fill clean folder name
      if (selectedSeriesKey === '__NEW__' && !customSeriesName.trim()) {
        const cleanFolder = cleanSeriesDisplayName(scanResult.rootFolderName);
        if (cleanFolder) {
          const matchingExisting = categoryRanking.find(
            (s) =>
              s.seriesName.toLowerCase() === cleanFolder.toLowerCase() ||
              s.seriesKey === buildCanonicalSeriesKeyFromName(cleanFolder)
          );
          if (matchingExisting) {
            applySeriesDefaults(matchingExisting.seriesKey);
          } else {
            setCustomSeriesName(cleanFolder);
            setTitle(buildStandardizedSeriesEpisodeTitle(cleanFolder, episodeNo));
          }
        }
      }

      setStep('RANK');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setScanError(
        err instanceof Error
          ? err.message
          : 'สแกนโฟลเดอร์ Google Drive ไม่สำเร็จ'
      );
    } finally {
      setIsScanning(false);
    }
  };

  // Ranking helpers
  const selectedCandidateIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const s of rankSlots) {
      if (s.candidate) ids.add(s.candidate.driveFileId);
    }
    return ids;
  }, [rankSlots]);

  const filledRanksCount = useMemo(
    () => rankSlots.filter((s) => Boolean(s.candidate)).length,
    [rankSlots]
  );

  const assignCandidateToRank = (
    candidate: DriveCandidateClip,
    targetRank: RankNumber
  ) => {
    setRankSlots((prev) =>
      prev.map((slot) => {
        if (
          slot.candidate?.driveFileId === candidate.driveFileId &&
          slot.rank !== targetRank
        ) {
          return {
            rank: slot.rank,
            candidate: null,
            rankTitle: '',
            punchlineNote: '',
            mascotScript: '',
          };
        }
        if (slot.rank !== targetRank) return slot;
        return buildRankSlotDraftFromCandidate(targetRank, candidate);
      })
    );
  };

  const toggleCandidateSelection = (candidate: DriveCandidateClip) => {
    const existingSlot = rankSlots.find(
      (s) => s.candidate?.driveFileId === candidate.driveFileId
    );
    if (existingSlot) {
      setRankSlots((prev) =>
        prev.map((s) =>
          s.rank === existingSlot.rank
            ? {
                rank: s.rank,
                candidate: null,
                rankTitle: '',
                punchlineNote: '',
                mascotScript: '',
              }
            : s
        )
      );
      return;
    }

    const firstEmpty = rankSlots.find((s) => !s.candidate);
    if (firstEmpty) {
      assignCandidateToRank(candidate, firstEmpty.rank);
    }
  };

  const clearRankSlot = (rank: RankNumber) => {
    setRankSlots((prev) =>
      prev.map((s) =>
        s.rank === rank
          ? {
              rank: s.rank,
              candidate: null,
              rankTitle: '',
              punchlineNote: '',
              mascotScript: '',
            }
          : s
      )
    );
  };

  const swapRankSlots = (fromRank: RankNumber, toRank: RankNumber) => {
    if (fromRank === toRank) return;
    setRankSlots((prev) => {
      const fromSlot = prev.find((s) => s.rank === fromRank);
      const toSlot = prev.find((s) => s.rank === toRank);
      if (!fromSlot || !toSlot) return prev;

      return prev.map((s) => {
        if (s.rank === fromRank) {
          return { ...toSlot, rank: fromRank };
        }
        if (s.rank === toRank) {
          return { ...fromSlot, rank: toRank };
        }
        return s;
      });
    });
  };

  const moveRankStep = (rank: RankNumber, direction: 'UP' | 'DOWN') => {
    const idx = RANK_DISPLAY_ORDER_5_TO_1.indexOf(rank);
    if (idx === -1) return;
    const neighborIdx = direction === 'UP' ? idx - 1 : idx + 1;
    if (neighborIdx < 0 || neighborIdx >= RANK_DISPLAY_ORDER_5_TO_1.length) {
      return;
    }
    swapRankSlots(rank, RANK_DISPLAY_ORDER_5_TO_1[neighborIdx]);
  };

  const autoArrangeRankSlots = () => {
    setRankSlots(buildAutoRankedSlotsFromCandidates(candidates));
  };

  const updateRankSlotField = (
    rank: RankNumber,
    field: 'rankTitle' | 'punchlineNote',
    value: string
  ) => {
    setRankSlots((prev) =>
      prev.map((s) => (s.rank === rank ? { ...s, [field]: value } : s))
    );
  };

  const filteredCandidates = useMemo(() => {
    const q = candidateSearch.trim().toLowerCase();
    return candidates.filter((c) => {
      if (candidateFilter === 'NEW_ONLY' && c.isDuplicateInVault) return false;
      if (candidateFilter === 'EXISTING_ONLY' && !c.isDuplicateInVault) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.cleanTitle.toLowerCase().includes(q) ||
        (c.matchedFootage?.id || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, candidateFilter, candidateSearch]);

  const vaultBreakdown = useMemo(() => {
    let newCount = 0;
    let existingCount = 0;
    let usedCount = 0;
    for (const c of candidates) {
      if (c.isDuplicateInVault) {
        existingCount++;
        if (c.usageCount > 0) usedCount++;
      } else {
        newCount++;
      }
    }
    return { total: candidates.length, newCount, existingCount, usedCount };
  }, [candidates]);

  const handleSaveEpisodeFromDrive = async () => {
    if (isSaving || filledRanksCount < 5 || !title.trim()) return;
    setSaveError(null);
    setIsSaving(true);
    setUploadProgress(null);

    try {
      const nextEpId = generateNextId(
        'EP',
        episodes.map((e) => e.id)
      );

      // 1. Register ONLY brand-new Drive clips into the Footage Vault (existing clips keep their FT-ID)
      const selectedSlots = rankSlots.filter((s) => Boolean(s.candidate));
      const newCandidatesToCreate: DriveCandidateClip[] = [];
      let reusedCount = 0;

      for (const slot of selectedSlots) {
        const cand = slot.candidate!;
        if (cand.matchedFootage) {
          reusedCount++;
        } else if (
          !newCandidatesToCreate.some(
            (n) => n.driveFileId === cand.driveFileId
          )
        ) {
          newCandidatesToCreate.push(cand);
        }
      }

      const tagForNewClips = mainCategoryTagId || STAGING_TAG_ID;
      let createdFootagesList: Footage[] = [];

      if (newCandidatesToCreate.length > 0) {
        setSavePhaseLabel(
          `กำลังบันทึกฟุตใหม่ ${newCandidatesToCreate.length} คลิปเข้าคลังฟุตเทจ...`
        );
        createdFootagesList = await batchAddDirectFootage(
          newCandidatesToCreate.map((cand) => ({
            title: cand.cleanTitle,
            driveFileUrl: cand.webViewLink,
            originalUrl: cand.webViewLink,
            thumbnailUrl: cand.thumbnailUrl,
            durationSec: cand.durationSec || 25,
            tags: [tagForNewClips],
          })),
          'FT'
        );
      }

      const newIdByDriveFileId = new Map<string, string>();
      newCandidatesToCreate.forEach((cand, idx) => {
        const createdFt = createdFootagesList[idx];
        if (createdFt) {
          newIdByDriveFileId.set(cand.driveFileId, createdFt.id);
        }
      });

      const resolvedRankings: EpisodeRankingSlot[] = rankSlots.map((slot) => {
        const cand = slot.candidate!;
        const resolvedFootageId =
          cand.matchedFootage?.id ||
          newIdByDriveFileId.get(cand.driveFileId) ||
          null;
        return {
          rank: slot.rank,
          footageId: resolvedFootageId,
          rankTitle: slot.rankTitle.trim() || cand.cleanTitle,
          punchlineNote: slot.punchlineNote.trim(),
          isCustomOverride: Boolean(
            slot.rankTitle.trim() &&
              slot.rankTitle.trim() !==
                (cand.matchedFootage?.title || cand.cleanTitle)
          ),
          mascotScript:
            slot.mascotScript ||
            `อันดับที่ ${slot.rank}: ${slot.rankTitle.trim() || cand.cleanTitle}`,
          snapshotNote: cand.matchedFootage
            ? cand.usageCount > 0
              ? `นำเข้าจาก Drive (ใช้ซ้ำครั้งที่ ${cand.usageCount + 1})`
              : 'นำเข้าจาก Drive (ฟุตที่มีในคลัง)'
            : 'นำเข้าจาก Drive โฟลเดอร์ใหม่',
        };
      });

      const effectiveSeriesName =
        selectedSeriesItem?.seriesName ||
        cleanSeriesDisplayName(customSeriesName || title) ||
        'รายการทั่วไป';
      const effectiveSeriesKey =
        selectedSeriesItem?.seriesKey ||
        buildCanonicalSeriesKeyFromName(effectiveSeriesName);
      const effectiveSeriesTitle =
        selectedSeriesItem?.fullSeriesTitle ||
        buildCanonicalSeriesTitle(effectiveSeriesName);
      const autoMasterFileName = generateMasterEpisodeFileName(
        nextEpId,
        publishDate,
        publishSlot,
        title.trim()
      );

      let masterInfoPatch: Partial<MasterVideoInfo> = {
        masterFileName: autoMasterFileName,
        performanceNote: `สร้างจากโฟลเดอร์ Google Drive${
          scannedFolderName ? ` (${scannedFolderName})` : ''
        }`,
      };

      // 2. Upload Master MP4 if user selected a local edited file
      if (masterMode === 'UPLOAD_FILE' && masterLocalFile) {
        setSavePhaseLabel('กำลังอัปโหลดคลิปหลังตัดเสร็จขึ้น Google Drive...');
        let token = driveAccessToken;
        if (!token) {
          token = await signInWithGoogle();
        }

        const abortController = new AbortController();
        uploadAbortRef.current = abortController;

        const draftEpForNaming: Episode = {
          id: nextEpId,
          title: title.trim(),
          categoryEpisodeNo: episodeNo,
          mainCategoryTagId: tagForNewClips,
          publishDate,
          publishSlot,
          workflowStage: '4_PUBLISHED',
          introMascotScript: '',
          outroMascotScript: '',
          rankings: resolvedRankings,
          masterVideoInfo: {
            masterFileName: autoMasterFileName,
            masterDriveUrl: '',
            youtubeUrl: '',
            facebookUrl: '',
            viewsCount: 0,
            performanceNote: '',
          },
          createdAt: getReferenceTodayDate(),
        };

        const uploadRes = await uploadEpisodeMediaToDrive({
          accessToken: token,
          episode: draftEpForNaming,
          file: masterLocalFile,
          kind: 'MASTER_VIDEO',
          channelId: activeChannel.channelId,
          channelName: activeChannel.channelName,
          channelFolderConfig: activeChannel.folderConfig,
          fallbackRootFolderUrlOrId: fallbackRootFolder,
          signal: abortController.signal,
          onProgress: setUploadProgress,
        });

        masterInfoPatch = {
          ...masterInfoPatch,
          masterDriveUrl: uploadRes.webViewLink,
          masterDriveFileId: uploadRes.fileId,
          masterVideoFileName: uploadRes.fileName,
          masterSizeBytes: uploadRes.sizeBytes,
          masterUpdatedAt: new Date().toISOString(),
          coverChannelId: uploadRes.channelId,
          coverChannelName: uploadRes.channelName,
        };
      } else if (masterMode === 'DRIVE_LINK' && masterDriveLinkInput.trim()) {
        const parsed = parseManualMediaLink(masterDriveLinkInput);
        if (parsed) {
          const matchingCand = candidates.find(
            (c) =>
              c.driveFileId === parsed.driveFileId ||
              c.webViewLink === parsed.url
          );
          masterInfoPatch = {
            ...masterInfoPatch,
            masterDriveUrl: parsed.url,
            ...(parsed.driveFileId
              ? { masterDriveFileId: parsed.driveFileId }
              : {}),
            ...(matchingCand
              ? {
                  masterVideoFileName: matchingCand.name,
                  masterSizeBytes: matchingCand.sizeBytes,
                }
              : {}),
            masterUpdatedAt: new Date().toISOString(),
          };
        }
      }

      // 3. Persist the Episode into Master Archive
      setSavePhaseLabel('กำลังบันทึกตอนใหม่ลงคลังคลิปหลัก...');
      const finalWorkflowStage: EpisodeWorkflowStage = masterInfoPatch.masterDriveFileId
        ? '4_PUBLISHED'
        : workflowStage;

      const created = saveEpisode({
        id: nextEpId,
        title: title.trim(),
        categoryEpisodeNo: episodeNo,
        categoryEpisodeScope: 'MAIN_CATEGORY',
        seriesId: effectiveSeriesKey,
        seriesTitle: effectiveSeriesTitle,
        mainCategoryTagId: tagForNewClips,
        productionTarget: 'MAIN_CATEGORY_VARIETY',
        targetSubcategoryId: null,
        publishDate,
        publishSlot,
        workflowStage: finalWorkflowStage,
        introMascotScript:
          'สวัสดีครับชาวเรียงเรื่องลั่น! วันนี้คัด 5 อันดับช็อตเด็ดมาฝากกันครับ!',
        outroMascotScript:
          'ชอบอันดับไหนคอมเมนต์บอกกันได้ แล้วเจอกันตอนหน้าครับ!',
        rankings: resolvedRankings,
        masterVideoInfo: masterInfoPatch,
      });

      setCreatedNewFootages(createdFootagesList);
      setReusedCountOnSave(reusedCount);
      setCreatedEpisode(created);
      setStep('DONE');
    } catch (err) {
      if (err instanceof EpisodeMediaUploadError && err.code === 'ABORTED') {
        setSaveError('ยกเลิกการอัปโหลดคลิปหลังตัดเสร็จแล้ว');
      } else {
        setSaveError(
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างสร้าง EP จาก Google Drive'
        );
      }
    } finally {
      setIsSaving(false);
      setSavePhaseLabel('');
    }
  };

  const handleDownloadMasterVideo = async () => {
    if (!createdEpisode || isDownloadingMaster) return;
    const driveFileId =
      createdEpisode.masterVideoInfo?.masterDriveFileId ||
      extractGoogleDriveFileId(
        createdEpisode.masterVideoInfo?.masterDriveUrl || ''
      );
    if (!driveFileId || driveFileId.startsWith('MASTER-')) {
      setDownloadError('ตอนนี้ยังไม่มีไฟล์คลิปหลังตัดเสร็จบน Google Drive');
      return;
    }

    setDownloadError(null);
    setIsDownloadingMaster(true);
    setMasterDownloadPercent(0);
    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }
      const fileName =
        createdEpisode.masterVideoInfo?.masterVideoFileName ||
        createdEpisode.masterVideoInfo?.masterFileName ||
        `${createdEpisode.id}.mp4`;

      await downloadAuthenticatedDriveFileToDisk({
        fileId: driveFileId,
        fileName,
        accessToken: token,
        signal: controller.signal,
        onProgress: (loaded, total) => {
          if (total > 0) {
            setMasterDownloadPercent(
              Math.min(100, Math.round((loaded / total) * 100))
            );
          }
        },
      });
      setMasterDownloadPercent(100);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (err instanceof Error && err.message === 'AUTH_EXPIRED') {
        setDownloadError(
          'สิทธิ์ Google Drive หมดอายุ กรุณากดเชื่อมต่อ Google ใหม่แล้วลองดาวน์โหลดอีกครั้ง'
        );
      } else {
        setDownloadError(
          err instanceof Error ? err.message : 'ดาวน์โหลดคลิปหลังตัดเสร็จไม่สำเร็จ'
        );
      }
    } finally {
      setIsDownloadingMaster(false);
    }
  };

  const handleExportZipPackage = async () => {
    if (!createdEpisode || isExportingZip) return;
    setDownloadError(null);
    setIsExportingZip(true);
    setZipProgress(null);

    const controller = new AbortController();
    downloadAbortRef.current = controller;

    try {
      let token = driveAccessToken;
      if (!token) {
        token = await signInWithGoogle();
      }

      // Ensure brand-new footages just added are present immediately in map
      const mergedMap: Record<string, ComputedFootage> = { ...computedFootageMap };
      for (const ft of createdNewFootages) {
        if (!mergedMap[ft.id]) {
          mergedMap[ft.id] = {
            ...ft,
            totalUsageCount: 1,
            usageCount: 1,
            usageLast30Days: 1,
            usageLast90Days: 1,
            daysSinceLastUsed: 0,
            daysSinceLastUse: 0,
            daysSinceCreated: 0,
            averageDaysBetweenUses: null,
            lastUsedDate: createdEpisode.publishDate,
            usageHistory: [],
            coUsedWithMap: {},
            cooldownStatus: 'RECENT_COOLDOWN',
            velocitySummaryText: 'เพิ่งสร้างจาก Google Drive',
          };
        }
      }

      const res = await exportEpisodeProductionZip({
        episode: createdEpisode,
        computedFootageMap: mergedMap,
        tagMap,
        accessToken: token,
        signal: controller.signal,
        onProgress: setZipProgress,
      });
      setZipResult(res);
    } catch (err) {
      if (err instanceof EpisodeZipExportError && err.code === 'ABORTED') {
        return;
      }
      setDownloadError(
        err instanceof Error ? err.message : 'ส่งออกชุดไฟล์ ZIP ไม่สำเร็จ'
      );
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleOpenCreatedEpisodeDetail = () => {
    if (!createdEpisode) return;
    const epId = createdEpisode.id;
    onClose();
    setSelectedEpisodeDetailId(epId);
  };

  return {
    step,
    setStep,
    isGoogleDriveConnected,
    signInWithGoogle,
    // Step 1
    folderUrlInput,
    setFolderUrlInput,
    isScanning,
    scanProgress,
    scanError,
    scannedFolderName,
    candidates,
    handleScanFolder,
    cancelScan: () => scanAbortRef.current?.abort(),
    // Step 2
    candidateSearch,
    setCandidateSearch,
    candidateFilter,
    setCandidateFilter,
    filteredCandidates,
    vaultBreakdown,
    rankSlots,
    selectedCandidateIdsSet,
    filledRanksCount,
    assignCandidateToRank,
    toggleCandidateSelection,
    clearRankSlot,
    moveRankStep,
    autoArrangeRankSlots,
    updateRankSlotField,
    // Step 3
    categoryRanking,
    tier1Tags,
    selectedSeriesKey,
    handleSelectSeriesKey,
    customSeriesName,
    handleChangeCustomSeriesName,
    mainCategoryTagId,
    setMainCategoryTagId,
    episodeNo,
    handleChangeEpisodeNo,
    title,
    setTitle: (val: string) => {
      setIsTitleManuallyEdited(true);
      setTitle(val);
    },
    publishDate,
    setPublishDate,
    publishSlot,
    setPublishSlot,
    workflowStage,
    setWorkflowStage,
    masterMode,
    setMasterMode,
    masterLocalFile,
    setMasterLocalFile,
    masterDriveLinkInput,
    setMasterDriveLinkInput,
    channelOptions,
    activeChannel,
    selectedChannelId,
    setSelectedChannelId,
    isSaving,
    savePhaseLabel,
    uploadProgress,
    saveError,
    handleSaveEpisodeFromDrive,
    cancelUpload: () => uploadAbortRef.current?.abort(),
    // Step 4
    createdEpisode,
    createdNewFootages,
    reusedCountOnSave,
    isDownloadingMaster,
    masterDownloadPercent,
    isExportingZip,
    zipProgress,
    zipResult,
    downloadError,
    handleDownloadMasterVideo,
    handleExportZipPackage,
    handleOpenCreatedEpisodeDetail,
    resetWorkflow,
  };
}
