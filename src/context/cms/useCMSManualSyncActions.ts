import React, { useCallback, useState } from 'react';
import {
  ArchiveSummaryStats,
  extractDeletedIdsSince,
  firestoreService,
  flushOutboxQueue,
  isQuotaExhaustedError,
  markFirestoreQuotaExhausted,
  ServerCollectionCounts,
  subtractClockSkewBuffer,
  SyncCollectionKey,
} from '../../firebase/firestoreService';
import { applyOutboxOverlayToCollection } from '../../utils/outboxOverlayUtils';
import { cmsRepository } from '../../services/cmsRepository';
import { idbStorageService } from '../../services/idbStorageService';
import { broadcastLocalCollectionsUpdated } from '../../services/multiTabSyncBus';
import { syncHistoryService } from '../../services/syncHistoryService';
import { INITIAL_SETTINGS } from '../../services/seedData';
import { Episode } from '../../types/episode.types';
import { Footage } from '../../types/footage.types';
import { RawSource } from '../../types/source.types';
import { CategoryGroup, CategoryTag, SystemSettings } from '../../types/tag.types';
import { ManualSyncReport } from './useCMSSyncHealth';
import { APP_BUILD_LABEL, APP_SCHEMA_EPOCH, APP_VERSION } from '../../constants/appVersion';

const MANUAL_DELTA_MIN_LOOKBACK_MS = 24 * 60 * 60 * 1000; // 24 hours safety lookback

interface UseCMSManualSyncActionsParams {
  setCategoryGroups: React.Dispatch<React.SetStateAction<CategoryGroup[]>>;
  setTags: React.Dispatch<React.SetStateAction<CategoryTag[]>>;
  setSources: React.Dispatch<React.SetStateAction<RawSource[]>>;
  setFootage: React.Dispatch<React.SetStateAction<Footage[]>>;
  setEpisodes: React.Dispatch<React.SetStateAction<Episode[]>>;
  setSettings: React.Dispatch<React.SetStateAction<SystemSettings>>;
  setArchiveSummaryStats: React.Dispatch<React.SetStateAction<ArchiveSummaryStats | null>>;
  setServerCounts: React.Dispatch<React.SetStateAction<ServerCollectionCounts | null>>;
  setIsCloudConnected: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCloudSynced: React.Dispatch<React.SetStateAction<boolean>>;
  setLastSyncedAt: React.Dispatch<React.SetStateAction<string | null>>;
  hasFullCloudEpisodesRef: React.MutableRefObject<boolean>;
  hasFullCloudFootageRef: React.MutableRefObject<boolean>;
  hasFullCloudSourcesRef: React.MutableRefObject<boolean>;
}

function formatSyncErrorThai(err: unknown): string {
  if (isQuotaExhaustedError(err)) {
    return 'ติดเพดานโควตาการอ่าน Firestore รายวัน (Free Tier) — ข้อมูลในเครื่องยังใช้งานได้ปกติ และสามารถลองซิงก์ใหม่ได้หลังโควตารีเซ็ต';
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'อุปกรณ์กำลังออฟไลน์ — กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง';
  }
  const msg = err instanceof Error ? err.message : String(err || '');
  return msg ? `ไม่สามารถดึงข้อมูลจาก Cloud ได้ (${msg.slice(0, 120)})` : 'ไม่สามารถดึงข้อมูลจาก Cloud ได้';
}

