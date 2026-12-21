import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  History,
  ShieldCheck,
  Sparkles,
  UserRoundCheck,
  Wand2,
  Wrench,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import { useCMS } from '../../context/CMSContext';
import { useAuth } from '../../context/AuthContext';
import { APP_BUILD_LABEL, APP_COMMIT_SHA } from '../../constants/appVersion';
import {
  LATEST_RELEASE_NOTE,
  RELEASE_NOTES,
  type ReleaseNoteActionTarget,
  type ReleaseNoteEntry,
  type ReleaseNoteIconKey,
  type ReleaseNoteKind,
} from '../../constants/releaseNotes';

interface KindMeta {
  label: string;
  icon: React.ReactNode;
  badgeClass: string;
  iconWrapClass: string;
}

const KIND_META: Record<ReleaseNoteKind, KindMeta> = {
  feature: {
    label: 'ฟีเจอร์ใหม่',
    icon: <Sparkles className="w-3 h-3 shrink-0" />,
    badgeClass: 'bg-sky-50/90 text-indigo-700 border border-indigo-200/75',
    iconWrapClass:
      'bg-gradient-to-br from-sky-100/90 via-indigo-100/80 to-purple-100/80 text-indigo-600 border border-white/95',
  },
  improvement: {
    label: 'ปรับปรุง',
    icon: <Wand2 className="w-3 h-3 shrink-0" />,
    badgeClass: 'bg-emerald-50/90 text-emerald-700 border border-emerald-200/75',
    iconWrapClass:
      'bg-gradient-to-br from-emerald-100/85 via-teal-50/85 to-sky-100/80 text-emerald-700 border border-white/95',
  },
  fix: {
    label: 'ป้องกัน & แก้ไข',
    icon: <ShieldCheck className="w-3 h-3 shrink-0" />,
    badgeClass: 'bg-rose-50/90 text-rose-700 border border-rose-200/75',
    iconWrapClass:
      'bg-gradient-to-br from-rose-100/85 via-pink-50/85 to-purple-100/80 text-rose-600 border border-white/95',
  },
};

function renderItemIcon(iconKey: ReleaseNoteIconKey): React.ReactNode {
  switch (iconKey) {
    case 'history':
      return <History className="w-4 h-4 shrink-0" />;
    case 'user_avatar':
      return <UserRoundCheck className="w-4 h-4 shrink-0" />;
    case 'wrench':
      return <Wrench className="w-4 h-4 shrink-0" />;
    case 'shield_check':
      return <ShieldCheck className="w-4 h-4 shrink-0" />;
    case 'sparkles':
    default:
      return <Sparkles className="w-4 h-4 shrink-0" />;
  }
}

