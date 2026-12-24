import {
  STAGING_TAG_ID,
  isFootageInStaging,
  isStagingGroupId,
  isStagingTagId,
} from '../../../services/seedData';
import { CooldownStatus, ComputedFootage, IngestionFlow } from '../../../types/footage.types';
import type { DriveLinkAuditIssue } from '../../../types/driveLinkAudit.types';
import { CategoryGroup, CategoryTag } from '../../../types/tag.types';
import { DuplicateScanSummary } from '../../../utils/duplicateClusterScanner';
import { NUMERIC_ID_COLLATOR } from '../../../utils/episodeValidator';
import { hasRealDriveLink } from '../../../utils/fileNameGenerator';
import {
  getFootageSmartSearchIndex,
  matchesSmartSearchTokens,
} from '../../../utils/smartSearchEngine';
import {
  DateHierarchyFilterState,
  matchesDateHierarchyFilter,
} from '../../../utils/thaiDateHierarchy';
import {
  FootageActionFilter,
  FootageLibrarySortBy,
} from '../../ui/SearchFilterBar';
import { getFootageRealTagCount } from './vaultTagCountFilter';
import { getEntityIcon } from '../../ui/TagPill';
import {
  ActiveScopeDescription,
  CategoryGroupOverviewItem,
  MainCategoryOverviewItem,
  VaultMetricsSummary,
} from './vault.types';

export interface CreatorFilterOption {
  name: string;
  count: number;
}

export function buildCreatorFilterOptions(
  computedFootage: readonly ComputedFootage[]
): CreatorFilterOption[] {
  const counts = new Map<string, number>();
  for (let i = 0; i < computedFootage.length; i += 1) {
    const rawName = computedFootage[i].createdByName?.trim();
    if (!rawName) continue;
    counts.set(rawName, (counts.get(rawName) || 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'th'));
}

export function buildNonStagingFootagesByTagId(
  computedFootage: readonly ComputedFootage[]
): Map<string, ComputedFootage[]> {
  const map = new Map<string, ComputedFootage[]>();
  for (let i = 0; i < computedFootage.length; i++) {
    const ft = computedFootage[i];
    if (isFootageInStaging(ft.tags)) continue;
    for (let j = 0; j < ft.tags.length; j++) {
      const tid = ft.tags[j];
      let bucket = map.get(tid);
      if (!bucket) {
        bucket = [];
        map.set(tid, bucket);
      }
      bucket.push(ft);
    }
  }
  return map;
}

export function buildMainCategoriesOverview(params: {
  tags: readonly CategoryTag[];
  untaggedFootages: ComputedFootage[];
  nonStagingFootagesByTagId: Map<string, ComputedFootage[]>;
}): MainCategoryOverviewItem[] {
  const { tags, untaggedFootages, nonStagingFootagesByTagId } = params;
  const mainTags = tags.filter(
    (t) => !isStagingTagId(t.id) || t.id === STAGING_TAG_ID
  );
  const childrenByParentId = new Map<string, CategoryTag[]>();
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    if (t.parentId) {
      let list = childrenByParentId.get(t.parentId);
      if (!list) {
        list = [];
        childrenByParentId.set(t.parentId, list);
      }
      list.push(t);
    }
  }

  return mainTags
    .map((mainTag) => {
      const isStaging = isStagingTagId(mainTag.id);
      const subTags = childrenByParentId.get(mainTag.id) || [];
      const familyIds = new Set([mainTag.id, ...subTags.map((s) => s.id)]);

      let footagesInFamily: ComputedFootage[];
      if (isStaging) {
        footagesInFamily = untaggedFootages;
      } else if (subTags.length === 0) {
        footagesInFamily = nonStagingFootagesByTagId.get(mainTag.id) || [];
      } else {
        const seen = new Set<string>();
        footagesInFamily = [];
        familyIds.forEach((fid) => {
          const list = nonStagingFootagesByTagId.get(fid);
          if (!list) return;
          for (let i = 0; i < list.length; i++) {
            const ft = list[i];
            if (!seen.has(ft.id)) {
              seen.add(ft.id);
              footagesInFamily.push(ft);
            }
          }
        });
      }

      let usableCount = 0;
      let newCount = 0;
      for (let i = 0; i < footagesInFamily.length; i++) {
        const st = footagesInFamily[i].cooldownStatus;
        if (st === 'NEW_UNTOUCHED') {
          newCount++;
          usableCount++;
        } else if (st === 'READY_FRESH') {
          usableCount++;
        }
      }

      return {
        mainTag,
        subTags,
        familyIds,
        totalCount: footagesInFamily.length,
        usableCount,
        newCount,
        producibleEpisodes: isStaging ? 0 : Math.floor(usableCount / 5),
      };
    })
    .sort((a, b) => {
      if (isStagingTagId(a.mainTag.id)) return -1;
      if (isStagingTagId(b.mainTag.id)) return 1;
      return b.usableCount - a.usableCount;
    });
}

