/**
 * Client-side Studio Profile Avatar Processor & Strict URL Validator
 * - Accepts JPEG, PNG, WebP up to 5 MB
 * - Center-crops to 1:1 square and scales to 160x160px on an offscreen canvas
 *   (automatically strips EXIF metadata and any non-pixel payloads)
 * - Outputs a compact WebP (or JPEG fallback) data URL (~8–18 KB)
 */

const MAX_INPUT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const TARGET_AVATAR_PX = 160;
const MAX_AVATAR_DATA_URL_LENGTH = 65_000;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function isSafeAvatarUrl(
  value: string | null | undefined
): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.length <= MAX_AVATAR_DATA_URL_LENGTH && SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return true;
  }
  if (trimmed.length <= 2048 && trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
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

export async function processAvatarImageFile(file: File): Promise<string> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP เท่านั้น');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5 MB');
  }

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

  // Prefer compact WebP; fall back cleanly to JPEG if browser encodes PNG instead of WebP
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
