export interface RapidApiMediaCandidate {
  url?: string;
  downloadUrl?: string;
  link?: string;
  extension?: string;
  ext?: string;
  type?: string;
  quality?: string;
  qualityLabel?: string;
  videoAvailable?: boolean;
  audioAvailable?: boolean;
  is_audio?: boolean;
  mimeType?: string;
  itag?: number | string;
  bitrate?: number;
}

const AUDIO_EXTENSIONS = new Set(['mp3', 'm4a', 'opus', 'ogg', 'wav', 'aac', 'flac', 'weba']);
const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm', 'mkv', 'm4v', 'avi', '3gp']);

// Known YouTube muxed (video + audio) progressive itags
const YT_PROGRESSIVE_ITAGS = new Set([18, 22, 37, 38, 43, 59, 78]);

// Known YouTube video-only DASH itags (no audio track)
const YT_VIDEO_ONLY_ITAGS = new Set([
  133, 134, 135, 136, 137, 138, 160, 212, 213, 214, 215, 216, 217,
  242, 243, 244, 247, 248, 264, 266, 271, 272, 278, 298, 299,
  302, 303, 308, 313, 315, 330, 331, 332, 333, 334, 335, 336, 337,
  394, 395, 396, 397, 398, 399, 400, 401, 402, 571, 694, 695, 696,
  697, 698, 699, 700, 701, 702,
]);

// Known YouTube audio-only itags
const YT_AUDIO_ONLY_ITAGS = new Set([139, 140, 141, 171, 172, 249, 250, 251, 256, 258, 327, 328, 599, 600]);

export function isYouTubeUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'youtube.com' ||
    host.endsWith('.youtube.com') ||
    host === 'youtu.be' ||
    host.endsWith('.youtu.be')
  );
}

export function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  const pathParts = url.pathname.split('/').filter(Boolean);

  let rawId: string | null = null;
  if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
    rawId = pathParts[0] || null;
  } else if (pathParts[0] === 'watch') {
    rawId = url.searchParams.get('v');
  } else if (
    pathParts[0] === 'shorts' ||
    pathParts[0] === 'embed' ||
    pathParts[0] === 'live' ||
    pathParts[0] === 'v'
  ) {
    rawId = pathParts[1] || null;
  } else {
    rawId = url.searchParams.get('v');
  }

  if (!rawId) return null;
  const cleaned = rawId.trim();
  return /^[a-zA-Z0-9_-]{6,20}$/.test(cleaned) ? cleaned : null;
}

export function isFacebookUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'facebook.com' ||
    host.endsWith('.facebook.com') ||
    host === 'fb.watch' ||
    host.endsWith('.fb.watch') ||
    host === 'fb.gg' ||
    host.endsWith('.fb.gg') ||
    host === 'fb.com' ||
    host.endsWith('.fb.com') ||
    host === 'fb.me' ||
    host.endsWith('.fb.me')
  );
}

export function isInstagramUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am' ||
    host.endsWith('.instagr.am')
  );
}

export function isXOrThreadsUrl(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === 'x.com' ||
    host.endsWith('.x.com') ||
    host === 'twitter.com' ||
    host.endsWith('.twitter.com') ||
    host === 'threads.net' ||
    host.endsWith('.threads.net') ||
    host === 'threads.com' ||
    host.endsWith('.threads.com')
  );
}

export function isFacebookExpandableShareUrl(url: URL): boolean {
  if (!isFacebookUrl(url)) return false;
  const host = url.hostname.toLowerCase();
  if (
    host === 'fb.watch' ||
    host.endsWith('.fb.watch') ||
    host === 'fb.com' ||
    host.endsWith('.fb.com') ||
    host === 'fb.me' ||
    host.endsWith('.fb.me')
  ) {
    return true;
  }
  return /^\/share\/(?:r|v|p)\//i.test(url.pathname);
}

const FB_TRACKING_PARAMS = new Set([
  'mibextid',
  'rdid',
  'share_url',
  'fs',
  's',
  'sfnsn',
  'ref',
  'refsrc',
  'locale',
  'eav',
  'paipv',
  '__tn__',
  'fbclid',
]);

const IG_TRACKING_PARAMS = new Set(['igsh', 'igshid', 'img_index', 'fbclid']);
const X_THREADS_TRACKING_PARAMS = new Set(['s', 't', 'xmt', 'slof', 'igsh']);

function stripTrackingParams(
  parsed: URL,
  exactKeys: Set<string>,
  prefixPatterns: string[] = ['utm_']
): string {
  const cleaned = new URL(parsed.toString());
  const keysToDelete: string[] = [];
  for (const key of cleaned.searchParams.keys()) {
    const lower = key.toLowerCase();
    if (
      exactKeys.has(lower) ||
      prefixPatterns.some((prefix) => lower.startsWith(prefix))
    ) {
      keysToDelete.push(key);
    }
  }
  for (const key of keysToDelete) {
    cleaned.searchParams.delete(key);
  }
  cleaned.hash = '';
  return cleaned.toString();
}

