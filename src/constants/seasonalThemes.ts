import {
  CustomSeasonalThemeConfig,
  SeasonalParticleIntensity,
  SeasonalSlotConfig,
  SeasonalThemeDefinition,
  SeasonalThemeId,
} from '../types/seasonalTheme.types';

export const DEFAULT_SEASONAL_THEME: SeasonalThemeId = 'NONE';

export const SEASONAL_MUTE_STORAGE_KEY = 'rrl_seasonal_gimmick_muted_v1';

export const DEFAULT_CUSTOM_SEASONAL_THEME: CustomSeasonalThemeConfig = {
  label: 'ธีมพิเศษของช่อง',
  dashboardGreeting: 'เทศกาลพิเศษประจำช่อง',
  dashboardSubtext: 'ตกแต่งกิมมิกและโทนสีเฉพาะตัวของสตูดิโอเรา',
  celebrationTitle: 'บันทึก EP พิเศษสำเร็จ!',
  primaryHex: '#6366F1',
  secondaryHex: '#0EA5E9',
  accentHex: '#F59E0B',
  stickerUrl: '',
  bannerUrl: '',
  particleKind: 'STAR_CONFETTI',
};

export const DEFAULT_SEASONAL_SLOT_CONFIG: SeasonalSlotConfig = {
  manualTheme: DEFAULT_SEASONAL_THEME,
  autoScheduleEnabled: false,
  schedules: [],
  particleIntensity: 'MEDIUM',
  customTheme: DEFAULT_CUSTOM_SEASONAL_THEME,
};

export const SEASONAL_INTENSITY_OPTIONS: {
  id: SeasonalParticleIntensity;
  label: string;
  multiplier: number;
}[] = [
  { id: 'OFF', label: 'ปิดโปรยปราย', multiplier: 0 },
  { id: 'LOW', label: 'เบาๆ', multiplier: 0.5 },
  { id: 'MEDIUM', label: 'พอดี', multiplier: 1 },
  { id: 'HIGH', label: 'จัดเต็ม', multiplier: 1.55 },
];

export const PARTICLE_KIND_LABELS: {
  id: CustomSeasonalThemeConfig['particleKind'];
  label: string;
}[] = [
  { id: 'STAR_CONFETTI', label: 'ประกายดาว' },
  { id: 'GOLD_BLOSSOM', label: 'กลีบดอกไม้' },
  { id: 'ROSE_PETAL', label: 'กลีบกุหลาบ' },
  { id: 'WATER_DROP', label: 'หยดน้ำ' },
  { id: 'SNOWFLAKE', label: 'เกล็ดหิมะ' },
  { id: 'LANTERN_GLOW', label: 'แสงลอยขึ้น' },
  { id: 'AUTUMN_SPARK', label: 'ประกายเพชร' },
];

