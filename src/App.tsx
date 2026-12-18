/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { DashboardView } from './components/dashboard/DashboardView';
import { EpisodeBuilderView } from './components/episodes/EpisodeBuilderView';
import { EpisodeDetailModal } from './components/episodes/EpisodeDetailModal';
import { MasterEpisodeArchiveView } from './components/episodes/MasterEpisodeArchiveView';
import {
  DirectFootageModal,
  type SharedFootageInitialData,
} from './components/footage/DirectFootageModal';
import { GoogleDriveBatchImportModal } from './components/footage/GoogleDriveBatchImportModal';
import { SheetTagImportModal } from './components/footage/SheetTagImportModal';
import { BatchAssignCategoryModal } from './components/footage/BatchAssignCategoryModal';
import { BatchCategorizeFloatingBar } from './components/footage/BatchCategorizeFloatingBar';
import { FootageLibraryView } from './components/footage/FootageLibraryView';
import { FootageTraceabilityModal } from './components/footage/FootageTraceabilityModal';
import { VideoPreviewModal } from './components/footage/VideoPreviewModal';
import { MobileNavigation } from './components/layout/MobileNavigation';
import { Navbar } from './components/layout/Navbar';
import { Sidebar } from './components/layout/Sidebar';
import { SourceLibraryView } from './components/sources/SourceLibraryView';
import { SourceSplitterModal } from './components/sources/SourceSplitterModal';
import { ThreeTierCategoryManagerModal } from './components/tags/ThreeTierCategoryManagerModal';
import { ClearAllClipsModal } from './components/settings/ClearAllClipsModal';
import { SyncCenterModal } from './components/settings/SyncCenterModal';
import { E2EPipelineBoard } from './components/workflow/E2EPipelineBoard';
import { AuthModal } from './components/auth/AuthModal';
import { SupabaseContentSyncModal } from './components/supabase/SupabaseContentSyncModal';
import { SupabaseConfigModal } from './components/supabase/SupabaseConfigModal';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { PWAUpdateBanner } from './components/pwa/PWAUpdateBanner';
import { clearPendingShareTarget } from './utils/platformDetector';
import { getPublicLegalRouteFromLocation } from './utils/appRouteUrl';
import { useAppUrlRouting } from './hooks/useAppUrlRouting';
import { PublicLegalPage } from './components/legal/PublicLegalPage';
import { LegalRouteKind } from './constants/legalDocuments';
import { CMSProvider, useCMS } from './context/CMSContext';
import { AuthProvider } from './context/AuthContext';
import { EpisodeZipExportProvider } from './context/EpisodeZipExportContext';
import { EpisodeZipFloatingProgress } from './components/episodes/archive/components/EpisodeZipFloatingProgress';

const MainWorkspace: React.FC = () => {
  const {
    activeTab,
    isSupabaseSyncModalOpen,
    setIsSupabaseSyncModalOpen,
    isSupabaseConfigModalOpen,
    setIsSupabaseConfigModalOpen,
  } = useCMS();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [sharedInitialData, setSharedInitialData] =
    useState<SharedFootageInitialData | null>(null);

  useAppUrlRouting({
    onShareTargetDetected: setSharedInitialData,
  });

  return (
    <div className="h-dvh w-screen overflow-hidden flex ios-pastel-canvas text-slate-900">
      {/* Auto-Expanding Hover Sidebar (Desktop/Laptop Only: hidden md:flex) */}
      <Sidebar />

      {/* Mobile Slide-Out Drawer + Fixed Bottom 5-Tab Bar (Mobile Only: md:hidden) */}
      <MobileNavigation
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
      />

      {/* Main Viewport Container */}
      <div className="flex-1 flex flex-col min-w-0 h-dvh overflow-hidden">
        {/* Automatic New Version Update Banner */}
        <PWAUpdateBanner />

        {/* Offline Mode Banner */}
        <OfflineIndicator />

        {/* Single-Screen Responsive Navbar */}
        <Navbar onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />

        {/* Scrollable Content Viewport with Thin Scrollbars & Framer Motion Page Transitions */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin p-3 sm:p-6 pb-24 md:pb-6">
          <div className="max-w-[1440px] w-full mx-auto">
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
                {activeTab === 'SOURCE_SPLITTER' && <SourceLibraryView />}
                {activeTab === 'EPISODE_BUILDER' && <EpisodeBuilderView />}
                {activeTab === 'MASTER_ARCHIVE' && <MasterEpisodeArchiveView />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* Global Interactive Modals */}
      <DirectFootageModal
        sharedInitialData={sharedInitialData}
        onClearSharedInitialData={() => {
          clearPendingShareTarget();
          setSharedInitialData(null);
        }}
      />
      <SourceSplitterModal />
      <FootageTraceabilityModal />
      <VideoPreviewModal />
      <EpisodeDetailModal />
      <ThreeTierCategoryManagerModal />
      <ClearAllClipsModal />
      <SyncCenterModal />
      <AuthModal />
      <GoogleDriveBatchImportModal />
      <SheetTagImportModal />
      <BatchAssignCategoryModal />
      <SupabaseContentSyncModal
        isOpen={isSupabaseSyncModalOpen}
        onClose={() => setIsSupabaseSyncModalOpen(false)}
        onOpenConfig={() => setIsSupabaseConfigModalOpen(true)}
      />
      <SupabaseConfigModal
        isOpen={isSupabaseConfigModalOpen}
        onClose={() => setIsSupabaseConfigModalOpen(false)}
      />

      {/* Floating Batch Categorize Action Bar */}
      <BatchCategorizeFloatingBar />

      {/* Floating Episode ZIP Export Progress Toast */}
      <EpisodeZipFloatingProgress />
    </div>
  );
};

const DEFAULT_APP_TITLE = 'เรียงเรื่องลั่น - ระบบคลังและจัดคลิป 5 อันดับ';

export default function App() {
  const [legalRoute, setLegalRoute] = useState<LegalRouteKind | null>(() =>
    getPublicLegalRouteFromLocation()
  );

  useEffect(() => {
    const syncLegalRoute = () => {
      const next = getPublicLegalRouteFromLocation();
      setLegalRoute(next);
      if (!next) {
        document.title = DEFAULT_APP_TITLE;
      }
    };
    window.addEventListener('popstate', syncLegalRoute);
    return () => {
      window.removeEventListener('popstate', syncLegalRoute);
    };
  }, []);

  const handleNavigateLegal = useCallback((nextKind: LegalRouteKind) => {
    const targetPath = nextKind === 'terms' ? '/terms' : '/privacy';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, document.title, targetPath);
    }
    setLegalRoute(nextKind);
  }, []);

  const handleEnterApp = useCallback(() => {
    window.history.pushState({}, DEFAULT_APP_TITLE, '/dashboard');
    document.title = DEFAULT_APP_TITLE;
    setLegalRoute(null);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      {legalRoute ? (
        <PublicLegalPage
          kind={legalRoute}
          onNavigateLegal={handleNavigateLegal}
          onEnterApp={handleEnterApp}
        />
      ) : (
        <AuthProvider>
          <CMSProvider>
            <EpisodeZipExportProvider>
              <MainWorkspace />
            </EpisodeZipExportProvider>
          </CMSProvider>
        </AuthProvider>
      )}
    </MotionConfig>
  );
}
