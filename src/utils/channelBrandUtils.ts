import {
  ChannelBrandPreset,
  ChannelBrandProfile,
  ChannelScriptTemplate,
  PublicChannelBrandSnapshot,
  ScriptDateEra,
} from '../types/channelBrand.types';
import { SystemSettings } from '../types/tag.types';
import { isSafeAvatarUrl } from './avatarImageProcessor';
import defaultLogoImg from '../assets/logo.png';

const BRAND_WARM_CACHE_STORAGE_KEY = 'studio_channel_brand_warm_cache_v1';
const SAFE_RELATIVE_ASSET_REGEX = /^\/[A-Za-z0-9._/-]+$/;

export const DEFAULT_TH_BRAND_PROFILE: ChannelBrandProfile = {
  channelName: 'เรียงเรื่องลั่น',
  channelSubtitle: 'ระบบคลังฟุตเทจ & จัดอันดับคลิป',
  channelLogoUrl: '',
  defaultFileNameSlug: '5อันดับเรียงเรื่องลั่น',
};

export const DEFAULT_TH_SCRIPT_TEMPLATE: ChannelScriptTemplate = {
  dateEra: 'BE',
  seriesPrefix: '5 อันดับ',
  episodePrefix: 'EP.',
  fallbackCategoryLabel: 'รวมช็อตฮา',
  editorScriptHeaderPrefix: 'สคริปต์',
  editorSeriesLabel: 'ชื่ออันดับ',
  editorClipLabel: 'ชื่อฟุตที่',
  editorPunchlineLabel: 'คำสร้อยที่',
  voiceoverRankPrefix: 'อันดับที่',
  defaultIntroScript:
    'สวัสดีครับชาวเรียงเรื่องลั่น! วันนี้เจ้าลั่นคัด 5 อันดับช็อตฮาจังหวะโบ๊ะบ๊ะมาให้ขำกันแบบจุกๆ!',
  defaultOutroScript:
    'ฝากกดติดตามและกดกระดิ่งไว้ด้วยนะครับ จะได้ไม่พลาดช็อตฮาทุกวัน!',
  exportCreditLine: 'เรียงเรื่องลั่น (Smart Mix 5→1)',
};

export const DEFAULT_EN_BRAND_PROFILE: ChannelBrandProfile = {
  channelName: 'Top 5 Laughs',
  channelSubtitle: 'International Comedy Clip Vault',
  channelLogoUrl: '',
  defaultFileNameSlug: 'Top5Laughs',
};

export const DEFAULT_EN_SCRIPT_TEMPLATE: ChannelScriptTemplate = {
  dateEra: 'AD',
  seriesPrefix: 'Top 5',
  episodePrefix: 'EP.',
  fallbackCategoryLabel: 'Funny Moments',
  editorScriptHeaderPrefix: 'Script',
  editorSeriesLabel: 'Title',
  editorClipLabel: 'Clip',
  editorPunchlineLabel: 'Punchline',
  voiceoverRankPrefix: 'Number',
  defaultIntroScript:
    'Welcome back! Today we are counting down the Top 5 funniest moments you have to see!',
  defaultOutroScript:
    'Which clip made you laugh the hardest? Drop your pick in the comments and subscribe for more!',
  exportCreditLine: 'Top 5 Laughs (Smart Mix 5→1)',
};

export const CHANNEL_BRAND_PRESETS: ChannelBrandPreset[] = [
  {
    id: 'TH_DEFAULT',
    label: 'เรียงเรื่องลั่น (ไทย)',
    description: 'ปี พ.ศ. · หัวข้อ 5 อันดับ · สคริปต์ภาษาไทยมาตรฐาน',
    brandProfile: DEFAULT_TH_BRAND_PROFILE,
    scriptTemplate: DEFAULT_TH_SCRIPT_TEMPLATE,
  },
  {
    id: 'EN_COMEDY',
    label: 'Top 5 Comedy (EN)',
    description: 'ปี ค.ศ. · หัวข้อ Top 5 · สคริปต์ภาษาอังกฤษสำหรับช่องต่างชาติ',
    brandProfile: DEFAULT_EN_BRAND_PROFILE,
    scriptTemplate: DEFAULT_EN_SCRIPT_TEMPLATE,
  },
];

function sanitizeText(
  value: unknown,
  fallback: string,
  maxLength: number,
  allowEmpty = false
): string {
  if (typeof value !== 'string') return fallback;
  const normalized = value.replace(/\r\n/g, '\n').trim().slice(0, maxLength);
  if (!normalized) {
    return allowEmpty ? '' : fallback;
  }
  return normalized;
}

export function isSafeBrandLogoUrl(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return true; // empty = fallback to bundled logo
  if (SAFE_RELATIVE_ASSET_REGEX.test(trimmed) && !trimmed.includes('..')) {
    return true;
  }
  return isSafeAvatarUrl(trimmed);
}

export function sanitizeBrandLogoUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  return isSafeBrandLogoUrl(trimmed) ? trimmed : '';
}