export const SEASONAL_THEME_OPTIONS: SeasonalThemeDefinition[] = [
  {
    id: 'NONE',
    dataAttrValue: 'none',
    label: 'ปิดโหมดเทศกาล',
    shortLabel: 'ปิด',
    dashboardGreeting: '',
    dashboardSubtext: '',
    celebrationTitle: '',
    description: 'แสดงผลตามธีมปกติของสตูดิโอโดยไม่มีกิมมิกตกแต่ง',
    iosGlassPalette: {
      primaryHex: '#6366F1',
      secondaryHex: '#38BDF8',
      accentHex: '#A855F7',
      surfaceTint: 'rgba(99, 102, 241, 0.08)',
    },
    studioWoodPalette: {
      primaryHex: '#3F6F4B',
      secondaryHex: '#8C5A32',
      accentHex: '#C8A984',
      surfaceTint: 'rgba(140, 90, 50, 0.08)',
    },
    particles: null,
  },
  {
    id: 'NEW_YEAR',
    dataAttrValue: 'new-year',
    label: 'วันปีใหม่',
    shortLabel: 'ปีใหม่',
    dashboardGreeting: 'สวัสดีปีใหม่ทีมงานสตูดิโอ',
    dashboardSubtext: 'บรรยากาศเฉลิมฉลองแชมเปญโกลด์และประกายดาวต้อนรับโปรเจกต์ใหม่',
    celebrationTitle: 'ฉลอง EP ใหม่รับปีใหม่!',
    description: 'ประกายดาวทองมุมโลโก้ โปรยแชมเปญโกลด์-มิดไนท์หรูหรา',
    iosGlassPalette: {
      primaryHex: '#C2881E',
      secondaryHex: '#3730A3',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(217, 119, 6, 0.08)',
    },
    studioWoodPalette: {
      primaryHex: '#B47B2B',
      secondaryHex: '#7C4F28',
      accentHex: '#D97706',
      surfaceTint: 'rgba(180, 123, 43, 0.10)',
    },
    particles: {
      kind: 'STAR_CONFETTI',
      colors: ['#F59E0B', '#FBBF24', '#6366F1', '#FDE68A'],
      desktopCount: 22,
      mobileCount: 12,
      driftSpeed: 0.35,
      fallSpeed: 0.85,
      minSize: 5,
      maxSize: 9,
      maxAlpha: 0.42,
    },
  },
  {
    id: 'CHINESE_NEW_YEAR',
    dataAttrValue: 'chinese-new-year',
    label: 'ตรุษจีน',
    shortLabel: 'ตรุษจีน',
    dashboardGreeting: 'ซินเจียยู่อี่ ซินนี้ฮวดไช้',
    dashboardSubtext: 'โคมแดงมงคลและกลีบเหมยทองเสริมเฮงตลอดสายพานการผลิต',
    celebrationTitle: 'เฮงๆ ปังๆ บันทึก EP สำเร็จ!',
    description: 'โคมแดงจีนมุมโลโก้ กลีบดอกเหมยสีทองและแดงชาดมงคล',
    iosGlassPalette: {
      primaryHex: '#DC2626',
      secondaryHex: '#D97706',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(220, 38, 38, 0.065)',
    },
    studioWoodPalette: {
      primaryHex: '#B91C1C',
      secondaryHex: '#B47B2B',
      accentHex: '#D97706',
      surfaceTint: 'rgba(185, 28, 28, 0.08)',
    },
    particles: {
      kind: 'GOLD_BLOSSOM',
      colors: ['#DC2626', '#F59E0B', '#FB7185', '#FDE047'],
      desktopCount: 22,
      mobileCount: 12,
      driftSpeed: 0.45,
      fallSpeed: 0.78,
      minSize: 5,
      maxSize: 9,
      maxAlpha: 0.38,
    },
  },
  {
    id: 'VALENTINES',
    dataAttrValue: 'valentines',
    label: 'วาเลนไทน์',
    shortLabel: 'วาเลนไทน์',
    dashboardGreeting: 'Happy Valentine Studio',
    dashboardSubtext: 'โทนโรสควอตซ์นุ่มนวลและกลีบกุหลาบเติมความละมุนให้ทุกคลิป',
    celebrationTitle: 'บันทึก EP หวานละมุนสำเร็จ!',
    description: 'หัวใจโรสโกลด์มุมโลโก้ กลีบกุหลาบและโทนชมพูโรสควอตซ์',
    iosGlassPalette: {
      primaryHex: '#E11D48',
      secondaryHex: '#EC4899',
      accentHex: '#FB7185',
      surfaceTint: 'rgba(236, 72, 153, 0.07)',
    },
    studioWoodPalette: {
      primaryHex: '#BE185D',
      secondaryHex: '#9F1239',
      accentHex: '#DB2777',
      surfaceTint: 'rgba(190, 24, 93, 0.075)',
    },
    particles: {
      kind: 'ROSE_PETAL',
      colors: ['#F43F5E', '#EC4899', '#FDA4AF', '#FB7185'],
      desktopCount: 20,
      mobileCount: 11,
      driftSpeed: 0.55,
      fallSpeed: 0.72,
      minSize: 5,
      maxSize: 9,
      maxAlpha: 0.38,
    },
  },
  {
    id: 'SONGKRAN',
    dataAttrValue: 'songkran',
    label: 'สงกรานต์',
    shortLabel: 'สงกรานต์',
    dashboardGreeting: 'สุขสันต์วันสงกรานต์ สาดความฮาเย็นฉ่ำ',
    dashboardSubtext: 'สายน้ำฟ้าใสคู่กลีบดอกราชพฤกษ์สีทอง สดชื่นตลอดวัน',
    celebrationTitle: 'เย็นฉ่ำรับ EP ใหม่!',
    description: 'หยดน้ำและดอกคูณมุมโลโก้ โปรยสายน้ำสดใสโทนฟ้า-ทอง',
    iosGlassPalette: {
      primaryHex: '#0284C7',
      secondaryHex: '#0D9488',
      accentHex: '#EAB308',
      surfaceTint: 'rgba(2, 132, 199, 0.075)',
    },
    studioWoodPalette: {
      primaryHex: '#0F766E',
      secondaryHex: '#0369A1',
      accentHex: '#CA8A04',
      surfaceTint: 'rgba(15, 118, 110, 0.08)',
    },
    particles: {
      kind: 'WATER_DROP',
      colors: ['#38BDF8', '#0EA5E9', '#2DD4BF', '#FACC15'],
      desktopCount: 22,
      mobileCount: 12,
      driftSpeed: 0.28,
      fallSpeed: 1.05,
      minSize: 4,
      maxSize: 8,
      maxAlpha: 0.38,
    },
  },
  {
    id: 'HALLOWEEN',
    dataAttrValue: 'halloween',
    label: 'ฮาโลวีน',
    shortLabel: 'ฮาโลวีน',
    dashboardGreeting: 'Happy Halloween Production Night',
    dashboardSubtext: 'ฟักทองอำพันและประกายค่ำคืนลึกลับแบบสบายตา ไม่บดบังข้อความ',
    celebrationTitle: 'ปล่อยของ EP หลอนปนฮาสำเร็จ!',
    description: 'ฟักทองจิ๋ว & จันทร์เสี้ยวมุมโลโก้ โทนส้มอำพัน-ม่วงพลัม',
    iosGlassPalette: {
      primaryHex: '#EA580C',
      secondaryHex: '#7E22CE',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(234, 88, 12, 0.075)',
    },
    studioWoodPalette: {
      primaryHex: '#C2410C',
      secondaryHex: '#6B21A8',
      accentHex: '#D97706',
      surfaceTint: 'rgba(194, 65, 12, 0.085)',
    },
    particles: {
      kind: 'AUTUMN_SPARK',
      colors: ['#EA580C', '#F59E0B', '#9333EA', '#FB923C'],
      desktopCount: 18,
      mobileCount: 10,
      driftSpeed: 0.42,
      fallSpeed: 0.72,
      minSize: 5,
      maxSize: 9,
      maxAlpha: 0.38,
    },
  },
  {
    id: 'LOY_KRATHONG',
    dataAttrValue: 'loy-krathong',
    label: 'ลอยกระทง',
    shortLabel: 'ลอยกระทง',
    dashboardGreeting: 'สุขสันต์วันลอยกระทง',
    dashboardSubtext: 'แสงเทียนกระทงดอกบัวและหิ่งห้อยทองลอยอุ่นกลางสายน้ำคราม',
    celebrationTitle: 'ลอย EP ใหม่ขึ้นคลังสำเร็จ!',
    description: 'กระทงดอกบัวจุดเทียนมุมโลโก้ ไฟอุ่นและหิ่งห้อยลอยนุ่มๆ',
    iosGlassPalette: {
      primaryHex: '#1D4ED8',
      secondaryHex: '#D97706',
      accentHex: '#FBBF24',
      surfaceTint: 'rgba(29, 78, 216, 0.07)',
    },
    studioWoodPalette: {
      primaryHex: '#1E40AF',
      secondaryHex: '#B47B2B',
      accentHex: '#F59E0B',
      surfaceTint: 'rgba(180, 123, 43, 0.09)',
    },
    particles: {
      kind: 'LANTERN_GLOW',
      colors: ['#FBBF24', '#F59E0B', '#FDE68A', '#60A5FA'],
      desktopCount: 20,
      mobileCount: 11,
      riseUp: true,
      driftSpeed: 0.32,
      fallSpeed: 0.65,
      minSize: 4,
      maxSize: 8,
      maxAlpha: 0.45,
    },
  },
  {
    id: 'CHRISTMAS',
    dataAttrValue: 'christmas',
    label: 'คริสต์มาส',
    shortLabel: 'คริสต์มาส',
    dashboardGreeting: 'Merry Christmas Studio',
    dashboardSubtext: 'หิมะโปรยเบาๆ โทนเอเวอร์กรีน-เบอร์กันดีอุ่นคู่หมวกซานต้ามุมโลโก้',
    celebrationTitle: 'ส่งของขวัญ EP ใหม่สำเร็จ!',
    description: 'หมวกซานต้า & ใบฮอลลี่มุมโลโก้ เกล็ดหิมะโปรยนุ่มสบายตา',
    iosGlassPalette: {
      primaryHex: '#BE123C',
      secondaryHex: '#15803D',
      accentHex: '#D97706',
      surfaceTint: 'rgba(190, 18, 60, 0.07)',
    },
    studioWoodPalette: {
      primaryHex: '#9F1239',
      secondaryHex: '#2F5D3A',
      accentHex: '#B47B2B',
      surfaceTint: 'rgba(47, 93, 58, 0.09)',
    },
    particles: {
      kind: 'SNOWFLAKE',
      colors: ['#FFFFFF', '#E0F2FE', '#BAE6FD', '#FDE68A'],
      desktopCount: 24,
      mobileCount: 13,
      driftSpeed: 0.4,
      fallSpeed: 0.8,
      minSize: 4,
      maxSize: 8,
      maxAlpha: 0.55,
    },
  },
  {
    id: 'CUSTOM',
    dataAttrValue: 'custom',
    label: 'ธีมกำหนดเอง (Custom)',
    shortLabel: 'กำหนดเอง',
    dashboardGreeting: DEFAULT_CUSTOM_SEASONAL_THEME.dashboardGreeting,
    dashboardSubtext: DEFAULT_CUSTOM_SEASONAL_THEME.dashboardSubtext,
    celebrationTitle: DEFAULT_CUSTOM_SEASONAL_THEME.celebrationTitle,
    description: 'อัปโหลดสติกเกอร์มุมโลโก้ แบนเนอร์ และเลือกสีประจำช่องเองได้อิสระ',
    iosGlassPalette: {
      primaryHex: DEFAULT_CUSTOM_SEASONAL_THEME.primaryHex,
      secondaryHex: DEFAULT_CUSTOM_SEASONAL_THEME.secondaryHex,
      accentHex: DEFAULT_CUSTOM_SEASONAL_THEME.accentHex,
      surfaceTint: 'rgba(99, 102, 241, 0.08)',
    },
    studioWoodPalette: {
      primaryHex: DEFAULT_CUSTOM_SEASONAL_THEME.primaryHex,
      secondaryHex: DEFAULT_CUSTOM_SEASONAL_THEME.secondaryHex,
      accentHex: DEFAULT_CUSTOM_SEASONAL_THEME.accentHex,
      surfaceTint: 'rgba(99, 102, 241, 0.08)',
    },
    particles: {
      kind: DEFAULT_CUSTOM_SEASONAL_THEME.particleKind,
      colors: [
        DEFAULT_CUSTOM_SEASONAL_THEME.primaryHex,
        DEFAULT_CUSTOM_SEASONAL_THEME.secondaryHex,
        DEFAULT_CUSTOM_SEASONAL_THEME.accentHex,
      ],
      desktopCount: 20,
      mobileCount: 11,
      driftSpeed: 0.38,
      fallSpeed: 0.8,
      minSize: 4,
      maxSize: 8,
      maxAlpha: 0.42,
    },
  },
];

