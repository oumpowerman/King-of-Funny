import { Episode, EpisodeRankingSlot } from '../types/episode.types';
import { ComputedFootage, Footage } from '../types/footage.types';
import { CategoryTag } from '../types/tag.types';
import {
  ChannelScriptTemplate,
  ScriptDateEra,
} from '../types/channelBrand.types';
import {
  getActiveScriptTemplate,
  sanitizeScriptTemplateInput,
} from './channelBrandUtils';

/**
 * Extracts default rankTitle (ชื่อฟุต) and punchlineNote (คำสร้อย) from a Footage item.
 */
export function extractDefaultRankFields(
  footage: ComputedFootage | Footage | null | undefined
): { rankTitle: string; punchlineNote: string } {
  if (!footage) {
    return { rankTitle: '', punchlineNote: '' };
  }

  const rawTitle = (footage.title || '')
    .replace(/^FT-\d+[\s_-]*/i, '')
    .trim();
  const rawNotes = (footage.mascotNotes || '').trim();

  let rankTitle =
    typeof footage.rankTitle === 'string' && footage.rankTitle.trim()
      ? footage.rankTitle.trim()
      : rawTitle;
  let punchlineNote = '';

  if (rawNotes) {
    const rankMatch = rawNotes.match(/ชื่ออันดับ\s*:\s*([^·|\n]+)/i);
    const punchMatch = rawNotes.match(/คำสร้อย\s*:\s*([^·|\n]+)/i);

    if (
      (!footage.rankTitle || !footage.rankTitle.trim()) &&
      rankMatch &&
      rankMatch[1].trim() &&
      rankMatch[1].trim() !== '-'
    ) {
      rankTitle = rankMatch[1].trim();
    }
    if (punchMatch && punchMatch[1].trim() && punchMatch[1].trim() !== '-') {
      punchlineNote = punchMatch[1].trim();
    } else if (
      !rankMatch &&
      !punchMatch &&
      !rawNotes.startsWith('ซิงค์จากตาราง') &&
      !rawNotes.startsWith('EP:') &&
      !rawNotes.startsWith('ส่งลิงก์ผ่าน LINE OA') &&
      !rawNotes.startsWith('บันทึกด่วนจาก')
    ) {
      punchlineNote = rawNotes;
    }
  }

  // Explicit footage.punchlineNote takes highest priority on the Footage item (even if intentionally cleared to '')
  if (typeof footage.punchlineNote === 'string') {
    punchlineNote = footage.punchlineNote.trim();
  }

  return {
    rankTitle: rankTitle || rawTitle,
    punchlineNote,
  };
}

/**
 * Builds synchronized Footage field updates when editing rankTitle, punchlineNote, or mascotNotes
 * so that both structured fields (footage.punchlineNote / footage.rankTitle) and footage.mascotNotes stay in harmony.
 */
export function buildFootageCatchphraseUpdate(
  footage: ComputedFootage | Footage,
  updates: {
    rankTitle?: string;
    punchlineNote?: string;
    mascotNotes?: string;
  }
): Partial<Footage> {
  const currentDefaults = extractDefaultRankFields(footage);
  const nextRankTitle =
    updates.rankTitle !== undefined
      ? updates.rankTitle
      : footage.rankTitle ?? currentDefaults.rankTitle;
  let nextPunchline =
    updates.punchlineNote !== undefined
      ? updates.punchlineNote
      : footage.punchlineNote ?? currentDefaults.punchlineNote;
  let nextMascotNotes =
    updates.mascotNotes !== undefined
      ? updates.mascotNotes
      : footage.mascotNotes || '';

  // If punchlineNote or rankTitle was updated directly, keep mascotNotes synced if it used structured format or plain catchphrase
  if (updates.punchlineNote !== undefined || updates.rankTitle !== undefined) {
    const cleanPunch = (nextPunchline || '').trim();
    const cleanRank = (nextRankTitle || '').trim();
    const hasStructuredRank = /ชื่ออันดับ\s*:/i.test(nextMascotNotes);
    const hasStructuredPunch = /คำสร้อย\s*:/i.test(nextMascotNotes);

    if (hasStructuredRank || hasStructuredPunch) {
      const parts: string[] = [];
      if (cleanRank) {
        parts.push(`ชื่ออันดับ: ${cleanRank}`);
      }
      if (cleanPunch) {
        parts.push(`คำสร้อย: ${cleanPunch}`);
      }
      nextMascotNotes = parts.join(' · ');
    } else if (
      updates.punchlineNote !== undefined &&
      (!nextMascotNotes.trim() ||
        nextMascotNotes.trim() === currentDefaults.punchlineNote)
    ) {
      nextMascotNotes = cleanPunch;
    }
  } else if (updates.mascotNotes !== undefined) {
    // User edited mascotNotes directly — sync punchlineNote if structured or plain
    const raw = updates.mascotNotes.trim();
    const punchMatch = raw.match(/คำสร้อย\s*:\s*([^·|\n]+)/i);
    const rankMatch = raw.match(/ชื่ออันดับ\s*:\s*([^·|\n]+)/i);
    if (punchMatch) {
      const val = punchMatch[1].trim();
      nextPunchline = val === '-' ? '' : val;
    } else if (
      !rankMatch &&
      !raw.startsWith('ซิงค์จากตาราง') &&
      !raw.startsWith('EP:') &&
      !raw.startsWith('ส่งลิงก์ผ่าน LINE OA') &&
      !raw.startsWith('บันทึกด่วนจาก')
    ) {
      nextPunchline = raw;
    }
  }

  return {
    rankTitle: nextRankTitle,
    punchlineNote: nextPunchline,
    mascotNotes: nextMascotNotes,
  };
}

