export interface ParsedLineFootageCommand {
  type: 'ADD_FOOTAGE' | 'CHECK_QUEUE' | 'HELP' | 'IGNORE';
  originalUrl?: string;
  title?: string;
  mascotNotes?: string;
}

const MAX_COMMAND_LENGTH = 2000;

function sanitizeWebUrl(rawUrl: string): string | null {
  const candidate = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Parses a raw text message from LINE OA into a structured command.
 * Supports:
 * - "#ฟุต https://vt.tiktok.com/xxx"
 * - "#ฟุต ชื่อคลิป https://vt.tiktok.com/xxx"
 * - "#ฟุต ชื่อคลิป https://vt.tiktok.com/xxx โน้ต: ขยี้มุกตอนจบ"
 * - "#เช็คฟุต" / "#คิวฟุต"
 * - "#วิธีใช้ฟุต"
 */
export function parseLineFootageCommand(rawText: string): ParsedLineFootageCommand {
  const text = (rawText || '').trim().slice(0, MAX_COMMAND_LENGTH);
  if (!text) return { type: 'IGNORE' };

  if (/^#(เช็คฟุต|คิวฟุต|check)/i.test(text)) {
    return { type: 'CHECK_QUEUE' };
  }

  if (/^#(วิธีใช้ฟุต|help)/i.test(text)) {
    return { type: 'HELP' };
  }

  if (!/^#(ฟุต|คลิป|ft|clip)\b/i.test(text)) {
    return { type: 'IGNORE' };
  }

  const body = text.replace(/^#(ฟุต|คลิป|ft|clip)\s*/i, '').trim();

  const urlMatch = body.match(/(https?:\/\/[^\s]+|www\.[^\s]+)/i);
  if (!urlMatch) {
    return { type: 'HELP' };
  }

  const rawUrl = urlMatch[0];
  const normalizedUrl = sanitizeWebUrl(rawUrl);
  if (!normalizedUrl) {
    return { type: 'HELP' };
  }

  const withoutUrl = body.replace(rawUrl, ' ').trim();
  let titlePart = withoutUrl;
  let mascotNotes = '';

  const noteMatch = withoutUrl.match(/(?:โน้ต|มุก|พากย์|note)\s*[:：]\s*(.+)$/i);
  if (noteMatch && noteMatch.index !== undefined) {
    mascotNotes = noteMatch[1].trim();
    titlePart = withoutUrl.slice(0, noteMatch.index).trim();
  }

  const cleanTitle = titlePart.replace(/^[-–—:\s]+|[-–—:\s]+$/g, '').trim();

  let finalTitle = cleanTitle;
  if (!finalTitle) {
    if (/tiktok\.com/i.test(normalizedUrl)) {
      finalTitle = 'คลิปจาก TikTok (ส่งผ่าน LINE)';
    } else if (/youtube\.com|youtu\.be/i.test(normalizedUrl)) {
      finalTitle = 'คลิปจาก YouTube (ส่งผ่าน LINE)';
    } else if (
      /facebook\.com|fb\.watch|fb\.gg|fb\.com|fb\.me/i.test(normalizedUrl)
    ) {
      finalTitle = 'คลิปจาก Facebook (ส่งผ่าน LINE)';
    } else if (/instagram\.com|instagr\.am/i.test(normalizedUrl)) {
      finalTitle = 'คลิปจาก Instagram (ส่งผ่าน LINE)';
    } else if (/threads\.(?:net|com)/i.test(normalizedUrl)) {
      finalTitle = 'คลิปจาก Threads (ส่งผ่าน LINE)';
    } else if (/(?:^|\/\/|\.)(?:x|twitter)\.com/i.test(normalizedUrl)) {
      finalTitle = 'คลิปจาก X (ส่งผ่าน LINE)';
    } else {
      finalTitle = 'คลิปจาก LINE รอตั้งชื่อ';
    }
  }

  return {
    type: 'ADD_FOOTAGE',
    originalUrl: normalizedUrl,
    title: finalTitle.slice(0, 160),
    mascotNotes: (
      mascotNotes || 'ส่งลิงก์ผ่าน LINE OA (รอโหลดไฟล์ขึ้น Google Drive)'
    ).slice(0, 500),
  };
}
