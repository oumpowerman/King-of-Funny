/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { Loader2 } from 'lucide-react';
import { MobileNavigation } from './components/layout/MobileNavigation';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PWAUpdateBanner } from './components/pwa/PWAUpdateBanner';
import { clearPendingShareTarget } from './utils/platformDetector';
import { getPublicLegalRouteFromLocation } from './utils/appRouteUrl';
import { useAppUrlRouting } from './hooks/useAppUrlRouting';
import { LegalRouteKind } from './constants/legalDocuments';
import { FEATURE_FLAGS } from './constants/featureFlags';
import { CMSProvider, useCMS } from './context/CMSContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { WorkspaceThemeProvider } from './context/WorkspaceThemeContext';
import { SeasonalThemeProvider } from './context/SeasonalThemeContext';
import { SeasonalSlot } from './components/seasonal/SeasonalSlot';
import { SeasonalParticlesOverlay } from './components/seasonal/SeasonalParticlesOverlay';
import { SeasonalCelebrationOverlay } from './components/seasonal/SeasonalCelebrationOverlay';
import { StudioAuthGate } from './components/auth/StudioAuthGate';
import {
  EpisodeZipExportProvider,
  useEpisodeZipExport,
} from './context/EpisodeZipExportContext';
import type { SharedFootageInitialData } from './components/footage/DirectFootageModal';
import { useChannelBrand } from './hooks/useChannelBrand';
import {
  applyChannelBrandToDocumentHead,
  buildDocumentAppTitle,
} from './utils/channelBrandUtils';
import { fetchPublicChannelBrand } from './services/publicChannelBrandService';

// Lazy-loaded Workspace Views (loaded on demand per active tab)
const DashboardView = lazy(() =>
  import('./components/dashboard/DashboardView').then((m) => ({
    default: m.DashboardView,
  }))
);
const E2EPipelineBoard = lazy(() =>
  import('./components/workflow/E2EPipelineBoard').then((m) => ({
    default: m.E2EPipelineBoard,
  }))
);
const FootageLibraryView = lazy(() =>
  import('./components/footage/FootageLibraryView').then((m) => ({
    default: m.FootageLibraryView,
  }))
);
const SourceLibraryView = lazy(() =>
  import('./components/sources/SourceLibraryView').then((m) => ({
    default: m.SourceLibraryView,
  }))
);
const EpisodeBuilderView = lazy(() =>
  import('./components/episodes/EpisodeBuilderView').then((m) => ({
    default: m.EpisodeBuilderView,
  }))
);
const MasterEpisodeArchiveView = lazy(() =>
  import('./components/episodes/MasterEpisodeArchiveView').then((m) => ({
    default: m.MasterEpisodeArchiveView,
  }))
);
const FootageActivityView = lazy(() =>
  import('./components/activity/FootageActivityView').then((m) => ({
    default: m.FootageActivityView,
  }))
);

