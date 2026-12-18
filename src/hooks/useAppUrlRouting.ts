import { useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCMS } from '../context/CMSContext';
import type { SharedFootageInitialData } from '../components/footage/DirectFootageModal';
import {
  type AppModalSlug,
  type AppRouteSnapshot,
  buildRelativeAppUrl,
  countActiveUrlModals,
  getCurrentRelativeUrl,
  parseAppRouteFromLocation,
} from '../utils/appRouteUrl';
import { isShareTargetSearch } from '../utils/episodeShareUrl';
import {
  parseSharedInput,
  readPendingShareTarget,
  savePendingShareTarget,
} from '../utils/platformDetector';

interface UseAppUrlRoutingOptions {
  onShareTargetDetected: (data: SharedFootageInitialData) => void;
}

export function useAppUrlRouting({
  onShareTargetDetected,
}: UseAppUrlRoutingOptions): void {
  const {
    activeTab,
    setActiveTab,
    selectedEpisodeDetailId,
    setSelectedEpisodeDetailId,
    traceabilityFootageId,
    previewFootageId,
    isSourceSplitterModalOpen,
    activeSourceForSplitting,
    activeSourceIdForSplitting,
    isDirectFootageModalOpen,
    setIsDirectFootageModalOpen,
    isThreeTierManagerOpen,
    threeTierStudioTab,
    isSyncCenterModalOpen,
    isClearClipsModalOpen,
    isGoogleDriveBatchModalOpen,
    isSheetTagImportModalOpen,
    isYouTubeDateSyncModalOpen,
    isSupabaseSyncModalOpen,
    isSupabaseConfigModalOpen,
    isBatchAssignCategoryModalOpen,
    activeViewModal,
    applyAppRoute,
  } = useCMS();

  const { isAuthModalOpen, setIsAuthModalOpen } = useAuth();

  const modalSlug = useMemo<AppModalSlug | null>(() => {
    if (isAuthModalOpen) return 'auth';
    if (isSupabaseConfigModalOpen) return 'supabase-config';
    if (isSupabaseSyncModalOpen) return 'supabase-sync';
    if (isDirectFootageModalOpen) return 'add-footage';
    if (isThreeTierManagerOpen) {
      return threeTierStudioTab === 'COOLDOWN_RULES' ? 'cooldown' : 'tags';
    }
    if (isSyncCenterModalOpen) return 'sync';
    if (isClearClipsModalOpen) return 'clear-clips';
    if (isGoogleDriveBatchModalOpen) return 'drive-import';
    if (isSheetTagImportModalOpen) return 'sheet-import';
    if (isYouTubeDateSyncModalOpen) return 'youtube-sync';
    if (isBatchAssignCategoryModalOpen) return 'batch-assign';
    if (activeViewModal) return activeViewModal;
    return null;
  }, [
    isAuthModalOpen,
    isSupabaseConfigModalOpen,
    isSupabaseSyncModalOpen,
    isDirectFootageModalOpen,
    isThreeTierManagerOpen,
    threeTierStudioTab,
    isSyncCenterModalOpen,
    isClearClipsModalOpen,
    isGoogleDriveBatchModalOpen,
    isSheetTagImportModalOpen,
    isYouTubeDateSyncModalOpen,
    isBatchAssignCategoryModalOpen,
    activeViewModal,
  ]);

  const sourceId = isSourceSplitterModalOpen
    ? activeSourceIdForSplitting || activeSourceForSplitting?.id || 'new'
    : null;

  const snapshot = useMemo<AppRouteSnapshot>(
    () => ({
      activeTab,
      episodeId: selectedEpisodeDetailId,
      clipId: traceabilityFootageId,
      previewId: previewFootageId,
      sourceId,
      modalSlug,
    }),
    [
      activeTab,
      selectedEpisodeDetailId,
      traceabilityFootageId,
      previewFootageId,
      sourceId,
      modalSlug,
    ]
  );

  const isInitialMountRef = useRef(true);
  const isPopStateSyncRef = useRef(false);
  const prevSnapshotRef = useRef<AppRouteSnapshot>(snapshot);
  const onShareTargetRef = useRef(onShareTargetDetected);
  onShareTargetRef.current = onShareTargetDetected;

  // 1. Intercept Web Share Target launches & Browser Back/Forward (popstate)
  useEffect(() => {
    const consumeShareTargetIfPresent = (): boolean => {
      if (!isShareTargetSearch(window.location.search)) return false;

      const params = new URLSearchParams(window.location.search);
      const parsed = parseSharedInput(
        params.get('url'),
        params.get('text'),
        params.get('title')
      );
      savePendingShareTarget(parsed);
      onShareTargetRef.current({
        url: parsed.url,
        suggestedTitle: parsed.suggestedTitle,
        fallbackNote: parsed.fallbackNote,
      });

      const shareRoute: AppRouteSnapshot = {
        activeTab: 'FOOTAGE_LIBRARY',
        episodeId: null,
        clipId: null,
        previewId: null,
        sourceId: null,
        modalSlug: 'add-footage',
      };
      isPopStateSyncRef.current = true;
      applyAppRoute(shareRoute);
      setIsAuthModalOpen(false);
      prevSnapshotRef.current = shareRoute;

      const cleanShareUrl = buildRelativeAppUrl(shareRoute, '');
      window.history.replaceState({}, document.title, cleanShareUrl);
      return true;
    };

    const handledShare = consumeShareTargetIfPresent();
    if (!handledShare) {
      const pending = readPendingShareTarget();
      if (
        pending &&
        (pending.url || pending.suggestedTitle || pending.fallbackNote)
      ) {
        onShareTargetRef.current({
          url: pending.url,
          suggestedTitle: pending.suggestedTitle,
          fallbackNote: pending.fallbackNote,
        });
        setSelectedEpisodeDetailId(null);
        setActiveTab('FOOTAGE_LIBRARY');
        setIsDirectFootageModalOpen(true);
      }
    }

    const handlePopState = () => {
      if (consumeShareTargetIfPresent()) return;
      const parsed = parseAppRouteFromLocation();
      isPopStateSyncRef.current = true;
      applyAppRoute(parsed);
      setIsAuthModalOpen(parsed.modalSlug === 'auth');
      prevSnapshotRef.current = parsed;
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [
    applyAppRoute,
    setActiveTab,
    setIsAuthModalOpen,
    setIsDirectFootageModalOpen,
    setSelectedEpisodeDetailId,
  ]);

  // 2. Sync active tab + open modals into browser URL path & query parameters
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isShareTargetSearch(window.location.search)) return;

    const currentUrl = getCurrentRelativeUrl();
    const nextUrl = buildRelativeAppUrl(snapshot);

    if (nextUrl === currentUrl) {
      isInitialMountRef.current = false;
      isPopStateSyncRef.current = false;
      prevSnapshotRef.current = snapshot;
      return;
    }

    if (isInitialMountRef.current || isPopStateSyncRef.current) {
      window.history.replaceState({}, document.title, nextUrl);
      isInitialMountRef.current = false;
      isPopStateSyncRef.current = false;
      prevSnapshotRef.current = snapshot;
      return;
    }

    const prev = prevSnapshotRef.current;
    const tabChanged = prev.activeTab !== snapshot.activeTab;
    const prevModalCount = countActiveUrlModals(prev);
    const nextModalCount = countActiveUrlModals(snapshot);
    const modalSwapped =
      Boolean(snapshot.modalSlug) && snapshot.modalSlug !== prev.modalSlug;
    const entitySwapped =
      (Boolean(snapshot.episodeId) && snapshot.episodeId !== prev.episodeId) ||
      (Boolean(snapshot.clipId) && snapshot.clipId !== prev.clipId) ||
      (Boolean(snapshot.previewId) && snapshot.previewId !== prev.previewId) ||
      (Boolean(snapshot.sourceId) && snapshot.sourceId !== prev.sourceId);

    if (
      tabChanged ||
      nextModalCount > prevModalCount ||
      modalSwapped ||
      entitySwapped
    ) {
      window.history.pushState({}, document.title, nextUrl);
    } else {
      window.history.replaceState({}, document.title, nextUrl);
    }

    prevSnapshotRef.current = snapshot;
  }, [snapshot]);
}
