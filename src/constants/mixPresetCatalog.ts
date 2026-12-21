import {
  BuiltInMixPreset,
  MixPresetCategoryMeta,
  SeriesRankTargetFilter,
  SlotMixRule,
} from '../types/mixPreset.types';
import { RankNumber } from '../components/episodes/builder/builder.types';

export const MIX_PRESET_MIN_LOOKBACK_GUARD = 5;

export const MIX_PRESET_CATEGORIES: MixPresetCategoryMeta[] = [
  {
    id: 'BALANCED',
    label: 'สมดุล & ยอดนิยม',
    shortLabel: 'สมดุล',
    description: 'ผสมคลิปใหม่กับคลิปพักสดสำหรับตอนปกติ',
  },
  {
    id: 'CHAMPIONS',
    label: 'รวมแชมป์เก่า',
    shortLabel: 'แชมป์',
    description: 'ดึงคลิปเก่าตามอันดับเดิมในซีรีส์',
  },
  {
    id: 'RETRO',
    label: 'ย้อนยุค & พักยาว',
    shortLabel: 'ย้อนยุค',
    description: 'หมุนคลิปเก่าที่พักนาน 30–90+ วัน',
  },
  {
    id: 'SPECIAL',
    label: 'รูปแบบพิเศษ',
    shortLabel: 'พิเศษ',
    description: 'สูตรผสมลูกเล่นพิเศษและข้ามหมวด',
  },
];

function slot(
  rank: RankNumber,
  sourceType: SlotMixRule['sourceType'],
  options?: Partial<
    Pick<
      SlotMixRule,
      'minRestDays' | 'seriesLookbackCount' | 'targetRankFilter' | 'crossCategory'
    >
  >
): SlotMixRule {
  return {
    rank,
    locked: false,
    sourceType,
    minRestDays: options?.minRestDays ?? 0,
    seriesLookbackCount: options?.seriesLookbackCount ?? 0,
    targetRankFilter: options?.targetRankFilter ?? 'ANY',
    crossCategory: Boolean(options?.crossCategory),
  };
}

/**
 * 20 Curated Built-In Mix Presets (4 categories × 5 presets).
 * ALL presets strictly enforce at least a 5-EP no-repeat lookback guard
 * (including SERIES_HISTORY slots, which search episodes older than the 5 latest EPs).
 */
