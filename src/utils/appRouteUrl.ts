import type { ActiveNavTab } from '../context/cms/cms.types';
import type { LegalRouteKind } from '../constants/legalDocuments';
import { FEATURE_FLAGS } from '../constants/featureFlags';
import { isShareTargetSearch } from './episodeShareUrl';

export type AppGlobalModalSlug =
  | 'add-footage'
  | 'tags'
  | 'cooldown'
  | 'sync'
  | 'clear-clips'
  | 'drive-import'
  | 'sheet-import'
  | 'youtube-sync'
  | 'supabase-sync'
  | 'supabase-config'
  | 'batch-assign'
  | 'auth';

export type AppViewModalKey =
  | 'staging-studio'
  | 'duplicate-merge'
  | 'quick-drive'
  | 'line-oa'
  | 'drive-link-audit'
  | 'archive-categories'
  | 'archive-template'
  | 'archive-drive-import';

export type AppModalSlug = AppGlobalModalSlug | AppViewModalKey;

export interface AppRouteSnapshot {
  activeTab: ActiveNavTab;
  episodeId: string | null;
  clipId: string | null;
  previewId: string | null;
  sourceId: string | null;
  modalSlug: AppModalSlug | null;
}

export interface ParsedAppRoute extends AppRouteSnapshot {
  isShareTarget: boolean;
  needsCanonicalReplace: boolean;
}

export const TAB_TO_PATH: Record<ActiveNavTab, string> = {
  DASHBOARD: '/dashboard',
  E2E_PIPELINE: '/pipeline',
  FOOTAGE_LIBRARY: '/footage',
  SOURCE_SPLITTER: '/sources',
  EPISODE_BUILDER: '/builder',
  MASTER_ARCHIVE: '/archive',
  FOOTAGE_ACTIVITY: '/activity',
};

const PATH_TO_TAB: Record<string, ActiveNavTab> = {
  '/': 'DASHBOARD',
  '/dashboard': 'DASHBOARD',
  '/pipeline': 'E2E_PIPELINE',
  '/footage': 'FOOTAGE_LIBRARY',
  '/sources': 'SOURCE_SPLITTER',
  '/builder': 'EPISODE_BUILDER',
  '/archive': 'MASTER_ARCHIVE',
  '/activity': 'FOOTAGE_ACTIVITY',
};

const VALID_GLOBAL_MODALS = new Set<AppGlobalModalSlug>([
  'add-footage',
  'tags',
  'cooldown',
  'sync',
  'clear-clips',
  'drive-import',
  'sheet-import',
  'youtube-sync',
  'supabase-sync',
  'supabase-config',
  'batch-assign',
  'auth',
]);

const VALID_VIEW_MODALS = new Set<AppViewModalKey>([
  'staging-studio',
  'duplicate-merge',
  'quick-drive',
  'line-oa',
  'drive-link-audit',
  'archive-categories',
  'archive-template',
  'archive-drive-import',
]);

const FOOTAGE_VIEW_MODALS = new Set<AppViewModalKey>([
  'staging-studio',
  'duplicate-merge',
  'quick-drive',
  'line-oa',
  'drive-link-audit',
]);

const ARCHIVE_VIEW_MODALS = new Set<AppViewModalKey>([
  'archive-categories',
  'archive-template',
  'archive-drive-import',
]);

export const MANAGED_ROUTE_QUERY_KEYS = [
  'ep',
  'episode',
  'clip',
  'preview',
  'source',
  'modal',
] as const;

export function isAppViewModalKey(
  value: string | null | undefined
): value is AppViewModalKey {
  if (!value) return false;
  return VALID_VIEW_MODALS.has(value as AppViewModalKey);
}

export function isAppGlobalModalSlug(
  value: string | null | undefined
): value is AppGlobalModalSlug {
  if (!value) return false;
  return VALID_GLOBAL_MODALS.has(value as AppGlobalModalSlug);
}

export function isAppModalSlug(
  value: string | null | undefined
): value is AppModalSlug {
  return isAppGlobalModalSlug(value) || isAppViewModalKey(value);
}

function normalizePathname(rawPathname: string): string {
  const trimmed = (rawPathname || '/').trim().toLowerCase();
  if (!trimmed || trimmed === '/') return '/';
  const collapsed = trimmed.replace(/\/+$/, '');
  return collapsed || '/';
}

export function getPublicLegalRouteFromLocation(
  pathname?: string
): LegalRouteKind | null {
  const rawPathname =
    typeof pathname === 'string'
      ? pathname
      : typeof window !== 'undefined'
      ? window.location.pathname
      : '/';
  const normalized = normalizePathname(rawPathname);
  if (normalized === '/privacy' || normalized === '/privacy-policy') {
    return 'privacy';
  }
  if (normalized === '/terms' || normalized === '/terms-of-service') {
    return 'terms';
  }
  return null;
}

