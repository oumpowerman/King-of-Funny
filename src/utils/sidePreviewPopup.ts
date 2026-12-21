export type SidePreviewOpenStatus =
  | 'OPENED_POPUP'
  | 'REUSED_POPUP'
  | 'OPENED_TAB'
  | 'BLOCKED'
  | 'INVALID_URL';

export interface SidePreviewOpenResult {
  status: SidePreviewOpenStatus;
  url: string;
}

const PREVIEW_WINDOW_NAME = 'rrl_original_clip_preview';
const TARGET_POPUP_WIDTH = 460;
const TARGET_POPUP_HEIGHT = 820;

let reusablePopupWindowRef: Window | null = null;

export function sanitizeExternalPreviewUrl(rawUrl?: string | null): string | null {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function shouldUseDesktopSidePopup(): boolean {
  if (typeof window === 'undefined') return false;
  const availWidth = window.screen?.availWidth ?? window.innerWidth;
  return availWidth >= 768;
}

function buildRightAlignedPortraitFeatures(): string {
  const availWidth = window.screen?.availWidth || window.innerWidth || 1280;
  const availHeight = window.screen?.availHeight || window.innerHeight || 900;
  const screenLeft =
    typeof window.screenLeft === 'number'
      ? window.screenLeft
      : window.screenX || 0;
  const screenTop =
    typeof window.screenTop === 'number'
      ? window.screenTop
      : window.screenY || 0;

  const width = Math.max(360, Math.min(TARGET_POPUP_WIDTH, availWidth - 32));
  const height = Math.max(520, Math.min(TARGET_POPUP_HEIGHT, availHeight - 48));
  const left = Math.round(screenLeft + Math.max(0, availWidth - width - 16));
  const top = Math.round(
    screenTop + Math.max(24, Math.floor((availHeight - height) / 2))
  );

  return [
    'popup=yes',
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    'resizable=yes',
    'scrollbars=yes',
  ].join(',');
}

/**
 * Opens an external clip URL in a single reusable, right-aligned portrait popup window (460x820)
 * on desktop screens so operators can review clips side-by-side without accumulating browser tabs.
 * Falls back cleanly to a standard external tab on narrow mobile screens.
 */
export function openUrlInReusableSidePopup(
  rawUrl?: string | null
): SidePreviewOpenResult {
  const safeUrl = sanitizeExternalPreviewUrl(rawUrl);
  if (!safeUrl || typeof window === 'undefined') {
    return { status: 'INVALID_URL', url: '' };
  }

  if (!shouldUseDesktopSidePopup()) {
    const tabWin = window.open(safeUrl, '_blank', 'noopener,noreferrer');
    if (!tabWin) {
      return { status: 'BLOCKED', url: safeUrl };
    }
    return { status: 'OPENED_TAB', url: safeUrl };
  }

  if (reusablePopupWindowRef && !reusablePopupWindowRef.closed) {
    try {
      reusablePopupWindowRef.location.href = safeUrl;
      reusablePopupWindowRef.focus();
      return { status: 'REUSED_POPUP', url: safeUrl };
    } catch {
      // Fall through to named window.open below if cross-origin handle throws
    }
  }

  const features = buildRightAlignedPortraitFeatures();
  const opened = window.open(safeUrl, PREVIEW_WINDOW_NAME, features);
  if (!opened) {
    return { status: 'BLOCKED', url: safeUrl };
  }

  try {
    opened.opener = null;
  } catch {
    // Ignore cross-origin opener restrictions
  }
  reusablePopupWindowRef = opened;

  try {
    opened.focus();
  } catch {
    // Ignore focus restrictions
  }

  return { status: 'OPENED_POPUP', url: safeUrl };
}