/**
 * Strips noisy tracking query parameters across YouTube, Facebook, Instagram, X, and Threads
 * so RapidAPI extractors receive clean canonical URLs.
 */
export function normalizeSocialUrlForExtraction(parsed: URL): string {
  if (isYouTubeUrl(parsed)) {
    const videoId = extractYouTubeVideoId(parsed);
    if (!videoId) return parsed.toString();
    const isShorts = parsed.pathname.toLowerCase().startsWith('/shorts/');
    return isShorts
      ? `https://www.youtube.com/shorts/${videoId}`
      : `https://www.youtube.com/watch?v=${videoId}`;
  }

  if (isFacebookUrl(parsed)) {
    return stripTrackingParams(parsed, FB_TRACKING_PARAMS, ['utm_', '__cft__']);
  }

  if (isInstagramUrl(parsed)) {
    return stripTrackingParams(parsed, IG_TRACKING_PARAMS, ['utm_']);
  }

  if (isXOrThreadsUrl(parsed)) {
    return stripTrackingParams(parsed, X_THREADS_TRACKING_PARAMS, ['utm_']);
  }

  return parsed.toString();
}

/**
 * Safely expands Facebook mobile share/short links (`/share/r/`, `/share/v/`, `fb.watch`, `fb.com`, `fb.me`)
 * up to 4 hops, verifying every redirect hop through `assertAllowedUrl` and skipping Facebook login walls.
 */
export async function expandFacebookShareUrlSafely(
  initialUrl: URL,
  assertAllowedUrl: (rawUrl: string) => Promise<URL>
): Promise<URL> {
  if (!isFacebookExpandableShareUrl(initialUrl)) {
    return initialUrl;
  }

  let current = initialUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_000);

  try {
    for (let hop = 0; hop < 4; hop += 1) {
      const res = await fetch(current.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });

      if (res.status < 300 || res.status >= 400) {
        break;
      }

      const location = res.headers.get('location');
      if (!location) break;

      const resolvedRaw = new URL(location, current).toString();
      const validatedNext = await assertAllowedUrl(resolvedRaw);

      // Stop if Facebook redirects to a login wall or checkpoint; keep the previous valid URL
      if (/^\/(?:login|checkpoint|reg|recover)/i.test(validatedNext.pathname)) {
        break;
      }

      current = validatedNext;
      if (!isFacebookExpandableShareUrl(current)) {
        break;
      }
    }
  } catch {
    // Gracefully fall back to the last validated URL if timeout or non-allowed hop occurs
  } finally {
    clearTimeout(timer);
  }

  return current;
}

/**
 * Strictly validates an optional RapidAPI host env var to prevent SSRF.
 * Only permits standard RapidAPI marketplace hosts (`*.p.rapidapi.com`).
 */
export function assertAllowedRapidApiHost(rawHost: string): string {
  const cleaned = rawHost
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .toLowerCase();

  if (!/^[a-z0-9][a-z0-9.-]{1,120}\.p\.rapidapi\.com$/.test(cleaned)) {
    throw new Error(
      'RAPIDAPI_YOUTUBE_HOST ต้องเป็นโดเมนมาตรฐานของ RapidAPI (*.p.rapidapi.com) เท่านั้น'
    );
  }
  return cleaned;
}

function parseItagNumber(candidate: RapidApiMediaCandidate, url: string): number | null {
  if (typeof candidate.itag === 'number' && Number.isFinite(candidate.itag)) {
    return candidate.itag;
  }
  if (typeof candidate.itag === 'string' && /^\d+$/.test(candidate.itag.trim())) {
    return Number(candidate.itag.trim());
  }
  try {
    const parsed = new URL(url);
    const param = parsed.searchParams.get('itag');
    if (param && /^\d+$/.test(param)) {
      return Number(param);
    }
  } catch {
    // ignore invalid URL parse
  }
  return null;
}

function isGoogleVideoUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return host === 'googlevideo.com' || host.endsWith('.googlevideo.com');
  } catch {
    return false;
  }
}