function resolveTemplate(
  override?: Partial<ChannelScriptTemplate>
): ChannelScriptTemplate {
  if (!override) return getActiveScriptTemplate();
  return sanitizeScriptTemplateInput({
    ...getActiveScriptTemplate(),
    ...override,
  });
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function stripKnownSeriesPrefix(raw: string, seriesPrefix: string): string {
  let result = raw.trim();
  if (seriesPrefix.trim()) {
    const customRe = new RegExp(`^${escapeRegExp(seriesPrefix.trim())}\\s*`, 'i');
    result = result.replace(customRe, '');
  }
  return result
    .replace(/^5\s*อันดับ\s*/i, '')
    .replace(/^top\s*5\s*/i, '')
    .trim();
}

/**
 * Formats an ISO date string (YYYY-MM-DD) into 6-digit DDMMYY using channel's configured era:
 * - BE (พ.ศ.): 2026-11-04 -> "041169"
 * - AD (ค.ศ.): 2026-11-04 -> "041126"
 */
export function formatThaiShortDateDDMMYY(
  isoDate?: string,
  dateEra?: ScriptDateEra
): string {
  const era = dateEra ?? getActiveScriptTemplate().dateEra;
  const yearOffset = era === 'AD' ? 0 : 543;
  const clean = (isoDate || '').trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yy = String((now.getFullYear() + yearOffset) % 100).padStart(2, '0');
    return `${dd}${mm}${yy}`;
  }

  const yearAD = parseInt(match[1], 10);
  const mm = match[2];
  const dd = match[3];
  const yy = String((yearAD + yearOffset) % 100).padStart(2, '0');
  return `${dd}${mm}${yy}`;
}

/**
 * Builds the canonical series + episode header line using the active channel template,
 * e.g. "5 อันดับ คนไทยเป็นคนตลก EP.37" or "Top 5 Funny Moments EP.12"
 */
