import React from 'react';
import {
  ArchiveSummaryStats,
  BatchChunkProgress,
  OutboxFlushResult,
  ServerCollectionCounts,
} from '../../firebase/firestoreService';
import {
  Episode,
  EpisodeProductionTarget,
  EpisodeWorkflowStage,
  MasterVideoInfo,
} from '../../types/episode.types';
import { ComputedFootage, Footage } from '../../types/footage.types';
import { RawSource, SourcePlatform } from '../../types/source.types';
import {
  CategoryGroup,
  CategoryTag,
  CategoryTier,
  EntitySubtype,
  SystemSettings,
  TagGroupType,
  TierSubCategoriesConfig,
} from '../../types/tag.types';
import { MixRecipeId } from '../../utils/collisionDetector';
import { DuplicateMergePlan } from '../../utils/duplicateClusterScanner';
import { DuplicateTagMergeResult } from '../../utils/tagDeduplicator';
import { MergeDuplicateFootagesResult } from './useCMSDuplicateMerge';
import { SupabaseSyncFilterPreset } from '../../types/supabaseSync.types';
import type {
  AppRouteSnapshot,
  AppViewModalKey,
} from '../../utils/appRouteUrl';
import { ManualSyncReport, SyncHealthState } from './useCMSSyncHealth';
import type {
  CmsConflictQueueItem,
  GuardedEntityKind,
  VersionGuardSaveOptions,
} from '../../types/concurrency.types';

export type ActiveNavTab =
  | 'DASHBOARD'
  | 'E2E_PIPELINE'
  | 'FOOTAGE_LIBRARY'
  | 'SOURCE_SPLITTER'
  | 'EPISODE_BUILDER'
  | 'MASTER_ARCHIVE'
  | 'FOOTAGE_ACTIVITY';

export interface SplitClipDraft {
  title: string;
  timestampRange: string;
  tags: string[];
  mascotNotes: string;
  driveFileUrl?: string;
}

export interface SubcategoryStat {
  subcategory: CategoryTag;
  totalCount: number;
  usableCount: number;
  newCount: number;
  readyCount: number;
  producibleEpisodesCount: number;
}

export interface CategoryMatrixStat {
  tag: CategoryTag;
  totalCount: number;
  newCount: number; // NEW_UNTOUCHED
  readyCount: number; // READY_FRESH
  frequentCount: number; // HIGH_VELOCITY_WARNING
  cooldownCount: number; // RECENT_COOLDOWN
  directFlowCount: number;
  splitFlowCount: number;
  // Category Production Capacity (5 Footages = 1 Episode)
  usableCount: number; // newCount + readyCount
  producibleEpisodesCount: number; // Math.floor(usableCount / 5)
  remainingForNextEp: number; // 5 - (usableCount % 5)
  allNewEpisodesCount: number; // Math.floor(newCount / 5)
  canMakeAllNew5: boolean; // newCount >= 5
  canMakeMix2New3Fresh: boolean; // newCount >= 2 && usableCount >= 5
  usableFootages: ComputedFootage[];
  allFootages: ComputedFootage[];
  // 2-Tier Hierarchy Analytics
  subcategoriesCount: number;
  subcategoryStats: SubcategoryStat[];
  varietyEpisodeQuota: number; // Maximum variety EP where 5 different entities appear
  specialEpisodeSubcategories: { subcategory: CategoryTag; count: number }[]; // Subcategories with >= 5 usable clips ready for solo EP
}

export interface QuickSortUndoRecord {
  id: string;
  targetTagId: string;
  targetTagName: string;
  movedCount: number;
  previousTagsByFootageId: Record<string, string[]>;
  timestamp: number;
}

export interface TagReorgUndoRecord {
  id: string;
  summaryText: string;
  previousTags: CategoryTag[];
  previousFootages: Footage[];
  previousSources?: RawSource[];
  previousEpisodes?: Episode[];
  deletedTagIds?: string[];
  timestamp: number;
}