export function buildCategoryGroupsOverview(params: {
  categoryGroups: readonly CategoryGroup[];
  mainCategoriesOverview: readonly MainCategoryOverviewItem[];
  untaggedFootages: ComputedFootage[];
  nonStagingFootagesByTagId: Map<string, ComputedFootage[]>;
  tagMap: Record<string, CategoryTag>;
}): CategoryGroupOverviewItem[] {
  const {
    categoryGroups,
    mainCategoriesOverview,
    untaggedFootages,
    nonStagingFootagesByTagId,
    tagMap,
  } = params;

  const doesMainTagBelongToGroup = (
    mainTagId: string,
    groupId: string
  ): boolean => {
    const mainTag = tagMap[mainTagId];
    if (!mainTag) return false;
    if (mainTag.groupId === groupId) return true;
    const groupShort = groupId.replace('GRP-', '');
    return mainTag.groupType === groupShort || mainTag.groupType === groupId;
  };

  return categoryGroups.map((group) => {
    const isStagingGrp = isStagingGroupId(group.id);
    const mainCatsInGroup = mainCategoriesOverview.filter((item) =>
      doesMainTagBelongToGroup(item.mainTag.id, group.id)
    );

    const groupFamilyTagIds = new Set<string>();
    mainCatsInGroup.forEach((mc) => {
      mc.familyIds.forEach((id) => groupFamilyTagIds.add(id));
    });

    let footagesInGroup: ComputedFootage[];
    if (isStagingGrp) {
      footagesInGroup = untaggedFootages;
    } else {
      const seen = new Set<string>();
      footagesInGroup = [];
      groupFamilyTagIds.forEach((tid) => {
        const list = nonStagingFootagesByTagId.get(tid);
        if (!list) return;
        for (let i = 0; i < list.length; i++) {
          const ft = list[i];
          if (!seen.has(ft.id)) {
            seen.add(ft.id);
            footagesInGroup.push(ft);
          }
        }
      });
    }

    let usableCount = 0;
    let newCount = 0;
    for (let i = 0; i < footagesInGroup.length; i++) {
      const st = footagesInGroup[i].cooldownStatus;
      if (st === 'NEW_UNTOUCHED') {
        newCount++;
        usableCount++;
      } else if (st === 'READY_FRESH') {
        usableCount++;
      }
    }

    return {
      group,
      mainCategories: mainCatsInGroup,
      groupFamilyTagIds,
      mainCatCount: mainCatsInGroup.length,
      totalCount: footagesInGroup.length,
      usableCount,
      newCount,
    };
  });
}

