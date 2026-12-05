import { RawSource } from '../../types/source.types';
import { CategoryGroup, CategoryTag } from '../../types/tag.types';
import { buildStandardSeedTags } from '../../utils/tagDictionaryRules';
import { STAGING_CATEGORY_GROUP, STAGING_CATEGORY_TAG } from './stagingAndSettingsSeed';

export const INITIAL_CATEGORY_GROUPS: CategoryGroup[] = [
  STAGING_CATEGORY_GROUP,
  {
    id: 'GRP-PERSON',
    name: 'คนมีชื่อเสียง',
    icon: 'star',
    color: 'purple',
    description: 'ดารา นักแสดง YouTuber สตรีมเมอร์ และคนดังในกระแส',
    order: 1,
    createdAt: '2025-01-01',
  },
  {
    id: 'GRP-THEME',
    name: 'มุกไวรัล & วิถีชีวิต',
    icon: 'sparkles',
    color: 'blue',
    description: 'ช็อตฮาชีวิตประจำวัน สัตว์โลกแสนซน และกีฬาข้างสนาม',
    order: 2,
    createdAt: '2025-01-01',
  },
  {
    id: 'GRP-ACTION',
    name: 'ลีลา & จังหวะฮา',
    icon: 'zap',
    color: 'emerald',
    description: 'สัมภาษณ์ข้างทาง พากย์เสียงโบ๊ะบ๊ะ และจังหวะหลุดขำ',
    order: 3,
    createdAt: '2025-01-01',
  },
  {
    id: 'GRP-GENERAL',
    name: 'ทั่วไป / เบ็ดเตล็ด',
    icon: 'tag',
    color: 'slate',
    description: 'จังหวะนรก คอนเซ็ปต์สากล และป้ายแท็กผสม',
    order: 4,
    createdAt: '2025-01-01',
  },
];

export const INITIAL_TAGS: CategoryTag[] = [
  STAGING_CATEGORY_TAG,
  ...buildStandardSeedTags('2025-01-01'),
];

export const INITIAL_SOURCES: RawSource[] = [
  {
    id: 'SRC-0001',
    title: 'ไลฟ์สดพี่แจ๊ส & แก๊งเพื่อน ปาร์ตี้คัฟเวอร์เพลงงานวัด (ฉบับเต็ม 2 ชม.)',
    originalUrl: 'https://www.facebook.com/watch/live/?v=1092837465',
    platform: 'FACEBOOK',
    channelOrCreator: 'Jazz Chuanchuen Official Live',
    totalDuration: '02:14:30',
    tags: ['TAG-0003', 'TAG-0004', 'TAG-0007'],
    notes: 'ไลฟ์ระดับตำนาน หั่นเก็บไว้ทำได้ทั้งหมวดพี่แจ๊ส หมวดดาราฮาๆ และจังหวะนรก',
    createdAt: '2025-01-12',
    splitFootageIds: ['FT-0002', 'FT-0003', 'FT-0004', 'FT-0013', 'FT-0014', 'FT-0019'],
  },
  {
    id: 'SRC-0002',
    title: 'รวมสัมภาษณ์ชาวบ้านงานแข่งเรือยาวและตลาดนัด (คลิปยาว 45 นาที)',
    originalUrl: 'https://www.youtube.com/watch?v=thai_local_interview_long',
    platform: 'YOUTUBE',
    channelOrCreator: 'ไมค์ทองข้างสนาม Channel',
    totalDuration: '45:12',
    tags: ['TAG-0001', 'TAG-0005', 'TAG-0008'],
    notes: 'คุณลุงคุณป้าตอบคำถามนักข่าวแบบหักมุมทุกช็อต โฆษกพากย์เสริมฮามาก',
    createdAt: '2025-03-18',
    splitFootageIds: ['FT-0006', 'FT-0007', 'FT-0015'],
  },
  {
    id: 'SRC-0003',
    title: 'ไลฟ์สดฟุตบอลเดินสาย อบต.คัพ รอบชิงชนะเลิศ (ฝนตกสนามโคลน)',
    originalUrl: 'https://www.facebook.com/watch/live/?v=local_football_mud_cup',
    platform: 'FACEBOOK',
    channelOrCreator: 'ขอบสนามบอลวัด',
    totalDuration: '01:35:00',
    tags: ['TAG-0001', 'TAG-0006', 'TAG-0007', 'TAG-0008'],
    notes: 'สนามลื่นมาก มีทั้งช็อตยิงจุดโทษลื่นล้ม กรรมการวิ่งชนนักเตะ และคนพากย์ขำค้าง',
    createdAt: '2025-05-10',
    splitFootageIds: ['FT-0009', 'FT-0010', 'FT-0016'],
  },
  {
    id: 'SRC-0004',
    title: 'ไลฟ์พาทัวร์ให้อาหารสัตว์สวนสัตว์เปิด & บ่อปลาสวายวัดดัง (1 ชม.)',
    originalUrl: 'https://www.tiktok.com/@zoo_funny_live/video/7392819201',
    platform: 'TIKTOK',
    channelOrCreator: 'พาเที่ยววัดให้อาหารปลา',
    totalDuration: '58:40',
    tags: ['TAG-0002', 'TAG-0007'],
    notes: 'ช็อตปลาสวายกระโดดงับขนมปังและนกกระจอกเทศแย่งถังอาหาร',
    createdAt: '2026-09-01',
    splitFootageIds: ['FT-0011', 'FT-0012', 'FT-0020'],
  },
];