function sanitizeFileSlug(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value
    .trim()
    .replace(/[\\/:*?"<>|#]/g, '')
    .replace(/\s+/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function normalizeDateEra(value: unknown, fallback: ScriptDateEra): ScriptDateEra {
  return value === 'AD' || value === 'BE' ? value : fallback;
}

export function sanitizeBrandProfileInput(
  raw?: Partial<ChannelBrandProfile> | null,
  legacyChannelName?: string
): ChannelBrandProfile {
  const legacyClean =
    typeof legacyChannelName === 'string' && legacyChannelName.trim()
      ? legacyChannelName
          .trim()
          .replace(/\s*\(Riang-Rueang-Lan\)\s*$/i, '')
          .trim()
      : '';

  const fallbackName = legacyClean || DEFAULT_TH_BRAND_PROFILE.channelName;

  return {
    channelName: sanitizeText(raw?.channelName, fallbackName, 80),
    channelSubtitle: sanitizeText(
      raw?.channelSubtitle,
      DEFAULT_TH_BRAND_PROFILE.channelSubtitle,
      120
    ),
    channelLogoUrl: sanitizeBrandLogoUrl(raw?.channelLogoUrl),
    defaultFileNameSlug: sanitizeFileSlug(
      raw?.defaultFileNameSlug,
      DEFAULT_TH_BRAND_PROFILE.defaultFileNameSlug
    ),
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export function sanitizeScriptTemplateInput(
  raw?: Partial<ChannelScriptTemplate> | null
): ChannelScriptTemplate {
  return {
    dateEra: normalizeDateEra(raw?.dateEra, DEFAULT_TH_SCRIPT_TEMPLATE.dateEra),
    seriesPrefix: sanitizeText(
      raw?.seriesPrefix,
      DEFAULT_TH_SCRIPT_TEMPLATE.seriesPrefix,
      40
    ),
    episodePrefix: sanitizeText(
      raw?.episodePrefix,
      DEFAULT_TH_SCRIPT_TEMPLATE.episodePrefix,
      20
    ),
    fallbackCategoryLabel: sanitizeText(
      raw?.fallbackCategoryLabel,
      DEFAULT_TH_SCRIPT_TEMPLATE.fallbackCategoryLabel,
      60
    ),
    editorScriptHeaderPrefix: sanitizeText(
      raw?.editorScriptHeaderPrefix,
      DEFAULT_TH_SCRIPT_TEMPLATE.editorScriptHeaderPrefix,
      40
    ),
    editorSeriesLabel: sanitizeText(
      raw?.editorSeriesLabel,
      DEFAULT_TH_SCRIPT_TEMPLATE.editorSeriesLabel,
      40
    ),
    editorClipLabel: sanitizeText(
      raw?.editorClipLabel,
      DEFAULT_TH_SCRIPT_TEMPLATE.editorClipLabel,
      40
    ),
    editorPunchlineLabel: sanitizeText(
      raw?.editorPunchlineLabel,
      DEFAULT_TH_SCRIPT_TEMPLATE.editorPunchlineLabel,
      40
    ),
    voiceoverRankPrefix: sanitizeText(
      raw?.voiceoverRankPrefix,
      DEFAULT_TH_SCRIPT_TEMPLATE.voiceoverRankPrefix,
      40
    ),
    defaultIntroScript: sanitizeText(
      raw?.defaultIntroScript,
      DEFAULT_TH_SCRIPT_TEMPLATE.defaultIntroScript,
      500,
      true
    ),
    defaultOutroScript: sanitizeText(
      raw?.defaultOutroScript,
      DEFAULT_TH_SCRIPT_TEMPLATE.defaultOutroScript,
      500,
      true
    ),
    exportCreditLine: sanitizeText(
      raw?.exportCreditLine,
      DEFAULT_TH_SCRIPT_TEMPLATE.exportCreditLine,
      100
    ),
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export function resolveBrandProfile(
  settings?: Partial<SystemSettings> | null
): ChannelBrandProfile {
  return sanitizeBrandProfileInput(settings?.brandProfile, settings?.channelName);
}

export function resolveScriptTemplate(
  settings?: Partial<SystemSettings> | null
): ChannelScriptTemplate {
  return sanitizeScriptTemplateInput(settings?.scriptTemplate);
}

export function resolveEffectiveLogoSrc(channelLogoUrl?: string | null): string {
  const safeUrl = sanitizeBrandLogoUrl(channelLogoUrl);
  return safeUrl || defaultLogoImg;
}

// ============================================================================
// Read-Through Warm Display Cache (Pre-Login Instant Render ONLY)
// Per AGENTS.md Rule #4: NEVER pushed back to Cloud; strictly display-only cache.
// ============================================================================

export function readWarmChannelBrandCache(): PublicChannelBrandSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(BRAND_WARM_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicChannelBrandSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    const clean = sanitizeBrandProfileInput(parsed);
    return {
      channelName: clean.channelName,
      channelSubtitle: clean.channelSubtitle,
      channelLogoUrl: clean.channelLogoUrl,
      updatedAt: clean.updatedAt,
    };
  } catch {
    return null;
  }
}

export function writeWarmChannelBrandCache(
  brand: Pick<
    ChannelBrandProfile,
    'channelName' | 'channelSubtitle' | 'channelLogoUrl' | 'updatedAt'
  >
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PublicChannelBrandSnapshot = {
      channelName: sanitizeText(
        brand.channelName,
        DEFAULT_TH_BRAND_PROFILE.channelName,
        80
      ),
      channelSubtitle: sanitizeText(
        brand.channelSubtitle,
        DEFAULT_TH_BRAND_PROFILE.channelSubtitle,
        120
      ),
      channelLogoUrl: sanitizeBrandLogoUrl(brand.channelLogoUrl),
      updatedAt: brand.updatedAt,
    };
    window.localStorage.setItem(
      BRAND_WARM_CACHE_STORAGE_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

// ============================================================================
// Runtime Module Store (Used by non-React utilities & export helpers)
// ============================================================================

type BrandStoreListener = () => void;

const warmInitial = readWarmChannelBrandCache();
let activeBrandProfile: ChannelBrandProfile = warmInitial
  ? { ...DEFAULT_TH_BRAND_PROFILE, ...warmInitial }
  : { ...DEFAULT_TH_BRAND_PROFILE };
let activeScriptTemplate: ChannelScriptTemplate = { ...DEFAULT_TH_SCRIPT_TEMPLATE };
const brandListeners = new Set<BrandStoreListener>();

function notifyBrandListeners(): void {
  brandListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // Ignore individual subscriber errors
    }
  });
}

export function subscribeChannelBrand(listener: BrandStoreListener): () => void {
  brandListeners.add(listener);
  return () => {
    brandListeners.delete(listener);
  };
}

export function getActiveChannelBrand(): ChannelBrandProfile {
  return activeBrandProfile;
}

export function getActiveScriptTemplate(): ChannelScriptTemplate {
  return activeScriptTemplate;
}

export function syncActiveChannelBrandFromSettings(
  settings?: Partial<SystemSettings> | null
): void {
  if (!settings) return;
  const nextBrand = resolveBrandProfile(settings);
  const nextTemplate = resolveScriptTemplate(settings);

  const brandChanged =
    activeBrandProfile.channelName !== nextBrand.channelName ||
    activeBrandProfile.channelSubtitle !== nextBrand.channelSubtitle ||
    activeBrandProfile.channelLogoUrl !== nextBrand.channelLogoUrl ||
    activeBrandProfile.defaultFileNameSlug !== nextBrand.defaultFileNameSlug ||
    activeBrandProfile.updatedAt !== nextBrand.updatedAt;

  const templateChanged =
    JSON.stringify(activeScriptTemplate) !== JSON.stringify(nextTemplate);

  if (!brandChanged && !templateChanged) return;

  activeBrandProfile = nextBrand;
  activeScriptTemplate = nextTemplate;
  writeWarmChannelBrandCache(nextBrand);
  applyChannelBrandToDocumentHead(nextBrand);
  notifyBrandListeners();
}

export function applyPublicChannelBrandSnapshot(
  snapshot: PublicChannelBrandSnapshot
): void {
  const clean = sanitizeBrandProfileInput(snapshot);
  const nextBrand: ChannelBrandProfile = {
    ...activeBrandProfile,
    channelName: clean.channelName,
    channelSubtitle: clean.channelSubtitle,
    channelLogoUrl: clean.channelLogoUrl,
    updatedAt: clean.updatedAt || activeBrandProfile.updatedAt,
  };

  if (
    activeBrandProfile.channelName === nextBrand.channelName &&
    activeBrandProfile.channelSubtitle === nextBrand.channelSubtitle &&
    activeBrandProfile.channelLogoUrl === nextBrand.channelLogoUrl
  ) {
    return;
  }

  activeBrandProfile = nextBrand;
  writeWarmChannelBrandCache(nextBrand);
  applyChannelBrandToDocumentHead(nextBrand);
  notifyBrandListeners();
}

// ============================================================================
// Dynamic Browser Tab Title & Favicon Synchronizer
// ============================================================================

export function buildDocumentAppTitle(brand: ChannelBrandProfile): string {
  const name = brand.channelName.trim() || DEFAULT_TH_BRAND_PROFILE.channelName;
  const subtitle = brand.channelSubtitle.trim();
  return subtitle ? `${name} - ${subtitle}` : name;
}

export function applyChannelBrandToDocumentHead(
  brand: ChannelBrandProfile,
  customTitleOverride?: string
): void {
  if (typeof document === 'undefined') return;

  document.title = customTitleOverride || buildDocumentAppTitle(brand);

  const faviconHref = resolveEffectiveLogoSrc(brand.channelLogoUrl);
  let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!iconLink) {
    iconLink = document.createElement('link');
    iconLink.rel = 'icon';
    document.head.appendChild(iconLink);
  }
  if (iconLink.getAttribute('href') !== faviconHref) {
    iconLink.href = faviconHref;
  }
}