function isDisallowedNonVideoCandidate(candidate: RapidApiMediaCandidate, url: string): boolean {
  const lowerUrl = url.toLowerCase();
  const ext = (candidate.extension || candidate.ext || '').trim().toLowerCase();
  const type = (candidate.type || '').trim().toLowerCase();
  const mime = (candidate.mimeType || '').trim().toLowerCase();
  const quality = (candidate.quality || candidate.qualityLabel || '').trim().toLowerCase();
  const itag = parseItagNumber(candidate, url);

  if (lowerUrl.includes('.m3u8') || ext === 'm3u8' || mime.includes('mpegurl')) {
    return true;
  }
  if (AUDIO_EXTENSIONS.has(ext) || IMAGE_EXTENSIONS.has(ext)) {
    return true;
  }
  if (type === 'audio' || type === 'image' || type === 'photo') {
    return true;
  }
  if (mime.startsWith('audio/') || mime.startsWith('image/')) {
    return true;
  }
  if (candidate.videoAvailable === false) {
    return true;
  }
  if (itag !== null && YT_AUDIO_ONLY_ITAGS.has(itag)) {
    return true;
  }
  if (/^audio\b|audio only/i.test(quality)) {
    return true;
  }
  // Note: Providers like "Social Download All In One" set `is_audio: true` on video entries
  // to indicate the video INCLUDES an audio track. Only reject when it is not explicitly a video.
  const isExplicitVideo =
    candidate.videoAvailable === true ||
    type === 'video' ||
    mime.startsWith('video/') ||
    VIDEO_EXTENSIONS.has(ext);
  if (candidate.is_audio === true && !isExplicitVideo) {
    return true;
  }
  return false;
}

function parseQualityHeight(candidate: RapidApiMediaCandidate): number {
  const q = `${candidate.quality || ''} ${candidate.qualityLabel || ''}`;
  const dimMatch = /(\d{3,4})\s*x\s*(\d{3,4})/i.exec(q);
  if (dimMatch) {
    return Math.min(Number(dimMatch[1]), Number(dimMatch[2]));
  }
  const match = /(\d{3,4})p/i.exec(q);
  if (match) return Number(match[1]);
  if (/hd|720/i.test(q)) return 720;
  if (/sd|360/i.test(q)) return 360;
  return 0;
}

function isDefinitelyVideoOnly(candidate: RapidApiMediaCandidate, url: string): boolean {
  if (candidate.audioAvailable === false) return true;
  const quality = `${candidate.quality || ''} ${candidate.qualityLabel || ''}`.toLowerCase();
  if (/no[_\s-]?audio|mute|video[_\s-]?only/i.test(quality)) return true;
  const itag = parseItagNumber(candidate, url);
  if (itag !== null && YT_VIDEO_ONLY_ITAGS.has(itag)) return true;
  return false;
}

function isLikelyProgressiveVideoWithAudio(
  candidate: RapidApiMediaCandidate,
  url: string
): boolean {
  if (isDefinitelyVideoOnly(candidate, url)) return false;
  if (candidate.audioAvailable === true || candidate.is_audio === true) return true;
  const itag = parseItagNumber(candidate, url);
  if (itag !== null && YT_PROGRESSIVE_ITAGS.has(itag)) return true;
  const mime = (candidate.mimeType || '').toLowerCase();
  if (mime.includes('video/mp4') && mime.includes('mp4a')) return true;
  // Non-YouTube social links (FB/IG/TikTok/X) usually return muxed video MP4 without explicit audioAvailable
  if (!isGoogleVideoUrl(url)) return true;
  return false;
}

/**
 * Produces a concise, secret-free diagnostic summary when every RapidAPI media entry is filtered out.
 */
export function summarizeRejectedMediaCandidates(
  medias: RapidApiMediaCandidate[]
): string {
  const summary = medias.slice(0, 4).map((m) => {
    const type = (m.type || '-').trim().toLowerCase();
    const ext = (m.extension || m.ext || '-').trim().toLowerCase();
    const flags: string[] = [];
    if (!(m.url || m.downloadUrl || m.link || '').trim()) flags.push('no-url');
    if (m.videoAvailable === false) flags.push('no-vid');
    if (m.is_audio === true) flags.push('is_audio');
    if ((m.url || '').toLowerCase().includes('.m3u8') || ext === 'm3u8') {
      flags.push('hls');
    }
    return `${type}/${ext}${flags.length ? `(${flags.join(',')})` : ''}`;
  });
  return `n=${medias.length}: ${summary.join(', ')}`;
}

/**
 * Filters out audio/image/HLS entries and ranks video stream URLs so that:
 * 1. Non-googlevideo (proxy/non-IP-bound) progressive MP4s come first
 * 2. Progressive MP4 with video + audio (HD 720p/1080p first, then 480p/360p like itag=18)
 * 3. Other progressive video streams
 * 4. Video-only streams only as last resort
 */