export const BUILT_IN_MIX_PRESETS: BuiltInMixPreset[] = [
  // ============================================================================
  // หมวด A: สมดุล & ยอดนิยม (5 สูตร)
  // ============================================================================
  {
    id: 'BI-BAL-01',
    name: 'สมดุลมาตรฐาน 2+3',
    category: 'BALANCED',
    summary: 'อันดับ 1–2 คลิปใหม่ ที่เหลือใช้คลิปพักสด',
    bestFor: 'ตอนประจำวัน',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'NEW'),
      slot(3, 'FRESH'),
      slot(4, 'FRESH'),
      slot(5, 'FRESH'),
    ],
  },
  {
    id: 'BI-BAL-02',
    name: 'เปิดเกมดุดัน 3+2',
    category: 'BALANCED',
    summary: 'ดันความสดใหม่ 3 อันดับแรก เสริมพักสด 2 คลิป',
    bestFor: 'เร่งยอดวิวช่วงไพรม์ไทม์',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'NEW'),
      slot(3, 'NEW'),
      slot(4, 'FRESH'),
      slot(5, 'FRESH'),
    ],
  },
  {
    id: 'BI-BAL-03',
    name: 'เปิดหัวแรงปิดท้ายใหม่',
    category: 'BALANCED',
    summary: 'คลิปใหม่เปิดอันดับ 5 และปิดพีคอันดับ 1',
    bestFor: 'ดึงคนดูตั้งแต่ต้นจนจบ',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'FRESH'),
      slot(3, 'FRESH'),
      slot(4, 'FRESH'),
      slot(5, 'NEW'),
    ],
  },
  {
    id: 'BI-BAL-04',
    name: 'ใหม่แกะกล่องล้วน 5',
    category: 'BALANCED',
    summary: 'คลิปใหม่ยังไม่เคยใช้ครบทั้ง 5 อันดับ',
    bestFor: 'ตอนเปิดซีรีส์หรือสต็อกใหม่เยอะ',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'NEW'),
      slot(3, 'NEW'),
      slot(4, 'NEW'),
      slot(5, 'NEW'),
    ],
  },
  {
    id: 'BI-BAL-05',
    name: 'ประหยัดคลิปใหม่ 1+4',
    category: 'BALANCED',
    summary: 'เก็บคลิปใหม่ไว้อันดับ 1 เดียว ที่เหลือพักสด',
    bestFor: 'ช่วงคลิปใหม่ใกล้หมด',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'FRESH'),
      slot(3, 'FRESH'),
      slot(4, 'FRESH'),
      slot(5, 'FRESH'),
    ],
  },

  // ============================================================================
  // หมวด B: รวมแชมป์เก่า (5 สูตร)
  // ============================================================================
  {
    id: 'BI-CHP-01',
    name: 'ศึกแชมป์เก่า (อันดับ 1 × 5)',
    category: 'CHAMPIONS',
    summary: 'รวมคลิปเคยครองอันดับ 1 จากตอนเก่ามาชนกัน',
    bestFor: 'ตอนพิเศษรวมช็อตพีค',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
    ],
  },
  {
    id: 'BI-CHP-02',
    name: 'รวมรองแชมป์ (อันดับ 2 × 5)',
    category: 'CHAMPIONS',
    summary: 'รวมคลิปเคยได้อันดับ 2 มาชิงบัลลังก์ใหม่',
    bestFor: 'ดันคลิปเกือบชนะขึ้นอันดับ 1',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_2' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_2' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_2' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_2' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_2' }),
    ],
  },
  {
    id: 'BI-CHP-03',
    name: 'รวมอันดับ 3 (× 5)',
    category: 'CHAMPIONS',
    summary: 'รวมคลิปเคยได้อันดับ 3 จากตอนเก่าทั้งหมด',
    bestFor: 'ปลุกม้ามืดกลางตารางกลับมาเล่าใหม่',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
    ],
  },
  {
    id: 'BI-CHP-04',
    name: 'รวมอันดับ 4 (× 5)',
    category: 'CHAMPIONS',
    summary: 'รวมคลิปเคยได้อันดับ 4 มาจัดลำดับใหม่',
    bestFor: 'ช็อตเบาสมองจังหวะดี',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
    ],
  },
  {
    id: 'BI-CHP-05',
    name: 'รวมอันดับ 5 (× 5)',
    category: 'CHAMPIONS',
    summary: 'รวมคลิปตัวเปิดตอนเก่ามาประชันกันใหม่',
    bestFor: 'ให้โอกาสคลิปเปิดตอนเก่ากลับมาเด่น',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
    ],
  },

  // ============================================================================
  // หมวด C: ย้อนยุค & พักยาว (5 สูตร)
  // ============================================================================
  {
    id: 'BI-RET-01',
    name: 'ย้อนยุคพัก >30 วัน',
    category: 'RETRO',
    summary: 'คลิปเก่าที่พักครบ 30 วันทั้ง 5 อันดับ',
    bestFor: 'หมุนเวียนคลังเก่าสม่ำเสมอ',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'RETRO_CUSTOM', { minRestDays: 30 }),
      slot(2, 'RETRO_CUSTOM', { minRestDays: 30 }),
      slot(3, 'RETRO_CUSTOM', { minRestDays: 30 }),
      slot(4, 'RETRO_CUSTOM', { minRestDays: 30 }),
      slot(5, 'RETRO_CUSTOM', { minRestDays: 30 }),
    ],
  },
  {
    id: 'BI-RET-02',
    name: 'คลาสสิกพัก >60 วัน',
    category: 'RETRO',
    summary: 'คลิปเก่าที่พักเกิน 2 เดือนทั้ง 5 อันดับ',
    bestFor: 'ตอนย้อนวันวานสำหรับผู้ชมชุดใหม่',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(2, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(3, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(4, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(5, 'RETRO_CUSTOM', { minRestDays: 60 }),
    ],
  },
  {
    id: 'BI-RET-03',
    name: 'ตำนานคืนสังเวียน >90 วัน',
    category: 'RETRO',
    summary: 'ขุดคลิปที่หายหน้าเกิน 3 เดือนกลับมาทั้งตอน',
    bestFor: 'ตอนพิเศษขุดกรุตำนานช็อตฮา',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'RETRO_CUSTOM', { minRestDays: 90 }),
      slot(2, 'RETRO_CUSTOM', { minRestDays: 90 }),
      slot(3, 'RETRO_CUSTOM', { minRestDays: 90 }),
      slot(4, 'RETRO_CUSTOM', { minRestDays: 90 }),
      slot(5, 'RETRO_CUSTOM', { minRestDays: 90 }),
    ],
  },
  {
    id: 'BI-RET-04',
    name: 'ตำนานอันดับ 1 พักยาว',
    category: 'RETRO',
    summary: 'แชมป์เก่าปิดอันดับ 1 ที่เหลือพักเกิน 60 วัน',
    bestFor: 'ตอนคืนสังเวียนที่มีจุดขายชัดเจน',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
      slot(2, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(3, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(4, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(5, 'RETRO_CUSTOM', { minRestDays: 60 }),
    ],
  },
  {
    id: 'BI-RET-05',
    name: 'ไต่ระดับความเก่า 30→60→90',
    category: 'RETRO',
    summary: 'ไล่อายุพักจาก 30 วันสู่ตำนาน 90 วันในอันดับ 1',
    bestFor: 'ค่อยๆ พีคจากของคุ้นหูไปหาของหายาก',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'RETRO_CUSTOM', { minRestDays: 90 }),
      slot(2, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(3, 'RETRO_CUSTOM', { minRestDays: 60 }),
      slot(4, 'RETRO_CUSTOM', { minRestDays: 30 }),
      slot(5, 'RETRO_CUSTOM', { minRestDays: 30 }),
    ],
  },

  // ============================================================================
  // หมวด D: รูปแบบพิเศษ (5 สูตร)
  // ============================================================================
  {
    id: 'BI-SPC-01',
    name: 'ท็อป 3 รวมดาว',
    category: 'SPECIAL',
    summary: 'รวมเฉพาะคลิปที่เคยติดอันดับ 1–3 ในตอนเก่า',
    bestFor: 'ตอนรวมฮิตคัดเน้นๆ',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'TOP_3' }),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'TOP_3' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'TOP_3' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'TOP_3' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'TOP_3' }),
    ],
  },
  {
    id: 'BI-SPC-02',
    name: 'แชมป์เก่าชน 4 คลิปใหม่',
    category: 'SPECIAL',
    summary: 'เปิดอันดับ 5 ด้วยแชมป์เก่า ตามด้วยคลิปใหม่ 4 คลิป',
    bestFor: 'เรียกความจำด้วยของเก่าแล้วปล่อยของใหม่',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'NEW'),
      slot(3, 'NEW'),
      slot(4, 'NEW'),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_1' }),
    ],
  },
  {
    id: 'BI-SPC-03',
    name: 'ม้ามืดชิงบัลลังก์',
    category: 'SPECIAL',
    summary: 'อันดับ 5–2 คลิปเก่าอันดับ 3–5 ปิดอันดับ 1 คลิปใหม่',
    bestFor: 'ปูด้วยม้ามืดแล้วหักมุมด้วยของใหม่',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'NEW'),
      slot(2, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_3' }),
      slot(3, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_4' }),
      slot(4, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
      slot(5, 'SERIES_HISTORY', { seriesLookbackCount: 0, targetRankFilter: 'RANK_5' }),
    ],
  },
  {
    id: 'BI-SPC-04',
    name: 'ศึกข้ามหมวดทั้งคลัง',
    category: 'SPECIAL',
    summary: 'สุ่มคลิปพร้อมใช้ข้ามหมวดได้ทั้งคลัง',
    bestFor: 'เวลาคลิปในหมวดหลักเหลือน้อย',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'ANY_USABLE', { crossCategory: true }),
      slot(2, 'ANY_USABLE', { crossCategory: true }),
      slot(3, 'ANY_USABLE', { crossCategory: true }),
      slot(4, 'ANY_USABLE', { crossCategory: true }),
      slot(5, 'ANY_USABLE', { crossCategory: true }),
    ],
  },
  {
    id: 'BI-SPC-05',
    name: 'สุ่มอิสระพร้อมใช้ 5',
    category: 'SPECIAL',
    summary: 'ไม่จำกัดอัตราส่วนใหม่หรือสดในหมวดเดียว',
    bestFor: 'จัดตอนเร็วเน้นความหลากหลาย',
    minLookbackGuard: 5,
    slotRules: [
      slot(1, 'ANY_USABLE'),
      slot(2, 'ANY_USABLE'),
      slot(3, 'ANY_USABLE'),
      slot(4, 'ANY_USABLE'),
      slot(5, 'ANY_USABLE'),
    ],
  },
];

