import type { NaggerAvatarConfig, NaggerAvatarMode } from '../../../types/tag.types';

export type NaggerAngerLevel = 1 | 2 | 3;

export type NaggerBacklogKey = 'STAGING' | 'PUNCHLINE' | 'DRIVE' | 'DUPLICATE';

export interface NaggerBacklogItem {
  key: NaggerBacklogKey;
  shortLabel: string;
  count: number;
  accentClass: string;
  onAction: () => void;
}

export interface NaggerMoodSpec {
  level: NaggerAngerLevel;
  badgeText: string;
  auraGradientClass: string;
  ringClass: string;
  cardBorderClass: string;
}

export const NAGGER_3D_PRESETS: Record<NaggerAngerLevel, string> = {
  1: '/assets/nagger/boss_3d_lvl1.webp',
  2: '/assets/nagger/boss_3d_lvl2.webp',
  3: '/assets/nagger/boss_3d_lvl3.webp',
};

export const NAGGER_REAL_PRESETS: Record<NaggerAngerLevel, string> = {
  1: '/assets/nagger/boss_real_lvl1.webp',
  2: '/assets/nagger/boss_real_lvl2.webp',
  3: '/assets/nagger/boss_real_lvl3.webp',
};

export const NAGGER_MOOD_SPECS: Record<NaggerAngerLevel, NaggerMoodSpec> = {
  1: {
    level: 1,
    badgeText: 'เริ่มตึงแล้วนะ',
    auraGradientClass:
      'from-amber-200/80 via-orange-200/65 to-rose-200/60',
    ringClass: 'border-amber-300/90',
    cardBorderClass: 'border-amber-200/95',
  },
  2: {
    level: 2,
    badgeText: 'มองแรงแล้วนะ!',
    auraGradientClass:
      'from-orange-300/85 via-rose-300/75 to-pink-300/70',
    ringClass: 'border-orange-400/90',
    cardBorderClass: 'border-orange-300/95',
  },
  3: {
    level: 3,
    badgeText: 'โกรธควันออกหู!',
    auraGradientClass:
      'from-rose-400/90 via-red-400/80 to-orange-300/80',
    ringClass: 'border-rose-500/95',
    cardBorderClass: 'border-rose-300/95',
  },
};

export const NAGGER_COMPACT_MOOD_BADGES: Record<NaggerAngerLevel, string> = {
  1: 'ตึงแล้วนะ',
  2: 'มองแรง!',
  3: 'ควันออกหู!',
};

export const DEFAULT_NAGGER_CONFIG: NaggerAvatarConfig = {
  mode: '3D_ANGRY',
  customImageDataUrl: '',
  customAngryLine: '',
};

export function resolveNaggerAngerLevel(
  activeBannerCount: number,
  totalPendingItems: number
): NaggerAngerLevel {
  if (activeBannerCount >= 3 || totalPendingItems >= 25) return 3;
  if (activeBannerCount >= 2 || totalPendingItems >= 8) return 2;
  return 1;
}

export function resolveNaggerAvatarSrc(
  config: NaggerAvatarConfig | undefined,
  level: NaggerAngerLevel
): string {
  const mode: NaggerAvatarMode = config?.mode || '3D_ANGRY';
  if (mode === 'CUSTOM' && config?.customImageDataUrl) {
    return config.customImageDataUrl;
  }
  if (mode === 'REAL_25D') {
    return NAGGER_REAL_PRESETS[level];
  }
  return NAGGER_3D_PRESETS[level];
}

