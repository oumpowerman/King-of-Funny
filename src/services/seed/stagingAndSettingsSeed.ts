import {
  CategoryGroup,
  CategoryTag,
  DEFAULT_TIER_SUBCATEGORIES,
  SystemSettings,
} from '../../types/tag.types';

export const INITIAL_SETTINGS: SystemSettings = {
  cooldownDays: 14,
  greenReadyDays: 21,
  maxUsagePer90Days: 3,
  yellowTotalUsageCount: 4,
  maxTotalUsageCount: 8,
  minAvgDaysBetweenUses: 25,
  channelName: 'เรียงเรื่องลั่น (Riang-Rueang-Lan)',
  defaultMascotName: 'เจ้าลั่น (มาสคอตไมค์ทอง)',
  driveRootFolderUrl: 'https://drive.google.com/drive/folders/riang-rueang-lan-vault',
  driveApiKey: '',
  tierSubCategories: DEFAULT_TIER_SUBCATEGORIES,
};

export const STAGING_GROUP_ID = 'GRP-STAGING';
export const STAGING_TAG_ID = 'TAG-STAGING';

export const STAGING_CATEGORY_GROUP: CategoryGroup = {
  id: STAGING_GROUP_ID,
  name: 'ไม่มีหมวดหมู่',
  icon: 'inbox',
  color: 'amber',
  description: 'คลิปที่ยังไม่ได้จัดหมวดหมู่',
  order: 0,
  createdAt: '2025-01-01',
};

export const STAGING_CATEGORY_TAG: CategoryTag = {
  id: STAGING_TAG_ID,
  name: 'ไม่มีหมวดหมู่',
  color: 'amber',
  groupType: 'STAGING',
  groupId: STAGING_GROUP_ID,
  description: 'คลิปที่ยังไม่ได้จัดหมวดหมู่',
  createdAt: '2025-01-01',
  tier: 1,
  parentId: null,
};

export function isStagingTagId(tagId: string | undefined | null): boolean {
  return tagId === STAGING_TAG_ID || tagId === 'cat_staging';
}

export function isStagingGroupId(groupId: string | undefined | null): boolean {
  return groupId === STAGING_GROUP_ID;
}

export function isFootageInStaging(tags: string[] | undefined | null): boolean {
  if (!tags || tags.length === 0) return true;
  const realTags = tags.filter((tid) => Boolean(tid) && !isStagingTagId(tid));
  return realTags.length === 0;
}

export function normalizeFootageTags(tags: string[] | undefined | null): string[] {
  if (!tags || tags.length === 0) return [STAGING_TAG_ID];
  const realTags = Array.from(
    new Set(tags.filter((tid) => Boolean(tid) && !isStagingTagId(tid)))
  );
  if (realTags.length > 0) {
    return realTags;
  }
  return [STAGING_TAG_ID];
}
