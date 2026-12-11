import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  CMS_TABLES,
  fetchCmsSingleRow,
  upsertCmsSingleRow,
} from '../../../firebase/cmsSupabaseBackend';
import { isCmsSupabaseConfigured } from '../../../firebase/cmsSupabaseConfig';
import { db } from '../../../firebase/config';

export interface LineOaCloudConfig {
  productionOrigin: string;
  updatedAt?: string;
}

const LINE_OA_CONFIG_DOC_ID = 'line_oa_config';

export function isPreviewOrDevHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.run.app') ||
    host.includes('-git-')
  ) {
    return true;
  }
  return false;
}

export function normalizePublicOriginInput(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    if (isPreviewOrDevHostname(parsed.hostname)) {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export async function loadSavedLineProductionOrigin(): Promise<string | null> {
  if (isCmsSupabaseConfigured()) {
    try {
      const row = await fetchCmsSingleRow<LineOaCloudConfig>(
        CMS_TABLES.system_settings,
        LINE_OA_CONFIG_DOC_ID
      );
      if (row?.productionOrigin) {
        return normalizePublicOriginInput(row.productionOrigin);
      }
    } catch {
      // fallback to Firestore
    }
  }

  try {
    const snap = await getDoc(doc(db, 'system_settings', LINE_OA_CONFIG_DOC_ID));
    if (snap.exists()) {
      const data = snap.data() as Partial<LineOaCloudConfig>;
      if (data?.productionOrigin) {
        return normalizePublicOriginInput(data.productionOrigin);
      }
    }
  } catch {
    // ignore read error
  }

  return null;
}

export async function saveLineProductionOriginToCloud(
  rawOrigin: string
): Promise<string> {
  const normalized = normalizePublicOriginInput(rawOrigin);
  if (!normalized) {
    throw new Error(
      'กรุณากรอกโดเมน Production จริง (เช่น https://your-app.vercel.app) ไม่ใช่ localhost หรือหน้า Preview'
    );
  }

  const payload: LineOaCloudConfig = {
    productionOrigin: normalized,
    updatedAt: new Date().toISOString(),
  };

  if (isCmsSupabaseConfigured()) {
    await upsertCmsSingleRow(
      CMS_TABLES.system_settings,
      LINE_OA_CONFIG_DOC_ID,
      payload as unknown as Record<string, unknown>,
      true
    );
  }

  // Also mirror to Firestore bootstrap settings for fallback consistency
  try {
    await setDoc(
      doc(db, 'system_settings', LINE_OA_CONFIG_DOC_ID),
      payload,
      { merge: true }
    );
  } catch {
    // non-fatal if Firestore quota exhausted while Supabase succeeded
  }

  return normalized;
}
