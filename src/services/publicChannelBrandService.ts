import { getCmsSupabaseClient } from '../firebase/cmsSupabaseConfig';
import { normalizeSeasonalTheme } from '../constants/seasonalThemes';
import { PublicChannelBrandSnapshot } from '../types/channelBrand.types';
import { SeasonalSlotConfig } from '../types/seasonalTheme.types';
import {
  applyPublicChannelBrandSnapshot,
  sanitizeBrandProfileInput,
} from '../utils/channelBrandUtils';
import { sanitizeSeasonalSlotConfigInput } from '../utils/seasonalThemeUtils';

let inflightPublicBrandFetch: Promise<PublicChannelBrandSnapshot | null> | null = null;
let hasFetchedPublicBrandOnce = false;

export type PublicBrandRpcProbeStatus = 'READY' | 'MISSING' | 'UNCONFIGURED';

function parseRpcPayload(raw: unknown): PublicChannelBrandSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const hasSeasonalConfig =
    obj.seasonalConfig !== null &&
    typeof obj.seasonalConfig === 'object' &&
    !Array.isArray(obj.seasonalConfig);

  const hasAnyField =
    typeof obj.channelName === 'string' ||
    typeof obj.channelSubtitle === 'string' ||
    typeof obj.channelLogoUrl === 'string' ||
    typeof obj.seasonalTheme === 'string' ||
    hasSeasonalConfig;
  if (!hasAnyField) return null;

  const clean = sanitizeBrandProfileInput({
    channelName: typeof obj.channelName === 'string' ? obj.channelName : undefined,
    channelSubtitle:
      typeof obj.channelSubtitle === 'string' ? obj.channelSubtitle : undefined,
    channelLogoUrl:
      typeof obj.channelLogoUrl === 'string' ? obj.channelLogoUrl : undefined,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
  });

  const seasonalTheme =
    typeof obj.seasonalTheme === 'string'
      ? normalizeSeasonalTheme(obj.seasonalTheme)
      : undefined;
  const seasonalConfig = hasSeasonalConfig
    ? sanitizeSeasonalSlotConfigInput(
        obj.seasonalConfig as Partial<SeasonalSlotConfig>,
        seasonalTheme
      )
    : undefined;

  return {
    channelName: clean.channelName,
    channelSubtitle: clean.channelSubtitle,
    channelLogoUrl: clean.channelLogoUrl,
    seasonalTheme,
    seasonalConfig,
    updatedAt: clean.updatedAt,
  };
}

/**
 * Fetches public display brand metadata (name, subtitle, logo URL) via
 * `get_public_channel_brand()` RPC before authentication so fresh browsers
 * render the active channel's branding immediately on the login screen.
 * Silently no-ops if the optional RPC is not yet installed.
 */
export async function fetchPublicChannelBrand(
  forceRefresh = false
): Promise<PublicChannelBrandSnapshot | null> {
  if (!forceRefresh && hasFetchedPublicBrandOnce) {
    return null;
  }
  if (inflightPublicBrandFetch) {
    return inflightPublicBrandFetch;
  }

  const client = getCmsSupabaseClient();
  if (!client) {
    return null;
  }

  inflightPublicBrandFetch = (async () => {
    try {
      const { data, error } = await client.rpc('get_public_channel_brand');
      hasFetchedPublicBrandOnce = true;
      if (error || !data) {
        return null;
      }
      const snapshot = parseRpcPayload(data);
      if (snapshot) {
        applyPublicChannelBrandSnapshot(snapshot);
      }
      return snapshot;
    } catch {
      return null;
    } finally {
      inflightPublicBrandFetch = null;
    }
  })();

  return inflightPublicBrandFetch;
}

/**
 * Checks whether the optional `get_public_channel_brand()` RPC is installed
 * in the connected Supabase project (used by Admin Brand Settings tab).
 */
export async function probePublicChannelBrandRpc(): Promise<PublicBrandRpcProbeStatus> {
  const client = getCmsSupabaseClient();
  if (!client) return 'UNCONFIGURED';
  try {
    const { error } = await client.rpc('get_public_channel_brand');
    if (error) {
      return 'MISSING';
    }
    return 'READY';
  } catch {
    return 'MISSING';
  }
}