export function rankRapidApiMediaUrls(
  medias: RapidApiMediaCandidate[],
  maxCount = 8
): string[] {
  const scored: Array<{ url: string; score: number }> = [];
  const seen = new Set<string>();

  for (const media of medias) {
    const url = (media.url || media.downloadUrl || media.link || '').trim();
    if (!url || !/^https?:\/\//i.test(url)) continue;
    if (seen.has(url)) continue;
    if (isDisallowedNonVideoCandidate(media, url)) continue;
    seen.add(url);

    const ext = (media.extension || media.ext || '').trim().toLowerCase();
    const mime = (media.mimeType || '').toLowerCase();
    const quality = `${media.quality || ''} ${media.qualityLabel || ''}`.toLowerCase();
    const isMp4 = ext === 'mp4' || mime.includes('video/mp4') || /\.mp4(\?|$)/i.test(url);
    const isGoogleVideo = isGoogleVideoUrl(url);
    const progressive = isLikelyProgressiveVideoWithAudio(media, url);
    const videoOnly = isDefinitelyVideoOnly(media, url);
    const height = parseQualityHeight(media);
    const itag = parseItagNumber(media, url);

    let score = 0;

    // Strongest preference: progressive video + audio
    if (progressive) score += 40;
    else if (videoOnly) score -= 25;

    // Prefer non-IP-bound proxy URLs over direct googlevideo.com when both are progressive MP4
    if (!isGoogleVideo && isMp4 && progressive) score += 18;

    // Format preference
    if (isMp4) score += 14;
    else if (ext === 'webm' || mime.includes('webm')) score += 4;

    // Resolution preference: HD (720p–1080p) first, then SD (360p–480p) as reliable fallback
    if (height >= 720 && height <= 1080) score += 12;
    else if (height >= 480 && height < 720) score += 9;
    else if (height >= 360 && height < 480) score += 7;
    else if (height > 1080) score += 5; // 4K/1440p often large or adaptive

    if (itag === 22) score += 10; // YouTube 720p muxed MP4
    if (itag === 18) score += 6; // YouTube 360p muxed MP4 (most dependable fallback)
    if (/no_watermark|hd/i.test(quality)) score += 4;

    scored.push({ url, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxCount).map((entry) => entry.url);
}

/**
 * Recursively collects candidate video media objects/URLs from flexible YouTube RapidAPI JSON payloads
 * (supporting formats, adaptiveFormats, medias, videos, links, streams, url, downloadUrl, link).
 */
export function collectDownloadableUrlsFromUnknownPayload(
  payload: unknown,
  maxCount = 8
): string[] {
  const candidates: RapidApiMediaCandidate[] = [];
  const visited = new Set<unknown>();

  const walk = (node: unknown, depth: number) => {
    if (depth > 6 || !node || typeof node !== 'object') return;
    if (visited.has(node)) return;
    visited.add(node);

    if (Array.isArray(node)) {
      for (const item of node) {
        if (typeof item === 'string' && /^https?:\/\//i.test(item.trim())) {
          candidates.push({ url: item.trim() });
        } else {
          walk(item, depth + 1);
        }
      }
      return;
    }

    const record = node as Record<string, unknown>;
    const directUrl =
      typeof record.url === 'string'
        ? record.url
        : typeof record.downloadUrl === 'string'
        ? record.downloadUrl
        : typeof record.link === 'string'
        ? record.link
        : undefined;

    if (directUrl && /^https?:\/\//i.test(directUrl.trim())) {
      candidates.push({
        url: directUrl.trim(),
        extension:
          typeof record.extension === 'string'
            ? record.extension
            : typeof record.ext === 'string'
            ? record.ext
            : undefined,
        type: typeof record.type === 'string' ? record.type : undefined,
        quality:
          typeof record.quality === 'string'
            ? record.quality
            : typeof record.qualityLabel === 'string'
            ? record.qualityLabel
            : undefined,
        qualityLabel:
          typeof record.qualityLabel === 'string'
            ? record.qualityLabel
            : undefined,
        mimeType:
          typeof record.mimeType === 'string' ? record.mimeType : undefined,
        itag:
          typeof record.itag === 'number' || typeof record.itag === 'string'
            ? record.itag
            : undefined,
        videoAvailable:
          typeof record.videoAvailable === 'boolean'
            ? record.videoAvailable
            : typeof record.hasVideo === 'boolean'
            ? record.hasVideo
            : undefined,
        audioAvailable:
          typeof record.audioAvailable === 'boolean'
            ? record.audioAvailable
            : typeof record.hasAudio === 'boolean'
            ? record.hasAudio
            : undefined,
        is_audio:
          typeof record.is_audio === 'boolean' ? record.is_audio : undefined,
      });
    }

    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') {
        walk(value, depth + 1);
      }
    }
  };

  walk(payload, 0);
  return rankRapidApiMediaUrls(candidates, maxCount);
}
