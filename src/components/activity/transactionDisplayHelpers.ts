import {
  ArrowRightLeft,
  PencilLine,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { FootageTransactionAction } from '../../types/transaction.types';

export interface TransactionActionMeta {
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  badgeClass: string;
  iconClass: string;
  kpiCardClass: string;
  kpiActiveClass: string;
  kpiIconBoxClass: string;
  kpiCountClass: string;
}

export const TRANSACTION_ACTION_META: Record<
  FootageTransactionAction,
  TransactionActionMeta
> = {
  CREATE: {
    label: 'บันทึกฟุตใหม่',
    shortLabel: 'เพิ่มใหม่',
    icon: PlusCircle,
    badgeClass: 'bg-emerald-50/95 border-emerald-200/85 text-emerald-800',
    iconClass: 'text-emerald-600',
    kpiCardClass:
      'bg-gradient-to-br from-emerald-50/90 via-white/85 to-teal-50/85 border-white/95 hover:border-emerald-200/90',
    kpiActiveClass:
      'bg-gradient-to-br from-emerald-100/85 via-white/90 to-teal-100/80 border-emerald-300 ring-2 ring-emerald-200/80',
    kpiIconBoxClass:
      'bg-gradient-to-br from-emerald-100 to-teal-100 border-white/90 text-emerald-700',
    kpiCountClass: 'text-emerald-700',
  },
  UPDATE: {
    label: 'แก้ไขข้อมูล',
    shortLabel: 'แก้ไข',
    icon: PencilLine,
    badgeClass: 'bg-sky-50/95 border-sky-200/85 text-sky-800',
    iconClass: 'text-sky-600',
    kpiCardClass:
      'bg-gradient-to-br from-sky-50/90 via-white/85 to-indigo-50/85 border-white/95 hover:border-sky-200/90',
    kpiActiveClass:
      'bg-gradient-to-br from-sky-100/85 via-white/90 to-indigo-100/80 border-sky-300 ring-2 ring-sky-200/80',
    kpiIconBoxClass:
      'bg-gradient-to-br from-sky-100 to-indigo-100 border-white/90 text-sky-700',
    kpiCountClass: 'text-sky-700',
  },
  TAG_MOVE: {
    label: 'ย้ายหมวดหมู่',
    shortLabel: 'ย้ายหมวด',
    icon: ArrowRightLeft,
    badgeClass: 'bg-violet-50/95 border-violet-200/85 text-violet-800',
    iconClass: 'text-violet-600',
    kpiCardClass:
      'bg-gradient-to-br from-violet-50/90 via-white/85 to-purple-50/85 border-white/95 hover:border-violet-200/90',
    kpiActiveClass:
      'bg-gradient-to-br from-violet-100/85 via-white/90 to-purple-100/80 border-violet-300 ring-2 ring-violet-200/80',
    kpiIconBoxClass:
      'bg-gradient-to-br from-violet-100 to-purple-100 border-white/90 text-violet-700',
    kpiCountClass: 'text-violet-700',
  },
  DELETE: {
    label: 'ลบฟุต',
    shortLabel: 'ลบ',
    icon: Trash2,
    badgeClass: 'bg-rose-50/95 border-rose-200/85 text-rose-800',
    iconClass: 'text-rose-600',
    kpiCardClass:
      'bg-gradient-to-br from-rose-50/90 via-white/85 to-pink-50/85 border-white/95 hover:border-rose-200/90',
    kpiActiveClass:
      'bg-gradient-to-br from-rose-100/85 via-white/90 to-pink-100/80 border-rose-300 ring-2 ring-rose-200/80',
    kpiIconBoxClass:
      'bg-gradient-to-br from-rose-100 to-pink-100 border-white/90 text-rose-700',
    kpiCountClass: 'text-rose-700',
  },
};

export const SOURCE_FLOW_LABELS: Record<string, string> = {
  DIRECT_1_TO_1: 'เพิ่มตรง 1:1',
  SPLIT_1_TO_N: 'แตกคลิป 1:N',
  BATCH_IMPORT: 'นำเข้าชุด',
  QUICK_SORT: 'จัดหมวดด่วน',
  UNDO_QUICK_SORT: 'ย้อนกลับหมวด',
  BATCH_TAG: 'ติดแท็กชุด',
  SHEET_TAG_SYNC: 'ซิงก์แท็กชีต',
  DETAIL_EDIT: 'หน้าแก้ไขคลิป',
  TITLE_CLEANUP: 'ล้างชื่อคลิป',
  PUNCHLINE_CLEANUP: 'ล้างคำสร้อยระบบ',
  DATE_SYNC: 'ซิงก์วันที่',
  SINGLE_DELETE: 'ลบรายคลิป',
  BATCH_DELETE: 'ลบแบบชุด',
  ADMIN_CREATOR_REASSIGN: 'Admin แก้ผู้หาฟุต',
};

export interface PastelAvatarMeta {
  initials: string;
  avatarClass: string;
  accentTextClass: string;
}

const PASTEL_AVATAR_THEMES: { avatarClass: string; accentTextClass: string }[] = [
  {
    avatarClass:
      'bg-gradient-to-br from-sky-200/90 via-indigo-100 to-indigo-200/90 text-indigo-800 border-white/95',
    accentTextClass: 'text-indigo-700',
  },
  {
    avatarClass:
      'bg-gradient-to-br from-violet-200/90 via-purple-100 to-pink-200/90 text-purple-800 border-white/95',
    accentTextClass: 'text-purple-700',
  },
  {
    avatarClass:
      'bg-gradient-to-br from-emerald-200/90 via-teal-100 to-cyan-200/85 text-emerald-800 border-white/95',
    accentTextClass: 'text-emerald-700',
  },
  {
    avatarClass:
      'bg-gradient-to-br from-pink-200/90 via-rose-100 to-fuchsia-200/85 text-rose-800 border-white/95',
    accentTextClass: 'text-rose-700',
  },
  {
    avatarClass:
      'bg-gradient-to-br from-cyan-200/90 via-sky-100 to-blue-200/85 text-sky-800 border-white/95',
    accentTextClass: 'text-sky-700',
  },
  {
    avatarClass:
      'bg-gradient-to-br from-amber-100/95 via-pink-100 to-rose-200/85 text-rose-900 border-white/95',
    accentTextClass: 'text-pink-700',
  },
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Extracts readable 1–2 character initials for Thai or Latin display names,
 * skipping common Thai honorific prefixes ("น้อง", "พี่", "คุณ") when a name follows.
 */
function extractDisplayInitials(rawName: string): string {
  const cleaned = rawName
    .trim()
    .replace(/^(น้อง|พี่|คุณ)\s*/u, '')
    .replace(/[()[\]{}]/g, ' ')
    .trim();

  const source = cleaned || rawName.trim();
  if (!source) return '?';

  const parts = source.split(/\s+/).filter(Boolean);
  const firstToken = parts[0] || source;

  // For Latin words, take up to 2 initials from first two words or first 2 chars
  if (/^[A-Za-z0-9]/.test(firstToken)) {
    if (parts.length >= 2 && /^[A-Za-z0-9]/.test(parts[1])) {
      return `${firstToken[0]}${parts[1][0]}`.toUpperCase();
    }
    return firstToken.slice(0, 2).toUpperCase();
  }

  // For Thai names, pick the first base consonant/character (skip combining marks)
  const chars = Array.from(firstToken).filter(
    (ch) => !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/u.test(ch)
  );
  if (chars.length >= 2) {
    // Leading Thai vowels (เ แ โ ใ ไ) pair with the next consonant naturally
    if (/^[เแโใไ]/u.test(chars[0])) {
      return `${chars[0]}${chars[1]}`;
    }
    return chars[0];
  }
  return chars[0] || firstToken.slice(0, 1);
}

export function getPastelAvatarMeta(
  displayName: string | null | undefined
): PastelAvatarMeta {
  const normalized = (displayName || '').trim() || 'สมาชิก';
  const paletteIndex = hashString(normalized) % PASTEL_AVATAR_THEMES.length;
  const theme = PASTEL_AVATAR_THEMES[paletteIndex];
  return {
    initials: extractDisplayInitials(normalized),
    avatarClass: theme.avatarClass,
    accentTextClass: theme.accentTextClass,
  };
}

export function formatThaiDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('th-TH', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatSourceFlowLabel(flow: string | null | undefined): string {
  if (!flow) return '';
  return SOURCE_FLOW_LABELS[flow] || flow;
}