export type BatchTagMoveDestination =
  | {
      mode: 'MOVE_TO_TIER_SUBCATEGORY';
      targetTier: CategoryTier;
      targetSubCategory: string;
      entityType?: EntitySubtype;
    }
  | {
      mode: 'MOVE_TO_GROUP';
      targetGroupId: string;
    }
  | {
      mode: 'MOVE_TO_PARENT_TAG';
      targetParentTagId: string;
      entityType?: EntitySubtype;
    };

export interface BuilderSeriesLaunchOptions {
  seriesKey?: string;
  seriesName?: string;
  matchedTagIds?: string[];
  targetEpisodeNo?: number;
}

export interface BuilderPreselectRequest {
  tagId: string;
  recipeId: MixRecipeId;
  productionTarget?: EpisodeProductionTarget;
  targetSubcategoryId?: string | null;
  customFootageIds?: string[];
  customEpisodeTitle?: string;
  seriesKey?: string;
  seriesName?: string;
  matchedTagIds?: string[];
  targetEpisodeNo?: number;
  timestamp: number;
}

export interface FootageVaultFilterRequest {
  actionFilter: 'MISSING_DRIVE_ONLY';
  timestamp: number;
}

export interface BatchDeleteFootageResult {
  deletedCount: number;
  cloudSynced: boolean;
  cloudError?: string;
}

export interface CMSContextType {
  // Navigation & Global Modal States
  activeTab: ActiveNavTab;
  setActiveTab: (tab: ActiveNavTab) => void;
  selectedTagFilter: string[];
  setSelectedTagFilter: React.Dispatch<React.SetStateAction<string[]>>;
  isTagManagerOpen: boolean;
  setIsTagManagerOpen: (open: boolean) => void;
  isThreeTierManagerOpen: boolean;
  setIsThreeTierManagerOpen: (open: boolean) => void;
  threeTierStudioTab: 'STUDIO_3TIER' | 'COOLDOWN_RULES';
  setThreeTierStudioTab: (tab: 'STUDIO_3TIER' | 'COOLDOWN_RULES') => void;
  openThreeTierStudio: (tab?: 'STUDIO_3TIER' | 'COOLDOWN_RULES') => void;
  isStatusRuleModalOpen: boolean;
  setIsStatusRuleModalOpen: (open: boolean) => void;
  isClearClipsModalOpen: boolean;
  setIsClearClipsModalOpen: (open: boolean) => void;
  isSyncCenterModalOpen: boolean;
  setIsSyncCenterModalOpen: (open: boolean) => void;
  isWhatsNewModalOpen: boolean;
  setIsWhatsNewModalOpen: (open: boolean) => void;
  hasUnreadReleaseNotes: boolean;
  markReleaseNotesSeen: () => void;
  isDirectFootageModalOpen: boolean;
  setIsDirectFootageModalOpen: (open: boolean) => void;
  isGoogleDriveBatchModalOpen: boolean;
  setIsGoogleDriveBatchModalOpen: (open: boolean) => void;
  isBatchAssignCategoryModalOpen: boolean;
  setIsBatchAssignCategoryModalOpen: (open: boolean) => void;
  isSheetTagImportModalOpen: boolean;
  setIsSheetTagImportModalOpen: (open: boolean) => void;
  isYouTubeDateSyncModalOpen: boolean;
  setIsYouTubeDateSyncModalOpen: (open: boolean) => void;
  isSupabaseSyncModalOpen: boolean;
  setIsSupabaseSyncModalOpen: (open: boolean) => void;
  supabaseSyncPresetFilter: SupabaseSyncFilterPreset | null;
  clearSupabaseSyncPresetFilter: () => void;
  openSupabaseSyncWithFilter: (preset?: SupabaseSyncFilterPreset | null) => void;
  isSupabaseConfigModalOpen: boolean;
  setIsSupabaseConfigModalOpen: (open: boolean) => void;
  selectedFootageIdsForBatch: string[];
  setSelectedFootageIdsForBatch: React.Dispatch<React.SetStateAction<string[]>>;
  activeDragFootageIds: string[];
  setActiveDragFootageIds: React.Dispatch<React.SetStateAction<string[]>>;
  lastSelectedFootageId: string | null;
  setLastSelectedFootageId: React.Dispatch<React.SetStateAction<string | null>>;
  isSourceSplitterModalOpen: boolean;
  setIsSourceSplitterModalOpen: (open: boolean) => void;
  activeSourceForSplitting: RawSource | null;
  activeSourceIdForSplitting: string | null;
  openSourceSplitterFor: (source: RawSource | null) => void;
  traceabilityFootageId: string | null;
  setTraceabilityFootageId: (id: string | null) => void;
  previewFootageId: string | null;
  setPreviewFootageId: (id: string | null) => void;
  selectedEpisodeDetailId: string | null;
  setSelectedEpisodeDetailId: (id: string | null) => void;
  activeViewModal: AppViewModalKey | null;
  setActiveViewModal: (modal: AppViewModalKey | null) => void;
  applyAppRoute: (route: AppRouteSnapshot) => void;

