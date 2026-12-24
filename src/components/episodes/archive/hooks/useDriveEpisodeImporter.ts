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
import type {
  Episode,
  EpisodeRankingSlot,
  EpisodeWorkflowStage,
  MasterVideoInfo,
  PublishSlot,
} from '../../../../types/episode.types';
import type { Footage } from '../../../../types/footage.types';
import type { CategoryTag } from '../../../../types/tag.types';
import { getReferenceTodayDate } from '../../../../utils/cooldownCalculator';
import {
  buildCanonicalSeriesKeyFromName,
  buildCanonicalSeriesTitle,
  buildStandardizedSeriesEpisodeTitle,
  cleanSeriesDisplayName,
} from '../../builder/builderSeriesEngine';
import {
  allocateAtomicEpisodeId,
  applyNextEpisodeNoToTitle,
} from '../../../../services/episodeIdSequenceService';
import {
  EpisodeServerSaveFeedback,
  toEpisodeSaveFeedback,
} from '../../EpisodeServerConflictBanner';
import { generateMasterEpisodeFileName } from '../../../../utils/fileNameGenerator';
import { getActiveScriptTemplate } from '../../../../utils/channelBrandUtils';
import {
  buildAutoRankedSlotsFromCandidates,
  buildResolvedRankingsForSave,
  createEmptyRankSlotDraft,
  DriveCandidateClip,
  isRankSlotFilled,
  matchDriveVideosToVault,
} from '../../../../utils/driveEpisodeImporterHelpers';
import type { CategoryRankingItem } from './useMasterArchiveMetrics';
import { useDriveImporterExport } from './useDriveImporterExport';
import { useDriveImporterGuard } from './useDriveImporterGuard';
import { useDriveRankSlots } from './useDriveRankSlots';

