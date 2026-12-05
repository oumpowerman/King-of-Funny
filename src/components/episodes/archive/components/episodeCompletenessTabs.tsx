import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Film,
  Layers,
  Wrench,
} from 'lucide-react';
import type { EpisodeCompletenessFilter } from '../../../../utils/episodeValidator';

export const COMPLETENESS_FILTER_LABELS: Record<EpisodeCompletenessFilter, string> = {
  ALL: 'ทั้งหมด',
  COMPLETE: 'พร้อมสมบูรณ์',
  INCOMPLETE: 'ข้อมูลไม่ครบ',
  INCOMPLETE_FOOTAGE: 'ฟุตไม่ครบ 5',
  NEEDS_STANDARD_FIX: 'ต้องปรับมาตรฐานชื่อ/สล็อต',
};

export interface EpisodeCompletenessTabSpec {
  id: EpisodeCompletenessFilter;
  label: string;
  mobileLabel: string;
  titleHint: string;
  activeBg: string;
  activeText: string;
  activeBorder: string;
  countBg: string;
  countText: string;
}

export const COMPLETENESS_TABS: EpisodeCompletenessTabSpec[] = [
  {
    id: 'ALL',
    label: 'ทั้งหมด',
    mobileLabel: 'ทั้งหมด',
    titleHint: 'แสดงคลิปทั้งหมดตามเงื่อนไขที่เลือก',
    activeBg: 'bg-white/95',
    activeText: 'text-slate-900',
    activeBorder: 'border-indigo-300/90',
    countBg: 'bg-indigo-100/80',
    countText: 'text-indigo-800',
  },
  {
    id: 'COMPLETE',
    label: 'พร้อมสมบูรณ์',
    mobileLabel: 'พร้อม',
    titleHint: 'ครบ 5 ฟุต ชื่อ 5 อันดับ และมีลิงก์ Master Drive จริง',
    activeBg: 'bg-emerald-50/90',
    activeText: 'text-emerald-900',
    activeBorder: 'border-emerald-300/90',
    countBg: 'bg-emerald-100/90',
    countText: 'text-emerald-800',
  },
  {
    id: 'INCOMPLETE',
    label: 'ข้อมูลหรือลิงก์ไม่ครบ',
    mobileLabel: 'ไม่ครบ',
    titleHint: 'ขาดลิงก์ Drive ฟุตไม่ครบ 5 หรือชื่อยังไม่มาตรฐาน',
    activeBg: 'bg-amber-50/90',
    activeText: 'text-amber-900',
    activeBorder: 'border-amber-300/90',
    countBg: 'bg-amber-100/90',
    countText: 'text-amber-800',
  },
  {
    id: 'INCOMPLETE_FOOTAGE',
    label: 'ฟุตไม่ครบ 5',
    mobileLabel: 'ฟุต < 5',
    titleHint: 'ใส่ฟุตเทจน้อยกว่า 5 สล็อต (0-4 ฟุต)',
    activeBg: 'bg-rose-50/90',
    activeText: 'text-rose-900',
    activeBorder: 'border-rose-300/90',
    countBg: 'bg-rose-100/90',
    countText: 'text-rose-800',
  },
  {
    id: 'NEEDS_STANDARD_FIX',
    label: 'ต้องปรับมาตรฐานชื่อ/สล็อต',
    mobileLabel: 'ต้องแก้',
    titleHint: 'ยังไม่ตั้งชื่อ ชื่อไม่เป็น "5 อันดับ" หรือฟุตไม่ครบ 5',
    activeBg: 'bg-orange-50/90',
    activeText: 'text-orange-900',
    activeBorder: 'border-orange-300/90',
    countBg: 'bg-orange-100/90',
    countText: 'text-orange-800',
  },
];

export function renderEpisodeCompletenessIcon(
  iconType: EpisodeCompletenessFilter,
  isActive: boolean
): React.ReactNode {
  if (iconType === 'COMPLETE') {
    return (
      <CheckCircle2
        className={`w-3.5 h-3.5 shrink-0 ${
          isActive ? 'text-emerald-600' : 'text-emerald-500/70'
        }`}
      />
    );
  }
  if (iconType === 'INCOMPLETE') {
    return (
      <AlertTriangle
        className={`w-3.5 h-3.5 shrink-0 ${
          isActive ? 'text-amber-600' : 'text-amber-500/70'
        }`}
      />
    );
  }
  if (iconType === 'INCOMPLETE_FOOTAGE') {
    return (
      <Film
        className={`w-3.5 h-3.5 shrink-0 ${
          isActive ? 'text-rose-600' : 'text-rose-500/70'
        }`}
      />
    );
  }
  if (iconType === 'NEEDS_STANDARD_FIX') {
    return (
      <Wrench
        className={`w-3.5 h-3.5 shrink-0 ${
          isActive ? 'text-orange-600' : 'text-orange-500/70'
        }`}
      />
    );
  }
  return (
    <Layers
      className={`w-3.5 h-3.5 shrink-0 ${
        isActive ? 'text-indigo-600' : 'text-slate-400'
      }`}
    />
  );
}
