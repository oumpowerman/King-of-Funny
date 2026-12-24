import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getSeasonalThemeDefinition,
  SEASONAL_MUTE_STORAGE_KEY,
} from '../constants/seasonalThemes';
import {
  CustomSeasonalThemeConfig,
  ResolvedSeasonalMatch,
  SeasonalParticleIntensity,
  SeasonalSlotConfig,
  SeasonalThemeDefinition,
  SeasonalThemeId,
} from '../types/seasonalTheme.types';
import {
  getActiveSeasonalConfig,
  subscribeChannelBrand,
} from '../utils/channelBrandUtils';
import {
  getLocalCalendarDateKey,
  resolveScheduledSeasonalTheme,
} from '../utils/seasonalThemeUtils';

function readStoredSeasonalMute(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SEASONAL_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function applySeasonalThemeToDocument(
  definition: SeasonalThemeDefinition
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.festival = definition.dataAttrValue;
  root.style.setProperty('--seasonal-primary', definition.iosGlassPalette.primaryHex);
  root.style.setProperty('--seasonal-secondary', definition.iosGlassPalette.secondaryHex);
  root.style.setProperty('--seasonal-accent', definition.iosGlassPalette.accentHex);
}

interface SeasonalThemeContextValue {
  /** Full cloud seasonal config including schedules, intensity, and custom theme */
  seasonalConfig: SeasonalSlotConfig;
  /** Resolved match from calendar schedule or manual selection */
  scheduleMatch: ResolvedSeasonalMatch;
  /** Global festival resolved for today (before per-device mute) */
  activeFestival: SeasonalThemeId;
  /** Effective festival after applying per-device local mute preference */
  effectiveFestival: SeasonalThemeId;
  /** Resolved visual definition (handles CUSTOM color/text overrides seamlessly) */
  activeDefinition: SeasonalThemeDefinition;
  particleIntensity: SeasonalParticleIntensity;
  customTheme: CustomSeasonalThemeConfig;
  isFestivalEnabledByAdmin: boolean;
  isLocallyHidden: boolean;
  isEffectivelyVisible: boolean;
  setLocallyHidden: (hidden: boolean) => void;
  toggleLocallyHidden: () => void;
}

const initialConfig = getActiveSeasonalConfig();
const initialMatch = resolveScheduledSeasonalTheme(initialConfig);
const initialDefinition = getSeasonalThemeDefinition(
  initialMatch.activeTheme,
  initialConfig.customTheme
);

const SeasonalThemeContext = createContext<SeasonalThemeContextValue>({
  seasonalConfig: initialConfig,
  scheduleMatch: initialMatch,
  activeFestival: initialMatch.activeTheme,
  effectiveFestival: initialMatch.activeTheme,
  activeDefinition: initialDefinition,
  particleIntensity: initialConfig.particleIntensity,
  customTheme: initialConfig.customTheme,
  isFestivalEnabledByAdmin: false,
  isLocallyHidden: false,
  isEffectivelyVisible: false,
  setLocallyHidden: () => undefined,
  toggleLocallyHidden: () => undefined,
});

export const SeasonalThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [seasonalConfig, setSeasonalConfig] = useState<SeasonalSlotConfig>(() =>
    getActiveSeasonalConfig()
  );
  const [todayDateKey, setTodayDateKey] = useState<string>(() =>
    getLocalCalendarDateKey()
  );
  const [isLocallyHidden, setIsLocallyHiddenState] = useState<boolean>(() =>
    readStoredSeasonalMute()
  );

  useEffect(() => {
    setSeasonalConfig(getActiveSeasonalConfig());
    return subscribeChannelBrand(() => {
      setSeasonalConfig(getActiveSeasonalConfig());
    });
  }, []);

  // Keep calendar date key fresh if a studio monitor stays open past midnight
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = window.setInterval(() => {
      const nextKey = getLocalCalendarDateKey();
      setTodayDateKey((prev) => (prev === nextKey ? prev : nextKey));
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== SEASONAL_MUTE_STORAGE_KEY) return;
      setIsLocallyHiddenState(event.newValue === '1');
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const scheduleMatch = useMemo(
    () => resolveScheduledSeasonalTheme(seasonalConfig, todayDateKey),
    [seasonalConfig, todayDateKey]
  );

  const activeFestival = scheduleMatch.activeTheme;
  const isFestivalEnabledByAdmin = activeFestival !== 'NONE';
  const effectiveFestival: SeasonalThemeId =
    isFestivalEnabledByAdmin && !isLocallyHidden ? activeFestival : 'NONE';
  const isEffectivelyVisible = effectiveFestival !== 'NONE';

  const activeDefinition = useMemo(
    () => getSeasonalThemeDefinition(effectiveFestival, seasonalConfig.customTheme),
    [effectiveFestival, seasonalConfig.customTheme]
  );

  useEffect(() => {
    applySeasonalThemeToDocument(activeDefinition);
  }, [activeDefinition]);

  const setLocallyHidden = useCallback((hidden: boolean) => {
    setIsLocallyHiddenState(hidden);
    try {
      if (hidden) {
        window.localStorage.setItem(SEASONAL_MUTE_STORAGE_KEY, '1');
      } else {
        window.localStorage.removeItem(SEASONAL_MUTE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  const toggleLocallyHidden = useCallback(() => {
    setIsLocallyHiddenState((prev) => {
      const next = !prev;
      try {
        if (next) {
          window.localStorage.setItem(SEASONAL_MUTE_STORAGE_KEY, '1');
        } else {
          window.localStorage.removeItem(SEASONAL_MUTE_STORAGE_KEY);
        }
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const value = useMemo<SeasonalThemeContextValue>(
    () => ({
      seasonalConfig,
      scheduleMatch,
      activeFestival,
      effectiveFestival,
      activeDefinition,
      particleIntensity: seasonalConfig.particleIntensity,
      customTheme: seasonalConfig.customTheme,
      isFestivalEnabledByAdmin,
      isLocallyHidden,
      isEffectivelyVisible,
      setLocallyHidden,
      toggleLocallyHidden,
    }),
    [
      seasonalConfig,
      scheduleMatch,
      activeFestival,
      effectiveFestival,
      activeDefinition,
      isFestivalEnabledByAdmin,
      isLocallyHidden,
      isEffectivelyVisible,
      setLocallyHidden,
      toggleLocallyHidden,
    ]
  );

  return (
    <SeasonalThemeContext.Provider value={value}>
      {children}
    </SeasonalThemeContext.Provider>
  );
};

export function useSeasonalTheme(): SeasonalThemeContextValue {
  return useContext(SeasonalThemeContext);
}
