/**
 * Client-side Studio Profile Avatar Processor & Strict URL Validator
 * - Accepts JPEG, PNG, WebP up to 5 MB
 * - Center-crops to 1:1 square and scales to 160x160px on an offscreen canvas
 *   (automatically strips EXIF metadata and any non-pixel payloads)
 * - Outputs a compact WebP (or JPEG fallback) data URL (~8–18 KB)
 */

const MAX_INPUT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_OUTPUT_BLOB_BYTES = 256 * 1024; // 256 KB (bucket cap is 512 KB)
const TARGET_AVATAR_PX = 256;
const MAX_AVATAR_DATA_URL_LENGTH = 65_000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const UNSAFE_URL_CHARS_REGEX = /[\s<>"'\\]/;

export type AvatarRotationDeg = 0 | 90 | 180 | 270;

export interface AvatarCropTransform {
  offsetX: number;
  offsetY: number;
  zoom: number;
  rotation: AvatarRotationDeg;
}

export const DEFAULT_AVATAR_CROP_TRANSFORM: AvatarCropTransform = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  rotation: 0,
};

export interface ProcessedAvatarBlob {
  blob: Blob;
  contentType: 'image/webp' | 'image/jpeg';
  extension: 'webp' | 'jpg';
}

export interface DeferredAvatarDraft {
  sourceFile: File;
  crop: AvatarCropTransform;
  processed: ProcessedAvatarBlob;
  previewUrl: string;
}

export function isLegacyBase64AvatarUrl(
  value: string | null | undefined
): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH &&
    SAFE_DATA_IMAGE_REGEX.test(trimmed)
  );
}

export function isSafeAvatarUrl(
  value: string | null | undefined
): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (isLegacyBase64AvatarUrl(trimmed)) {
    return true;
  }
  if (
    trimmed.length <= 2048 &&
    trimmed.startsWith('https://') &&
    !UNSAFE_URL_CHARS_REGEX.test(trimmed)
  ) {
    try {
      const parsed = new URL(trimmed);
      return (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        Boolean(parsed.hostname)
      );
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Display-only validator for `<StudioMemberAvatar />`.
 * Accepts persisted safe URLs plus same-origin local `blob:` preview URLs
 * created during deferred avatar cropping (never accepted for cloud storage).
 */
export function isSafeAvatarDisplayUrl(
  value: string | null | undefined
): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:')) {
    if (typeof window === 'undefined') return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'blob:' && parsed.origin === window.location.origin;
    } catch {
      return false;
    }
  }
  return isSafeAvatarUrl(trimmed);
}

export function validateAvatarSourceFile(file: File): void {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5 MB');
  }
}

export function getRotatedImageDimensions(
  naturalWidth: number,
  naturalHeight: number,
  rotation: AvatarRotationDeg
): { width: number; height: number } {
  if (rotation === 90 || rotation === 270) {
    return { width: naturalHeight, height: naturalWidth };
  }
  return { width: naturalWidth, height: naturalHeight };
}

export function getCropCoverScale(
  naturalWidth: number,
  naturalHeight: number,
  rotation: AvatarRotationDeg,
  viewportSize: number
): number {
  const { width, height } = getRotatedImageDimensions(
    naturalWidth,
    naturalHeight,
    rotation
  );
  if (width <= 0 || height <= 0 || viewportSize <= 0) return 1;
  return Math.max(viewportSize / width, viewportSize / height);
}

export function clampAvatarCropOffset(
  offsetX: number,
  offsetY: number,
  zoom: number,
  rotation: AvatarRotationDeg,
  naturalWidth: number,
  naturalHeight: number,
  viewportSize: number
): { offsetX: number; offsetY: number } {
  const clampedZoom = Math.min(3, Math.max(1, zoom));
  const coverScale = getCropCoverScale(
    naturalWidth,
    naturalHeight,
    rotation,
    viewportSize
  );
  const { width, height } = getRotatedImageDimensions(
    naturalWidth,
    naturalHeight,
    rotation
  );
  const renderedW = width * coverScale * clampedZoom;
  const renderedH = height * coverScale * clampedZoom;
  const maxX = Math.max(0, (renderedW - viewportSize) / 2);
  const maxY = Math.max(0, (renderedH - viewportSize) / 2);
  return {
    offsetX: Math.min(maxX, Math.max(-maxX, offsetX)),
    offsetY: Math.min(maxY, Math.max(-maxY, offsetY)),
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองเลือกไฟล์อื่น'));
    };
    img.src = objectUrl;
  });
}