export type DriveImporterStep = 'SCAN' | 'RANK' | 'METADATA' | 'DONE';
export type DriveMasterAttachMode = 'NONE' | 'UPLOAD_FILE' | 'DRIVE_LINK';
export type {
  DriveCandidateFilterMode,
  DrivePickerSourceTab,
  VaultReadinessFilterMode,
} from './useDriveRankSlots';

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

  // Step 2: Unified Drive + System Vault ranking state
  const rankState = useDriveRankSlots({
    candidates,
    computedFootage,
  });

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
  const [isSoftConfirmModalOpen, setIsSoftConfirmModalOpen] = useState(false);
  const [savePhaseLabel, setSavePhaseLabel] = useState('');
  const [uploadProgress, setUploadProgress] =
    useState<EpisodeMediaUploadProgress | null>(null);
  const [saveFeedback, setSaveFeedback] =
    useState<EpisodeServerSaveFeedback | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const isSavingRef = useRef(false);

  // Step 4: Created summary & export delegation
  const [createdEpisode, setCreatedEpisode] = useState<Episode | null>(null);
  const [createdNewFootages, setCreatedNewFootages] = useState<Footage[]>([]);
  const [reusedCountOnSave, setReusedCountOnSave] = useState(0);
  const [savedRanksCountOnSave, setSavedRanksCountOnSave] = useState(0);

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

  const exportState = useDriveImporterExport({
    driveAccessToken,
    signInWithGoogle,
    computedFootageMap,
    tagMap,
    createdEpisode,
    createdNewFootages,
  });

  const selectedSeriesItem = useMemo(
    () =>
      selectedSeriesKey !== '__NEW__'
        ? categoryRanking.find((c) => c.seriesKey === selectedSeriesKey) || null
        : null,
    [selectedSeriesKey, categoryRanking]
  );

  const guard = useDriveImporterGuard({
    isOpen,
    episodes,
    computedFootageMap,
    tagMap,
    categoryRanking,
    rankSlots: rankState.rankSlots,
    selectedSeriesKey,
    customSeriesName,
    episodeNo,
    title,
  });

  const applySeriesDefaults = useCallback(
    (seriesKey: string) => {
      setSelectedSeriesKey(seriesKey);
      const found = categoryRanking.find((c) => c.seriesKey === seriesKey);
      if (found) {
        const nextNo =
          found.sequenceAudit?.recommendedNextEpisodeNo || found.episodeCount + 1;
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

  const { resetRankSlotsState, setRankSlots } = rankState;
  const { resetExportState, abortExport } = exportState;

  const resetWorkflow = useCallback(() => {
    scanAbortRef.current?.abort();
    uploadAbortRef.current?.abort();
    abortExport();
    setStep('SCAN');
    setFolderUrlInput('');
    setIsScanning(false);
    setScanProgress(null);
    setScanError(null);
    setScannedFolderName('');
    setCandidates([]);
    resetRankSlotsState();
    setPublishDate(getReferenceTodayDate());
    setPublishSlot('MORNING_0600');
    setWorkflowStage('3_VIDEO_EDITING');
    setMasterMode('NONE');
    setMasterLocalFile(null);
    setMasterDriveLinkInput('');
    setSelectedChannelId(
      channelOptions[0]?.channelId || DEFAULT_COVER_CHANNEL_ID
    );
    setIsSaving(false);
    isSavingRef.current = false;
    setIsSoftConfirmModalOpen(false);
    setSavePhaseLabel('');
    setUploadProgress(null);
    setSaveFeedback(null);
    setCreatedEpisode(null);
    setCreatedNewFootages([]);
    setReusedCountOnSave(0);
    setSavedRanksCountOnSave(0);
    resetExportState();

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
  }, [
    abortExport,
    applySeriesDefaults,
    channelOptions,
    initialSeriesKey,
    resetExportState,
    resetRankSlotsState,
    tier1Tags,
  ]);

  const wasOpenRef = useRef(false);
  const resetWorkflowRef = useRef(resetWorkflow);
  const abortExportRef = useRef(abortExport);
  resetWorkflowRef.current = resetWorkflow;
  abortExportRef.current = abortExport;

  // Reset workflow strictly when transitioning closed -> open so background CMS syncs
  // or polling updates never wipe user-pasted links or active ranking slots mid-session.
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      resetWorkflowRef.current();
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      scanAbortRef.current?.abort();
      uploadAbortRef.current?.abort();
      abortExportRef.current();
    }
  }, [isOpen]);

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

  const handlePickSuggestedEpisodeNo = (suggestedNo: number) => {
    const safeNo = Math.max(1, Math.floor(suggestedNo || 1));
    setEpisodeNo(safeNo);
    setSaveFeedback(null);
    const baseName =
      selectedSeriesItem?.seriesName ||
      cleanSeriesDisplayName(customSeriesName || scannedFolderName);
    if (isTitleManuallyEdited && title.trim()) {
      setTitle(applyNextEpisodeNoToTitle(title, safeNo, baseName));
    } else if (baseName) {
      setTitle(buildStandardizedSeriesEpisodeTitle(baseName, safeNo));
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
        setScanError(
          'ไม่พบไฟล์วิดีโอในโฟลเดอร์นี้ กรุณาตรวจสอบลิงก์หรือเลือกใช้ฟุตจากคลังในระบบแทนได้'
        );
        return;
      }

      const initialSlots = buildAutoRankedSlotsFromCandidates(matched);
      setRankSlots(initialSlots);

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

  const handleEnterVaultOnlyRankMode = useCallback(() => {
    rankState.setPickerTab('SYSTEM_VAULT');
    setStep('RANK');
  }, [rankState]);

  const clearMissingVaultSlots = useCallback(() => {
    setRankSlots((prev) =>
      prev.map((slot) => {
        const refId =
          slot.sourceType === 'VAULT'
            ? slot.vaultFootage?.id
            : slot.sourceType === 'DRIVE'
            ? slot.candidate?.matchedFootage?.id
            : null;
        return refId && !computedFootageMap[refId]
          ? createEmptyRankSlotDraft(slot.rank)
          : slot;
      })
    );
  }, [computedFootageMap, setRankSlots]);

  const validateBeforeSave = () => {
    if (isSavingRef.current || rankState.filledRanksCount < 1 || !title.trim()) return false;
    if (guard.saveGuard.isHardBlocked) {
      setSaveFeedback({ message: guard.saveGuard.hardBlockReason || 'เลขตอนหรือชื่อตอนซ้ำกับตอนที่มีอยู่ในระบบแล้ว' });
      return false;
    }
    if (guard.missingSelectedVaultSlots.length > 0) {
      setSaveFeedback({ message: 'พบฟุตเทจในสล็อตที่ถูกลบออกจากคลังแล้ว กรุณาล้างช่องดังกล่าวก่อนบันทึก' });
      return false;
    }
    return true;
  };

  const executeSaveEpisodeFromDrive = async () => {
    if (!validateBeforeSave()) return;
    isSavingRef.current = true;
    setIsSoftConfirmModalOpen(false);
    setSaveFeedback(null);
    setIsSaving(true);
    setUploadProgress(null);

    try {
      setSavePhaseLabel('กำลังขอรหัส EP-xxxx จากฐานข้อมูลกลาง...');
      const nextEpId = await allocateAtomicEpisodeId();

      // 1. Register ONLY brand-new Drive clips into Footage Vault; reuse existing/vault clips
      const filledSlots = rankState.rankSlots.filter((s) => isRankSlotFilled(s));
      const newCandidatesToCreate: DriveCandidateClip[] = [];
      let reusedCount = 0;

      for (const slot of filledSlots) {
        if (slot.sourceType === 'VAULT' && slot.vaultFootage) {
          reusedCount++;
        } else if (slot.sourceType === 'DRIVE' && slot.candidate) {
          const cand = slot.candidate;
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

      const resolvedRankings: EpisodeRankingSlot[] = buildResolvedRankingsForSave(
        rankState.rankSlots,
        newIdByDriveFileId
      );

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
        performanceNote: scannedFolderName
          ? `สร้างจากโฟลเดอร์ Google Drive (${scannedFolderName})`
          : 'สร้างจากคลังฟุตเทจและ Drive',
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
          id: nextEpId, title: title.trim(), categoryEpisodeNo: episodeNo,
          mainCategoryTagId: tagForNewClips, publishDate, publishSlot,
          workflowStage: '4_PUBLISHED', introMascotScript: '', outroMascotScript: '',
          rankings: resolvedRankings, createdAt: getReferenceTodayDate(),
          masterVideoInfo: {
            masterFileName: autoMasterFileName, masterDriveUrl: '', youtubeUrl: '',
            facebookUrl: '', viewsCount: 0, performanceNote: '',
          },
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

      // 3. Persist Episode into Master Archive
      setSavePhaseLabel('กำลังบันทึกตอนใหม่ลงคลังคลิปหลัก...');
      const finalWorkflowStage: EpisodeWorkflowStage =
        masterInfoPatch.masterDriveFileId ? '4_PUBLISHED' : workflowStage;

      const created = await saveEpisode(
        {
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
          introMascotScript: getActiveScriptTemplate().defaultIntroScript,
          outroMascotScript: getActiveScriptTemplate().defaultOutroScript,
          rankings: resolvedRankings,
          masterVideoInfo: masterInfoPatch,
        },
        { requireNew: true, failClosed: true }
      );

      setCreatedNewFootages(createdFootagesList);
      setReusedCountOnSave(reusedCount);
      setSavedRanksCountOnSave(filledSlots.length);
      setCreatedEpisode(created);
      setStep('DONE');
    } catch (err) {
      if (err instanceof EpisodeMediaUploadError && err.code === 'ABORTED') {
        setSaveFeedback({ message: 'ยกเลิกการอัปโหลดคลิปหลังตัดเสร็จแล้ว' });
      } else {
        setSaveFeedback(
          toEpisodeSaveFeedback(
            err,
            'เกิดข้อผิดพลาดระหว่างสร้าง EP จาก Google Drive'
          )
        );
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
      setSavePhaseLabel('');
    }
  };

  const handleSaveEpisodeFromDrive = () => {
    if (!validateBeforeSave()) return;
    if (guard.saveGuard.needsSoftConfirmation) {
      setIsSoftConfirmModalOpen(true);
      return;
    }
    void executeSaveEpisodeFromDrive();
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
    handleEnterVaultOnlyRankMode,
    cancelScan: () => scanAbortRef.current?.abort(),
    // Step 2
    ...rankState,
    tier1Tags,
    // Step 3
    categoryRanking,
    selectedSeriesKey,
    handleSelectSeriesKey,
    customSeriesName,
    handleChangeCustomSeriesName,
    mainCategoryTagId,
    setMainCategoryTagId,
    episodeNo,
    handleChangeEpisodeNo,
    handlePickSuggestedEpisodeNo,
    ...guard,
    clearMissingVaultSlots,
    isSoftConfirmModalOpen,
    setIsSoftConfirmModalOpen,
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
    saveFeedback,
    clearSaveFeedback: () => setSaveFeedback(null),
    handleSaveEpisodeFromDrive,
    executeSaveEpisodeFromDrive,
    cancelUpload: () => uploadAbortRef.current?.abort(),
    // Step 4
    createdEpisode,
    createdNewFootages,
    reusedCountOnSave,
    savedRanksCountOnSave,
    ...exportState,
    handleOpenCreatedEpisodeDetail,
    resetWorkflow,
  };
}