export const SEASONAL_THEME_MAP: Record<SeasonalThemeId, SeasonalThemeDefinition> =
  SEASONAL_THEME_OPTIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<SeasonalThemeId, SeasonalThemeDefinition>
  );

export function normalizeSeasonalTheme(raw: unknown): SeasonalThemeId {
  if (
    raw === 'NEW_YEAR' ||
    raw === 'CHINESE_NEW_YEAR' ||
    raw === 'VALENTINES' ||
    raw === 'SONGKRAN' ||
    raw === 'HALLOWEEN' ||
    raw === 'LOY_KRATHONG' ||
    raw === 'CHRISTMAS' ||
    raw === 'CUSTOM'
  ) {
    return raw;
  }
  return DEFAULT_SEASONAL_THEME;
}

export function getSeasonalThemeDefinition(
  id: SeasonalThemeId,
  customTheme?: CustomSeasonalThemeConfig | null
): SeasonalThemeDefinition {
  const base = SEASONAL_THEME_MAP[id] || SEASONAL_THEME_MAP.NONE;
  if (id !== 'CUSTOM' || !customTheme) {
    return base;
  }
  return {
    ...base,
    label: customTheme.label || base.label,
    dashboardGreeting: customTheme.dashboardGreeting || base.dashboardGreeting,
    dashboardSubtext: customTheme.dashboardSubtext || base.dashboardSubtext,
    celebrationTitle: customTheme.celebrationTitle || base.celebrationTitle,
    iosGlassPalette: {
      primaryHex: customTheme.primaryHex,
      secondaryHex: customTheme.secondaryHex,
      accentHex: customTheme.accentHex,
      surfaceTint: 'rgba(99, 102, 241, 0.08)',
    },
    studioWoodPalette: {
      primaryHex: customTheme.primaryHex,
      secondaryHex: customTheme.secondaryHex,
      accentHex: customTheme.accentHex,
      surfaceTint: 'rgba(99, 102, 241, 0.09)',
    },
    particles: {
      kind: customTheme.particleKind,
      colors: [
        customTheme.primaryHex,
        customTheme.secondaryHex,
        customTheme.accentHex,
      ],
      desktopCount: 20,
      mobileCount: 11,
      riseUp: customTheme.particleKind === 'LANTERN_GLOW',
      driftSpeed: 0.38,
      fallSpeed: 0.8,
      minSize: 4,
      maxSize: 8,
      maxAlpha: 0.44,
    },
  };
}