  // Cross-View Category & Custom Clips Preselection for Episode Builder
  builderPreselectRequest: BuilderPreselectRequest | null;
  clearBuilderPreselectRequest: () => void;
  launchEpisodeBuilderForCategory: (
    tagId: string,
    recipeId?: MixRecipeId,
    productionTarget?: EpisodeProductionTarget,
    targetSubcategoryId?: string | null,
    seriesOptions?: BuilderSeriesLaunchOptions
  ) => void;
  launchEpisodeBuilderWithCustomClips: (
    footageIds: string[],
    tagId?: string,
    customEpisodeTitle?: string
  ) => void;

  // One-Shot Footage Vault Filter Intent (e.g., from Sidebar Missing-Drive Noti Badge)
  footageVaultFilterRequest: FootageVaultFilterRequest | null;
  openFootageVaultMissingDrive: () => void;
  clearFootageVaultFilterRequest: () => void;

  // Data Entities & Analytics
  categoryGroups: CategoryGroup[];
  categoryGroupMap: Record<string, CategoryGroup>;
  createCategoryGroup: (name: string, icon?: string, color?: string, description?: string) => CategoryGroup;
  updateCategoryGroup: (id: string, updates: Partial<Omit<CategoryGroup, 'id'>>) => void;
  deleteCategoryGroup: (id: string) => void;
  wipeAllCategories: () => void;
  restoreDefaultCategories: () => void;
  tags: CategoryTag[];
  tagMap: Record<string, CategoryTag>;
  mainCategories: CategoryTag[];
  subcategories: CategoryTag[];
  tierSubCategories: TierSubCategoriesConfig;
  getSubcategoriesByParent: (parentId: string) => CategoryTag[];
  sources: RawSource[];
  sourceMap: Record<string, RawSource>;
  computedFootage: ComputedFootage[];
  computedFootageMap: Record<string, ComputedFootage>;
  episodes: Episode[];
  settings: SystemSettings;
  categoryMatrix: CategoryMatrixStat[];
  untaggedFootages: ComputedFootage[];
  missingDriveFootages: ComputedFootage[];
  missingPunchlineCount: number;