export type SlotRuleTone = 'sky' | 'emerald' | 'amber' | 'violet' | 'slate';

export function formatRankFilterLabel(filter?: SeriesRankTargetFilter): string {
  switch (filter) {
    case 'RANK_1':
      return 'อันดับ 1';
    case 'RANK_2':
      return 'อันดับ 2';
    case 'RANK_3':
      return 'อันดับ 3';
    case 'RANK_4':
      return 'อันดับ 4';
    case 'RANK_5':
      return 'อันดับ 5';
    case 'TOP_3':
      return 'Top 3 (1–3)';
    case 'ANY':
    default:
      return 'ทุกอันดับ';
  }
}

export function getSlotRuleTone(rule: SlotMixRule): SlotRuleTone {
  switch (rule.sourceType) {
    case 'NEW':
      return 'sky';
    case 'FRESH':
      return 'emerald';
    case 'RETRO_CUSTOM':
      return 'amber';
    case 'SERIES_HISTORY':
      return 'violet';
    case 'ANY_USABLE':
    default:
      return 'slate';
  }
}

/**
 * Ultra-concise 1-line label for a single slot row (zero repeated guard boilerplate).
 */
export function formatCompactSlotRule(rule: SlotMixRule): {
  label: string;
  tag?: string;
  tone: SlotRuleTone;
} {
  const tag = rule.crossCategory ? 'ข้ามหมวด' : undefined;
  switch (rule.sourceType) {
    case 'NEW':
      return { label: 'คลิปใหม่แกะกล่อง', tag, tone: 'sky' };
    case 'FRESH':
      return {
        label:
          (rule.minRestDays || 0) > 0
            ? `พักสด (>${rule.minRestDays} วัน)`
            : 'คลิปพักสดพร้อมใช้',
        tag,
        tone: 'emerald',
      };
    case 'RETRO_CUSTOM':
      return {
        label: `พักนาน >${rule.minRestDays || 60} วัน`,
        tag,
        tone: 'amber',
      };
    case 'SERIES_HISTORY':
      return {
        label: `เคยได้${formatRankFilterLabel(rule.targetRankFilter)}`,
        tag:
          rule.seriesLookbackCount && rule.seriesLookbackCount > 0
            ? `${rule.seriesLookbackCount} ตอนเก่า`
            : 'ประวัติเก่า',
        tone: 'violet',
      };
    case 'ANY_USABLE':
    default:
      return { label: 'ใหม่หรือพักสดก็ได้', tag, tone: 'slate' };
  }
}

export function describeSlotMixRule(
  rule: SlotMixRule,
  effectiveLookbackGuard: number
): { label: string; detail: string; tone: SlotRuleTone } {
  const compact = formatCompactSlotRule(rule);
  const guardLabel = `ข้าม ${Math.max(MIX_PRESET_MIN_LOOKBACK_GUARD, effectiveLookbackGuard)} EP ล่าสุด`;
  return {
    label: compact.tag ? `${compact.label} · ${compact.tag}` : compact.label,
    detail: guardLabel,
    tone: compact.tone,
  };
}
