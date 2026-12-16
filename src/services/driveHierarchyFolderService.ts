import { IngestionFlow } from '../types/footage.types';
import {
  ALL_WORKFLOW_SUBFOLDER_NAMES,
  extractValidIsoDate,
  getDayFolderName,
  getMonthFolderName,
  getWorkflowSubfolderName,
} from '../utils/thaiDateHierarchy';
import { extractGoogleDriveFolderId } from './driveScannerService';
import type { DriveAutoUploadConfig } from './socialDriveAutoUploadService';

export interface ResolvedDrive4TierTarget {
  isoDate: string; // '2026-01-15'
  yearFolderName: string; // '2026'
  monthFolderName: string; // '01 มกราคม'
  dayFolderName: string; // 'วันที่ 15'
  workflowSubfolderName: string; // 'ฟุตเทจสั้น 1:1' | 'ต้นฉบับ 1:N'
  datePathLabel: string; // '2026 / 01 มกราคม / วันที่ 15'
  fullPathLabel: string; // '2026 / 01 มกราคม / วันที่ 15 / ฟุตเทจสั้น 1:1'
}

// In-memory cache mapping `${parentFolderId}::${childFolderName}` -> childFolderId
const driveFolderIdCache = new Map<string, string>();
// In-flight promise lock so parallel/rapid requests for the same folder never create duplicates
const inFlightDriveFolderLocks = new Map<string, Promise<string>>();

export function clearDriveFolderIdCache(): void {
  driveFolderIdCache.clear();
}

