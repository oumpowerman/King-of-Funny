import { CategoryTier, EntitySubtype } from '../../../types/tag.types';

export interface TierThemeConfig {
  tier: CategoryTier;
  badgeText: string;
  title: string;
  subtitle: string;
  headerBg: string;
  headerBorder: string;
  badgeBg: string;
  badgeTextCls: string;
  accentText: string;
  accentBtnBg: string;
  accentBtnHover: string;
  subHeaderBg: string;
  subHeaderBorder: string;
  defaultColor: string;
  defaultEntity: EntitySubtype;
  examplesPlaceholder: string;
}

export const TIER_THEME_CONFIGS: Record<CategoryTier, TierThemeConfig> = {
  1: {
    tier: 1,
    badgeText: 'TIER 1',
    title: 'มิติปลายทาง / หมวดกว้าง',
    subtitle: 'บอกว่าคลิปนี้อยู่วงการไหน เช่น #คนมีชื่อเสียง #วิถีชาวบ้าน #สัตว์โลก #อาชีพ',
    headerBg: 'bg-sky-50/90',
    headerBorder: 'border-sky-200/80',
    badgeBg: 'bg-sky-600',
    badgeTextCls: 'text-white',
    accentText: 'text-sky-950',
    accentBtnBg: 'bg-sky-600',
    accentBtnHover: 'hover:bg-sky-700',
    subHeaderBg: 'bg-sky-50/60',
    subHeaderBorder: 'border-sky-100/90',
    defaultColor: 'blue',
    defaultEntity: 'TOPIC',
    examplesPlaceholder: 'เช่น คนมีชื่อเสียง, วิถีชาวบ้าน, สัตว์โลก, อาชีพ...',
  },
  2: {
    tier: 2,
    badgeText: 'TIER 2',
    title: 'บริบท / สไตล์คลิป',
    subtitle: 'เกิดเหตุการณ์อะไรขึ้น หรือคลิปเป็นทรงไหน เช่น #พูดผิด #ช็อตฟีล #ไลฟ์สด #สัมภาษณ์ข่าว',
    headerBg: 'bg-indigo-50/90',
    headerBorder: 'border-indigo-200/80',
    badgeBg: 'bg-indigo-600',
    badgeTextCls: 'text-white',
    accentText: 'text-indigo-950',
    accentBtnBg: 'bg-indigo-600',
    accentBtnHover: 'hover:bg-indigo-700',
    subHeaderBg: 'bg-indigo-50/60',
    subHeaderBorder: 'border-indigo-100/90',
    defaultColor: 'indigo',
    defaultEntity: 'ACTION',
    examplesPlaceholder: 'เช่น พูดผิด, ช็อตฟีล, ไลฟ์สด, สัมภาษณ์ข่าว, กล้องวงจรปิด...',
  },
  3: {
    tier: 3,
    badgeText: 'TIER 3',
    title: 'บุคคลเจาะจง / รายการ',
    subtitle: 'ระบุว่าใคร หรือรายการอะไร เช่น #พี่แจ๊ส #พี่เสก #เซียนหรั่ง #โหนกระแส',
    headerBg: 'bg-pink-50/85',
    headerBorder: 'border-pink-200/80',
    badgeBg: 'bg-pink-600',
    badgeTextCls: 'text-white',
    accentText: 'text-pink-950',
    accentBtnBg: 'bg-pink-600',
    accentBtnHover: 'hover:bg-pink-700',
    subHeaderBg: 'bg-pink-50/55',
    subHeaderBorder: 'border-pink-100/90',
    defaultColor: 'pink',
    defaultEntity: 'PERSON',
    examplesPlaceholder: 'เช่น พี่แจ๊ส, พี่เสก, เซียนหรั่ง, โหนกระแส...',
  },
};