async function renderSquareAvatarCanvas(file: File): Promise<HTMLCanvasElement> {
  validateAvatarSourceFile(file);

  const img = await loadImageFromFile(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (srcWidth < 16 || srcHeight < 16) {
    throw new Error('ขนาดรูปภาพเล็กเกินไป กรุณาเลือกรูปที่ชัดเจนกว่านี้');
  }

  const squareSize = Math.min(srcWidth, srcHeight);
  const sx = Math.floor((srcWidth - squareSize) / 2);
  const sy = Math.floor((srcHeight - squareSize) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = TARGET_AVATAR_PX;
  canvas.height = TARGET_AVATAR_PX;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการย่อขนาดรูปภาพ');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    img,
    sx,
    sy,
    squareSize,
    squareSize,
    0,
    0,
    TARGET_AVATAR_PX,
    TARGET_AVATAR_PX
  );

  return canvas;
}

function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function encodeCanvasToAvatarBlob(
  canvas: HTMLCanvasElement
): Promise<ProcessedAvatarBlob> {
  let blob = await encodeCanvasToBlob(canvas, 'image/webp', 0.84);
  if (blob && blob.type === 'image/webp' && blob.size <= MAX_OUTPUT_BLOB_BYTES) {
    return { blob, contentType: 'image/webp', extension: 'webp' };
  }

  blob = await encodeCanvasToBlob(canvas, 'image/jpeg', 0.85);
  if (blob && blob.size > MAX_OUTPUT_BLOB_BYTES) {
    blob = await encodeCanvasToBlob(canvas, 'image/jpeg', 0.72);
  }

  if (!blob || blob.size === 0 || blob.size > MAX_OUTPUT_BLOB_BYTES) {
    throw new Error('ไม่สามารถประมวลผลรูปโปรไฟล์ได้ กรุณาลองเลือกรูปอื่น');
  }

  return { blob, contentType: 'image/jpeg', extension: 'jpg' };
}

/**
 * Renders the user-adjusted crop (pan, zoom, 90° rotation) onto a clean
 * square Canvas (stripping EXIF/metadata) and encodes to WebP/JPEG Blob.
 */
export async function renderCroppedAvatarToBlob(
  img: HTMLImageElement,
  crop: AvatarCropTransform,
  viewportSize: number,
  outputSize = TARGET_AVATAR_PX
): Promise<ProcessedAvatarBlob> {
  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (naturalWidth < 16 || naturalHeight < 16) {
    throw new Error('ขนาดรูปภาพเล็กเกินไป กรุณาเลือกรูปที่ชัดเจนกว่านี้');
  }

  const clampedZoom = Math.min(3, Math.max(1, crop.zoom));
  const clampedOffset = clampAvatarCropOffset(
    crop.offsetX,
    crop.offsetY,
    clampedZoom,
    crop.rotation,
    naturalWidth,
    naturalHeight,
    viewportSize
  );
  const coverScale = getCropCoverScale(
    naturalWidth,
    naturalHeight,
    crop.rotation,
    viewportSize
  );
  const ratio = outputSize / viewportSize;
  const totalScale = coverScale * clampedZoom * ratio;

  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลรูปภาพ');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.save();
  ctx.translate(
    outputSize / 2 + clampedOffset.offsetX * ratio,
    outputSize / 2 + clampedOffset.offsetY * ratio
  );
  ctx.rotate((crop.rotation * Math.PI) / 180);
  ctx.scale(totalScale, totalScale);
  ctx.drawImage(img, -naturalWidth / 2, -naturalHeight / 2);
  ctx.restore();

  return encodeCanvasToAvatarBlob(canvas);
}

export async function processAvatarImageToBlob(
  file: File
): Promise<ProcessedAvatarBlob> {
  const canvas = await renderSquareAvatarCanvas(file);
  return encodeCanvasToAvatarBlob(canvas);
}

export async function processAvatarImageFile(file: File): Promise<string> {
  const canvas = await renderSquareAvatarCanvas(file);

  let encoded = canvas.toDataURL('image/webp', 0.82);
  if (!encoded.startsWith('data:image/webp;base64,')) {
    encoded = canvas.toDataURL('image/jpeg', 0.84);
  }
  if (encoded.length > MAX_AVATAR_DATA_URL_LENGTH) {
    encoded = canvas.toDataURL('image/jpeg', 0.72);
  }

  if (!isSafeAvatarUrl(encoded)) {
    throw new Error('ไม่สามารถประมวลผลรูปโปรไฟล์ได้ กรุณาลองเลือกรูปอื่น');
  }

  return encoded;
}

export function blobToSafeAvatarDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!isSafeAvatarUrl(result)) {
        reject(new Error('รูปโปรไฟล์มีขนาดใหญ่เกินกำหนดสำหรับโหมดสำรอง'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () =>
      reject(new Error('ไม่สามารถอ่านไฟล์รูปโปรไฟล์ที่ครอปแล้วได้'));
    reader.readAsDataURL(blob);
  });
}

export function dataUrlToAvatarBlob(
  dataUrl: string
): { blob: Blob; contentType: 'image/webp' | 'image/jpeg' | 'image/png'; extension: 'webp' | 'jpg' | 'png' } | null {
  if (!isLegacyBase64AvatarUrl(dataUrl)) return null;
  const match = dataUrl.trim().match(/^data:(image\/(webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;

  const contentType = match[1] as 'image/webp' | 'image/jpeg' | 'image/png';
  const subtype = match[2];
  const base64Payload = match[3];
  const binary = atob(base64Payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_OUTPUT_BLOB_BYTES) {
    return null;
  }
  const extension: 'webp' | 'jpg' | 'png' =
    subtype === 'webp' ? 'webp' : subtype === 'png' ? 'png' : 'jpg';
  return {
    blob: new Blob([bytes], { type: contentType }),
    contentType,
    extension,
  };
}
