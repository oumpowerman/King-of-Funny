import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CloudDriveAutoUploadConfig,
  DriveFolderResolutionStatus,
  buildCanonicalDriveFolderUrl,
  fetchDriveAutoUploadConfigFromCloud,
  isIncomingCloudConfigNewer,
  normalizeCloudDriveConfig,
  patchGlobalDriveFolderSettingsInCloud,
  purgeLegacyDriveConfigLocalStorage,
  readWarmCloudDriveConfigCache,
  resolveGoogleDriveFolderMetadata,
  saveDriveAutoUploadConfigToCloud,
  subscribeDriveAutoUploadConfigFromCloud,
} from '../../../services/driveAutoUploadConfigCloudService';
import { clearDriveFolderIdCache } from '../../../services/driveHierarchyFolderService';
import { extractGoogleDriveFolderId } from '../../../services/driveScannerService';
import { DriveAutoUploadConfig } from '../../../services/socialDriveAutoUploadService';
import { SavedDriveFolderPreset } from '../../../types/driveSync.types';
import { SystemSettings } from '../../../types/tag.types';

export type CloudDriveConfigSyncState =
  | 'idle'
  | 'loading'
  | 'saving'
  | 'synced'
  | 'error';

const PLACEHOLDER_SEED_FOLDER_ID = 'riang-rueang-lan-vault';

interface UseCloudDriveAutoUploadConfigParams {
  isOpen: boolean;
  settings: SystemSettings;
  updateSettings: (updates: Partial<SystemSettings>) => void;
  driveAccessToken: string | null;
  userEmail?: string | null;
}

