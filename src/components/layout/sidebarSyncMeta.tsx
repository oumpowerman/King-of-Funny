import React from 'react';
import {
  AlertTriangle,
  CloudCheck,
  CloudOff,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { APP_BUILD_LABEL, APP_SHORT_VERSION } from '../../constants/appVersion';
import { SyncHealthState } from '../../context/cms/useCMSSyncHealth';

export interface SidebarSyncPresentationMeta {
  label: string;
  shortBadge: string;
  badgeTag: string;
  versionLabel: string;
  toneClass: string;
  badgeClass: string;
  tooltip: string;
  icon: React.ReactNode;
}

export function formatShortSyncTime(iso: string | null): string {
  if (!iso) return 'ยังไม่เคยซิงก์';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'ยังไม่เคยซิงก์';
  return date.toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function computeSidebarSyncMeta(
  syncHealth: SyncHealthState
): SidebarSyncPresentationMeta {
  const {
    status,
    outbox,
    drift,
    isOnline,
    appVersionLabel,
    cloudRequiredVersionLabel,
    isOutdatedVersion,
    lastSyncedAt,
  } = syncHealth;

  const versionLabel = appVersionLabel || APP_BUILD_LABEL;

  if (status === 'syncing') {
    return {
      label: 'กำลังซิงก์...',
      shortBadge: 'ซิงก์',
      badgeTag: 'กำลังส่ง',
      versionLabel,
      toneClass:
        'bg-indigo-50/85 hover:bg-indigo-100/85 text-indigo-800 border-indigo-200/85',
      badgeClass: 'text-indigo-700',
      tooltip: `ระบบ ${versionLabel} · กำลังส่ง/ดึงข้อมูลกับ Cloud...`,
      icon: <RefreshCw className="w-4 h-4 animate-spin text-indigo-600 shrink-0" />,
    };
  }

  if (status === 'offline_or_quota') {
    return {
      label: !isOnline ? 'ออฟไลน์' : 'เต็มโควตา',
      shortBadge: !isOnline ? 'ออฟไลน์' : 'โควตา',
      badgeTag: 'ตรวจสอบ',
      versionLabel,
      toneClass:
        'bg-rose-50/90 hover:bg-rose-100/90 text-rose-800 border-rose-200/90',
      badgeClass: 'text-rose-700',
      tooltip: !isOnline
        ? 'อุปกรณ์กำลังออฟไลน์ — คลิกเพื่อดูสถานะคิวรอส่ง'
        : 'ติดเพดานโควตา Firestore รายวัน — คลิกเพื่อดูรายละเอียดและคิวรอส่ง',
      icon: <CloudOff className="w-4 h-4 text-rose-600 shrink-0" />,
    };
  }

  if (isOutdatedVersion) {
    return {
      label: 'มีเวอร์ชันใหม่',
      shortBadge: 'อัปเดต!',
      badgeTag: 'อัปเดต',
      versionLabel,
      toneClass:
        'bg-amber-50/95 hover:bg-amber-100/95 text-amber-900 border-amber-300/90',
      badgeClass: 'text-amber-700',
      tooltip: `เบราว์เซอร์นี้คือ ${versionLabel} (มีเวอร์ชันใหม่ ${
        cloudRequiredVersionLabel || 'ล่าสุด'
      }) — คลิกเพื่อล้างแคชและอัปเดตเวอร์ชัน`,
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
    };
  }

  if (status === 'outbox_pending') {
    return {
      label: `รอส่ง ${outbox.count} รายการ`,
      shortBadge: `${outbox.count}`,
      badgeTag: 'คิวรอส่ง',
      versionLabel,
      toneClass:
        'bg-amber-50/90 hover:bg-amber-100/90 text-amber-900 border-amber-200/90',
      badgeClass: 'text-amber-700',
      tooltip: `มี ${outbox.count} รายการรอส่งขึ้น Cloud อัตโนมัติ — คลิกเพื่อตรวจสอบหรือส่งทันที`,
      icon: <UploadCloud className="w-4 h-4 text-amber-600 shrink-0" />,
    };
  }

  if (status === 'drift_detected') {
    return {
      label: 'ยอดข้อมูลไม่ตรง',
      shortBadge: 'ไม่ตรง',
      badgeTag: 'รีเฟรช',
      versionLabel,
      toneClass:
        'bg-amber-50/90 hover:bg-amber-100/90 text-amber-900 border-amber-200/90',
      badgeClass: 'text-amber-700',
      tooltip: `พบยอดข้อมูลในเครื่องต่างจาก Cloud (${drift.totalAbsDiff} รายการ) — คลิกเพื่อกดรีเฟรชดึงข้อมูลล่าสุด`,
      icon: <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />,
    };
  }

  return {
    label: 'ซิงก์แล้ว',
    shortBadge: APP_SHORT_VERSION,
    badgeTag: 'ล่าสุด',
    versionLabel,
    toneClass:
      'bg-emerald-50/80 hover:bg-emerald-100/85 text-emerald-900 border-emerald-200/80',
    badgeClass: 'text-emerald-700',
    tooltip: `ระบบ ${versionLabel} · ข้อมูลในเครื่องตรงกับ Cloud สมบูรณ์ (ซิงก์ล่าสุด ${formatShortSyncTime(
      lastSyncedAt
    )}) — คลิกเพื่อดูศูนย์ซิงก์ข้อมูล`,
    icon: <CloudCheck className="w-4 h-4 text-emerald-600 shrink-0" />,
  };
}