function getTodayBangkokIsoDate(): string {
  const now = new Date();
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Resolves the 4-tier folder structure:
 * Year (`2026`) -> Month (`01 มกราคม`) -> Day (`วันที่ 15`) -> Workflow Subfolder (`ฟุตเทจสั้น 1:1` | `ต้นฉบับ 1:N`)
 */
export function resolveDrive4TierTarget(params: {
  footageCreatedAt?: string;
  ingestionFlow?: IngestionFlow;
  config: DriveAutoUploadConfig;
}): ResolvedDrive4TierTarget {
  const { footageCreatedAt, ingestionFlow, config } = params;
  const prefix = (config.folderNamePrefix || '').trim();

  const isoDate =
    config.dateFolderMode === 'CREATED_DATE' && footageCreatedAt
      ? extractValidIsoDate({ createdAt: footageCreatedAt })
      : getTodayBangkokIsoDate();

  const [yearPart, monthPart, dayPart] = isoDate.split('-');
  const yearFolderName = yearPart || String(new Date().getFullYear());
  const monthNum = Math.min(12, Math.max(1, parseInt(monthPart || '01', 10) || 1));
  const monthFolderName = getMonthFolderName(monthNum);
  const dayNum = Math.min(31, Math.max(1, parseInt(dayPart || '1', 10) || 1));
  const baseDayName = getDayFolderName(dayNum);
  const dayFolderName = prefix ? `${prefix}${baseDayName}` : baseDayName;
  const workflowSubfolderName = getWorkflowSubfolderName(ingestionFlow);

  const datePathLabel = `${yearFolderName} / ${monthFolderName} / ${dayFolderName}`;
  const fullPathLabel = `${datePathLabel} / ${workflowSubfolderName}`;

  return {
    isoDate,
    yearFolderName,
    monthFolderName,
    dayFolderName,
    workflowSubfolderName,
    datePathLabel,
    fullPathLabel,
  };
}

/**
 * Ensures a single direct child folder exists under `parentFolderId` on Google Drive,
 * using an in-memory cache and in-flight lock to avoid duplicate creation.
 */
export async function ensureSingleDriveChildFolder(
  accessToken: string,
  parentFolderId: string,
  folderName: string
): Promise<string> {
  const cacheKey = `${parentFolderId}::${folderName}`;
  const cachedId = driveFolderIdCache.get(cacheKey);
  if (cachedId) {
    return cachedId;
  }

  const existingLock = inFlightDriveFolderLocks.get(cacheKey);
  if (existingLock) {
    return existingLock;
  }

  const promise = (async () => {
    const escapedName = folderName
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'");
    const q = `mimeType = 'application/vnd.google-apps.folder' and '${parentFolderId}' in parents and name = '${escapedName}' and trashed = false`;
    const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&fields=files(id,name)&pageSize=5&supportsAllDrives=true&includeItemsFromAllDrives=true`;

    const searchRes = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (searchRes.status === 401 || searchRes.status === 403) {
      throw new Error(
        'สิทธิ์ Google Drive หมดอายุหรือยังไม่ได้อนุญาตสิทธิ์สร้างไฟล์ — กรุณากดปุ่ม "เชื่อม Drive" ด้านบนอีกครั้งครับ'
      );
    }

    if (searchRes.ok) {
      const searchData = (await searchRes.json()) as {
        files?: Array<{ id: string; name: string }>;
      };
      if (Array.isArray(searchData.files) && searchData.files.length > 0 && searchData.files[0]) {
        const foundId = searchData.files[0].id;
        driveFolderIdCache.set(cacheKey, foundId);
        return foundId;
      }
    }

    const createRes = await fetch(
      'https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id,name',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          parents: [parentFolderId],
        }),
      }
    );

    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      if (createRes.status === 401 || createRes.status === 403) {
        throw new Error(
          'บัญชี Google Drive นี้ยังไม่มีสิทธิ์สร้างโฟลเดอร์ย่อยในโฟลเดอร์หลักที่เลือก — กรุณากดปุ่มเชื่อมต่อ Google Drive ใหม่เพื่อยืนยันสิทธิ์อัปโหลดครับ'
        );
      }
      throw new Error(
        `สร้างโฟลเดอร์ "${folderName}" บน Google Drive ไม่สำเร็จ (${createRes.status}: ${errText.slice(
          0,
          120
        )})`
      );
    }

    const created = (await createRes.json()) as { id: string; name: string };
    driveFolderIdCache.set(cacheKey, created.id);
    return created.id;
  })();

  inFlightDriveFolderLocks.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlightDriveFolderLocks.delete(cacheKey);
  }
}

/**
 * Traverses and creates the 4-tier hierarchy on Google Drive:
 * Root -> Year (`2026`) -> Month (`01 มกราคม`) -> Day (`วันที่ 15`) -> creates BOTH workflow subfolders
 * (`ฟุตเทจสั้น 1:1` and `ต้นฉบับ 1:N`) inside the day folder and returns the target workflow subfolder ID.
 */
export async function ensureDrive4TierHierarchyFolder(params: {
  accessToken: string;
  rootParentFolderUrlOrId: string;
  target: ResolvedDrive4TierTarget;
}): Promise<{
  targetFolderId: string;
  dayFolderId: string;
  fullPathLabel: string;
}> {
  const { accessToken, rootParentFolderUrlOrId, target } = params;
  const rootParentId = extractGoogleDriveFolderId(rootParentFolderUrlOrId);
  if (!rootParentId) {
    throw new Error(
      'กรุณาเลือกหรือวางลิงก์โฟลเดอร์ Google Drive หลักปลายทางก่อนครับ'
    );
  }

  // Tier 1: Year folder (e.g., "2026")
  const yearFolderId = await ensureSingleDriveChildFolder(
    accessToken,
    rootParentId,
    target.yearFolderName
  );

  // Tier 2: Month folder (e.g., "01 มกราคม")
  const monthFolderId = await ensureSingleDriveChildFolder(
    accessToken,
    yearFolderId,
    target.monthFolderName
  );

  // Tier 3: Day folder (e.g., "วันที่ 15")
  const dayFolderId = await ensureSingleDriveChildFolder(
    accessToken,
    monthFolderId,
    target.dayFolderName
  );

  // Tier 4: Ensure BOTH workflow subfolders exist inside the day folder
  const subfolderMap = new Map<string, string>();
  await Promise.all(
    ALL_WORKFLOW_SUBFOLDER_NAMES.map(async (subfolderName) => {
      const subId = await ensureSingleDriveChildFolder(
        accessToken,
        dayFolderId,
        subfolderName
      );
      subfolderMap.set(subfolderName, subId);
    })
  );

  const targetFolderId =
    subfolderMap.get(target.workflowSubfolderName) ||
    (await ensureSingleDriveChildFolder(
      accessToken,
      dayFolderId,
      target.workflowSubfolderName
    ));

  return {
    targetFolderId,
    dayFolderId,
    fullPathLabel: target.fullPathLabel,
  };
}
