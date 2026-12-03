import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
} from 'firebase/firestore';
import { db } from './config';
import { DriveSyncRecord } from '../types/driveSync.types';
import { sanitizeForFirestore } from './firestoreBatchUtils';
import { createSafeSnapshotErrorHandler } from './firestoreErrorHandling';
import { isCmsSupabaseConfigured } from './cmsSupabaseConfig';
import {
  CMS_TABLES,
  deleteCmsSingleRow,
  fetchCmsSingleRow,
  fetchCmsTableDelta,
  subscribeCmsSingleRow,
  upsertCmsSingleRow,
} from './cmsSupabaseBackend';

export interface GoogleDriveAuthPayload {
  token: string;
  expiresAt: number;
  connectedEmail?: string;
  updatedAt?: string;
}

export async function getDriveSyncRecord(
  folderId: string
): Promise<DriveSyncRecord | null> {
  if (isCmsSupabaseConfigured()) {
    try {
      return await fetchCmsSingleRow<DriveSyncRecord>(
        CMS_TABLES.drive_sync_records,
        folderId
      );
    } catch (err) {
      console.warn('Supabase getDriveSyncRecord warning:', folderId, err);
      return null;
    }
  }
  try {
    const snap = await getDoc(doc(db, 'drive_sync_records', folderId));
    if (!snap.exists()) return null;
    return snap.data() as DriveSyncRecord;
  } catch (err) {
    console.warn('Failed to fetch DriveSyncRecord for folder:', folderId, err);
    return null;
  }
}

export async function saveDriveSyncRecord(record: DriveSyncRecord): Promise<void> {
  const cleanData = sanitizeForFirestore({
    ...record,
    updatedAt: new Date().toISOString(),
  }) as Record<string, unknown>;

  if (isCmsSupabaseConfigured()) {
    try {
      await upsertCmsSingleRow(
        CMS_TABLES.drive_sync_records,
        record.folderId,
        cleanData,
        true
      );
    } catch (err) {
      console.warn('Supabase saveDriveSyncRecord warning:', record.folderId, err);
    }
    return;
  }

  try {
    await setDoc(doc(db, 'drive_sync_records', record.folderId), cleanData, {
      merge: true,
    });
  } catch (err) {
    console.warn('Failed to save DriveSyncRecord:', record.folderId, err);
  }
}

export async function deleteDriveSyncRecord(folderId: string): Promise<void> {
  if (isCmsSupabaseConfigured()) {
    try {
      await deleteCmsSingleRow(CMS_TABLES.drive_sync_records, folderId);
    } catch (err) {
      console.warn('Supabase deleteDriveSyncRecord warning:', folderId, err);
    }
    return;
  }
  try {
    await deleteDoc(doc(db, 'drive_sync_records', folderId));
  } catch (err) {
    console.warn('Failed to delete DriveSyncRecord:', folderId, err);
  }
}

export function subscribeDriveSyncRecord(
  folderId: string,
  callback: (record: DriveSyncRecord | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (isCmsSupabaseConfigured()) {
    return subscribeCmsSingleRow<DriveSyncRecord>(
      CMS_TABLES.drive_sync_records,
      folderId,
      callback,
      onError
    );
  }
  return onSnapshot(
    doc(db, 'drive_sync_records', folderId),
    (snap) => {
      if (!snap.exists()) {
        callback(null);
      } else {
        callback(snap.data() as DriveSyncRecord);
      }
    },
    createSafeSnapshotErrorHandler(`drive_sync_records/${folderId}`, onError)
  );
}

export async function getAllDriveSyncRecords(): Promise<DriveSyncRecord[]> {
  if (isCmsSupabaseConfigured()) {
    try {
      const list = await fetchCmsTableDelta<DriveSyncRecord>(
        CMS_TABLES.drive_sync_records
      );
      return list.filter((item) => Boolean(item && item.folderId));
    } catch (err) {
      console.warn('Supabase getAllDriveSyncRecords warning:', err);
      return [];
    }
  }
  try {
    const snap = await getDocs(collection(db, 'drive_sync_records'));
    const list: DriveSyncRecord[] = [];
    snap.forEach((d) => {
      const data = d.data() as DriveSyncRecord;
      if (data && data.folderId) {
        list.push(data);
      }
    });
    return list;
  } catch (err) {
    console.warn('Failed to fetch all DriveSyncRecords:', err);
    return [];
  }
}

export function subscribeGoogleDriveAuth(
  onUpdate: (authData: GoogleDriveAuthPayload | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (isCmsSupabaseConfigured()) {
    return subscribeCmsSingleRow<{
      token?: string;
      expiresAt?: number;
      connectedEmail?: string;
      updatedAt?: string;
    }>(
      CMS_TABLES.system_settings,
      'google_drive_auth',
      (data) => {
        if (data && data.token && typeof data.expiresAt === 'number') {
          onUpdate({
            token: data.token,
            expiresAt: data.expiresAt,
            connectedEmail: data.connectedEmail,
            updatedAt: data.updatedAt,
          });
        } else {
          onUpdate(null);
        }
      },
      onError,
      30_000
    );
  }

  const docRef = doc(db, 'system_settings', 'google_drive_auth');
  return onSnapshot(
    docRef,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
      } else {
        const data = snap.data() as {
          token?: string;
          expiresAt?: number;
          connectedEmail?: string;
          updatedAt?: string;
        };
        if (data && data.token && typeof data.expiresAt === 'number') {
          onUpdate({
            token: data.token,
            expiresAt: data.expiresAt,
            connectedEmail: data.connectedEmail,
            updatedAt: data.updatedAt,
          });
        } else {
          onUpdate(null);
        }
      }
    },
    createSafeSnapshotErrorHandler('system_settings/google_drive_auth', onError)
  );
}

export async function saveGoogleDriveAuthToCloud(authData: {
  token: string | null;
  expiresAt: number;
  connectedEmail?: string;
}): Promise<void> {
  const payload = sanitizeForFirestore({
    token: authData.token || '',
    expiresAt: authData.expiresAt || 0,
    connectedEmail: authData.connectedEmail || '',
    updatedAt: new Date().toISOString(),
  }) as Record<string, unknown>;

  if (isCmsSupabaseConfigured()) {
    try {
      await upsertCmsSingleRow(
        CMS_TABLES.system_settings,
        'google_drive_auth',
        payload,
        false
      );
    } catch (err) {
      console.warn('Supabase saveGoogleDriveAuthToCloud warning:', err);
    }
    return;
  }

  try {
    const docRef = doc(db, 'system_settings', 'google_drive_auth');
    await setDoc(docRef, payload);
  } catch (err) {
    console.warn('Failed to save Google Drive auth token to Cloud:', err);
  }
}
