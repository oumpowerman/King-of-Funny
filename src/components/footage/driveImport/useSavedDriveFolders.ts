import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { firestoreService } from '../../../firebase/firestoreService';
import {
  buildCanonicalDriveFolderUrl,
  purgeLegacyDriveConfigLocalStorage,
} from '../../../services/driveAutoUploadConfigCloudService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import {
  DriveSyncMode,
  DriveSyncRecord,
  SavedDriveFolderPreset,
} from '../../../types/driveSync.types';
import { SystemSettings } from '../../../types/tag.types';

interface UseSavedDriveFoldersParams {
  isModalOpen: boolean;
  settings: SystemSettings;
  updateSettings: (updates: Partial<SystemSettings>) => void;
}

const PLACEHOLDER_SEED_FOLDER_ID = 'riang-rueang-lan-vault';

function isUsableDriveUrl(url?: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  const id = extractGoogleDriveFolderId(trimmed);
  return Boolean(id && id !== PLACEHOLDER_SEED_FOLDER_ID);
}

export function useSavedDriveFolders({
  isModalOpen,
  settings,
  updateSettings,
}: UseSavedDriveFoldersParams) {
  useEffect(() => {
    purgeLegacyDriveConfigLocalStorage();
  }, []);

  const [folderUrl, setFolderUrlState] = useState<string>(() => {
    if (isUsableDriveUrl(settings.driveRootFolderUrl)) {
      return settings.driveRootFolderUrl.trim();
    }
    return settings.savedDriveFolders?.[0]?.folderUrl || '';
  });

  const [savedFolders, setSavedFolders] = useState<SavedDriveFolderPreset[]>(() =>
    [...(settings.savedDriveFolders || [])]
      .filter((item) => Boolean(item && item.folderId))
      .sort((a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || ''))
  );

  const [syncMode, setSyncMode] = useState<DriveSyncMode>('DELTA');
  const [folderSyncRecord, setFolderSyncRecord] = useState<DriveSyncRecord | null>(null);
  const [isLoadingSyncRecord, setIsLoadingSyncRecord] = useState<boolean>(false);

  const savedFoldersRef = useRef<SavedDriveFolderPreset[]>(savedFolders);
  useEffect(() => {
    savedFoldersRef.current = savedFolders;
  }, [savedFolders]);

  // Hydrate strictly from Cloud SystemSettings (Supabase/Firestore authoritative source)
  useEffect(() => {
    const cloudUrl = isUsableDriveUrl(settings.driveRootFolderUrl)
      ? settings.driveRootFolderUrl.trim()
      : '';

    setFolderUrlState((prev) => {
      if (prev.trim()) return prev;
      return cloudUrl || settings.savedDriveFolders?.[0]?.folderUrl || '';
    });

    if (Array.isArray(settings.savedDriveFolders)) {
      const sortedCloud = [...settings.savedDriveFolders]
        .filter((c) => Boolean(c && c.folderId && c.folderId !== PLACEHOLDER_SEED_FOLDER_ID))
        .sort((a, b) => (b.lastUsedAt || '').localeCompare(a.lastUsedAt || ''));
      savedFoldersRef.current = sortedCloud;
      setSavedFolders(sortedCloud);
    }
  }, [settings.driveRootFolderUrl, settings.savedDriveFolders, isModalOpen]);

  const hasLoadedDriveRecordsRef = useRef(false);
  useEffect(() => {
    if (!isModalOpen || hasLoadedDriveRecordsRef.current) return;
    hasLoadedDriveRecordsRef.current = true;

    let isMounted = true;
    firestoreService
      .getAllDriveSyncRecords()
      .then((records) => {
        if (!isMounted || records.length === 0) return;

        // Enrich cloud-saved presets with latest sync timestamps & clip counts without resurrecting deleted presets
        const recordById = new Map<string, DriveSyncRecord>();
        records.forEach((rec) => {
          if (rec.folderId) recordById.set(rec.folderId, rec);
        });

        setSavedFolders((prev) => {
          if (prev.length === 0) return prev;
          const enriched = prev.map((preset) => {
            const rec = recordById.get(preset.folderId);
            if (!rec) return preset;
            return {
              ...preset,
              folderName: preset.folderName || rec.folderName,
              lastSyncTimestamp: rec.lastSyncTimestamp ?? preset.lastSyncTimestamp,
              totalClipsInFolder:
                rec.totalClipsInFolder ?? preset.totalClipsInFolder,
            };
          });
          savedFoldersRef.current = enriched;
          return enriched;
        });
      })
      .catch((err) => {
        console.warn('Could not fetch DriveSyncRecords:', err);
      });

    return () => {
      isMounted = false;
    };
  }, [isModalOpen]);

  const setFolderUrl = useCallback(
    (newUrl: string) => {
      setFolderUrlState(newUrl);
      const trimmed = newUrl.trim();
      const extractedId = extractGoogleDriveFolderId(trimmed);
      if (extractedId) {
        const canonical = buildCanonicalDriveFolderUrl(extractedId);
        if (canonical !== settings.driveRootFolderUrl) {
          updateSettings({ driveRootFolderUrl: canonical });
        }
      }
    },
    [settings.driveRootFolderUrl, updateSettings]
  );

  const upsertSavedFolderPreset = useCallback(
    (params: {
      folderId: string;
      folderUrl: string;
      folderName?: string;
      lastSyncTimestamp?: string;
      totalClipsInFolder?: number;
    }) => {
      const cleanId = params.folderId.trim();
      if (!cleanId) return;

      const cleanUrl = buildCanonicalDriveFolderUrl(cleanId);
      const nowIso = new Date().toISOString();

      const prev = savedFoldersRef.current;
      const existing = prev.find((f) => f.folderId === cleanId);
      const resolvedName =
        params.folderName?.trim() ||
        existing?.folderName ||
        `โฟลเดอร์ Google Drive (${cleanId.slice(0, 8)}...)`;

      const updatedPreset: SavedDriveFolderPreset = {
        folderId: cleanId,
        folderUrl: cleanUrl,
        folderName: resolvedName,
        lastUsedAt: nowIso,
        lastSyncTimestamp:
          params.lastSyncTimestamp ?? existing?.lastSyncTimestamp,
        totalClipsInFolder:
          params.totalClipsInFolder ?? existing?.totalClipsInFolder,
      };

      const filtered = prev.filter((f) => f.folderId !== cleanId);
      const nextList = [updatedPreset, ...filtered].slice(0, 20);

      savedFoldersRef.current = nextList;
      setSavedFolders(nextList);

      updateSettings({
        driveRootFolderUrl: cleanUrl,
        savedDriveFolders: nextList,
      });
    },
    [updateSettings]
  );

  const handleRemoveSavedFolder = useCallback(
    (targetFolderId: string) => {
      const prev = savedFoldersRef.current;
      const nextList = prev.filter((f) => f.folderId !== targetFolderId);

      savedFoldersRef.current = nextList;
      setSavedFolders(nextList);

      const currentId = extractGoogleDriveFolderId(folderUrl);
      const updates: Partial<SystemSettings> = {
        savedDriveFolders: nextList,
      };

      if (currentId === targetFolderId) {
        const fallbackUrl = nextList[0]?.folderUrl || '';
        setFolderUrlState(fallbackUrl);
        updates.driveRootFolderUrl = fallbackUrl;
      }

      updateSettings(updates);
    },
    [folderUrl, updateSettings]
  );

  const handleSelectSavedFolder = useCallback(
    (preset: SavedDriveFolderPreset) => {
      const canonical = buildCanonicalDriveFolderUrl(preset.folderId);
      setFolderUrlState(canonical);
      upsertSavedFolderPreset({
        folderId: preset.folderId,
        folderUrl: canonical,
        folderName: preset.folderName,
        lastSyncTimestamp: preset.lastSyncTimestamp,
        totalClipsInFolder: preset.totalClipsInFolder,
      });
    },
    [upsertSavedFolderPreset]
  );

  const handleSaveCurrentFolderPreset = useCallback(
    (customName?: string) => {
      const extractedId = extractGoogleDriveFolderId(folderUrl);
      if (!extractedId) return;
      upsertSavedFolderPreset({
        folderId: extractedId,
        folderUrl: buildCanonicalDriveFolderUrl(extractedId),
        folderName:
          customName?.trim() ||
          folderSyncRecord?.folderName ||
          undefined,
        lastSyncTimestamp: folderSyncRecord?.lastSyncTimestamp,
        totalClipsInFolder: folderSyncRecord?.totalClipsInFolder,
      });
    },
    [folderUrl, folderSyncRecord, upsertSavedFolderPreset]
  );

  useEffect(() => {
    if (!isModalOpen) return;
    const extractedId = extractGoogleDriveFolderId(folderUrl);
    if (!extractedId) {
      setFolderSyncRecord(null);
      return;
    }

    let isMounted = true;
    setIsLoadingSyncRecord(true);
    firestoreService
      .getDriveSyncRecord(extractedId)
      .then((record) => {
        if (!isMounted) return;
        setFolderSyncRecord(record);
        if (record?.lastSyncTimestamp) {
          setSyncMode('DELTA');
        } else {
          setSyncMode('FULL');
        }
      })
      .catch((err) => {
        console.warn('Could not load folder sync record:', err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingSyncRecord(false);
      });

    return () => {
      isMounted = false;
    };
  }, [folderUrl, isModalOpen]);

  const activeFolderId = useMemo(
    () => extractGoogleDriveFolderId(folderUrl) || '',
    [folderUrl]
  );

  const handleResetFolderSyncHistory = useCallback(() => {
    const extractedId = extractGoogleDriveFolderId(folderUrl);
    if (!extractedId) return;

    setFolderSyncRecord(null);
    setSyncMode('FULL');

    const prev = savedFoldersRef.current;
    const nextList = prev.map((f) =>
      f.folderId === extractedId
        ? {
            ...f,
            lastSyncTimestamp: undefined,
            totalClipsInFolder: 0,
          }
        : f
    );

    savedFoldersRef.current = nextList;
    setSavedFolders(nextList);
    updateSettings({ savedDriveFolders: nextList });

    firestoreService.deleteDriveSyncRecord(extractedId).catch((err) => {
      console.warn('Could not delete drive sync record:', err);
    });
  }, [folderUrl, updateSettings]);

  const handleSetCustomSyncTimestamp = useCallback(
    (newTimestampIso: string) => {
      const extractedId = extractGoogleDriveFolderId(folderUrl);
      if (!extractedId || !newTimestampIso) return;

      const parsedDate = new Date(newTimestampIso);
      if (isNaN(parsedDate.getTime())) return;

      const isoStr = parsedDate.toISOString();
      const nowIso = new Date().toISOString();
      const existingPreset = savedFoldersRef.current.find(
        (f) => f.folderId === extractedId
      );
      const resolvedFolderName =
        folderSyncRecord?.folderName ||
        existingPreset?.folderName ||
        `โฟลเดอร์ Google Drive (${extractedId.slice(0, 8)}...)`;

      const updatedRecord: DriveSyncRecord = {
        folderId: extractedId,
        folderName: resolvedFolderName,
        lastSyncTimestamp: isoStr,
        lastSyncVideoCount: folderSyncRecord?.lastSyncVideoCount || 0,
        totalClipsInFolder: folderSyncRecord?.totalClipsInFolder || 0,
        updatedAt: nowIso,
        updatedBy: folderSyncRecord?.updatedBy || 'manual-adjustment',
      };

      setFolderSyncRecord(updatedRecord);
      setSyncMode('DELTA');

      upsertSavedFolderPreset({
        folderId: extractedId,
        folderUrl: buildCanonicalDriveFolderUrl(extractedId),
        folderName: resolvedFolderName,
        lastSyncTimestamp: isoStr,
        totalClipsInFolder: updatedRecord.totalClipsInFolder,
      });

      firestoreService.saveDriveSyncRecord(updatedRecord).catch((err) => {
        console.warn('Failed to save adjusted DriveSyncRecord:', err);
      });
    },
    [folderUrl, folderSyncRecord, upsertSavedFolderPreset]
  );

  const handleAdjustSyncLookbackDays = useCallback(
    (daysAgo: number) => {
      const safeDays = Math.max(0, Number(daysAgo) || 0);
      const targetTime = new Date(
        Date.now() - safeDays * 24 * 60 * 60 * 1000
      );
      targetTime.setHours(0, 0, 0, 0);
      handleSetCustomSyncTimestamp(targetTime.toISOString());
    },
    [handleSetCustomSyncTimestamp]
  );

  return {
    folderUrl,
    setFolderUrl,
    activeFolderId,
    savedFolders,
    syncMode,
    setSyncMode,
    folderSyncRecord,
    setFolderSyncRecord,
    isLoadingSyncRecord,
    upsertSavedFolderPreset,
    handleRemoveSavedFolder,
    handleSelectSavedFolder,
    handleSaveCurrentFolderPreset,
    handleResetFolderSyncHistory,
    handleAdjustSyncLookbackDays,
    handleSetCustomSyncTimestamp,
  };
}
