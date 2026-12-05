import React, { useCallback, useState } from 'react';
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
import {
  BuilderSeriesCatalogItem,
  BuilderStepNumber,
} from './builder.types';
import { resolveRankingsForSave } from './builderRankingsHelpers';

interface UseBuilderStep3SaveAndMetadataParams {
  nextEpisodeId: string;
  title: string;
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
  computedFootageMap: Record<string, ComputedFootage>;
  validationReport: EpisodeValidationReport;
  activeRecipe: MixRecipeId;
  saveEpisode: (
    episodeData: Omit<Episode, 'id' | 'createdAt' | 'updatedAt'>
  ) => Episode;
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
    overrideAllowCrossCategory?: boolean
  ) => void;
  setPreselectNotice: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useBuilderStep3SaveAndMetadata({
  nextEpisodeId,
  title,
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
  computedFootageMap,
  validationReport,
  activeRecipe,
  saveEpisode,
  selectExistingSeries,
  prepareNextEpisodeAfterSave,
  clearAllSlots,
  setActiveBuilderStep,
  applyRecipeForCategory,
  setPreselectNotice,
}: UseBuilderStep3SaveAndMetadataParams) {
  const [publishDate, setPublishDate] = useState<string>('2026-10-28');
  const [publishSlot, setPublishSlot] = useState<PublishSlot>('MORNING_0600');
  const workflowStage: EpisodeWorkflowStage = '4_PUBLISHED';
  const [isOptionalMasterOpen, setIsOptionalMasterOpen] = useState(false);
  const [masterDriveUrl, setMasterDriveUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [introMascotScript, setIntroMascotScript] = useState(
    'สวัสดีครับชาวเรียงเรื่องลั่น! วันนี้เจ้าลั่นคัด 5 อันดับช็อตฮาจังหวะโบ๊ะบ๊ะมาให้ขำกันแบบจุกๆ!'
  );
  const [outroMascotScript, setOutroMascotScript] = useState(
    'ใครชอบอันดับไหนคอมเมนต์บอกกันได้ แล้วเจอกันคลิปหน้า เวลาเดิม 06:00 น. และ 18:00 น.!'
  );

  const [savedBannerMessage, setSavedBannerMessage] = useState<string | null>(
    null
  );
  const [duplicateConfirmModalOpen, setDuplicateConfirmModalOpen] =
    useState(false);
  const [newlyCreatedEpisode, setNewlyCreatedEpisode] =
    useState<Episode | null>(null);

  // Step 3: Switch Series right before saving without disturbing Step 2 rankings or Step 1 tags
  const handleSelectExistingSeriesInStep3 = useCallback(
    (seriesKey: string) => {
      selectExistingSeries(seriesKey);
    },
    [selectExistingSeries]
  );

  const previewMasterFileName = generateMasterEpisodeFileName(
    nextEpisodeId,
    publishDate || getReferenceTodayDate(),
    publishSlot,
    title
  );

  const performActualSave = () => {
    if (!title.trim() || selectedFootageIds.length < 5) return;

    const resolvedRankings = resolveRankingsForSave(
      rankings,
      computedFootageMap
    );

    const created = saveEpisode({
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
      publishDate,
      publishSlot,
      workflowStage,
      introMascotScript,
      outroMascotScript,
      rankings: resolvedRankings,
      masterVideoInfo: {
        masterFileName: previewMasterFileName,
        masterDriveUrl:
          masterDriveUrl.trim() ||
          `https://drive.google.com/file/d/MASTER-${nextEpisodeId}/view`,
        youtubeUrl: youtubeUrl.trim(),
        facebookUrl: facebookUrl.trim(),
        tiktokUrl: tiktokUrl.trim(),
        instagramUrl: instagramUrl.trim(),
        viewsCount: 0,
        performanceNote: 'สร้างจากหน้า Episode Builder พร้อมไฟล์รวม 5 ฟุต',
      },
    });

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
  };

  const handleContinueNextEpisodeInCategory = () => {
    const savedEpNo =
      newlyCreatedEpisode?.categoryEpisodeNo || effectiveEpisodeNo;
    setNewlyCreatedEpisode(null);
    clearAllSlots();
    prepareNextEpisodeAfterSave(
      effectiveSeriesKey,
      effectiveSeriesName,
      savedEpNo
    );
    setActiveBuilderStep(2);
    applyRecipeForCategory(mainCategoryTagId, activeRecipe);
  };

  const handleSaveEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || selectedFootageIds.length < 5) return;

    if (
      validationReport.topSimilarityMatch &&
      validationReport.topSimilarityMatch.similarityPercentage === 100
    ) {
      setDuplicateConfirmModalOpen(true);
      return;
    }

    performActualSave();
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
    duplicateConfirmModalOpen,
    setDuplicateConfirmModalOpen,
    newlyCreatedEpisode,
    setNewlyCreatedEpisode,
    handleSelectExistingSeriesInStep3,
    handleSaveEpisode,
    performActualSave,
    handleContinueNextEpisodeInCategory,
  };
}