// Lazy-loaded Modals & Overlays (mounted only after first open; preserves close transitions)
const DirectFootageModal = lazy(() =>
  import('./components/footage/DirectFootageModal').then((m) => ({
    default: m.DirectFootageModal,
  }))
);
const SourceSplitterModal = lazy(() =>
  import('./components/sources/SourceSplitterModal').then((m) => ({
    default: m.SourceSplitterModal,
  }))
);
const FootageTraceabilityModal = lazy(() =>
  import('./components/footage/FootageTraceabilityModal').then((m) => ({
    default: m.FootageTraceabilityModal,
  }))
);
const VideoPreviewModal = lazy(() =>
  import('./components/footage/VideoPreviewModal').then((m) => ({
    default: m.VideoPreviewModal,
  }))
);
const EpisodeDetailModal = lazy(() =>
  import('./components/episodes/EpisodeDetailModal').then((m) => ({
    default: m.EpisodeDetailModal,
  }))
);
const ThreeTierCategoryManagerModal = lazy(() =>
  import('./components/tags/ThreeTierCategoryManagerModal').then((m) => ({
    default: m.ThreeTierCategoryManagerModal,
  }))
);
const ClearAllClipsModal = lazy(() =>
  import('./components/settings/ClearAllClipsModal').then((m) => ({
    default: m.ClearAllClipsModal,
  }))
);
const SyncCenterModal = lazy(() =>
  import('./components/settings/SyncCenterModal').then((m) => ({
    default: m.SyncCenterModal,
  }))
);
const WhatsNewModal = lazy(() =>
  import('./components/settings/WhatsNewModal').then((m) => ({
    default: m.WhatsNewModal,
  }))
);
const AuthModal = lazy(() =>
  import('./components/auth/AuthModal').then((m) => ({
    default: m.AuthModal,
  }))
);
const GoogleDriveBatchImportModal = lazy(() =>
  import('./components/footage/GoogleDriveBatchImportModal').then((m) => ({
    default: m.GoogleDriveBatchImportModal,
  }))
);
const SheetTagImportModal = lazy(() =>
  import('./components/footage/SheetTagImportModal').then((m) => ({
    default: m.SheetTagImportModal,
  }))
);
const BatchAssignCategoryModal = lazy(() =>
  import('./components/footage/BatchAssignCategoryModal').then((m) => ({
    default: m.BatchAssignCategoryModal,
  }))
);
const SupabaseContentSyncModal = lazy(() =>
  import('./components/supabase/SupabaseContentSyncModal').then((m) => ({
    default: m.SupabaseContentSyncModal,
  }))
);
const SupabaseConfigModal = lazy(() =>
  import('./components/supabase/SupabaseConfigModal').then((m) => ({
    default: m.SupabaseConfigModal,
  }))
);
const BatchCategorizeFloatingBar = lazy(() =>
  import('./components/footage/BatchCategorizeFloatingBar').then((m) => ({
    default: m.BatchCategorizeFloatingBar,
  }))
);
const EpisodeZipFloatingProgress = lazy(() =>
  import(
    './components/episodes/archive/components/EpisodeZipFloatingProgress'
  ).then((m) => ({
    default: m.EpisodeZipFloatingProgress,
  }))
);
const PublicLegalPage = lazy(() =>
  import('./components/legal/PublicLegalPage').then((m) => ({
    default: m.PublicLegalPage,
  }))
);
const ConflictResolutionModal = lazy(() =>
  import('./components/concurrency/ConflictResolutionModal').then((m) => ({
    default: m.ConflictResolutionModal,
  }))
);

function useLazyMount(isActive: boolean): boolean {
  const [hasMounted, setHasMounted] = useState<boolean>(isActive);
  useEffect(() => {
    if (isActive && !hasMounted) {
      setHasMounted(true);
    }
  }, [isActive, hasMounted]);
  return hasMounted;
}

