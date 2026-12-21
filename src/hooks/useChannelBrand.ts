import { useSyncExternalStore } from 'react';
import {
  ChannelBrandProfile,
  ChannelScriptTemplate,
} from '../types/channelBrand.types';
import {
  getActiveChannelBrand,
  getActiveScriptTemplate,
  resolveEffectiveLogoSrc,
  subscribeChannelBrand,
} from '../utils/channelBrandUtils';

export interface UseChannelBrandResult {
  brand: ChannelBrandProfile;
  scriptTemplate: ChannelScriptTemplate;
  logoSrc: string;
}

/**
 * Reactive brand & script template hook safe to call anywhere in the React tree
 * (including pre-login StudioAuthGate and PublicLegalPage outside CMSProvider).
 */
export function useChannelBrand(): UseChannelBrandResult {
  const brand = useSyncExternalStore(
    subscribeChannelBrand,
    getActiveChannelBrand,
    getActiveChannelBrand
  );
  const scriptTemplate = useSyncExternalStore(
    subscribeChannelBrand,
    getActiveScriptTemplate,
    getActiveScriptTemplate
  );

  return {
    brand,
    scriptTemplate,
    logoSrc: resolveEffectiveLogoSrc(brand.channelLogoUrl),
  };
}
