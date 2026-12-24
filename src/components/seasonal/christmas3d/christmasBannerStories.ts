import * as THREE from 'three';

export type ChristmasActorId =
  | 'cottage'
  | 'tree'
  | 'snowman'
  | 'sleigh'
  | 'reindeer'
  | 'elf'
  | 'kid_blue'
  | 'kid_green';

export interface ChristmasActorMeta {
  id: ChristmasActorId;
  label: string;
  tapCaption: string;
  defaultNormX: number;
  laneZ: number;
  baseY: number;
  roams: boolean;
  isFlying?: boolean;
}

export const CHRISTMAS_ACTOR_METADATA: Record<ChristmasActorId, ChristmasActorMeta> = {
  cottage: {
    id: 'cottage',
    label: 'บ้านหิมะ',
    tapCaption: 'บ้านหิมะอุ่นๆ กลางหมู่บ้าน ป่องไฟกำลังปล่อยควันรับลมหนาว',
    defaultNormX: 0.06,
    laneZ: -0.22,
    baseY: 0.024,
    roams: false,
  },
  tree: {
    id: 'tree',
    label: 'ต้นคริสต์มาส',
    tapCaption: 'ต้นคริสต์มาสประดับดาวทองพร้อมกล่องของขวัญใต้ต้น',
    defaultNormX: -0.14,
    laneZ: -0.18,
    baseY: 0.018,
    roams: false,
  },
  snowman: {
    id: 'snowman',
    label: 'ตุ๊กตาหิมะ',
    tapCaption: 'สโนว์แมนยืนโบกมือจากเนินหิมะด้านหลัง ลากย้ายไปวางมุมอื่นได้นะ',
    defaultNormX: 0.62,
    laneZ: -0.34,
    baseY: 0.038,
    roams: false,
  },
  sleigh: {
    id: 'sleigh',
    label: 'รถเลื่อนซานต้า',
    tapCaption: 'ซานต้าขี่รถเลื่อนเหาะโปรยละอองดาวทั่วท้องฟ้า จับลากเปลี่ยนเส้นทางได้!',
    defaultNormX: -0.22,
    laneZ: -0.22,
    baseY: 0.184,
    roams: true,
    isFlying: true,
  },
  reindeer: {
    id: 'reindeer',
    label: 'กวางรูดอล์ฟตัวจิ๋ว',
    tapCaption: 'รูดอล์ฟตัวน้อยกำลังก้มดมหิมะและกระโดดเล่นอยู่ด้านข้าง',
    defaultNormX: -0.56,
    laneZ: 0.11,
    baseY: 0,
    roams: false,
  },
  elf: {
    id: 'elf',
    label: 'เอลฟ์น้อยกรรมการ',
    tapCaption: 'เอลฟ์น้อยกำลังเชียร์และคอยหลบบอลหิมะหลงทางอยู่กลางสนาม!',
    defaultNormX: 0.18,
    laneZ: 0.17,
    baseY: 0,
    roams: false,
  },
  kid_blue: {
    id: 'kid_blue',
    label: 'เด็กน้อยชุดฟ้า',
    tapCaption: 'เด็กน้อยชุดฟ้ากำลังก้มปั้นและตั้งท่าง้างแขนปาบอลหิมะ!',
    defaultNormX: -0.28,
    laneZ: 0.14,
    baseY: 0,
    roams: false,
  },
  kid_green: {
    id: 'kid_green',
    label: 'เด็กน้อยชุดเขียว',
    tapCaption: 'เด็กน้อยชุดเขียวหลบเก่งสุดๆ แล้วปาบอลหิมะโต้กลับทันที!',
    defaultNormX: 0.62,
    laneZ: 0.14,
    baseY: 0,
    roams: false,
  },
};

export const DEFAULT_BANNER_CAPTION =
  'จับลากตัวละคร รถเลื่อนซานต้า หรือบ้านไปวางโซนใหม่ได้ · คลิกเพื่อให้กระโดดทักทาย';

const LAYOUT_STORAGE_KEY = 'studio_christmas_banner_layout_v1';

export type SavedBannerActorLayout = Partial<Record<ChristmasActorId, number>>;

export function loadSavedBannerActorLayout(): SavedBannerActorLayout {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: SavedBannerActorLayout = {};
    const validIds = Object.keys(CHRISTMAS_ACTOR_METADATA) as ChristmasActorId[];
    for (const id of validIds) {
      const v = (parsed as Record<string, unknown>)[id];
      if (typeof v === 'number' && Number.isFinite(v)) {
        result[id] = THREE.MathUtils.clamp(v, -0.95, 0.95);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveBannerActorLayout(layout: SavedBannerActorLayout): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function clearSavedBannerActorLayout(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAYOUT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasAnySavedBannerLayout(): boolean {
  return Object.keys(loadSavedBannerActorLayout()).length > 0;
}

/**
 * Generates a soft radial contact shadow texture so ground toys stay visually
 * anchored on the snow even while hopping or being dragged in the air.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(30, 58, 108, 0.28)');
    grad.addColorStop(0.55, 'rgba(51, 86, 145, 0.12)');
    grad.addColorStop(1, 'rgba(51, 86, 145, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