export function buildEpisodeSeriesHeader(
  episode: Episode,
  tagMap: Record<string, CategoryTag>,
  templateOverride?: Partial<ChannelScriptTemplate>
): string {
  const tpl = resolveTemplate(templateOverride);
  const epNoFromRecord = episode.categoryEpisodeNo;
  const epMatchInTitle = (episode.title || '').match(/EP\.?\s*(\d+)/i);
  const epNo =
    epNoFromRecord ?? (epMatchInTitle ? parseInt(epMatchInTitle[1], 10) : 1);

  let categoryLabel = '';

  if (episode.seriesTitle && episode.seriesTitle.trim()) {
    categoryLabel = stripKnownSeriesPrefix(
      episode.seriesTitle.replace(/#+/g, ''),
      tpl.seriesPrefix
    );
  } else if (
    episode.categoryEpisodeScope === 'SUBCATEGORY' &&
    episode.targetSubcategoryId &&
    tagMap[episode.targetSubcategoryId]
  ) {
    categoryLabel = tagMap[episode.targetSubcategoryId].name
      .replace(/#+/g, '')
      .trim();
  } else if (tagMap[episode.mainCategoryTagId]) {
    categoryLabel = tagMap[episode.mainCategoryTagId].name
      .replace(/#+/g, '')
      .trim();
  } else {
    categoryLabel = stripKnownSeriesPrefix(
      (episode.title || '')
        .replace(/\s*EP\.?\s*\d+.*$/i, '')
        .replace(/\s*#\d+.*$/i, '')
        .replace(/\s*-\s*.*$/, '')
        .replace(/#+/g, ''),
      tpl.seriesPrefix
    );
  }

  if (!categoryLabel) {
    categoryLabel = tpl.fallbackCategoryLabel;
  }

  return `${tpl.seriesPrefix} ${categoryLabel} ${tpl.episodePrefix}${epNo}`.trim();
}

/**
 * Resolves the effective rankTitle (ชื่อฟุต) and punchlineNote (คำสร้อย) for a ranking slot.
 *
 * - Default Mode (`!slot?.isCustomOverride`): REALTIME SYNC — pulls live `rankTitle` and `punchlineNote`
 *   from the master `Footage` item first, with safe fallback to `slot`'s saved values if the footage field is empty.
 * - Custom Override Mode (`slot?.isCustomOverride === true`): EPISODE LOCK — uses the custom `slot.rankTitle`
 *   and `slot.punchlineNote` locked specifically for this Episode.
 */
export function resolveSlotScriptValues(
  slot: EpisodeRankingSlot | undefined,
  footage: ComputedFootage | Footage | null | undefined
): {
  rankTitle: string;
  punchlineNote: string;
  isCustomOverride: boolean;
} {
  const defaults = extractDefaultRankFields(footage);
  const slotRankTitle = (slot?.rankTitle || '').trim();
  const slotPunchline = (slot?.punchlineNote || '').trim();
  const isCustomOverride = Boolean(slot?.isCustomOverride);

  if (isCustomOverride) {
    return {
      rankTitle:
        slot?.rankTitle !== undefined
          ? slotRankTitle || defaults.rankTitle || ''
          : defaults.rankTitle || '',
      punchlineNote:
        slot?.punchlineNote !== undefined
          ? slotPunchline
          : defaults.punchlineNote || '',
      isCustomOverride: true,
    };
  }

  // REALTIME MODE (Default for all new & existing episodes)
  const hasExplicitFootagePunchline =
    footage != null && typeof footage.punchlineNote === 'string';
  const livePunchline = hasExplicitFootagePunchline
    ? (footage.punchlineNote || '').trim()
    : defaults.punchlineNote || slotPunchline || '';

  const hasExplicitFootageRankTitle =
    footage != null &&
    typeof footage.rankTitle === 'string' &&
    footage.rankTitle.trim().length > 0;
  const liveRankTitle = hasExplicitFootageRankTitle
    ? footage.rankTitle!.trim()
    : defaults.rankTitle || slotRankTitle || '';

  return {
    rankTitle: liveRankTitle,
    punchlineNote: livePunchline,
    isCustomOverride: false,
  };
}

const RANK_DESCENDING_5_TO_1: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

/**
 * Template 1: สคริปต์สำหรับทีมตัดต่อ (Template Script.txt)
 * Ordered from Rank 5 down to Rank 1
 */
export function generateEditorTemplateScript(
  episode: Episode,
  computedFootageMap: Record<string, ComputedFootage>,
  tagMap: Record<string, CategoryTag>,
  templateOverride?: Partial<ChannelScriptTemplate>
): string {
  const tpl = resolveTemplate(templateOverride);
  const shortDate = formatThaiShortDateDDMMYY(episode.publishDate, tpl.dateEra);
  const seriesHeader = buildEpisodeSeriesHeader(episode, tagMap, tpl);

  const lines: string[] = [
    `${tpl.editorScriptHeaderPrefix} ${shortDate} `,
    seriesHeader,
    '',
    `${tpl.editorSeriesLabel} = ${seriesHeader}`,
    '',
  ];

  for (const rankNum of RANK_DESCENDING_5_TO_1) {
    const slot = episode.rankings.find((r) => r.rank === rankNum);
    const ft = slot?.footageId ? computedFootageMap[slot.footageId] : null;
    const { rankTitle, punchlineNote } = resolveSlotScriptValues(slot, ft);

    lines.push(`${tpl.editorClipLabel} ${rankNum} = ${rankTitle}`);
    lines.push(`${tpl.editorPunchlineLabel} ${rankNum} = ${punchlineNote}`);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Template 2: สคริปต์สำหรับเจนเสียงพากย์ (สคริปต์ 041169 .txt)
 * Ordered from Rank 5 down to Rank 1
 */
export function generateVoiceoverTemplateScript(
  episode: Episode,
  computedFootageMap: Record<string, ComputedFootage>,
  tagMap: Record<string, CategoryTag>,
  templateOverride?: Partial<ChannelScriptTemplate>
): string {
  const tpl = resolveTemplate(templateOverride);
  const seriesHeader = buildEpisodeSeriesHeader(episode, tagMap, tpl);
  const lines: string[] = [seriesHeader];

  for (const rankNum of RANK_DESCENDING_5_TO_1) {
    const slot = episode.rankings.find((r) => r.rank === rankNum);
    const ft = slot?.footageId ? computedFootageMap[slot.footageId] : null;
    const { rankTitle, punchlineNote } = resolveSlotScriptValues(slot, ft);

    lines.push(`${tpl.voiceoverRankPrefix} ${rankNum} ${rankTitle}`.trim());
    if (punchlineNote) {
      lines.push(punchlineNote);
    }
  }

  lines.push('');
  return lines.join('\n');
}

/**
 * Live 2-rank sample generator for Admin Brand & Script Settings Preview.
 */
export function generateSamplePreviewScripts(
  template: ChannelScriptTemplate
): { editorPreview: string; voiceoverPreview: string; shortDate: string } {
  const tpl = sanitizeScriptTemplateInput(template);
  const sampleDateIso = '2026-11-04';
  const shortDate = formatThaiShortDateDDMMYY(sampleDateIso, tpl.dateEra);
  const isEnglishSample = tpl.dateEra === 'AD' || /^top\s*\d+/i.test(tpl.seriesPrefix);
  const sampleCategory = isEnglishSample ? 'Instant Karma Fails' : 'คนไทยเป็นคนตลก';
  const seriesHeader = `${tpl.seriesPrefix} ${sampleCategory} ${tpl.episodePrefix}12`.trim();

  const sampleClips = isEnglishSample
    ? [
        {
          rank: 5,
          title: 'Skateboarder vs Garden Hose',
          punchline: 'Bro really thought gravity took the day off',
        },
        {
          rank: 4,
          title: 'Cat Steals Whole Pizza Slice',
          punchline: 'Zero hesitation, maximum disrespect',
        },
      ]
    : [
        {
          rank: 5,
          title: 'ลุงขี่ซาเล้งดริฟต์เข้าซอย',
          punchline: 'จังหวะนี้ฟาสต์แอนด์ฟิวเรียสยังต้องหลบ',
        },
        {
          rank: 4,
          title: 'แมวส้มแอบฉกไก่ทอดทั้งชิ้น',
          punchline: 'เนียนกว่านี้ไม่มีอีกแล้วครับพี่น้อง',
        },
      ];

  const editorLines = [
    `${tpl.editorScriptHeaderPrefix} ${shortDate}`,
    seriesHeader,
    '',
    `${tpl.editorSeriesLabel} = ${seriesHeader}`,
    '',
    ...sampleClips.flatMap((c) => [
      `${tpl.editorClipLabel} ${c.rank} = ${c.title}`,
      `${tpl.editorPunchlineLabel} ${c.rank} = ${c.punchline}`,
      '',
    ]),
  ];

  const voiceoverLines = [
    seriesHeader,
    ...sampleClips.flatMap((c) => [
      `${tpl.voiceoverRankPrefix} ${c.rank} ${c.title}`.trim(),
      c.punchline,
    ]),
  ];

  return {
    editorPreview: editorLines.join('\n').trim(),
    voiceoverPreview: voiceoverLines.join('\n').trim(),
    shortDate,
  };
}

/**
 * Triggers a browser download of a UTF-8 .txt file
 */
export function downloadScriptTextFile(filename: string, content: string): void {
  const blob = new Blob(['\uFEFF' + content], {
    type: 'text/plain;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.txt') ? filename : `${filename}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