export function useCMSManualSyncActions({
  setCategoryGroups,
  setTags,
  setSources,
  setFootage,
  setEpisodes,
  setSettings,
  setArchiveSummaryStats,
  setServerCounts,
  setIsCloudConnected,
  setIsCloudSynced,
  setLastSyncedAt,
  hasFullCloudEpisodesRef,
  hasFullCloudFootageRef,
  hasFullCloudSourcesRef,
}: UseCMSManualSyncActionsParams) {
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [lastReport, setLastReport] = useState<ManualSyncReport | null>(null);

  /**
   * Tier 1 Manual Refresh (Smart Delta):
   * Reads archive_summary_stats once, then pulls deltas across all 5 collections
   * covering at least the last 24 hours (or localSyncTs - 60s, whichever is older)
   * and applies recent deletion tombstones. Minimal Firestore reads.
   */
  const manualDeltaRefresh = useCallback(async (): Promise<ManualSyncReport> => {
    setIsManualSyncing(true);
    const startedIso = new Date().toISOString();

    try {
      const [cloudSummary, freshServerCounts] = await Promise.all([
        firestoreService.fetchArchiveSummaryStatsOnce(),
        firestoreService.fetchServerCollectionCounts().catch(() => null),
      ]);
      const localSyncTs = cmsRepository.getLastCloudSyncTimestamp();
      const twentyFourHoursAgoIso = new Date(
        Date.now() - MANUAL_DELTA_MIN_LOOKBACK_MS
      ).toISOString();

      const bufferedLocalIso = localSyncTs
        ? subtractClockSkewBuffer(localSyncTs)
        : twentyFourHoursAgoIso;
      const effectiveSinceIso =
        bufferedLocalIso < twentyFourHoursAgoIso
          ? bufferedLocalIso
          : twentyFourHoursAgoIso;

      if (freshServerCounts) {
        setServerCounts(freshServerCounts);
      }

      if (cloudSummary) {
        // If the summary doc had drifted from the real server collection count, auto-reconcile it!
        if (
          freshServerCounts &&
          (cloudSummary.totalFootage !== freshServerCounts.totalFootage ||
            cloudSummary.totalEpisodes !== freshServerCounts.totalEpisodes ||
            cloudSummary.totalSources !== freshServerCounts.totalSources ||
            (typeof freshServerCounts.totalCategories === 'number' &&
              cloudSummary.totalCategories !== freshServerCounts.totalCategories))
        ) {
          cloudSummary.totalFootage = freshServerCounts.totalFootage;
          cloudSummary.totalEpisodes = freshServerCounts.totalEpisodes;
          cloudSummary.totalSources = freshServerCounts.totalSources;
          if (typeof freshServerCounts.totalCategories === 'number') {
            cloudSummary.totalCategories = freshServerCounts.totalCategories;
          }
          void firestoreService.saveArchiveSummaryStats(cloudSummary);
        }

        setArchiveSummaryStats(cloudSummary);
        void idbStorageService.setMeta('archive_summary_stats', cloudSummary);
        if (!freshServerCounts) {
          setServerCounts({
            totalEpisodes: cloudSummary.totalEpisodes,
            totalFootage: cloudSummary.totalFootage,
            totalSources: cloudSummary.totalSources,
            totalCategories: cloudSummary.totalCategories,
            fetchedAt: cloudSummary.updatedAt || startedIso,
          });
        }
      }

      // Handle remote wipe markers if present
      if (cloudSummary?.clipsWipedAt && cloudSummary.clipsWipedAt > effectiveSinceIso) {
        cmsRepository.clearAllClips();
        setFootage([]);
        setEpisodes([]);
        setSources([]);
      }
      if (
        cloudSummary?.categoriesWipedAt &&
        cloudSummary.categoriesWipedAt > effectiveSinceIso
      ) {
        setTags([]);
        setCategoryGroups([]);
        cmsRepository.saveTags([]);
        cmsRepository.saveCategoryGroups([]);
      }

      const [
        deltaFootages,
        deltaEpisodes,
        deltaSources,
        deltaCategories,
        deltaGroups,
      ] = await Promise.all([
        firestoreService.fetchFootagesDelta(effectiveSinceIso),
        firestoreService.fetchEpisodesDelta(effectiveSinceIso),
        firestoreService.fetchSourcesDelta(effectiveSinceIso),
        firestoreService.fetchCategoriesDelta(effectiveSinceIso),
        firestoreService.fetchCategoryGroupsDelta(effectiveSinceIso),
      ]);

      const deletedByCol = extractDeletedIdsSince(
        cloudSummary?.recentDeletes,
        effectiveSinceIso
      );
      const deleteTimestamps = new Map<string, string>();
      (cloudSummary?.recentDeletes || []).forEach((rec) => {
        if (rec?.id && rec?.col && rec?.deletedAt) {
          deleteTimestamps.set(`${rec.col}::${rec.id}`, rec.deletedAt);
        }
      });

      const isStaleTombstone = (
        col: SyncCollectionKey,
        id: string,
        freshDoc?: { updatedAt?: string }
      ): boolean => {
        const delTs = deleteTimestamps.get(`${col}::${id}`);
        if (!delTs || !freshDoc?.updatedAt) return false;
        return freshDoc.updatedAt > delTs;
      };

      let removedCount = 0;

      if (deltaFootages.length > 0 || deletedByCol.footages.size > 0) {
        const freshById = new Map(deltaFootages.map((f) => [f.id, f]));
        setFootage((prev) => {
          const map = new Map(prev.map((f) => [f.id, f]));
          deltaFootages.forEach((f) => map.set(f.id, f));
          deletedByCol.footages.forEach((id) => {
            const fresh = freshById.get(id) as
              | (Footage & { updatedAt?: string })
              | undefined;
            if (!isStaleTombstone('footages', id, fresh) && map.delete(id)) {
              removedCount += 1;
            }
          });
          const merged = Array.from(map.values());
          void idbStorageService.saveFootage(merged, true);
          return merged;
        });
      }

      if (deltaEpisodes.length > 0 || deletedByCol.episodes.size > 0) {
        const freshById = new Map(deltaEpisodes.map((e) => [e.id, e]));
        setEpisodes((prev) => {
          const map = new Map(prev.map((e) => [e.id, e]));
          deltaEpisodes.forEach((e) => map.set(e.id, e));
          deletedByCol.episodes.forEach((id) => {
            const fresh = freshById.get(id) as
              | (Episode & { updatedAt?: string })
              | undefined;
            if (!isStaleTombstone('episodes', id, fresh) && map.delete(id)) {
              removedCount += 1;
            }
          });
          const merged = Array.from(map.values());
          void idbStorageService.saveEpisodes(merged, true);
          return merged;
        });
      }

      if (deltaSources.length > 0 || deletedByCol.sources.size > 0) {
        const freshById = new Map(deltaSources.map((s) => [s.id, s]));
        setSources((prev) => {
          const map = new Map(prev.map((s) => [s.id, s]));
          deltaSources.forEach((s) => map.set(s.id, s));
          deletedByCol.sources.forEach((id) => {
            const fresh = freshById.get(id) as
              | (RawSource & { updatedAt?: string })
              | undefined;
            if (!isStaleTombstone('sources', id, fresh) && map.delete(id)) {
              removedCount += 1;
            }
          });
          const merged = Array.from(map.values());
          void idbStorageService.saveSources(merged, true);
          return merged;
        });
      }

      if (deltaCategories.length > 0 || deletedByCol.categories.size > 0) {
        const freshById = new Map(deltaCategories.map((c) => [c.id, c]));
        setTags((prev) => {
          const map = new Map(prev.map((c) => [c.id, c]));
          deltaCategories.forEach((c) => map.set(c.id, c));
          deletedByCol.categories.forEach((id) => {
            const fresh = freshById.get(id) as
              | (CategoryTag & { updatedAt?: string })
              | undefined;
            if (!isStaleTombstone('categories', id, fresh) && map.delete(id)) {
              removedCount += 1;
            }
          });
          const rawMerged = Array.from(map.values());
          const normalized = cmsRepository.normalizeAndRepairTags(
            rawMerged,
            rawMerged.length <= 1
          );
          cmsRepository.saveTags(normalized);
          return normalized;
        });
      }

      if (deltaGroups.length > 0 || deletedByCol.category_groups.size > 0) {
        const freshById = new Map(deltaGroups.map((g) => [g.id, g]));
        setCategoryGroups((prev) => {
          const map = new Map(prev.map((g) => [g.id, g]));
          deltaGroups.forEach((g) => map.set(g.id, g));
          deletedByCol.category_groups.forEach((id) => {
            const fresh = freshById.get(id) as
              | (CategoryGroup & { updatedAt?: string })
              | undefined;
            if (!isStaleTombstone('category_groups', id, fresh) && map.delete(id)) {
              removedCount += 1;
            }
          });
          const merged = Array.from(map.values()).sort(
            (a, b) => (a.order ?? 99) - (b.order ?? 99)
          );
          cmsRepository.saveCategoryGroups(merged);
          return merged;
        });
      }

      const upsertedCount =
        deltaFootages.length +
        deltaEpisodes.length +
        deltaSources.length +
        deltaCategories.length +
        deltaGroups.length;

      const syncedIso =
        cloudSummary?.lastMutationAt || cloudSummary?.updatedAt || new Date().toISOString();
      cmsRepository.setLastCloudSyncTimestamp(syncedIso);
      setLastSyncedAt(syncedIso);
      markFirestoreQuotaExhausted(false);
      setIsCloudConnected(true);
      setIsCloudSynced(true);
      hasFullCloudEpisodesRef.current = true;
      hasFullCloudFootageRef.current = true;
      hasFullCloudSourcesRef.current = true;

      if (upsertedCount > 0 || removedCount > 0) {
        broadcastLocalCollectionsUpdated(
          ['footage', 'episodes', 'sources', 'tags', 'categoryGroups'],
          syncedIso
        );
      }

      const report: ManualSyncReport = {
        mode: 'delta',
        upsertedCount,
        deletedCount: removedCount,
        syncedAt: new Date().toISOString(),
        ok: true,
        message:
          upsertedCount === 0 && removedCount === 0
            ? 'ตรวจสอบกับ Cloud แล้ว ข้อมูลในเครื่องเป็นเวอร์ชันล่าสุดทั้งหมด'
            : `ดึงข้อมูลล่าสุดสำเร็จ: อัปเดต ${upsertedCount} รายการ, ลบออก ${removedCount} รายการ`,
      };
      setLastReport(report);
      syncHistoryService.recordSyncSuccess({
        timestamp: report.syncedAt,
        type: 'delta',
        label: 'Delta Sync (ดึงข้อมูลด่วน)',
        upsertedCount: report.upsertedCount,
        deletedCount: report.deletedCount,
        message: report.message,
      });
      return report;
    } catch (err) {
      const errorText = formatSyncErrorThai(err);
      const report: ManualSyncReport = {
        mode: 'delta',
        upsertedCount: 0,
        deletedCount: 0,
        syncedAt: new Date().toISOString(),
        ok: false,
        message: errorText,
        error: errorText,
      };
      setLastReport(report);
      return report;
    } finally {
      setIsManualSyncing(false);
    }
  }, [
    setArchiveSummaryStats,
    setCategoryGroups,
    setEpisodes,
    setFootage,
    setIsCloudConnected,
    setIsCloudSynced,
    setLastSyncedAt,
    setServerCounts,
    setSources,
    setTags,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    hasFullCloudSourcesRef,
  ]);

  /**
   * Tier 2 Manual Refresh (Authoritative Full Pull):
   * Downloads all 5 collections + settings from Firestore and replaces local IndexedDB cache.
   * Reconciles any drift (e.g. >400 bulk deletes or >14 days offline).
   */
  const manualFullPullFromCloud = useCallback(async (): Promise<ManualSyncReport> => {
    setIsManualSyncing(true);

    try {
      // 1. Outbox-First: try flushing unsent local queue items before fetching authoritative Cloud snapshot
      const pendingBeforePull = await idbStorageService.getAllOutboxRecords();
      let flushBlockedByAuth = false;
      if (
        pendingBeforePull.length > 0 &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        const flushRes = await flushOutboxQueue(true).catch(() => null);
        flushBlockedByAuth = Boolean(flushRes?.authBlocked);
      }

      const [
        rawFootages,
        rawEpisodes,
        rawSources,
        rawCats,
        rawGroups,
        cloudSettings,
        cloudSummary,
      ] = await Promise.all([
        firestoreService.fetchFootagesDelta(),
        firestoreService.fetchEpisodesDelta(),
        firestoreService.fetchSourcesDelta(),
        firestoreService.fetchCategoriesDelta(),
        firestoreService.fetchCategoryGroupsDelta(),
        firestoreService.fetchSettingsOnce().catch(() => null),
        firestoreService.fetchArchiveSummaryStatsOnce().catch(() => null),
      ]);

      const remainingOutbox = await idbStorageService.getAllOutboxRecords();

      // Fail-safe: never overwrite local cache with an empty Cloud response if Auth/RLS blocked the session
      if (
        flushBlockedByAuth &&
        rawFootages.length === 0 &&
        rawEpisodes.length === 0 &&
        rawSources.length === 0 &&
        remainingOutbox.length > 0
      ) {
        const blockedReport: ManualSyncReport = {
          mode: 'full',
          upsertedCount: 0,
          deletedCount: 0,
          syncedAt: new Date().toISOString(),
          ok: false,
          message:
            'ยังไม่ได้ดึงทับแคชเครื่อง เนื่องจากสิทธิ์เชื่อมต่อ Cloud ขัดข้อง — ข้อมูลค้างส่งในเครื่องยังปลอดภัยครบถ้วน กรุณารีเฟรชสิทธิ์หรือเข้าสู่ระบบใหม่ก่อน',
        };
        setLastReport(blockedReport);
        return blockedReport;
      }

      // 2. Merge-Overlay: keep any remaining unsent outbox operations on top of Cloud snapshot
      const allFootages = applyOutboxOverlayToCollection(
        rawFootages,
        remainingOutbox,
        'footages'
      );
      const allEpisodes = applyOutboxOverlayToCollection(
        rawEpisodes,
        remainingOutbox,
        'episodes'
      );
      const allSources = applyOutboxOverlayToCollection(
        rawSources,
        remainingOutbox,
        'sources'
      );
      const allCats = applyOutboxOverlayToCollection(
        rawCats,
        remainingOutbox,
        'categories'
      );
      const allGroups = applyOutboxOverlayToCollection(
        rawGroups,
        remainingOutbox,
        'category_groups'
      );

      // Replace local cache safely with Cloud + pending Outbox overlay
      await Promise.all([
        idbStorageService.saveFootage(allFootages, true),
        idbStorageService.saveEpisodes(allEpisodes, true),
        idbStorageService.saveSources(allSources, true),
      ]);

      setFootage(allFootages);
      setEpisodes(allEpisodes);
      setSources(allSources);

      // Clear browser-local deleted tag/group tombstones so authoritative Cloud tags are 100% restored
      cmsRepository.clearDeletedTagIds();
      cmsRepository.clearDeletedGroupIds();
      if (allCats.length > 0) {
        cmsRepository.setCategoriesWiped(false);
      }

      const normalizedCats =
        allCats.length > 0
          ? cmsRepository.normalizeAndRepairTags(allCats, allCats.length <= 1)
          : [];
      setTags(normalizedCats);
      cmsRepository.saveTags(normalizedCats);

      const sortedGroups = [...allGroups].sort(
        (a, b) => (a.order ?? 99) - (b.order ?? 99)
      );
      setCategoryGroups(sortedGroups);
      cmsRepository.saveCategoryGroups(sortedGroups);

      if (cloudSettings) {
        const mergedSettings = { ...INITIAL_SETTINGS, ...cloudSettings };
        setSettings(mergedSettings);
        cmsRepository.saveSettings(mergedSettings);
      }

      const syncedIso =
        cloudSummary?.lastMutationAt ||
        cloudSummary?.updatedAt ||
        new Date().toISOString();

      // Only reconcile Cloud summary document when no unsent outbox items remain
      if (remainingOutbox.length === 0) {
        const reconciledSummary: ArchiveSummaryStats = {
          completeEpisodesCount: cloudSummary?.completeEpisodesCount ?? 0,
          incompleteEpisodesCount: cloudSummary?.incompleteEpisodesCount ?? 0,
          incompleteFootageEpisodesCount:
            cloudSummary?.incompleteFootageEpisodesCount ?? 0,
          distinctSeriesCount: cloudSummary?.distinctSeriesCount ?? 0,
          usedFootageCount: cloudSummary?.usedFootageCount ?? 0,
          readyFootageCount: cloudSummary?.readyFootageCount ?? 0,
          newFootageCount: cloudSummary?.newFootageCount ?? 0,
          coolingFootageCount: cloudSummary?.coolingFootageCount ?? 0,
          untaggedFootageCount: cloudSummary?.untaggedFootageCount ?? 0,
          missingDriveCount: cloudSummary?.missingDriveCount ?? 0,
          ...(cloudSummary || {}),
          totalEpisodes: rawEpisodes.length,
          totalFootage: rawFootages.length,
          totalSources: rawSources.length,
          totalCategories: rawCats.length,
          minRequiredAppVersion: APP_VERSION,
          latestDeployLabel: APP_BUILD_LABEL,
          updatedAt: new Date().toISOString(),
        };

        setArchiveSummaryStats(reconciledSummary);
        void idbStorageService.setMeta('archive_summary_stats', reconciledSummary);
        void firestoreService.saveArchiveSummaryStats(reconciledSummary);
      }

      setServerCounts({
        totalEpisodes: rawEpisodes.length,
        totalFootage: rawFootages.length,
        totalSources: rawSources.length,
        totalCategories: rawCats.length,
        fetchedAt: new Date().toISOString(),
      });

      cmsRepository.setLastCloudSyncTimestamp(syncedIso);
      cmsRepository.setLocalSchemaEpoch(APP_SCHEMA_EPOCH);
      if (cloudSummary?.forceFullSyncEpoch) {
        cmsRepository.setLocalForceSyncEpoch(cloudSummary.forceFullSyncEpoch);
      }
      setLastSyncedAt(syncedIso);
      markFirestoreQuotaExhausted(false);
      setIsCloudConnected(true);
      setIsCloudSynced(true);
      hasFullCloudEpisodesRef.current = true;
      hasFullCloudFootageRef.current = true;
      hasFullCloudSourcesRef.current = true;

      broadcastLocalCollectionsUpdated(
        ['footage', 'episodes', 'sources', 'tags', 'categoryGroups', 'settings'],
        syncedIso
      );

      const totalLoaded =
        allFootages.length +
        allEpisodes.length +
        allSources.length +
        normalizedCats.length +
        sortedGroups.length;

      const preservedNote =
        remainingOutbox.length > 0
          ? ` (คงงานค้างส่งในเครื่องไว้ครบ ${remainingOutbox.length} รายการ)`
          : '';

      const report: ManualSyncReport = {
        mode: 'full',
        upsertedCount: totalLoaded,
        deletedCount: 0,
        syncedAt: new Date().toISOString(),
        ok: true,
        message: `ดึงข้อมูลใหม่ทั้งหมดจาก Cloud สำเร็จ (ฟุตเทจ ${allFootages.length}, ตอน ${allEpisodes.length}, ต้นฉบับ ${allSources.length}, แท็ก ${normalizedCats.length})${preservedNote}`,
      };
      setLastReport(report);
      syncHistoryService.recordSyncSuccess({
        timestamp: report.syncedAt,
        type: 'full',
        label: 'Full Pull (ดึงใหม่ทั้งหมด)',
        upsertedCount: report.upsertedCount,
        deletedCount: 0,
        message: report.message,
      });
      if (remainingOutbox.length === 0) {
        syncHistoryService.resolveActiveConflicts(
          'ดึงข้อมูลสดทั้งหมดจาก Cloud แทนที่แคชเครื่องสำเร็จ'
        );
      }
      return report;
    } catch (err) {
      const errorText = formatSyncErrorThai(err);
      const report: ManualSyncReport = {
        mode: 'full',
        upsertedCount: 0,
        deletedCount: 0,
        syncedAt: new Date().toISOString(),
        ok: false,
        message: errorText,
        error: errorText,
      };
      setLastReport(report);
      return report;
    } finally {
      setIsManualSyncing(false);
    }
  }, [
    setArchiveSummaryStats,
    setCategoryGroups,
    setEpisodes,
    setFootage,
    setIsCloudConnected,
    setIsCloudSynced,
    setLastSyncedAt,
    setServerCounts,
    setSettings,
    setSources,
    setTags,
    hasFullCloudEpisodesRef,
    hasFullCloudFootageRef,
    hasFullCloudSourcesRef,
  ]);

  /**
   * Broadcasts a remote Force-Sync signal + minRequiredAppVersion to Firestore so every open or
   * returning browser (Chrome, Edge, Safari, Mobile) automatically purges stale cache and pulls fresh Cloud data.
   */
  const broadcastForceSyncAll = useCallback(async (): Promise<ManualSyncReport> => {
    const epoch = await firestoreService.broadcastForceSyncToAllDevices();
    cmsRepository.setLocalForceSyncEpoch(epoch);
    const report = await manualFullPullFromCloud();
    if (report.ok) {
      const broadcastReport: ManualSyncReport = {
        ...report,
        message: `ส่งสัญญาณบังคับซิงก์และอัปเดตเวอร์ชัน (${APP_BUILD_LABEL}) ไปยังทุกเบราว์เซอร์/ทุกเครื่องสำเร็จ (${report.message})`,
      };
      setLastReport(broadcastReport);
      return broadcastReport;
    }
    return report;
  }, [manualFullPullFromCloud]);

  return {
    isManualSyncing,
    lastReport,
    setLastReport,
    manualDeltaRefresh,
    manualFullPullFromCloud,
    broadcastForceSyncAll,
  };
}