export function parseAppRouteFromLocation(
  pathname?: string,
  search?: string
): ParsedAppRoute {
  const rawPathname =
    typeof pathname === 'string'
      ? pathname
      : typeof window !== 'undefined'
      ? window.location.pathname
      : '/';
  const rawSearch =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
      ? window.location.search
      : '';

  if (isShareTargetSearch(rawSearch)) {
    return {
      activeTab: 'FOOTAGE_LIBRARY',
      episodeId: null,
      clipId: null,
      previewId: null,
      sourceId: null,
      modalSlug: 'add-footage',
      isShareTarget: true,
      needsCanonicalReplace: false,
    };
  }

  const normalizedPath = normalizePathname(rawPathname);
  const params = new URLSearchParams(rawSearch);

  const rawEp = (params.get('ep') || params.get('episode') || '').trim();
  const episodeId = rawEp || null;
  const clipId = params.get('clip')?.trim() || null;
  const previewId = params.get('preview')?.trim() || null;
  const rawSourceId = params.get('source')?.trim() || null;
  const sourceId = FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED ? rawSourceId : null;
  const rawModal = params.get('modal')?.trim().toLowerCase() || '';
  const modalSlug: AppModalSlug | null = isAppModalSlug(rawModal)
    ? rawModal
    : null;

  const matchedTab = PATH_TO_TAB[normalizedPath];
  const isArchivedSourceRoute =
    !FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && matchedTab === 'SOURCE_SPLITTER';
  let activeTab: ActiveNavTab = isArchivedSourceRoute
    ? 'DASHBOARD'
    : matchedTab || 'DASHBOARD';
  let needsCanonicalReplace =
    !matchedTab ||
    normalizedPath === '/' ||
    isArchivedSourceRoute ||
    (!FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && Boolean(rawSourceId));

  // Preserve compatibility with legacy `/?ep=EP-xxxx` links and view-specific modal links
  if (normalizedPath === '/' || !matchedTab) {
    if (episodeId) {
      activeTab = 'MASTER_ARCHIVE';
      needsCanonicalReplace = true;
    } else if (modalSlug && FOOTAGE_VIEW_MODALS.has(modalSlug as AppViewModalKey)) {
      activeTab = 'FOOTAGE_LIBRARY';
      needsCanonicalReplace = true;
    } else if (modalSlug && ARCHIVE_VIEW_MODALS.has(modalSlug as AppViewModalKey)) {
      activeTab = 'MASTER_ARCHIVE';
      needsCanonicalReplace = true;
    }
  } else {
    // If a view-specific modal is requested on the wrong tab path, align to its owning tab
    if (modalSlug && FOOTAGE_VIEW_MODALS.has(modalSlug as AppViewModalKey)) {
      if (activeTab !== 'FOOTAGE_LIBRARY') {
        activeTab = 'FOOTAGE_LIBRARY';
        needsCanonicalReplace = true;
      }
    } else if (modalSlug && ARCHIVE_VIEW_MODALS.has(modalSlug as AppViewModalKey)) {
      if (activeTab !== 'MASTER_ARCHIVE') {
        activeTab = 'MASTER_ARCHIVE';
        needsCanonicalReplace = true;
      }
    }
  }

  if (params.has('episode')) {
    needsCanonicalReplace = true;
  }

  return {
    activeTab,
    episodeId,
    clipId,
    previewId,
    sourceId,
    modalSlug,
    isShareTarget: false,
    needsCanonicalReplace,
  };
}

export function buildRelativeAppUrl(
  state: AppRouteSnapshot,
  existingSearch?: string
): string {
  const path = TAB_TO_PATH[state.activeTab] || '/dashboard';
  const params = new URLSearchParams(
    typeof existingSearch === 'string'
      ? existingSearch
      : typeof window !== 'undefined'
      ? window.location.search
      : ''
  );

  for (const key of MANAGED_ROUTE_QUERY_KEYS) {
    params.delete(key);
  }

  if (state.episodeId?.trim()) {
    params.set('ep', state.episodeId.trim());
  }
  if (state.clipId?.trim()) {
    params.set('clip', state.clipId.trim());
  }
  if (state.previewId?.trim()) {
    params.set('preview', state.previewId.trim());
  }
  if (state.sourceId?.trim()) {
    params.set('source', state.sourceId.trim());
  }
  if (state.modalSlug) {
    params.set('modal', state.modalSlug);
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function countActiveUrlModals(state: AppRouteSnapshot): number {
  let count = 0;
  if (state.episodeId) count += 1;
  if (state.clipId) count += 1;
  if (state.previewId) count += 1;
  if (state.sourceId) count += 1;
  if (state.modalSlug) count += 1;
  return count;
}

export function getViewModalSlugIfActive(
  modalSlug: AppModalSlug | null
): AppViewModalKey | null {
  return isAppViewModalKey(modalSlug) ? modalSlug : null;
}

export function getCurrentRelativeUrl(): string {
  if (typeof window === 'undefined') return '/dashboard';
  return `${window.location.pathname}${window.location.search}`;
}