export const WhatsNewModal: React.FC = () => {
  const {
    isWhatsNewModalOpen,
    setIsWhatsNewModalOpen,
    markReleaseNotesSeen,
    setActiveTab,
    setIsSyncCenterModalOpen,
  } = useCMS();
  const { setIsAuthModalOpen } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [selectedReleaseId, setSelectedReleaseId] = useState<string>(
    LATEST_RELEASE_NOTE.id
  );

  useEffect(() => {
    if (isWhatsNewModalOpen) {
      setSelectedReleaseId(LATEST_RELEASE_NOTE.id);
    }
  }, [isWhatsNewModalOpen]);

  const activeRelease: ReleaseNoteEntry = useMemo(
    () =>
      RELEASE_NOTES.find((entry) => entry.id === selectedReleaseId) ||
      LATEST_RELEASE_NOTE,
    [selectedReleaseId]
  );

  const handleClose = useCallback(() => {
    markReleaseNotesSeen();
    setIsWhatsNewModalOpen(false);
  }, [markReleaseNotesSeen, setIsWhatsNewModalOpen]);

  const handleActionJump = useCallback(
    (target: ReleaseNoteActionTarget) => {
      markReleaseNotesSeen();
      setIsWhatsNewModalOpen(false);
      if (target === 'FOOTAGE_ACTIVITY') {
        setActiveTab('FOOTAGE_ACTIVITY');
      } else if (target === 'MASTER_ARCHIVE') {
        setActiveTab('MASTER_ARCHIVE');
      } else if (target === 'OPEN_ACCOUNT') {
        setIsAuthModalOpen(true);
      } else if (target === 'OPEN_SYNC_CENTER') {
        setIsSyncCenterModalOpen(true);
      }
    },
    [
      markReleaseNotesSeen,
      setActiveTab,
      setIsAuthModalOpen,
      setIsSyncCenterModalOpen,
      setIsWhatsNewModalOpen,
    ]
  );

  const headerReleaseSelector =
    RELEASE_NOTES.length > 1 ? (
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
        {RELEASE_NOTES.map((entry) => {
          const isSelected = entry.id === activeRelease.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => setSelectedReleaseId(entry.id)}
              className={`px-2.5 py-1 rounded-xl text-xs font-mono tabular-nums font-semibold shrink-0 transition-colors cursor-pointer ${
                isSelected
                  ? 'ios-primary-btn text-white'
                  : 'bg-white/80 hover:bg-white text-slate-600 border border-indigo-100/80'
              }`}
            >
              {entry.version}
            </button>
          );
        })}
      </div>
    ) : undefined;

  return (
    <BaseModal
      isOpen={isWhatsNewModalOpen}
      onClose={handleClose}
      maxWidthClass="max-w-xl"
      heightClass="h-[84dvh] max-h-[84dvh] sm:h-[min(600px,85dvh)] sm:max-h-[85dvh]"
      bodyClassName="p-4 sm:p-5 bg-gradient-to-b from-sky-50/45 via-white/75 to-pink-50/40 [scrollbar-gutter:stable]"
      icon={<Sparkles className="w-4 h-4 text-indigo-600" />}
      title="มีอะไรใหม่ในเวอร์ชันนี้"
      subtitle={
        <span className="font-mono tabular-nums text-slate-500">
          {activeRelease.version} · อัปเดต {activeRelease.releasedDateThai} ·{' '}
          {activeRelease.items.length} รายการ
        </span>
      }
      headerContent={headerReleaseSelector}
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
            {APP_BUILD_LABEL}
            {APP_COMMIT_SHA ? ` · #${APP_COMMIT_SHA}` : ''}
          </span>
          <button
            type="button"
            onClick={handleClose}
            className="ios-primary-btn inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer shrink-0"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>รับทราบ · เริ่มใช้งาน</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3.5">
        {/* Highlight Hero Banner */}
        <motion.section
          key={`hero-${activeRelease.id}`}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-2xl p-4 bg-gradient-to-br from-sky-50/90 via-indigo-50/80 to-pink-50/85 border border-white/95 shadow-[0_6px_22px_rgba(125,134,216,0.10)]"
        >
          <div className="flex items-center gap-2 text-[11px] font-semibold text-indigo-700 mb-1.5">
            <span className="font-mono tabular-nums px-2 py-0.5 rounded-lg bg-white/85 border border-indigo-100/80 text-indigo-700 font-bold">
              {activeRelease.version}
            </span>
            <span className="text-slate-400">·</span>
            <span className="truncate text-slate-600">
              {activeRelease.releasedDateThai}
            </span>
          </div>
          <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 leading-snug">
            {activeRelease.headline}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed mt-1">
            {activeRelease.summary}
          </p>
        </motion.section>

        {/* Release Items List */}
        <div className="space-y-2.5">
          {activeRelease.items.map((item, idx) => {
            const kindMeta = KIND_META[item.kind];
            return (
              <motion.article
                key={item.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.2,
                  delay: prefersReducedMotion ? 0 : Math.min(idx * 0.04, 0.16),
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="rounded-2xl p-3.5 bg-white/85 border border-indigo-100/85 shadow-[0_2px_10px_rgba(99,102,241,0.04)]"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${kindMeta.iconWrapClass}`}
                    aria-hidden="true"
                  >
                    {renderItemIcon(item.iconKey)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold ${kindMeta.badgeClass}`}
                      >
                        {kindMeta.icon}
                        <span>{kindMeta.label}</span>
                      </span>

                      {item.actionTarget && item.actionLabel && (
                        <button
                          type="button"
                          onClick={() => handleActionJump(item.actionTarget!)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50/85 hover:bg-indigo-100/85 text-indigo-700 border border-indigo-200/70 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                        >
                          <span>{item.actionLabel}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" />
                        </button>
                      )}
                    </div>

                    <h4 className="text-[13px] font-bold text-slate-900 leading-snug mt-1.5">
                      {item.title}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </BaseModal>
  );
};