  // Actions: Tags, Sub-categories & Settings
  createTag: (
    name: string,
    groupType?: TagGroupType,
    color?: string,
    description?: string,
    tier?: CategoryTier,
    parentId?: string | null,
    entityType?: EntitySubtype,
    groupId?: string,
    subCategory?: string
  ) => CategoryTag;
  createSubcategory: (
    parentId: string,
    name: string,
    entityType?: EntitySubtype,
    color?: string,
    description?: string
  ) => CategoryTag;
  addTierSubCategory: (tier: CategoryTier, subCategoryName: string) => void;
  renameTierSubCategory: (
    tier: CategoryTier,
    oldSubCategoryName: string,
    newSubCategoryName: string
  ) => Promise<void>;
  deleteTierSubCategory: (tier: CategoryTier, subCategoryName: string) => Promise<void>;
  batchAddTags: (
    newTags: CategoryTag[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<void>;
  batchMoveOrReparentTags: (
    tagIdsToMove: string[],
    destination: BatchTagMoveDestination,
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<{
    movedCount: number;
    updatedClipsCount: number;
    summaryText: string;
  }>;
  batchUpdateTagsMetadata: (
    tagIds: string[],
    updates: { color?: string; entityType?: EntitySubtype; tier?: CategoryTier; subCategory?: string },
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<{
    updatedCount: number;
    summaryText: string;
  }>;
  lastTagReorgUndoRecord: TagReorgUndoRecord | null;
  undoLastTagReorg: () => Promise<void>;
  dismissTagReorgUndoRecord: () => void;
  updateTag: (
    id: string,
    updates: Partial<Omit<CategoryTag, 'id'>>
  ) => { ok: boolean; error?: string };
  deleteTag: (id: string) => void;
  batchDeleteTags: (
    tagIds: string[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<{
    deletedCount: number;
    updatedFootagesCount: number;
  }>;
  reorganizeTagsToDataDictionary: (
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<{
    addedStandardTagsCount: number;
    updatedTagsCount: number;
    mergedAliasTagsCount: number;
    migratedFootagesCount: number;
    migratedSourcesCount: number;
    mergedExamples: string[];
  }>;
  deduplicateDuplicateTags: (
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<DuplicateTagMergeResult['stats']>;
  updateSettings: (updates: Partial<SystemSettings>) => void;

  // Actions: Flow A (1-to-1 Direct Footage)
  addDirectFootage: (payload: {
    title: string;
    originalUrl: string;
    tags: string[];
    driveFileUrl: string;
    thumbnailUrl?: string;
    punchlineNote?: string;
    mascotNotes: string;
    durationSec?: number;
  }) => Footage;

  // Actions: Flow B (1-to-N Source Splitter)
  createSourceWithSplitFootage: (
    sourcePayload: {
      title: string;
      originalUrl: string;
      platform: SourcePlatform;
      channelOrCreator: string;
      totalDuration?: string;
      tags: string[];
      driveFolderUrl?: string;
      notes: string;
    },
    clips: SplitClipDraft[]
  ) => { source: RawSource; createdFootage: Footage[] };

  appendSplitFootageToSource: (
    sourceId: string,
    clips: SplitClipDraft[],
    options?: VersionGuardSaveOptions
  ) => Footage[];
  updateSource: (
    id: string,
    updates: Partial<RawSource>,
    options?: VersionGuardSaveOptions
  ) => Promise<{ ok: boolean; isConflict?: boolean; version?: number; error?: string }>;

  batchCreateSourcesWithSplitFootage: (
    groups: Array<{
      sourcePayload: {
        title: string;
        originalUrl: string;
        platform: SourcePlatform;
        channelOrCreator: string;
        totalDuration?: string;
        tags: string[];
        driveFolderUrl?: string;
        notes: string;
      };
      clips: SplitClipDraft[];
    }>
  ) => { createdSources: RawSource[]; createdFootage: Footage[] };

  // Actions: Footage Update/Delete & Batch Operations
  updateFootage: (
    id: string,
    updates: Partial<Footage>,
    options?: VersionGuardSaveOptions
  ) => Promise<{ ok: boolean; isConflict?: boolean; version?: number; error?: string }>;
  deleteFootage: (id: string) => void;
  batchAddDirectFootage: (
    items: Array<{
      title: string;
      driveFileUrl?: string;
      originalUrl?: string;
      thumbnailUrl?: string;
      rankTitle?: string;
      punchlineNote?: string;
      mascotNotes?: string;
      tags?: string[];
      durationSec?: number;
    }>,
    idPrefix?: 'CLP' | 'FT',
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<Footage[]>;
  batchUpdateFootageTags: (
    footageIds: string[],
    newTags: string[],
    mode?: 'REPLACE' | 'APPEND',
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<void>;
  batchSyncFootageTagsByMap: (
    tagsByFootageId: Record<string, string[]>,
    mode?: 'REPLACE' | 'APPEND',
    onChunkProgress?: (progress: BatchChunkProgress) => void,
    mascotNotesByFootageId?: Record<string, string>
  ) => Promise<void>;
  batchSyncFootageCreatedAtByMap: (
    createdAtByFootageId: Record<string, string>,
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<number>;
  batchCleanExistingFootageTitles: (
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<number>;
  batchClearSystemPunchlines: (
    footageIds: string[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<number>;
  batchDeleteFootage: (
    footageIds: string[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<BatchDeleteFootageResult>;
  mergeDuplicateFootages: (
    plans: DuplicateMergePlan[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<MergeDuplicateFootagesResult>;
  lastQuickSortUndoRecord: QuickSortUndoRecord | null;
  quickAssignCategoryToFootage: (footageIds: string[], targetTagId: string) => void;
  undoLastQuickSort: () => void;
  dismissQuickSortUndoRecord: () => void;

  // Actions: Episodes & Master Archive
  saveEpisode: (
    episodePayload: Omit<Episode, 'id' | 'createdAt' | 'masterVideoInfo'> & {
      id?: string;
      masterVideoInfo?: Partial<MasterVideoInfo>;
    },
    options?: VersionGuardSaveOptions
  ) => Episode;
  batchUpsertEpisodes: (
    episodesToUpsert: Episode[],
    onChunkProgress?: (progress: BatchChunkProgress) => void
  ) => Promise<void>;
  updateEpisodeWorkflowStage: (
    episodeId: string,
    stage: EpisodeWorkflowStage,
    options?: VersionGuardSaveOptions
  ) => void;
  updateEpisodeMasterInfo: (
    episodeId: string,
    updates: Partial<MasterVideoInfo>,
    options?: VersionGuardSaveOptions
  ) => void;
  toggleEpisodePublished: (
    episodeId: string,
    nextPublished?: boolean,
    options?: VersionGuardSaveOptions & { actorName?: string }
  ) => void;
  deleteEpisode: (episodeId: string) => Promise<{ ok: boolean; error?: string }>;

  // Optimistic Concurrency Conflict Resolution Queue
  conflictQueue: CmsConflictQueueItem[];
  resolveConflictLoadCloud: (conflict: CmsConflictQueueItem) => Promise<void>;
  resolveConflictOverwriteWithMine: (
    conflict: CmsConflictQueueItem
  ) => Promise<{ ok: boolean; reconflicted?: boolean; error?: string }>;
  dismissConflict: (entityKind: GuardedEntityKind, entityId: string) => void;

  // Demo Reset / Production Clip Wipe
  resetDemoData: () => void;
  clearAllClips: () => Promise<void>;
  isClearingClips: boolean;

  // Cloud Database Sync, Drift Detection & Offline Outbox Queue
  isCloudConnected: boolean;
  isCloudSynced: boolean;
  isSeedingToCloud: boolean;
  seedToCloud: () => Promise<void>;
  serverCounts: ServerCollectionCounts | null;
  archiveSummaryStats: ArchiveSummaryStats | null;
  syncHealth: SyncHealthState;
  manualDeltaRefresh: () => Promise<ManualSyncReport>;
  manualFullPullFromCloud: () => Promise<ManualSyncReport>;
  broadcastForceSyncAll: () => Promise<ManualSyncReport>;
  flushOutboxNow: () => Promise<OutboxFlushResult>;
  refreshAuthAndFlushOutboxNow: () => Promise<OutboxFlushResult>;
  clearOutboxNow: () => Promise<void>;
}