const WorkspaceFallback: React.FC = () => (
  <div className="min-h-[45vh] flex items-center justify-center">
    <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/85 wood:bg-[#FFFDF9] border border-stone-200/80 wood:border-[#DFD2C0] text-stone-600 wood:text-[#5C4B3D] text-xs font-medium shadow-2xs">
      <Loader2 className="w-4 h-4 animate-spin text-emerald-600 wood:text-[#3F6F4B] shrink-0" />
      <span>กำลังเปิดหน้าทำงาน...</span>
    </div>
  </div>
);

const MainWorkspace: React.FC = () => {
  const {
    activeTab,
    isDirectFootageModalOpen,
    isSourceSplitterModalOpen,
    traceabilityFootageId,
    previewFootageId,
    selectedEpisodeDetailId,
    isThreeTierManagerOpen,
    isStatusRuleModalOpen,
    isClearClipsModalOpen,
    isSyncCenterModalOpen,
    isWhatsNewModalOpen,
    setIsWhatsNewModalOpen,
    hasUnreadReleaseNotes,
    isGoogleDriveBatchModalOpen,
    isSheetTagImportModalOpen,
    isBatchAssignCategoryModalOpen,
    isSupabaseSyncModalOpen,
    setIsSupabaseSyncModalOpen,
    isSupabaseConfigModalOpen,
    setIsSupabaseConfigModalOpen,
    selectedFootageIdsForBatch,
    conflictQueue,
  } = useCMS();
  const { isAuthModalOpen } = useAuth();
  const { activeJob } = useEpisodeZipExport();

  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sharedInitialData, setSharedInitialData] =
    useState<SharedFootageInitialData | null>(null);

  useAppUrlRouting({
    onShareTargetDetected: setSharedInitialData,
  });

  const mountDirectModal = useLazyMount(
    isDirectFootageModalOpen || sharedInitialData !== null
  );
  const mountSourceSplitter = useLazyMount(isSourceSplitterModalOpen);
  const mountTraceability = useLazyMount(traceabilityFootageId !== null);
  const mountVideoPreview = useLazyMount(previewFootageId !== null);
  const mountEpisodeDetail = useLazyMount(selectedEpisodeDetailId !== null);
  const mountTagManager = useLazyMount(
    isThreeTierManagerOpen || isStatusRuleModalOpen
  );
  const mountClearClips = useLazyMount(isClearClipsModalOpen);
  const mountSyncCenter = useLazyMount(isSyncCenterModalOpen);
  const mountWhatsNew = useLazyMount(isWhatsNewModalOpen);
  const mountAuthModal = useLazyMount(isAuthModalOpen);
  const mountDriveImport = useLazyMount(isGoogleDriveBatchModalOpen);
  const mountSheetImport = useLazyMount(isSheetTagImportModalOpen);
  const mountBatchAssign = useLazyMount(isBatchAssignCategoryModalOpen);
  const mountSupabaseSync = useLazyMount(isSupabaseSyncModalOpen);
  const mountSupabaseConfig = useLazyMount(isSupabaseConfigModalOpen);
  const mountBatchFloatingBar = useLazyMount(
    selectedFootageIdsForBatch.length > 0
  );
  const mountZipProgress = useLazyMount(activeJob !== null);
  const mountConflictModal = useLazyMount(conflictQueue.length > 0);

  const hasAutoPromptedWhatsNewRef = useRef(false);
  const hasBlockingModalOpen =
    isDirectFootageModalOpen ||
    sharedInitialData !== null ||
    isSourceSplitterModalOpen ||
    traceabilityFootageId !== null ||
    previewFootageId !== null ||
    selectedEpisodeDetailId !== null ||
    isThreeTierManagerOpen ||
    isStatusRuleModalOpen ||
    isClearClipsModalOpen ||
    isSyncCenterModalOpen ||
    isAuthModalOpen ||
    isGoogleDriveBatchModalOpen ||
    isSheetTagImportModalOpen ||
    isBatchAssignCategoryModalOpen ||
    isSupabaseSyncModalOpen ||
    isSupabaseConfigModalOpen ||
    conflictQueue.length > 0;

  useEffect(() => {
    if (
      !hasUnreadReleaseNotes ||
      isWhatsNewModalOpen ||
      hasBlockingModalOpen ||
      hasAutoPromptedWhatsNewRef.current
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      hasAutoPromptedWhatsNewRef.current = true;
      setIsWhatsNewModalOpen(true);
    }, 450);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    hasBlockingModalOpen,
    hasUnreadReleaseNotes,
    isWhatsNewModalOpen,
    setIsWhatsNewModalOpen,
  ]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden flex ios-pastel-canvas text-slate-900 wood:text-[#2C221A]">
      {/* Non-intrusive Seasonal Ambient Wash & 60fps Particle Layer (pointer-events: none) */}
      <SeasonalSlot slot="workspace-ambient-canvas" />
      <SeasonalParticlesOverlay />
      <SeasonalCelebrationOverlay />

      {/* Auto-Expanding Hover Sidebar (Desktop/Laptop Only: hidden md:flex) */}
      <Sidebar />

      {/* Mobile Slide-Out Drawer + Fixed Bottom 5-Tab Bar (Mobile Only: md:hidden) */}
      <MobileNavigation
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Viewport Container */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
        {/* Automatic New Version Update Banner */}
        <PWAUpdateBanner />

        {/* Offline Mode Banner */}
        <OfflineIndicator />

        {/* Single-Screen Responsive Navbar */}
        <Navbar onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />

        {/* Scrollable Content Viewport with Thin Scrollbars & Framer Motion Page Transitions */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin p-3 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-[1440px] w-full mx-auto">
            <Suspense fallback={<WorkspaceFallback />}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                >
                  {activeTab === 'DASHBOARD' && <DashboardView />}
                  {activeTab === 'E2E_PIPELINE' && <E2EPipelineBoard />}
                  {activeTab === 'FOOTAGE_LIBRARY' && <FootageLibraryView />}
                  {FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED &&
                    activeTab === 'SOURCE_SPLITTER' && <SourceLibraryView />}
                  {activeTab === 'EPISODE_BUILDER' && <EpisodeBuilderView />}
                  {activeTab === 'MASTER_ARCHIVE' && <MasterEpisodeArchiveView />}
                  {activeTab === 'FOOTAGE_ACTIVITY' && <FootageActivityView />}
                </motion.div>
              </AnimatePresence>
            </Suspense>
          </div>
        </main>
      </div>

      {/* Lazy-Mounted Global Interactive Modals */}
      <Suspense fallback={null}>
        {mountDirectModal && (
          <DirectFootageModal
            sharedInitialData={sharedInitialData}
            onClearSharedInitialData={() => {
              clearPendingShareTarget();
              setSharedInitialData(null);
            }}
          />
        )}
        {FEATURE_FLAGS.SOURCE_SPLITTER_ENABLED && mountSourceSplitter && (
          <SourceSplitterModal />
        )}
        {mountTraceability && <FootageTraceabilityModal />}
        {mountVideoPreview && <VideoPreviewModal />}
        {mountEpisodeDetail && <EpisodeDetailModal />}
        {mountTagManager && <ThreeTierCategoryManagerModal />}
        {mountClearClips && <ClearAllClipsModal />}
        {mountSyncCenter && <SyncCenterModal />}
        {mountWhatsNew && <WhatsNewModal />}
        {mountAuthModal && <AuthModal />}
        {mountDriveImport && <GoogleDriveBatchImportModal />}
        {mountSheetImport && <SheetTagImportModal />}
        {mountBatchAssign && <BatchAssignCategoryModal />}
        {mountSupabaseSync && (
          <SupabaseContentSyncModal
            isOpen={isSupabaseSyncModalOpen}
            onClose={() => setIsSupabaseSyncModalOpen(false)}
            onOpenConfig={() => setIsSupabaseConfigModalOpen(true)}
          />
        )}
        {mountSupabaseConfig && (
          <SupabaseConfigModal
            isOpen={isSupabaseConfigModalOpen}
            onClose={() => setIsSupabaseConfigModalOpen(false)}
          />
        )}
        {mountBatchFloatingBar && <BatchCategorizeFloatingBar />}
        {mountZipProgress && <EpisodeZipFloatingProgress />}
        {mountConflictModal && <ConflictResolutionModal />}
      </Suspense>
    </div>
  );
};

export default function App() {
  const [legalRoute, setLegalRoute] = useState<LegalRouteKind | null>(() =>
    getPublicLegalRouteFromLocation()
  );
  const { brand } = useChannelBrand();

  useEffect(() => {
    void fetchPublicChannelBrand();
  }, []);

  useEffect(() => {
    if (!legalRoute) {
      applyChannelBrandToDocumentHead(brand);
    }
  }, [brand, legalRoute]);

  useEffect(() => {
    const syncLegalRoute = () => {
      const next = getPublicLegalRouteFromLocation();
      setLegalRoute(next);
      if (!next) {
        applyChannelBrandToDocumentHead(brand);
      }
    };
    window.addEventListener('popstate', syncLegalRoute);
    return () => {
      window.removeEventListener('popstate', syncLegalRoute);
    };
  }, [brand]);

  const handleNavigateLegal = useCallback((nextKind: LegalRouteKind) => {
    const targetPath = nextKind === 'terms' ? '/terms' : '/privacy';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, document.title, targetPath);
    }
    setLegalRoute(nextKind);
  }, []);

  const handleEnterApp = useCallback(() => {
    const title = buildDocumentAppTitle(brand);
    window.history.pushState({}, title, '/dashboard');
    applyChannelBrandToDocumentHead(brand, title);
    setLegalRoute(null);
  }, [brand]);

  return (
    <MotionConfig reducedMotion="user">
      <WorkspaceThemeProvider>
        <SeasonalThemeProvider>
          {legalRoute ? (
            <Suspense fallback={<WorkspaceFallback />}>
              <PublicLegalPage
                kind={legalRoute}
                onNavigateLegal={handleNavigateLegal}
                onEnterApp={handleEnterApp}
              />
            </Suspense>
          ) : (
            <AuthProvider>
              <StudioAuthGate onNavigateLegal={handleNavigateLegal}>
                <CMSProvider>
                  <EpisodeZipExportProvider>
                    <MainWorkspace />
                  </EpisodeZipExportProvider>
                </CMSProvider>
              </StudioAuthGate>
            </AuthProvider>
          )}
        </SeasonalThemeProvider>
      </WorkspaceThemeProvider>
    </MotionConfig>
  );
}
