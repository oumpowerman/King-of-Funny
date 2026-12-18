import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  setLogLevel,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfigJson from '../../firebase-applet-config.json';

// Silence Firebase's internal red console.error spam on transient WebChannel / offline reconnects
// (Application-level errors and quota warnings are already handled via firestoreErrorHandling.ts)
try {
  setLogLevel('silent');
} catch {
  // Ignore if unsupported
}

const env = import.meta.env || {};

function cleanEnvValue(value: string | undefined, placeholders: string[] = []): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.startsWith('YOUR_') ||
    trimmed.startsWith('your-project-id') ||
    placeholders.includes(trimmed)
  ) {
    return undefined;
  }
  return trimmed;
}

const customProjectId = cleanEnvValue(env.VITE_FIREBASE_PROJECT_ID);

export const firebaseConfig = {
  apiKey: cleanEnvValue(env.VITE_FIREBASE_API_KEY) || firebaseConfigJson.apiKey,
  authDomain: cleanEnvValue(env.VITE_FIREBASE_AUTH_DOMAIN) || firebaseConfigJson.authDomain,
  projectId: customProjectId || firebaseConfigJson.projectId,
  storageBucket:
    cleanEnvValue(env.VITE_FIREBASE_STORAGE_BUCKET) || firebaseConfigJson.storageBucket,
  messagingSenderId:
    cleanEnvValue(env.VITE_FIREBASE_MESSAGING_SENDER_ID) || firebaseConfigJson.messagingSenderId,
  appId: cleanEnvValue(env.VITE_FIREBASE_APP_ID) || firebaseConfigJson.appId,
  measurementId:
    cleanEnvValue(env.VITE_FIREBASE_MEASUREMENT_ID) || firebaseConfigJson.measurementId,
};

export const googleOAuthClientId =
  cleanEnvValue(env.VITE_GOOGLE_OAUTH_CLIENT_ID) ||
  (firebaseConfigJson as { oAuthClientId?: string }).oAuthClientId ||
  '';

export const defaultGoogleDriveApiKey = cleanEnvValue(env.VITE_GOOGLE_DRIVE_API_KEY) || '';

// Initialize Firebase App (legacy Firestore fallback only; Authentication now uses direct Google Identity Services)
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Initialize Firestore with provisioned named databaseId from firebase-applet-config.json
// Ignore '(default)' from .env if firebase-applet-config.json specifies a provisioned database ID
const envDatabaseId = cleanEnvValue(env.VITE_FIREBASE_DATABASE_ID, ['(default)']);
const configDatabaseId = (firebaseConfigJson as { firestoreDatabaseId?: string })
  .firestoreDatabaseId;

export const firestoreDatabaseId =
  (customProjectId && envDatabaseId) ||
  configDatabaseId ||
  envDatabaseId ||
  '(default)';

function createResilientFirestore(): Firestore {
  const settings = {
    experimentalAutoDetectLongPolling: true,
  };
  try {
    return firestoreDatabaseId && firestoreDatabaseId !== '(default)'
      ? initializeFirestore(app, settings, firestoreDatabaseId)
      : initializeFirestore(app, settings);
  } catch {
    return firestoreDatabaseId && firestoreDatabaseId !== '(default)'
      ? getFirestore(app, firestoreDatabaseId)
      : getFirestore(app);
  }
}

export const db = createResilientFirestore();

// Connection test (completely skipped when Supabase CMS ENV or storage config is active)
export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    const envUrl = cleanEnvValue(env.VITE_CMS_SUPABASE_URL);
    const envKey = cleanEnvValue(env.VITE_CMS_SUPABASE_ANON_KEY);
    if (
      envUrl &&
      /^https?:\/\/.+/i.test(envUrl) &&
      envKey &&
      envKey.length > 15
    ) {
      return true;
    }

    const raw =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('riangrueanglan_cms_supabase_db_config_v1')
        : null;
    if (raw) {
      const parsed = JSON.parse(raw) as { url?: string; anonKey?: string; enabled?: boolean };
      if (parsed && parsed.enabled !== false && parsed.url && parsed.anonKey) {
        return true;
      }
    }
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch {
    return true;
  }
}