export function buildVaultActiveScopeDescription(params: {
  selectedTagFilter: readonly string[];
  selectedGroupId: string | null;
  tagMap: Record<string, CategoryTag>;
  tagMatchMode: 'AND' | 'OR';
}): ActiveScopeDescription {
  const { selectedTagFilter, selectedGroupId, tagMap, tagMatchMode } = params;
  const realSelected = selectedTagFilter
    .filter((tid) => !isStagingTagId(tid))
    .map((tid) => tagMap[tid])
    .filter(Boolean);

  if (realSelected.length > 1) {
    const joiner = tagMatchMode === 'AND' ? ' + ' : ' หรือ ';
    const names = realSelected.map((t) => `#${t.name}`).join(joiner);
    return {
      key: `COMBO_${tagMatchMode}_${realSelected.map((t) => t.id).join('_')}`,
      level: tagMatchMode === 'AND' ? 'ผสมแท็ก (AND)' : 'ผสมแท็ก (OR)',
      label: names,
      trail: `กรองผสม ${realSelected.length} แท็ก (${
        tagMatchMode === 'AND' ? 'ต้องมีครบทุกแท็ก' : 'มีอย่างน้อย 1 แท็ก'
      }): ${names}`,
    };
  }

  if (realSelected.length === 1) {
    const single = realSelected[0];
    return {
      key: `TAG_${single.id}`,
      level: `Tier ${single.tier || 1}`,
      label: `${getEntityIcon(single)} #${single.name}`,
      trail: `Tier ${single.tier || 1} (${single.subCategory || 'ทั่วไป'}) ➔ #${single.name}`,
    };
  }

  if (
    selectedTagFilter.some((tid) => isStagingTagId(tid)) ||
    isStagingGroupId(selectedGroupId)
  ) {
    return {
      key: 'STAGING_VAULT',
      level: 'พื้นที่พัก',
      label: 'คลิปยังไม่ติดแท็ก',
      trail: 'พื้นที่พักรอจัดหมวดหมู่ (Staging Area)',
    };
  }

  return {
    key: 'ALL_VAULT',
    level: 'ทั้งคลัง',
    label: 'ทั้งหมด',
    trail: 'ทุกหมวดหมู่',
  };
}

export function filterPrePunchlineVaultFootage(params: {
  categoryScopedFootage: readonly ComputedFootage[];
  dateHierarchyFilter: DateHierarchyFilterState;
  statusFilter: CooldownStatus | 'ALL';
  flowFilter: IngestionFlow | 'ALL';
  actionFilter: FootageActionFilter;
  creatorFilter?: string;
  queryTokens: readonly string[];
  tagMap: Record<string, CategoryTag>;
  ready5CategoryIds: Set<string>;
  allNew5CategoryIds: Set<string>;
  smartMixCategoryIds: Set<string>;
  duplicateScan: DuplicateScanSummary;
  brokenDriveIssueById?: Record<string, DriveLinkAuditIssue>;
}): ComputedFootage[] {
  const {
    categoryScopedFootage,
    dateHierarchyFilter,
    statusFilter,
    flowFilter,
    actionFilter,
    creatorFilter = 'ALL',
    queryTokens,
    tagMap,
    ready5CategoryIds,
    allNew5CategoryIds,
    smartMixCategoryIds,
    duplicateScan,
    brokenDriveIssueById,
  } = params;
  const hasQuery = queryTokens.length > 0;

  return categoryScopedFootage.filter((ft) => {
    if (!matchesDateHierarchyFilter(ft, dateHierarchyFilter)) {
      return false;
    }

    if (creatorFilter !== 'ALL') {
      if ((ft.createdByName || '').trim() !== creatorFilter) {
        return false;
      }
    }

    if (statusFilter !== 'ALL') {
      if (statusFilter === 'RECENT_COOLDOWN') {
        if (
          ft.cooldownStatus !== 'RECENT_COOLDOWN' &&
          ft.cooldownStatus !== 'HIGH_VELOCITY_WARNING'
        ) {
          return false;
        }
      } else if (ft.cooldownStatus !== statusFilter) {
        return false;
      }
    }

    if (flowFilter !== 'ALL' && ft.ingestionFlow !== flowFilter) {
      return false;
    }

    if (actionFilter === 'UNTAGGED_ONLY') {
      if (!isFootageInStaging(ft.tags)) return false;
    } else if (actionFilter === 'MISSING_DRIVE_ONLY') {
      if (hasRealDriveLink(ft.driveFileUrl)) return false;
    } else if (actionFilter === 'BROKEN_DRIVE_ONLY') {
      if (!brokenDriveIssueById?.[ft.id]) return false;
    } else if (actionFilter === 'DUPLICATES_ONLY') {
      if (duplicateScan.itemClusterIndexById[ft.id] === undefined) return false;
    } else if (actionFilter === 'CATEGORY_READY_5') {
      if (isFootageInStaging(ft.tags)) return false;
      const isUsable =
        ft.cooldownStatus === 'NEW_UNTOUCHED' ||
        ft.cooldownStatus === 'READY_FRESH';
      const belongsToReadyCat = ft.tags.some((tid) => ready5CategoryIds.has(tid));
      if (!isUsable || !belongsToReadyCat) return false;
    } else if (actionFilter === 'RECIPE_ALL_NEW') {
      if (isFootageInStaging(ft.tags)) return false;
      const isNew = ft.cooldownStatus === 'NEW_UNTOUCHED';
      const belongsToAllNewCat = ft.tags.some((tid) =>
        allNew5CategoryIds.has(tid)
      );
      if (!isNew || !belongsToAllNewCat) return false;
    } else if (actionFilter === 'HIGH_VELOCITY_WARNING') {
      if (ft.cooldownStatus !== 'HIGH_VELOCITY_WARNING') return false;
    } else if (actionFilter === 'RECIPE_SMART_MIX') {
      if (isFootageInStaging(ft.tags)) return false;
      const isUsable =
        ft.cooldownStatus === 'NEW_UNTOUCHED' ||
        ft.cooldownStatus === 'READY_FRESH';
      const belongsToMixCat = ft.tags.some((tid) =>
        smartMixCategoryIds.has(tid)
      );
      if (!isUsable || !belongsToMixCat) return false;
    }

    if (hasQuery) {
      const compactIndex = getFootageSmartSearchIndex(ft, tagMap);
      if (!matchesSmartSearchTokens(compactIndex, [...queryTokens])) return false;
    }
    return true;
  });
}

