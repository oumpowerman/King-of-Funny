export type ProductionToolKey = 'VOICEOVER' | 'COVER' | 'INTRO';

export interface ProductionToolLinkRecord {
  toolKey: ProductionToolKey;
  label: string;
  url: string | null;
  version: number;
  updatedAt?: string;
  updatedByName?: string | null;
}

export type ProductionToolLinksMap = Record<
  ProductionToolKey,
  ProductionToolLinkRecord
>;

export const PRODUCTION_TOOL_ORDER: readonly ProductionToolKey[] = [
  'VOICEOVER',
  'COVER',
  'INTRO',
];

export const DEFAULT_PRODUCTION_TOOL_LINKS: ProductionToolLinksMap = {
  VOICEOVER: {
    toolKey: 'VOICEOVER',
    label: 'เจนเสียง',
    url: null,
    version: 1,
  },
  COVER: {
    toolKey: 'COVER',
    label: 'ทำปก',
    url: null,
    version: 1,
  },
  INTRO: {
    toolKey: 'INTRO',
    label: 'ทำ Intro',
    url: null,
    version: 1,
  },
};

/**
 * Validates and normalizes an external tool URL.
 * Strictly permits only http: and https: protocols to prevent javascript:/data: injection.
 */
export function normalizeProductionToolUrl(
  rawValue: string | null | undefined
): { valid: boolean; normalizedUrl: string | null; error?: string } {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) {
    return { valid: true, normalizedUrl: null };
  }

  if (trimmed.length > 2048) {
    return {
      valid: false,
      normalizedUrl: null,
      error: 'ลิงก์ยาวเกิน 2,048 ตัวอักษร',
    };
  }

  const candidate =
    !/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) &&
    trimmed.includes('.') &&
    !trimmed.includes(' ')
      ? `https://${trimmed}`
      : trimmed;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalizedUrl: null,
        error: 'รองรับเฉพาะลิงก์ที่ขึ้นต้นด้วย https:// หรือ http:// เท่านั้น',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return {
        valid: false,
        normalizedUrl: null,
        error: 'กรุณากรอก URL ให้ครบถ้วน เช่น https://elevenlabs.io',
      };
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      error: 'รูปแบบลิงก์ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง',
    };
  }
}

export function extractSafeHostname(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return null;
  }
}