export function useCloudDriveAutoUploadConfig({
  isOpen,
  settings,
  updateSettings,
  driveAccessToken,
  userEmail,
}: UseCloudDriveAutoUploadConfigParams) {
  const [cloudConfig, setCloudConfig] = useState<CloudDriveAutoUploadConfig>(() =>
    readWarmCloudDriveConfigCache()
  );
  const [cloudSyncState, setCloudSyncState] =
    useState<CloudDriveConfigSyncState>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [folderResolutionStatus, setFolderResolutionStatus] =
    useState<DriveFolderResolutionStatus>('idle');
  const [folderResolutionMessage, setFolderResolutionMessage] = useState<
    string | null
  >(null);
  const [deletingFolderId, setDeletingFolderId] = useState<string | null>(null);

  const cloudConfigRef = useRef<CloudDriveAutoUploadConfig>(cloudConfig);
  useEffect(() => {
    cloudConfigRef.current = cloudConfig;
  }, [cloudConfig]);

  const isDirtyLocalRef = useRef<boolean>(false);
  const debounceSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resolveAbortRef = useRef<AbortController | null>(null);
  const lastResolvedTokenRef = useRef<string | null>(null);

  const savedFolders = useMemo(
    () =>
      (settings.savedDriveFolders || []).filter(
        (f) => f && f.folderId && f.folderId !== PLACEHOLDER_SEED_FOLDER_ID
      ),
    [settings.savedDriveFolders]
  );

  const savedFoldersRef = useRef<SavedDriveFolderPreset[]>(savedFolders);
  useEffect(() => {
    savedFoldersRef.current = savedFolders;
  }, [savedFolders]);

  const settingsDriveRootUrlRef = useRef<string>(
    settings.driveRootFolderUrl || ''
  );
  useEffect(() => {
    settingsDriveRootUrlRef.current = settings.driveRootFolderUrl || '';
  }, [settings.driveRootFolderUrl]);

  // Clean up legacy localStorage overrides on mount
  useEffect(() => {
    purgeLegacyDriveConfigLocalStorage();
  }, []);

  const upsertSavedFolderToCloudList = useCallback(
    async (preset: {
      folderId: string;
      folderUrl: string;
      folderName: string;
    }) => {
      const cleanId = preset.folderId.trim();
      if (!cleanId || cleanId === PLACEHOLDER_SEED_FOLDER_ID) return;

      const canonicalUrl = buildCanonicalDriveFolderUrl(cleanId);
      const nowIso = new Date().toISOString();
      const prevList = (settings.savedDriveFolders || []).filter(
        (f) => f && f.folderId && f.folderId !== PLACEHOLDER_SEED_FOLDER_ID
      );
      const existing = prevList.find((f) => f.folderId === cleanId);

      const nextPreset: SavedDriveFolderPreset = {
        folderId: cleanId,
        folderUrl: canonicalUrl,
        folderName:
          preset.folderName.trim() ||
          existing?.folderName ||
          `โฟลเดอร์ Google Drive (${cleanId.slice(0, 8)})`,
        lastUsedAt: nowIso,
        lastSyncTimestamp: existing?.lastSyncTimestamp,
        totalClipsInFolder: existing?.totalClipsInFolder,
      };

      const nextList = [
        nextPreset,
        ...prevList.filter((f) => f.folderId !== cleanId),
      ].slice(0, 20);

      updateSettings({
        driveRootFolderUrl: canonicalUrl,
        savedDriveFolders: nextList,
      });

      await patchGlobalDriveFolderSettingsInCloud({
        driveRootFolderUrl: canonicalUrl,
        savedDriveFolders: nextList,
      });
    },
    [settings.savedDriveFolders, updateSettings]
  );

  const commitConfigToSupabase = useCallback(
    async (
      nextDraft: DriveAutoUploadConfig,
      options?: { alsoUpsertPreset?: boolean }
    ) => {
      setCloudSyncState('saving');
      setCloudSyncError(null);
      try {
        const saved = await saveDriveAutoUploadConfigToCloud(nextDraft, {
          updatedBy: userEmail || undefined,
          knownVersion: cloudConfigRef.current.version,
        });
        isDirtyLocalRef.current = false;
        cloudConfigRef.current = saved;
        setCloudConfig(saved);

        if (
          options?.alsoUpsertPreset &&
          saved.rootParentFolderId &&
          saved.rootParentFolderName
        ) {
          await upsertSavedFolderToCloudList({
            folderId: saved.rootParentFolderId,
            folderUrl: saved.rootParentFolderUrlOrId,
            folderName: saved.rootParentFolderName,
          });
        } else if (saved.rootParentFolderUrlOrId) {
          await patchGlobalDriveFolderSettingsInCloud({
            driveRootFolderUrl: saved.rootParentFolderUrlOrId,
          });
        }

        setCloudSyncState('synced');
      } catch (err) {
        setCloudSyncState('error');
        setCloudSyncError(
          err instanceof Error
            ? err.message
            : 'บันทึกโฟลเดอร์ขึ้น Supabase ไม่สำเร็จ'
        );
      }
    },
    [upsertSavedFolderToCloudList, userEmail]
  );

  const resolveAndSyncFolderUrl = useCallback(
    async (
      rawUrlOrId: string,
      baseDraft: DriveAutoUploadConfig,
      options?: { bypassDebounce?: boolean }
    ) => {
      if (resolveAbortRef.current) {
        resolveAbortRef.current.abort();
      }
      const controller = new AbortController();
      resolveAbortRef.current = controller;

      const extractedId = extractGoogleDriveFolderId(rawUrlOrId);
      if (!extractedId) {
        if (rawUrlOrId.trim().length > 0) {
          setFolderResolutionStatus('invalid');
          setFolderResolutionMessage(
            'ลิงก์หรือรหัสโฟลเดอร์ Google Drive ไม่ถูกต้อง'
          );
        } else {
          setFolderResolutionStatus('idle');
          setFolderResolutionMessage(null);
        }
        return;
      }

      setFolderResolutionStatus('resolving');
      setFolderResolutionMessage(null);

      try {
        const result = await resolveGoogleDriveFolderMetadata({
          folderUrlOrId: rawUrlOrId,
          accessToken: driveAccessToken,
          apiKey: settings.driveApiKey,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        if (result.status === 'verified') {
          const updatedConfig: DriveAutoUploadConfig = {
            ...baseDraft,
            rootParentFolderUrlOrId: result.canonicalUrl,
            rootParentFolderName: result.folderName,
          };

          setCloudConfig((prev) =>
            normalizeCloudDriveConfig({
              ...prev,
              ...updatedConfig,
              rootParentFolderId: result.folderId,
            })
          );
          setFolderResolutionStatus('verified');
          setFolderResolutionMessage(null);

          await commitConfigToSupabase(updatedConfig, {
            alsoUpsertPreset: true,
          });
          return;
        }

        if (result.status === 'needs_auth') {
          const matchedPreset = savedFolders.find(
            (f) => f.folderId === result.folderId
          );
          const fallbackName =
            matchedPreset?.folderName ||
            `โฟลเดอร์ Drive (${result.folderId.slice(0, 8)})`;

          const updatedConfig: DriveAutoUploadConfig = {
            ...baseDraft,
            rootParentFolderUrlOrId: result.canonicalUrl,
            rootParentFolderName: fallbackName,
          };

          setCloudConfig((prev) =>
            normalizeCloudDriveConfig({
              ...prev,
              ...updatedConfig,
              rootParentFolderId: result.folderId,
            })
          );
          setFolderResolutionStatus('needs_auth');
          setFolderResolutionMessage(
            result.errorMessage ||
              'บันทึกลิงก์ขึ้น Supabase แล้ว (กด "เชื่อม Drive" เพื่อดึงชื่อโฟลเดอร์จริง)'
          );

          await commitConfigToSupabase(updatedConfig, {
            alsoUpsertPreset: Boolean(options?.bypassDebounce || matchedPreset),
          });
          return;
        }

        setFolderResolutionStatus(result.status);
        setFolderResolutionMessage(
          result.errorMessage || 'ไม่สามารถตรวจสอบโฟลเดอร์ Google Drive ได้'
        );
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setFolderResolutionStatus('error');
        setFolderResolutionMessage(
          'ตรวจสอบโฟลเดอร์ Google Drive ไม่สำเร็จ กรุณาลองใหม่'
        );
      }
    },
    [
      commitConfigToSupabase,
      driveAccessToken,
      savedFolders,
      settings.driveApiKey,
    ]
  );

  // Subscribe to Supabase shared Drive config while modal is open
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setCloudSyncState('loading');

    const applyCloudSnapshot = (incoming: CloudDriveAutoUploadConfig | null) => {
      if (!isMounted) return;
      if (!incoming) {
        // Bootstrap cleanly from existing Cloud SystemSettings if drive_auto_upload_config has not been created yet
        const firstPreset = savedFoldersRef.current[0];
        const settingsRootId = extractGoogleDriveFolderId(
          settingsDriveRootUrlRef.current
        );
        const validSettingsRoot =
          settingsRootId && settingsRootId !== PLACEHOLDER_SEED_FOLDER_ID
            ? settingsRootId
            : '';

        const initialUrl =
          firstPreset?.folderUrl ||
          (validSettingsRoot ? buildCanonicalDriveFolderUrl(validSettingsRoot) : '');
        const initialName =
          firstPreset?.folderName ||
          (validSettingsRoot ? 'โฟลเดอร์หลัก CMS' : '');

        if (!isDirtyLocalRef.current) {
          const bootstrapped = normalizeCloudDriveConfig({
            rootParentFolderUrlOrId: initialUrl,
            rootParentFolderName: initialName,
            dateFolderMode: 'UPLOAD_DATE',
            folderNamePrefix: '',
            cobaltApiUrl: '',
          });
          cloudConfigRef.current = bootstrapped;
          setCloudConfig(bootstrapped);
        }
        setCloudSyncState('synced');
        return;
      }

      if (
        !isDirtyLocalRef.current &&
        isIncomingCloudConfigNewer(incoming, cloudConfigRef.current)
      ) {
        const prevRootId = cloudConfigRef.current.rootParentFolderId;
        if (prevRootId && prevRootId !== incoming.rootParentFolderId) {
          clearDriveFolderIdCache();
        }
        cloudConfigRef.current = incoming;
        setCloudConfig(incoming);
        if (incoming.rootParentFolderId && incoming.rootParentFolderName) {
          setFolderResolutionStatus('verified');
          setFolderResolutionMessage(null);
        }
      }
      setCloudSyncState('synced');
    };

    void fetchDriveAutoUploadConfigFromCloud()
      .then(applyCloudSnapshot)
      .catch((err) => {
        if (!isMounted) return;
        setCloudSyncState('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'โหลดค่าโฟลเดอร์จาก Cloud ไม่สำเร็จ'
        );
      });

    const unsub = subscribeDriveAutoUploadConfigFromCloud(
      applyCloudSnapshot,
      (err) => {
        if (!isMounted) return;
        setCloudSyncState('error');
        setCloudSyncError(err.message);
      }
    );

    return () => {
      isMounted = false;
      unsub();
    };
  }, [isOpen]);

  // Re-resolve folder real name automatically once Drive token becomes available
  useEffect(() => {
    if (!isOpen || !driveAccessToken) return;
    if (lastResolvedTokenRef.current === driveAccessToken) return;
    lastResolvedTokenRef.current = driveAccessToken;

    const current = cloudConfigRef.current;
    if (
      current.rootParentFolderId &&
      (folderResolutionStatus === 'needs_auth' ||
        !current.rootParentFolderName ||
        current.rootParentFolderName.startsWith('โฟลเดอร์ Drive ('))
    ) {
      void resolveAndSyncFolderUrl(current.rootParentFolderUrlOrId, current);
    }
  }, [
    driveAccessToken,
    folderResolutionStatus,
    isOpen,
    resolveAndSyncFolderUrl,
  ]);

  useEffect(() => {
    return () => {
      if (debounceSaveTimerRef.current) {
        clearTimeout(debounceSaveTimerRef.current);
      }
      if (resolveAbortRef.current) {
        resolveAbortRef.current.abort();
      }
    };
  }, []);

  const handleUpdateConfig = useCallback(
    (next: DriveAutoUploadConfig) => {
      const prev = cloudConfigRef.current;
      const nextUrlTrimmed = (next.rootParentFolderUrlOrId || '').trim();
      const prevId = extractGoogleDriveFolderId(prev.rootParentFolderUrlOrId);
      const nextId = extractGoogleDriveFolderId(nextUrlTrimmed);
      const isUrlChanged = nextUrlTrimmed !== prev.rootParentFolderUrlOrId;

      if (prevId !== nextId) {
        clearDriveFolderIdCache();
      }

      // Immediately clear stale folder name when the folder ID changes so the summary bar never shows an old folder name
      const cleanedName =
        prevId !== nextId
          ? savedFolders.find((f) => f.folderId === nextId)?.folderName || ''
          : next.rootParentFolderName;

      const optimisticNext = normalizeCloudDriveConfig({
        ...prev,
        ...next,
        rootParentFolderUrlOrId: isUrlChanged ? nextUrlTrimmed : next.rootParentFolderUrlOrId,
        rootParentFolderName: cleanedName,
      });
      // Keep raw input while typing so user cursor/editing isn't disrupted mid-paste
      if (isUrlChanged && !nextId) {
        optimisticNext.rootParentFolderUrlOrId = next.rootParentFolderUrlOrId;
      }

      isDirtyLocalRef.current = true;
      cloudConfigRef.current = optimisticNext;
      setCloudConfig(optimisticNext);

      if (debounceSaveTimerRef.current) {
        clearTimeout(debounceSaveTimerRef.current);
      }

      if (isUrlChanged) {
        if (!nextId) {
          setFolderResolutionStatus(nextUrlTrimmed ? 'invalid' : 'idle');
          setFolderResolutionMessage(
            nextUrlTrimmed
              ? 'วางลิงก์โฟลเดอร์ Google Drive ให้ครบ (เช่น .../folders/...)'
              : null
          );
          if (!nextUrlTrimmed) {
            debounceSaveTimerRef.current = setTimeout(() => {
              void commitConfigToSupabase({
                ...optimisticNext,
                rootParentFolderUrlOrId: '',
                rootParentFolderName: '',
              });
            }, 450);
          }
          return;
        }

        setFolderResolutionStatus('resolving');
        setFolderResolutionMessage(null);
        debounceSaveTimerRef.current = setTimeout(() => {
          void resolveAndSyncFolderUrl(nextUrlTrimmed, optimisticNext);
        }, 450);
        return;
      }

      // Non-URL config field changed (dateFolderMode, folderNamePrefix, cobaltApiUrl)
      debounceSaveTimerRef.current = setTimeout(() => {
        void commitConfigToSupabase(optimisticNext);
      }, 450);
    },
    [commitConfigToSupabase, resolveAndSyncFolderUrl, savedFolders]
  );

  const handleSelectSavedFolderPreset = useCallback(
    async (preset: SavedDriveFolderPreset) => {
      if (debounceSaveTimerRef.current) {
        clearTimeout(debounceSaveTimerRef.current);
      }
      clearDriveFolderIdCache();

      const canonicalUrl = buildCanonicalDriveFolderUrl(preset.folderId);
      const nextConfig: DriveAutoUploadConfig = {
        ...cloudConfigRef.current,
        rootParentFolderUrlOrId: canonicalUrl,
        rootParentFolderName: preset.folderName,
      };

      const optimistic = normalizeCloudDriveConfig({
        ...cloudConfigRef.current,
        ...nextConfig,
        rootParentFolderId: preset.folderId,
      });
      isDirtyLocalRef.current = true;
      cloudConfigRef.current = optimistic;
      setCloudConfig(optimistic);
      setFolderResolutionStatus('verified');
      setFolderResolutionMessage(null);

      await commitConfigToSupabase(nextConfig, { alsoUpsertPreset: true });
    },
    [commitConfigToSupabase]
  );

  const handleDeleteSavedFolderPreset = useCallback(
    async (targetFolderId: string) => {
      if (deletingFolderId) return;
      setDeletingFolderId(targetFolderId);
      setCloudSyncError(null);

      try {
        const nextList = savedFolders.filter(
          (f) => f.folderId !== targetFolderId
        );
        const currentId = cloudConfigRef.current.rootParentFolderId;
        const isDeletingActive = currentId === targetFolderId;

        const updates: Partial<SystemSettings> = {
          savedDriveFolders: nextList,
        };

        let nextActiveUrl = cloudConfigRef.current.rootParentFolderUrlOrId;
        let nextActiveName = cloudConfigRef.current.rootParentFolderName;

        if (isDeletingActive) {
          clearDriveFolderIdCache();
          const fallbackPreset = nextList[0];
          nextActiveUrl = fallbackPreset
            ? buildCanonicalDriveFolderUrl(fallbackPreset.folderId)
            : '';
          nextActiveName = fallbackPreset?.folderName || '';
          updates.driveRootFolderUrl = nextActiveUrl;
        }

        updateSettings(updates);
        await patchGlobalDriveFolderSettingsInCloud({
          savedDriveFolders: nextList,
          driveRootFolderUrl: updates.driveRootFolderUrl,
        });

        if (isDeletingActive) {
          const nextDraft: DriveAutoUploadConfig = {
            ...cloudConfigRef.current,
            rootParentFolderUrlOrId: nextActiveUrl,
            rootParentFolderName: nextActiveName,
          };
          await commitConfigToSupabase(nextDraft);
          setFolderResolutionStatus(nextActiveUrl ? 'verified' : 'idle');
          setFolderResolutionMessage(null);
        }
      } catch (err) {
        setCloudSyncState('error');
        setCloudSyncError(
          err instanceof Error ? err.message : 'ลบโฟลเดอร์เก่าไม่สำเร็จ'
        );
      } finally {
        setDeletingFolderId(null);
      }
    },
    [commitConfigToSupabase, deletingFolderId, savedFolders, updateSettings]
  );

  const handleRetryCloudSync = useCallback(() => {
    const current = cloudConfigRef.current;
    if (current.rootParentFolderUrlOrId.trim()) {
      void resolveAndSyncFolderUrl(current.rootParentFolderUrlOrId, current);
    } else {
      void commitConfigToSupabase(current);
    }
  }, [commitConfigToSupabase, resolveAndSyncFolderUrl]);

  return {
    autoUploadConfig: cloudConfig,
    savedFolders,
    cloudSyncState,
    cloudSyncError,
    folderResolutionStatus,
    folderResolutionMessage,
    deletingFolderId,
    handleUpdateConfig,
    handleSelectSavedFolderPreset,
    handleDeleteSavedFolderPreset,
    handleRetryCloudSync,
  };
}