export function sortVaultFootageItems(params: {
  items: readonly ComputedFootage[];
  sortBy: FootageLibrarySortBy;
  actionFilter: FootageActionFilter;
  duplicateScan: DuplicateScanSummary;
  tagMap: Record<string, CategoryTag>;
}): ComputedFootage[] {
  const { items, sortBy, actionFilter, duplicateScan, tagMap } = params;

  // Precompute real tag counts once in O(N) when sorting by tag count
  let tagCountById: Map<string, number> | null = null;
  if (sortBy === 'TAG_COUNT_ASC' || sortBy === 'TAG_COUNT_DESC') {
    tagCountById = new Map<string, number>();
    for (let i = 0; i < items.length; i++) {
      const ft = items[i];
      tagCountById.set(ft.id, getFootageRealTagCount(ft, tagMap));
    }
  }

  return [...items].sort((a, b) => {
    if (actionFilter === 'DUPLICATES_ONLY') {
      const idxA =
        duplicateScan.itemClusterIndexById[a.id] ?? Number.MAX_SAFE_INTEGER;
      const idxB =
        duplicateScan.itemClusterIndexById[b.id] ?? Number.MAX_SAFE_INTEGER;
      if (idxA !== idxB) return idxA - idxB;
    }
    if (sortBy === 'TAG_COUNT_ASC' && tagCountById) {
      const countA = tagCountById.get(a.id) ?? 0;
      const countB = tagCountById.get(b.id) ?? 0;
      if (countA !== countB) return countA - countB;
      if (b.createdAt !== a.createdAt) {
        return b.createdAt > a.createdAt ? 1 : -1;
      }
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    }
    if (sortBy === 'TAG_COUNT_DESC' && tagCountById) {
      const countA = tagCountById.get(a.id) ?? 0;
      const countB = tagCountById.get(b.id) ?? 0;
      if (countB !== countA) return countB - countA;
      if (b.createdAt !== a.createdAt) {
        return b.createdAt > a.createdAt ? 1 : -1;
      }
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    }
    if (sortBy === 'REST_DAYS_DESC') {
      const daysA = a.daysSinceLastUsed === null ? 9999 : a.daysSinceLastUsed;
      const daysB = b.daysSinceLastUsed === null ? 9999 : b.daysSinceLastUsed;
      if (daysB !== daysA) return daysB - daysA;
      return a.usageLast90Days - b.usageLast90Days;
    }
    if (sortBy === 'REST_DAYS_ASC') {
      const daysA = a.daysSinceLastUsed === null ? -1 : a.daysSinceLastUsed;
      const daysB = b.daysSinceLastUsed === null ? -1 : b.daysSinceLastUsed;
      if (daysA !== daysB) return daysA - daysB;
      return b.usageLast90Days - a.usageLast90Days;
    }
    if (sortBy === 'USAGE_90D_ASC') {
      if (a.usageLast90Days !== b.usageLast90Days) {
        return a.usageLast90Days - b.usageLast90Days;
      }
      return a.totalUsageCount - b.totalUsageCount;
    }
    if (sortBy === 'USAGE_90D_DESC') {
      if (b.usageLast90Days !== a.usageLast90Days) {
        return b.usageLast90Days - a.usageLast90Days;
      }
      return b.totalUsageCount - a.totalUsageCount;
    }
    if (sortBy === 'NEWEST_CREATED') {
      if (b.createdAt !== a.createdAt) {
        return b.createdAt > a.createdAt ? 1 : -1;
      }
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    }
    if (sortBy === 'OLDEST_CREATED') {
      if (a.createdAt !== b.createdAt) {
        return a.createdAt > b.createdAt ? 1 : -1;
      }
      return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
    }
    if (sortBy === 'TITLE_ASC') {
      const comp = (a.title || '').localeCompare(b.title || '', 'th');
      if (comp !== 0) return comp;
      return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
    }
    if (sortBy === 'TITLE_DESC') {
      const comp = (b.title || '').localeCompare(a.title || '', 'th');
      if (comp !== 0) return comp;
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    }
    if (sortBy === 'ID_DESC') {
      return NUMERIC_ID_COLLATOR.compare(b.id, a.id);
    }
    return NUMERIC_ID_COLLATOR.compare(a.id, b.id);
  });
}

