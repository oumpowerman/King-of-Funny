import { safeLocalStorageSet } from '../services/idbStorageService';
import releaseNotesData from './releaseNotes.json';

export type ReleaseNoteKind = 'feature' | 'improvement' | 'fix';

export type ReleaseNoteIconKey =
  | 'history'
  | 'user_avatar'
  | 'wrench'
  | 'shield_check'
  | 'sparkles';

export type ReleaseNoteActionTarget =
  | 'FOOTAGE_ACTIVITY'
  | 'MASTER_ARCHIVE'
  | 'OPEN_ACCOUNT'
  | 'OPEN_SYNC_CENTER';

export interface ReleaseNoteItem {
  id: string;
  kind: ReleaseNoteKind;
  title: string;
  description: string;
  iconKey: ReleaseNoteIconKey;
  actionTarget?: ReleaseNoteActionTarget;
  actionLabel?: string;
}

export interface ReleaseNoteEntry {
  /** Stable release identifier used to trigger auto-open once per device */
  id: string;
  version: string;
  releasedDateThai: string;
  headline: string;
  summary: string;
  items: ReleaseNoteItem[];
}

/**
 * Per-device UI preference key (never shared business state).
 * Tracks which release announcement this browser has already acknowledged.
 */
export const LAST_SEEN_RELEASE_STORAGE_KEY = 'rrl_cms_last_seen_release_id_v1';

/**
 * Ordered newest-first. Backed by src/constants/releaseNotes.json so Vite's
 * build manifest (/version.json) and the runtime What's New modal always share
 * the exact same version number, release ID, and headline.
 */
export const RELEASE_NOTES: ReleaseNoteEntry[] =
  releaseNotesData as ReleaseNoteEntry[];

export const LATEST_RELEASE_NOTE: ReleaseNoteEntry = RELEASE_NOTES[0];

export function getLastSeenReleaseId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(LAST_SEEN_RELEASE_STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function hasUnreadReleaseNote(): boolean {
  if (!LATEST_RELEASE_NOTE) return false;
  return getLastSeenReleaseId() !== LATEST_RELEASE_NOTE.id;
}

export function markLatestReleaseSeen(): void {
  if (!LATEST_RELEASE_NOTE) return;
  safeLocalStorageSet(LAST_SEEN_RELEASE_STORAGE_KEY, LATEST_RELEASE_NOTE.id);
}
