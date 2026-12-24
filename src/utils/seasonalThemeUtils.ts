import {
  DEFAULT_CUSTOM_SEASONAL_THEME,
  DEFAULT_SEASONAL_SLOT_CONFIG,
  normalizeSeasonalTheme,
  SEASONAL_INTENSITY_OPTIONS,
} from '../constants/seasonalThemes';
import {
  CustomSeasonalThemeConfig,
  ResolvedSeasonalMatch,
  SeasonalParticleIntensity,
  SeasonalParticleKind,
  SeasonalScheduleRule,
  SeasonalSlotConfig,
  SeasonalThemeId,
} from '../types/seasonalTheme.types';
import { SystemSettings } from '../types/tag.types';
import { sanitizeBrandLogoUrl } from './channelBrandUtils';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_PARTICLE_KINDS = new Set<SeasonalParticleKind>([
  'STAR_CONFETTI',
  'GOLD_BLOSSOM',
  'ROSE_PETAL',
  'WATER_DROP',
  'AUTUMN_SPARK',
  'LANTERN_GLOW',
  'SNOWFLAKE',
]);

export function getLocalCalendarDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function sanitizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_REGEX.test(trimmed) ? trimmed.toUpperCase() : fallback;
}

export function normalizeParticleIntensity(
  raw: unknown
): SeasonalParticleIntensity {
  if (
    raw === 'OFF' ||
    raw === 'LOW' ||
    raw === 'MEDIUM' ||
    raw === 'HIGH'
  ) {
    return raw;
  }
  return 'MEDIUM';
}

export function getParticleIntensityMultiplier(
  intensity: SeasonalParticleIntensity
): number {
  const matched = SEASONAL_INTENSITY_OPTIONS.find((o) => o.id === intensity);
  return matched ? matched.multiplier : 1;
}

function sanitizeShortText(
  raw: unknown,
  fallback: string,
  maxLength: number
): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/\r\n/g, ' ').trim().slice(0, maxLength);
  return clean || fallback;
}

export function sanitizeCustomSeasonalThemeInput(
  raw?: Partial<CustomSeasonalThemeConfig> | null
): CustomSeasonalThemeConfig {
  const particleKind =
    raw?.particleKind && VALID_PARTICLE_KINDS.has(raw.particleKind)
      ? raw.particleKind
      : DEFAULT_CUSTOM_SEASONAL_THEME.particleKind;

  return {
    label: sanitizeShortText(
      raw?.label,
      DEFAULT_CUSTOM_SEASONAL_THEME.label,
      40
    ),
    dashboardGreeting: sanitizeShortText(
      raw?.dashboardGreeting,
      DEFAULT_CUSTOM_SEASONAL_THEME.dashboardGreeting,
      80
    ),
    dashboardSubtext: sanitizeShortText(
      raw?.dashboardSubtext,
      DEFAULT_CUSTOM_SEASONAL_THEME.dashboardSubtext,
      140
    ),
    celebrationTitle: sanitizeShortText(
      raw?.celebrationTitle,
      DEFAULT_CUSTOM_SEASONAL_THEME.celebrationTitle,
      80
    ),
    primaryHex: sanitizeHexColor(
      raw?.primaryHex,
      DEFAULT_CUSTOM_SEASONAL_THEME.primaryHex
    ),
    secondaryHex: sanitizeHexColor(
      raw?.secondaryHex,
      DEFAULT_CUSTOM_SEASONAL_THEME.secondaryHex
    ),
    accentHex: sanitizeHexColor(
      raw?.accentHex,
      DEFAULT_CUSTOM_SEASONAL_THEME.accentHex
    ),
    stickerUrl: sanitizeBrandLogoUrl(raw?.stickerUrl),
    bannerUrl: sanitizeBrandLogoUrl(raw?.bannerUrl),
    particleKind,
  };
}

export function sanitizeSeasonalSchedulesInput(
  raw?: unknown
): SeasonalScheduleRule[] {
  if (!Array.isArray(raw)) return [];
  const result: SeasonalScheduleRule[] = [];

  for (let i = 0; i < raw.length && result.length < 24; i++) {
    const item = raw[i] as Partial<SeasonalScheduleRule> | null;
    if (!item || typeof item !== 'object') continue;
    const themeId = normalizeSeasonalTheme(item.themeId);
    if (themeId === 'NONE') continue;

    const startDate =
      typeof item.startDate === 'string' && ISO_DATE_REGEX.test(item.startDate)
        ? item.startDate
        : '';
    const endDate =
      typeof item.endDate === 'string' && ISO_DATE_REGEX.test(item.endDate)
        ? item.endDate
        : '';
    if (!startDate || !endDate) continue;

    const [minDate, maxDate] =
      startDate <= endDate ? [startDate, endDate] : [endDate, startDate];

    result.push({
      id:
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 64)
          : `sched-${i + 1}-${themeId.toLowerCase()}`,
      label: sanitizeShortText(item.label, themeId, 60),
      themeId,
      startDate: minDate,
      endDate: maxDate,
      enabled: item.enabled !== false,
    });
  }

  return result;
}