export function computeLocalVaultMetrics(params: {
  categoryScopedFootage: readonly ComputedFootage[];
  selectedTagFilterCount: number;
  selectedGroupId: string | null;
  computedFootageCount: number;
  serverTotalFootage?: number;
  archiveSummary?: {
    totalFootage: number;
    newFootageCount: number;
    readyFootageCount: number;
    coolingFootageCount: number;
  } | null;
}): VaultMetricsSummary {
  const {
    categoryScopedFootage,
    selectedTagFilterCount,
    selectedGroupId,
    computedFootageCount,
    serverTotalFootage,
    archiveSummary,
  } = params;

  let newUntouched = 0;
  let readyFresh = 0;
  let inCooldown = 0;
  for (let i = 0; i < categoryScopedFootage.length; i++) {
    const st = categoryScopedFootage[i].cooldownStatus;
    if (st === 'NEW_UNTOUCHED') newUntouched++;
    else if (st === 'READY_FRESH') readyFresh++;
    else inCooldown++;
  }

  const isUnscopedAll = selectedTagFilterCount === 0 && !selectedGroupId;
  const isHydratingFootage =
    isUnscopedAll &&
    typeof serverTotalFootage === 'number' &&
    serverTotalFootage > computedFootageCount;

  if (isHydratingFootage) {
    const total = serverTotalFootage;
    if (archiveSummary && archiveSummary.totalFootage >= serverTotalFootage) {
      return {
        total,
        usable:
          archiveSummary.newFootageCount + archiveSummary.readyFootageCount,
        newUntouched: archiveSummary.newFootageCount,
        readyFresh: archiveSummary.readyFootageCount,
        inCooldown: archiveSummary.coolingFootageCount,
      };
    }
    return {
      total,
      usable: newUntouched + readyFresh,
      newUntouched,
      readyFresh,
      inCooldown,
    };
  }

  return {
    total: categoryScopedFootage.length,
    usable: newUntouched + readyFresh,
    newUntouched,
    readyFresh,
    inCooldown,
  };
}
