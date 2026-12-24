import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeRankingSlot,
  EpisodeWorkflowStage,
  PublishSlot,
} from '../../../types/episode.types';
import { ComputedFootage } from '../../../types/footage.types';
import {
  EpisodeValidationReport,
  MixRecipeId,
} from '../../../utils/collisionDetector';
import { getReferenceTodayDate } from '../../../utils/cooldownCalculator';
import { generateMasterEpisodeFileName } from '../../../utils/fileNameGenerator';
import { getActiveScriptTemplate } from '../../../utils/channelBrandUtils';
import { VersionGuardSaveOptions } from '../../../types/concurrency.types';
import { applyNextEpisodeNoToTitle } from '../../../services/episodeIdSequenceService';
import {
  EpisodeIdentityDuplicateResult,
  evaluateEpisodeSaveGuard,
} from '../../../utils/episodeGuardEngine';
import {
  EpisodeServerSaveFeedback,
  toEpisodeSaveFeedback,
} from '../EpisodeServerConflictBanner';
import {
  BuilderSeriesCatalogItem,
  BuilderStepNumber,
  RankNumber,
} from './builder.types';
import { resolveRankingsForSave } from './builderRankingsHelpers';
import { SeriesLookbackSlotViolation } from './seriesLookbackEngine';

interface UseBuilderStep3SaveAndMetadataParams {
  nextEpisodeId: string;
  title: string;
  isTitleManuallyEdited: boolean;
  setTitle: (val: string) => void;
  setEpisodeNo: (epNo: number) => void;
  selectedGroupId: string;
  mainCategoryTagId: string;
  effectiveEpisodeNo: number;
  categoryEpisodeScope: 'MAIN_CATEGORY' | 'SUBCATEGORY';
  effectiveSeriesKey: string;
  effectiveSeriesName: string;
  effectiveSeriesTitle: string;
  productionTarget: EpisodeProductionTarget;
  targetSubcategoryId: string | null;
  rankings: EpisodeRankingSlot[];
  selectedFootageIds: string[];
  missingSelectedSlots: Array<{ rank: RankNumber; footageId: string }>;
  computedFootageMap: Record<string, ComputedFootage>;
  validationReport: EpisodeValidationReport;
  identityDuplicate: EpisodeIdentityDuplicateResult;
  lookbackViolations: SeriesLookbackSlotViolation[];
  activeRecipe: MixRecipeId;
  saveEpisode: (
    episodeData: Omit<Episode, 'id' | 'createdAt' | 'masterVideoInfo'> & {
      id?: string;
      masterVideoInfo?: Partial<Episode['masterVideoInfo']>;
    },
    options?: VersionGuardSaveOptions
  ) => Promise<Episode>;
  selectExistingSeries: (seriesKey: string) => BuilderSeriesCatalogItem | null;
  prepareNextEpisodeAfterSave: (
    savedSeriesKey: string,
    savedSeriesName: string,
    savedEpNo: number
  ) => void;
  clearAllSlots: () => void;
  setActiveBuilderStep: React.Dispatch<React.SetStateAction<BuilderStepNumber>>;
  applyRecipeForCategory: (
    tagId: string,
    recipeId: MixRecipeId,
    overrideFacetIds?: string[],
    overrideMatchMode?: 'AND' | 'OR',
    overrideAllowCrossCategory?: boolean,
    extraExcludedFootageIds?: string[]
  ) => void;
  setPreselectNotice: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useBuilderStep3SaveAndMetadata({
  nextEpisodeId,
  title,
  isTitleManuallyEdited,
  setTitle,
  setEpisodeNo,
  selectedGroupId,
  mainCategoryTagId,
  effectiveEpisodeNo,
  categoryEpisodeScope,
  effectiveSeriesKey,
  effectiveSeriesName,
  effectiveSeriesTitle,
  productionTarget,
  targetSubcategoryId,
  rankings,
  selectedFootageIds,
  missingSelectedSlots,
  computedFootageMap,
  validationReport,
  identityDuplicate,
  lookbackViolations,
  activeRecipe,
  saveEpisode,
  selectExistingSeries,
  prepareNextEpisodeAfterSave,
  clearAllSlots,
  setActiveBuilderStep,
  applyRecipeForCategory,
  setPreselectNotice,
}: UseBuilderStep3SaveAndMetadataParams) {
  // Always initialize to current local date instead of a hardcoded stale date
  const [publishDate, setPublishDate] = useState<string>(() =>
    getReferenceTodayDate()
  );
  const [publishSlot, setPublishSlot] = useState<PublishSlot>('MORNING_0600');
  const workflowStage: EpisodeWorkflowStage = '4_PUBLISHED';
  const [isOptionalMasterOpen, setIsOptionalMasterOpen] = useState(false);
  const [masterDriveUrl, setMasterDriveUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [introMascotScript, setIntroMascotScript] = useState(
    () => getActiveScriptTemplate().defaultIntroScript
  );
  const [outroMascotScript, setOutroMascotScript] = useState(
    () => getActiveScriptTemplate().defaultOutroScript
  );

  const [savedBannerMessage, setSavedBannerMessage] = useState<string | null>(
    null
  );
  const [serverSaveFeedback, setServerSaveFeedback] =
    useState<EpisodeServerSaveFeedback | null>(null);
  const [duplicateConfirmModalOpen, setDuplicateConfirmModalOpen] =
    useState(false);
  const [newlyCreatedEpisode, setNewlyCreatedEpisode] =
    useState<Episode | null>(null);
  const [isSavingEpisode, setIsSavingEpisode] = useState(false);
  const isSavingRef = useRef(false);

  const saveGuardEvaluation = useMemo(
    () =>
      evaluateEpisodeSaveGuard({
        identityDuplicate,
        validationReport,
        lookbackViolations,
      }),
    [identityDuplicate, validationReport, lookbackViolations]
  );

  // Step 3: Switch Series right before saving without disturbing Step 2 rankings or Step 1 tags
  const handleSelectExistingSeriesInStep3 = useCallback(
    (seriesKey: string) => {
      setServerSaveFeedback(null);
      selectExistingSeries(seriesKey);
    },
    [selectExistingSeries]
  );

  const handleApplySuggestedNextEpisodeNo = useCallback(
    (nextEpNo: number) => {
      setEpisodeNo(nextEpNo);
      if (isTitleManuallyEdited) {
        setTitle(
          applyNextEpisodeNoToTitle(title, nextEpNo, effectiveSeriesName)
        );
      }
      setServerSaveFeedback(null);
    },
    [effectiveSeriesName, isTitleManuallyEdited, setEpisodeNo, setTitle, title]
  );

  const previewMasterFileName = generateMasterEpisodeFileName(
    nextEpisodeId,
    publishDate || getReferenceTodayDate(),
    publishSlot,
    title
  );

  const performActualSave = async () => {
    if (isSavingRef.current) return;
    if (
      !title.trim() ||
      selectedFootageIds.length < 5 ||
      missingSelectedSlots.length > 0 ||
      saveGuardEvaluation.isHardBlocked
    ) {
      return;
    }

    isSavingRef.current = true;
    setIsSavingEpisode(true);
    setServerSaveFeedback(null);

    try {
      const resolvedRankings = resolveRankingsForSave(
        rankings,
        computedFootageMap
      );

      const created = await saveEpisode(
        {
          title: title.trim(),
          categoryGroupId: selectedGroupId,
          mainCategoryTagId,
          categoryEpisodeNo: effectiveEpisodeNo,
          categoryEpisodeScope,
          seriesId: effectiveSeriesKey,
          seriesTitle: effectiveSeriesTitle,
          productionTarget,
          targetSubcategoryId:
            productionTarget === 'SINGLE_SUBCATEGORY_SPECIAL'
              ? targetSubcategoryId
              : null,
          publishDate: publishDate || getReferenceTodayDate(),
          publishSlot,
          workflowStage,
          introMascotScript,
          outroMascotScript,
          rankings: resolvedRankings,
          masterVideoInfo: {
            ...(masterDriveUrl.trim()
              ? { masterDriveUrl: masterDriveUrl.trim() }
              : {}),
            youtubeUrl: youtubeUrl.trim(),
            facebookUrl: facebookUrl.trim(),
            tiktokUrl: tiktokUrl.trim(),
            instagramUrl: instagramUrl.trim(),
            viewsCount: 0,
            performanceNote: 'สร้างจากหน้า Episode Builder พร้อมไฟล์รวม 5 ฟุต',
          },
        },
        { requireNew: true, failClosed: true }
      );

      setNewlyCreatedEpisode(created);
      setSavedBannerMessage(
        `บันทึกคลิป 5 อันดับ ${created.id} (EP.${
          created.categoryEpisodeNo || effectiveEpisodeNo
        } · ${created.title}) เข้าสู่คลังเรียบร้อยแล้ว!`
      );
      setPreselectNotice(null);
      setMasterDriveUrl('');
      setYoutubeUrl('');
      setFacebookUrl('');
      setTiktokUrl('');
      setInstagramUrl('');
      setDuplicateConfirmModalOpen(false);
    } catch (err) {
      setDuplicateConfirmModalOpen(false);
      setServerSaveFeedback(
        toEpisodeSaveFeedback(
          err,
          'บันทึกตอนใหม่ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง'
        )
      );
    } finally {
      isSavingRef.current = false;
      setIsSavingEpisode(false);
    }
  };

  const handleContinueNextEpisodeInCategory = () => {
    const savedEpNo =
      newlyCreatedEpisode?.categoryEpisodeNo || effectiveEpisodeNo;
    // Immediately exclude the 5 footages just saved so stale closure state can never re-pick them
    const justSavedFootageIds = (newlyCreatedEpisode?.rankings || rankings)
      .map((slot) => slot.footageId)
      .filter((id): id is string => Boolean(id));

    setNewlyCreatedEpisode(null);
    setServerSaveFeedback(null);
    clearAllSlots();
    prepareNextEpisodeAfterSave(
      effectiveSeriesKey,
      effectiveSeriesName,
      savedEpNo
    );
    setActiveBuilderStep(2);
    applyRecipeForCategory(
      mainCategoryTagId,
      activeRecipe,
      undefined,
      undefined,
      undefined,
      justSavedFootageIds
    );
  };

  const handleSaveEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRef.current) return;
    if (
      !title.trim() ||
      selectedFootageIds.length < 5 ||
      missingSelectedSlots.length > 0 ||
      saveGuardEvaluation.isHardBlocked
    ) {
      return;
    }

    if (saveGuardEvaluation.needsSoftConfirmation) {
      setDuplicateConfirmModalOpen(true);
      return;
    }

    void performActualSave();
  };

  return {
    publishDate,
    setPublishDate,
    publishSlot,
    setPublishSlot,
    isOptionalMasterOpen,
    setIsOptionalMasterOpen,
    masterDriveUrl,
    setMasterDriveUrl,
    youtubeUrl,
    setYoutubeUrl,
    facebookUrl,
    setFacebookUrl,
    tiktokUrl,
    setTiktokUrl,
    instagramUrl,
    setInstagramUrl,
    introMascotScript,
    setIntroMascotScript,
    outroMascotScript,
    setOutroMascotScript,
    previewMasterFileName,
    savedBannerMessage,
    serverSaveFeedback,
    clearServerSaveFeedback: () => setServerSaveFeedback(null),
    handleApplySuggestedNextEpisodeNo,
    duplicateConfirmModalOpen,
    setDuplicateConfirmModalOpen,
    newlyCreatedEpisode,
    setNewlyCreatedEpisode,
    isSavingEpisode,
    saveGuardEvaluation,
    handleSelectExistingSeriesInStep3,
    handleSaveEpisode,
    performActualSave,
    handleContinueNextEpisodeInCategory,
  };
}
