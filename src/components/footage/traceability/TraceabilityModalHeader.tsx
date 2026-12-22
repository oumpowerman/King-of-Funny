import React from 'react';
import { motion } from 'motion/react';
import {
  FileEdit,
  GitMerge,
  History,
  Scissors,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { formatThaiDate } from '../../../utils/fileNameGenerator';
import { FEATURE_FLAGS } from '../../../constants/featureFlags';
import { SoftPresenceBanner } from '../../concurrency/SoftPresenceBanner';
import { StatusBadge } from '../../ui/StatusBadge';
import { StudioMemberAvatar } from '../../ui/StudioMemberAvatar';
import {
  TraceabilityModalHeaderProps,
  TraceabilityTabId,
} from './traceability.types';

export const TraceabilityModalHeader: React.FC<
  TraceabilityModalHeaderProps
> = ({
  footage,
  parentSource,
  settings,
  coUsedCount,
  activeTab,
  onChangeTab,
  onOpenParentSource,
  onClose,
  presencePeers = [],
  hasCloudDrift = false,
  onReloadLatest,
}) => {
  const tabs: {
    id: TraceabilityTabId;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'DETAILS_AND_TAGS',
      label: 'ข้อมูล & แท็ก',
      icon: <FileEdit className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'EPISODE_HISTORY',
      label: 'ประวัติ EP',
      count: footage.usageHistory.length,
      icon: <Trophy className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'CO_USAGE_MATRIX',
      label: 'คู่ผสมซ้ำ',
      count: coUsedCount,
      icon: <GitMerge className="w-3.5 h-3.5 shrink-0" />,
    },
    {
      id: 'TRANSACTION_HISTORY',
      label: 'ประวัติรายการ',
      icon: <History className="w-3.5 h-3.5 shrink-0" />,
    },
  ];

  return (
    <header className="bg-gradient-to-r from-sky-50/75 via-white/85 to-pink-50/75 border-b border-indigo-100/80 px-3.5 sm:px-5 pt-3 sm:pt-3.5 pb-2.5 sm:pb-3 space-y-2 shrink-0">
      {/* Row 1: Pastel ID Badge · Clean Metadata + Status & Close */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-wrap text-xs">
          {/* Sky-Indigo Gradient Footage ID Badge (matching QuickDriveLinker) */}
          <span className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-sky-500 to-indigo-600 text-white font-mono text-xs font-bold tracking-tight shrink-0 shadow-2xs">
            {footage.id}
          </span>

          <span className="font-mono tabular-nums text-slate-500 shrink-0">
            {formatThaiDate(footage.createdAt)}
          </span>

          <span className="text-slate-300" aria-hidden="true">
            ·
          </span>

          {footage.ingestionFlow === 'DIRECT_1_TO_1' ? (
            <span className="inline-flex items-center gap-1 font-semibold text-indigo-700/90 shrink-0">
              <Video className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              <span>1:1</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 min-w-0 truncate max-w-[160px] sm:max-w-none">
              <Scissors className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="font-mono truncate">{footage.sourceId}</span>
              {FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && parentSource && (
                <button
                  type="button"
                  onClick={onOpenParentSource}
                  className="ml-0.5 text-[11px] font-bold text-sky-600 hover:text-indigo-700 hover:underline cursor-pointer hidden sm:inline shrink-0"
                >
                  ดูต้นฉบับ →
                </button>
              )}
            </span>
          )}

          {footage.createdByName && (
            <>
              <span className="text-indigo-200" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 truncate max-w-[210px] sm:max-w-[280px]">
                <StudioMemberAvatar
                  name={footage.createdByName}
                  avatarUrl={footage.createdByAvatarUrl}
                  size="xs"
                />
                <span className="truncate">
                  หาโดย{' '}
                  <strong className="font-bold text-indigo-900">
                    {footage.createdByName}
                  </strong>
                </span>
              </span>
            </>
          )}

          {footage.updatedByName &&
            footage.updatedByName !== footage.createdByName && (
              <>
                <span className="text-indigo-200 hidden md:inline" aria-hidden="true">
                  ·
                </span>
                <span className="text-slate-500 truncate max-w-[200px] hidden md:inline">
                  แก้ล่าสุด {footage.updatedByName}
                </span>
              </>
            )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <StatusBadge
            status={footage.cooldownStatus}
            daysSinceLastUse={footage.daysSinceLastUsed}
            cooldownDays={settings.cooldownDays}
            greenReadyDays={settings.greenReadyDays}
            usageLast90Days={footage.usageLast90Days}
            totalUsageCount={footage.totalUsageCount}
            maxTotalUsageCount={settings.maxTotalUsageCount}
            compact
          />

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-white/85 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border border-indigo-100/90 shadow-2xs flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="ปิดหน้าต่าง"
            title="ปิดหน้าต่าง (Esc)"
          >
            <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Row 2: Footage Title + Pastel Segmented Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pt-0.5">
        <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate min-w-0">
          {footage.title || 'ไม่มีชื่อคลิป'}
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:flex items-center gap-1 p-0.5 bg-indigo-50/80 border border-indigo-100/90 rounded-xl w-full lg:w-auto shrink-0">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`relative py-1.5 px-2 sm:px-3 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'text-indigo-950'
                    : 'text-slate-600 hover:text-indigo-900'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="traceability-modal-active-tab"
                    transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                    className="absolute inset-0 bg-white border border-indigo-200/80 rounded-lg shadow-2xs"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center gap-1 sm:gap-1.5 truncate">
                  {tab.icon}
                  <span className="truncate">{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono tabular-nums shrink-0 ${
                        isActive
                          ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white'
                          : 'bg-white/85 text-indigo-700 border border-indigo-100/90'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Quiet Soft Presence & Cloud Drift Awareness Strip (only shown when active) */}
      <SoftPresenceBanner
        peers={presencePeers}
        hasCloudDrift={hasCloudDrift}
        cloudVersion={footage.version}
        cloudUpdatedAt={footage.updatedAt}
        cloudUpdatedByName={footage.updatedByName || footage.updatedByEmail}
        onReloadLatest={onReloadLatest}
      />
    </header>
  );
};
