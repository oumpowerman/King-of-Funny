import type { Episode } from '../types/episode.types';

export const EPISODE_QUERY_PARAM = 'ep';
const EPISODE_ALIAS_PARAMS = ['ep', 'episode'] as const;
const TRANSIENT_SHARE_TARGET_PARAMS = [
  'share-target',
  'url',
  'text',
  'title',
] as const;

/**
 * Checks whether the current URL search string is a Web Share Target launch.
 */
export function isShareTargetSearch(search?: string): boolean {
  if (typeof window === 'undefined' && typeof search !== 'string') {
    return false;
  }
  const raw = typeof search === 'string' ? search : window.location.search;
  const params = new URLSearchParams(raw);
  return (
    params.get('share-target') === '1' ||
    Boolean(params.get('url')) ||
    Boolean(params.get('text'))
  );
}

/**
 * Reads an episode ID deep-link from `?ep=EP-0217` (or `?episode=EP-0217`).
 */
export function readEpisodeIdFromLocation(search?: string): string | null {
  if (typeof window === 'undefined' && typeof search !== 'string') {
    return null;
  }
  const raw = typeof search === 'string' ? search : window.location.search;
  if (!raw || isShareTargetSearch(raw)) return null;

  const params = new URLSearchParams(raw);
  for (const key of EPISODE_ALIAS_PARAMS) {
    const val = params.get(key)?.trim();
    if (val) {
      return val;
    }
  }
  return null;
}

/**
 * Finds an episode by exact ID first, falling back to case-insensitive match.
 */
export function findEpisodeByIdCaseInsensitive(
  episodes: Episode[],
  targetId: string | null
): Episode | null {
  const clean = (targetId || '').trim();
  if (!clean) return null;

  const exact = episodes.find((ep) => ep.id === clean);
  if (exact) return exact;

  const lower = clean.toLowerCase();
  return episodes.find((ep) => ep.id.trim().toLowerCase() === lower) || null;
}

/**
 * Builds a clean, canonical shareable URL that opens directly onto the specified episode.
 */
export function buildEpisodeShareUrl(episodeId: string): string {
  const cleanId = episodeId.trim();
  if (typeof window === 'undefined') {
    return `/archive?${EPISODE_QUERY_PARAM}=${encodeURIComponent(cleanId)}`;
  }

  const url = new URL(window.location.href);
  url.pathname = '/archive';
  url.hash = '';

  // Remove transient params, alias params & other modal params so the shared link stays crisp
  for (const key of TRANSIENT_SHARE_TARGET_PARAMS) {
    url.searchParams.delete(key);
  }
  for (const key of EPISODE_ALIAS_PARAMS) {
    url.searchParams.delete(key);
  }
  url.searchParams.delete('clip');
  url.searchParams.delete('preview');
  url.searchParams.delete('source');
  url.searchParams.delete('modal');
  url.searchParams.set(EPISODE_QUERY_PARAM, cleanId);

  return url.toString();
}

/**
 * Synchronizes the currently open episode ID into the browser address bar
 * without reloading the page so copying the address bar directly also works.
 */
export function syncEpisodeIdToUrl(episodeId: string | null): void {
  if (typeof window === 'undefined') return;
  if (isShareTargetSearch(window.location.search)) return;

  const url = new URL(window.location.href);
  const currentEp = url.searchParams.get(EPISODE_QUERY_PARAM);
  const nextEp = episodeId?.trim() || null;

  if (nextEp) {
    if (currentEp === nextEp && !url.searchParams.has('episode')) return;
    url.searchParams.delete('episode');
    url.searchParams.set(EPISODE_QUERY_PARAM, nextEp);
  } else {
    if (!url.searchParams.has(EPISODE_QUERY_PARAM) && !url.searchParams.has('episode')) {
      return;
    }
    url.searchParams.delete(EPISODE_QUERY_PARAM);
    url.searchParams.delete('episode');
  }

  const nextRelative = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, document.title, nextRelative);
}

/**
 * Copies text to clipboard using Navigator Clipboard API with a fallback textarea
 * for iframe / iOS Safari environments.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