export function buildCheekyNagLines(
  level: NaggerAngerLevel,
  items: NaggerBacklogItem[],
  customLine?: string,
  options?: { compact?: boolean }
): string[] {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const top = [...items].sort((a, b) => b.count - a.count)[0];
  const topHint = top
    ? `${top.shortLabel}ตั้ง ${top.count.toLocaleString()} รายการ`
    : `งานค้าง ${total.toLocaleString()} รายการ`;
  const compactTopHint = top
    ? `${top.shortLabel} ${top.count.toLocaleString()} อัน`
    : `งานค้าง ${total.toLocaleString()} อัน`;

  const linesByLevel: Record<NaggerAngerLevel, string[]> = options?.compact
    ? {
        1: [
          `${compactTopHint} ยังไม่เคลียร์อีกเรอะ?!`,
          `เหลือ ${total.toLocaleString()} อัน รีบเคลียร์เร็ว!`,
          `อย่าเมิน! กดเคลียร์แบนเนอร์เลย!`,
        ],
        2: [
          `ค้าง ${items.length} อย่าง (${total.toLocaleString()}) จัดการด่วน!`,
          `ปล่อย ${compactTopHint} ดองจริงดิ?!`,
          `มองแรงแล้วนะ รีบเคลียร์ให้จบ!`,
        ],
        3: [
          `ควันออกหู! ค้างตั้ง ${total.toLocaleString()} อัน เคลียร์ด่วน!`,
          `${compactTopHint} ล้นคลังแล้ว รีบแก้!`,
          `แบนเนอร์ไม่โล่ง ฉันไม่เลิกจ้องนะ!`,
        ],
      }
    : {
        1: [
          `ห๊ะ?! มี${topHint} ยังไม่กดเคลียร์อีกเรอะ?!`,
          `จ้องอยู่นะ... เหลือแค่ ${total.toLocaleString()} รายการเอง เคลียร์แป๊บเดียวจบ!`,
          `อย่าทำเป็นไม่เห็น! กดปุ่มบนแบนเนอร์นี้เลย!`,
        ],
        2: [
          `มองแรงแล้วนะ! ค้าง ${items.length} อย่าง (${total.toLocaleString()} รายการ) รีบจัดการ!`,
          `จะปล่อย${topHint}ดองไว้ข้ามวันจริงดิ?!`,
          `คิ้วเริ่มขมวดแล้วนะ รีบกดเคลียร์แบนเนอร์ก่อนโดนบ่นยาว!`,
        ],
        3: [
          `โกรธควันออกหู! แบนเนอร์ขึ้นตั้ง ${items.length} แถว (${total.toLocaleString()} รายการ) เคลียร์ด่วน!`,
          `หยุดส่องก่อน! ${topHint} กองท่วมคลังแล้ว รีบจัดการให้หมด!`,
          `แบนเนอร์ยังไม่โล่ง ฉันก็จะลอยจ้องอยู่ตรงนี้แหละ!`,
        ],
      };

  const trimmedCustom = (customLine || '').trim();
  const baseLines = linesByLevel[level];
  return trimmedCustom ? [trimmedCustom, ...baseLines] : baseLines;
}

const MAX_INPUT_BYTES = 12 * 1024 * 1024;
const TARGET_AVATAR_PX = 320;

/**
 * Center-crops and compresses an uploaded portrait image into a lightweight
 * 320x320 WebP data URL (typically 12-30 KB) safe for Cloud Settings sync.
 */
export async function compressUploadedPortraitToWebP(
  file: File
): Promise<{ dataUrl: string; sizeKb: number }> {
  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP) เท่านั้น');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('ไฟล์รูปใหญ่เกิน 12 MB กรุณาเลือกรูปที่มีขนาดเล็กลง');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(
          new Error(
            'เบราว์เซอร์ไม่สามารถเปิดไฟล์รูปนี้ได้ (หากเป็นไฟล์ .HEIC กรุณาแปลงเป็น JPG/PNG ก่อนอัปโหลด)'
          )
        );
      el.src = objectUrl;
    });

    const minSide = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.max(0, Math.floor((img.naturalWidth - minSide) / 2));
    const sy = Math.max(0, Math.floor((img.naturalHeight - minSide) / 2));

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_AVATAR_PX;
    canvas.height = TARGET_AVATAR_PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ไม่สามารถประมวลผลรูปภาพบนอุปกรณ์นี้ได้');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      minSide,
      minSide,
      0,
      0,
      TARGET_AVATAR_PX,
      TARGET_AVATAR_PX
    );

    let dataUrl = canvas.toDataURL('image/webp', 0.8);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }

    const base64Body = dataUrl.split(',')[1] || '';
    const approxBytes = Math.round((base64Body.length * 3) / 4);
    const sizeKb = Math.max(1, Math.round(approxBytes / 1024));
    return { dataUrl, sizeKb };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