export function sanitizeSeasonalSlotConfigInput(
  raw?: Partial<SeasonalSlotConfig> | null,
  legacyTheme?: SeasonalThemeId
): SeasonalSlotConfig {
  const fallbackTheme = legacyTheme
    ? normalizeSeasonalTheme(legacyTheme)
    : DEFAULT_SEASONAL_SLOT_CONFIG.manualTheme;

  return {
    manualTheme:
      raw?.manualTheme !== undefined
        ? normalizeSeasonalTheme(raw.manualTheme)
        : fallbackTheme,
    autoScheduleEnabled: Boolean(raw?.autoScheduleEnabled),
    schedules: sanitizeSeasonalSchedulesInput(raw?.schedules),
    particleIntensity: normalizeParticleIntensity(raw?.particleIntensity),
    customTheme: sanitizeCustomSeasonalThemeInput(raw?.customTheme),
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
    updatedBy: typeof raw?.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export function resolveSeasonalSlotConfigFromSettings(
  settings?: Partial<SystemSettings> | null
): SeasonalSlotConfig {
  return sanitizeSeasonalSlotConfigInput(
    settings?.seasonalConfig,
    settings?.seasonalTheme
  );
}

export function resolveScheduledSeasonalTheme(
  config: SeasonalSlotConfig,
  todayYmd: string = getLocalCalendarDateKey()
): ResolvedSeasonalMatch {
  if (config.autoScheduleEnabled && config.schedules.length > 0) {
    for (let i = 0; i < config.schedules.length; i++) {
      const rule = config.schedules[i];
      if (!rule.enabled) continue;
      if (todayYmd >= rule.startDate && todayYmd <= rule.endDate) {
        return {
          activeTheme: rule.themeId,
          source: 'SCHEDULE',
          matchedRule: rule,
        };
      }
    }
  }

  return {
    activeTheme: normalizeSeasonalTheme(config.manualTheme),
    source: 'MANUAL',
    matchedRule: null,
  };
}

export function buildAnnualStarterSchedules(
  year: number = new Date().getFullYear()
): SeasonalScheduleRule[] {
  const y = String(year);
  return [
    {
      id: `starter-${y}-new-year`,
      label: 'เทศกาลปีใหม่',
      themeId: 'NEW_YEAR',
      startDate: `${y}-01-01`,
      endDate: `${y}-01-05`,
      enabled: true,
    },
    {
      id: `starter-${y}-chinese-new-year`,
      label: 'เทศกาลตรุษจีน',
      themeId: 'CHINESE_NEW_YEAR',
      startDate: `${y}-02-01`,
      endDate: `${y}-02-08`,
      enabled: true,
    },
    {
      id: `starter-${y}-valentines`,
      label: 'วันวาเลนไทน์',
      themeId: 'VALENTINES',
      startDate: `${y}-02-12`,
      endDate: `${y}-02-16`,
      enabled: true,
    },
    {
      id: `starter-${y}-songkran`,
      label: 'เทศกาลสงกรานต์',
      themeId: 'SONGKRAN',
      startDate: `${y}-04-12`,
      endDate: `${y}-04-16`,
      enabled: true,
    },
    {
      id: `starter-${y}-halloween`,
      label: 'คืนฮาโลวีน',
      themeId: 'HALLOWEEN',
      startDate: `${y}-10-28`,
      endDate: `${y}-11-01`,
      enabled: true,
    },
    {
      id: `starter-${y}-loy-krathong`,
      label: 'วันลอยกระทง',
      themeId: 'LOY_KRATHONG',
      startDate: `${y}-11-12`,
      endDate: `${y}-11-17`,
      enabled: true,
    },
    {
      id: `starter-${y}-christmas`,
      label: 'เทศกาลคริสต์มาส',
      themeId: 'CHRISTMAS',
      startDate: `${y}-12-20`,
      endDate: `${y}-12-27`,
      enabled: true,
    },
  ];
}
