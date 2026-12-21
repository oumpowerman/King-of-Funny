import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BaseModal } from '../ui/BaseModal';
import { CloudSyncFooterBar } from '../ui/CloudSyncFooterBar';
import { TraceabilityCoUsageTab } from './traceability/TraceabilityCoUsageTab';
import { TraceabilityDetailsTab } from './traceability/TraceabilityDetailsTab';
import { TraceabilityEpisodeHistoryTab } from './traceability/TraceabilityEpisodeHistoryTab';
import { TraceabilityModalHeader } from './traceability/TraceabilityModalHeader';
import { TraceabilityTransactionTab } from './traceability/TraceabilityTransactionTab';
import { useFootageTraceability } from './traceability/useFootageTraceability';

const TAB_SLIDE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const FootageTraceabilityModal: React.FC = () => {
  const {
    footage,
    parentSource,
    coUsedEntries,
    tagMap,
    settings,
    activeTab,
    setActiveTab,
    copiedFileName,
    syncSummary,
    debounceMs,
    presencePeers,
    hasCloudDrift,
    handleReloadLatestFromCloud,
    handleClose,
    handleOpenParentSource,
    handleSelectEpisode,
    handleSelectPartnerFootage,
    handleCopyFileName,
    handleUpdateTitle,
    handleUpdatePunchlineNote,
    handleUpdateRankTitle,
    handleUpdateMascotNotes,
    handleUpdateOriginalUrl,
    handleUpdateDriveFileUrl,
    handleUpdateTags,
    handleFlushCurrent,
    handleFlushAll,
    handleRetryAllFailed,
  } = useFootageTraceability();

  const footer = (
    <CloudSyncFooterBar
      summary={syncSummary}
      debounceMs={debounceMs}
      idleMessage="บันทึกอัตโนมัติขึ้น Cloud"
      onFlushAll={handleFlushAll}
      onRetryAll={handleRetryAllFailed}
      onClose={handleClose}
    />
  );

  return (
    <BaseModal
      isOpen={Boolean(footage)}
      onClose={handleClose}
      footer={footer}
      zIndexClass="z-[55]"
      maxWidthClass="max-w-5xl"
      heightClass="h-[92dvh] max-h-[92dvh] sm:h-[86dvh] sm:max-h-[86dvh]"
      bodyClassName="flex flex-col overflow-hidden p-0"
    >
      {footage && (
        <>
          {/* Pinned Pastel Glass Header with ID, Metadata & Segmented Tabs */}
          <TraceabilityModalHeader
            footage={footage}
            parentSource={parentSource}
            settings={settings}
            coUsedCount={coUsedEntries.length}
            activeTab={activeTab}
            onChangeTab={setActiveTab}
            onOpenParentSource={handleOpenParentSource}
            onClose={handleClose}
            presencePeers={presencePeers}
            hasCloudDrift={hasCloudDrift}
            onReloadLatest={handleReloadLatestFromCloud}
          />

          {/* Independent Scrollable Tab Viewport */}
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin p-3.5 sm:p-5 bg-gradient-to-b from-sky-50/35 via-white/45 to-pink-50/25">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${footage.id}-${activeTab}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: TAB_SLIDE_EASE }}
                className="h-full"
              >
                {activeTab === 'DETAILS_AND_TAGS' && (
                  <TraceabilityDetailsTab
                    footage={footage}
                    copiedFileName={copiedFileName}
                    onCopyFileName={handleCopyFileName}
                    onUpdateTitle={handleUpdateTitle}
                    onUpdatePunchlineNote={handleUpdatePunchlineNote}
                    onUpdateRankTitle={handleUpdateRankTitle}
                    onUpdateMascotNotes={handleUpdateMascotNotes}
                    onUpdateOriginalUrl={handleUpdateOriginalUrl}
                    onUpdateDriveFileUrl={handleUpdateDriveFileUrl}
                    onUpdateTags={handleUpdateTags}
                    onFlushDraft={handleFlushCurrent}
                  />
                )}

                {activeTab === 'EPISODE_HISTORY' && (
                  <TraceabilityEpisodeHistoryTab
                    footage={footage}
                    onSelectEpisode={handleSelectEpisode}
                  />
                )}

                {activeTab === 'CO_USAGE_MATRIX' && (
                  <TraceabilityCoUsageTab
                    coUsedEntries={coUsedEntries}
                    tagMap={tagMap}
                    settings={settings}
                    onSelectPartnerFootage={handleSelectPartnerFootage}
                  />
                )}

                {activeTab === 'TRANSACTION_HISTORY' && (
                  <TraceabilityTransactionTab footage={footage} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}
    </BaseModal>
  );
};
