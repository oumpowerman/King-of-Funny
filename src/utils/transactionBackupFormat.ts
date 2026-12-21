import {
  FootageFinderSummaryRow,
  FootageTransactionAction,
  FootageTransactionRecord,
} from '../types/transaction.types';

export const BACKUP_SCHEMA_VERSION = 1;
export const BACKUP_APP_NAME = 'เรียงเรื่องลั่น CMS';
export const MAX_BACKUP_IMPORT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_BACKUP_IMPORT_ROWS = 100_000;

export interface TransactionBackupFileV1 {
  schemaVersion: number;
  app: string;
  exportedAt: string;
  cutoffBefore: string | null;
  totalRows: number;
  summarySnapshot: FootageFinderSummaryRow[];
  rows: FootageTransactionRecord[];
}

export interface ParsedTransactionBackup {
  fileName: string;
  fileFormat: 'JSON' | 'CSV';
  fileSizeBytes: number;
  exportedAt: string | null;
  cutoffBefore: string | null;
  rows: FootageTransactionRecord[];
  summarySnapshot: FootageFinderSummaryRow[];
  earliestAt: string | null;
  latestAt: string | null;
}

const CSV_HEADERS = [
  'created_at',
  'action_type',
  'footage_id',
  'footage_title',
  'actor_display_name',
  'actor_email',
  'source_flow',
  'summary',
  'changes_json',
  'id',
] as const;

function normalizeActionType(raw: unknown): FootageTransactionAction {
  const value = String(raw || '').trim().toUpperCase();
  if (
    value === 'CREATE' ||
    value === 'UPDATE' ||
    value === 'TAG_MOVE' ||
    value === 'DELETE'
  ) {
    return value;
  }
  return 'UPDATE';
}

/**
 * Computes per-actor lifetime totals from any array of transaction records.
 */
export function computeActorSummarySnapshot(
  rows: FootageTransactionRecord[]
): FootageFinderSummaryRow[] {
  const byActor = new Map<
    string,
    {
      actorDisplayName: string;
      actorAvatarUrl: string | null;
      emails: Set<string>;
      createdCount: number;
      updatedCount: number;
      tagMoveCount: number;
      deletedCount: number;
      lastActivityAt: string | null;
    }
  >();

  for (const row of rows) {
    const key = row.actorDisplayName.trim() || 'ไม่ระบุผู้ทำรายการ';
    let entry = byActor.get(key);
    if (!entry) {
      entry = {
        actorDisplayName: key,
        actorAvatarUrl: row.actorAvatarUrl || null,
        emails: new Set<string>(),
        createdCount: 0,
        updatedCount: 0,
        tagMoveCount: 0,
        deletedCount: 0,
        lastActivityAt: row.createdAt || null,
      };
      byActor.set(key, entry);
    }

    if (row.actorEmail && row.actorEmail.trim()) {
      entry.emails.add(row.actorEmail.trim());
    }
    if (!entry.actorAvatarUrl && row.actorAvatarUrl) {
      entry.actorAvatarUrl = row.actorAvatarUrl;
    }
    if (
      row.createdAt &&
      (!entry.lastActivityAt || row.createdAt > entry.lastActivityAt)
    ) {
      entry.lastActivityAt = row.createdAt;
      if (row.actorAvatarUrl) {
        entry.actorAvatarUrl = row.actorAvatarUrl;
      }
    }

    if (row.actionType === 'CREATE') entry.createdCount += 1;
    else if (row.actionType === 'UPDATE') entry.updatedCount += 1;
    else if (row.actionType === 'TAG_MOVE') entry.tagMoveCount += 1;
    else if (row.actionType === 'DELETE') entry.deletedCount += 1;
  }

  return Array.from(byActor.values())
    .map((item) => ({
      actorDisplayName: item.actorDisplayName,
      actorAvatarUrl: item.actorAvatarUrl,
      seatEmails: Array.from(item.emails),
      createdCount: item.createdCount,
      updatedCount: item.updatedCount,
      tagMoveCount: item.tagMoveCount,
      deletedCount: item.deletedCount,
      lastActivityAt: item.lastActivityAt,
    }))
    .sort((a, b) => {
      if (b.createdCount !== a.createdCount) return b.createdCount - a.createdCount;
      const totalB = b.createdCount + b.updatedCount + b.tagMoveCount + b.deletedCount;
      const totalA = a.createdCount + a.updatedCount + a.tagMoveCount + a.deletedCount;
      if (totalB !== totalA) return totalB - totalA;
      return (b.lastActivityAt || '').localeCompare(a.lastActivityAt || '');
    });
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before RFC-4180 CSV quoting.
 */
export function escapeCsvCell(rawValue: unknown): string {
  const str = rawValue == null ? '' : String(rawValue);
  const safe = /^[\s]*[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function unescapeNeutralizedCsvText(value: string): string {
  if (/^'[\s]*[=+\-@\t\r]/.test(value)) {
    return value.slice(1);
  }
  return value;
}

export function buildBackupJsonBlob(params: {
  cutoffBefore: string | null;
  rows: FootageTransactionRecord[];
  summarySnapshot?: FootageFinderSummaryRow[];
  exportedAt?: string;
}): Blob {
  const payload: TransactionBackupFileV1 = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_NAME,
    exportedAt: params.exportedAt || new Date().toISOString(),
    cutoffBefore: params.cutoffBefore,
    totalRows: params.rows.length,
    summarySnapshot:
      params.summarySnapshot || computeActorSummarySnapshot(params.rows),
    rows: params.rows,
  };
  return new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
}

export function buildBackupCsvBlob(rows: FootageTransactionRecord[]): Blob {
  const lines: string[] = [CSV_HEADERS.join(',')];
  for (const row of rows) {
    const changesJson =
      row.changes && Object.keys(row.changes).length > 0
        ? JSON.stringify(row.changes)
        : '';
    lines.push(
      [
        escapeCsvCell(row.createdAt),
        escapeCsvCell(row.actionType),
        escapeCsvCell(row.footageId),
        escapeCsvCell(row.footageTitle),
        escapeCsvCell(row.actorDisplayName),
        escapeCsvCell(row.actorEmail || ''),
        escapeCsvCell(row.sourceFlow || ''),
        escapeCsvCell(row.summary),
        escapeCsvCell(changesJson),
        escapeCsvCell(row.id),
      ].join(',')
    );
  }
  // Prepend UTF-8 BOM so Excel / Google Sheets render Thai text cleanly
  return new Blob(['\uFEFF', lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
}

export function buildBackupFileName(
  format: 'json' | 'csv',
  cutoffBefore: string | null
): string {
  const today = new Date().toISOString().slice(0, 10);
  const scopePart = cutoffBefore
    ? `before-${cutoffBefore.slice(0, 10)}`
    : 'all';
  return `footage-transactions-backup_${scopePart}_${today}.${format}`;
}

export function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * RFC-4180 compliant CSV parser supporting quoted fields, escaped quotes, and embedded newlines.
 */
function parseCsvMatrix(text: string): string[][] {
  const clean = text.startsWith('\uFEFF') ? text.slice(1) : text;
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i += 1;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function coerceRecordFromObject(
  raw: Record<string, unknown>,
  fallbackIndex: number
): FootageTransactionRecord | null {
  const footageId = String(raw.footageId ?? raw.footage_id ?? '').trim();
  const createdAt = String(raw.createdAt ?? raw.created_at ?? '').trim();
  const actorDisplayName = String(
    raw.actorDisplayName ?? raw.actor_display_name ?? ''
  ).trim();

  if (!footageId && !createdAt && !actorDisplayName) {
    return null;
  }

  let parsedChanges: Record<string, unknown> = {};
  if (raw.changes && typeof raw.changes === 'object' && !Array.isArray(raw.changes)) {
    parsedChanges = raw.changes as Record<string, unknown>;
  } else if (typeof raw.changes_json === 'string' && raw.changes_json.trim()) {
    try {
      const candidate: unknown = JSON.parse(raw.changes_json);
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
        parsedChanges = candidate as Record<string, unknown>;
      }
    } catch {
      parsedChanges = {};
    }
  }

  const rawId = String(raw.id ?? '').trim();
  return {
    id: rawId || `backup-row-${fallbackIndex + 1}`,
    footageId: footageId || '—',
    footageTitle: String(raw.footageTitle ?? raw.footage_title ?? ''),
    actionType: normalizeActionType(raw.actionType ?? raw.action_type),
    sourceFlow:
      raw.sourceFlow != null
        ? String(raw.sourceFlow)
        : raw.source_flow != null && String(raw.source_flow).trim()
        ? String(raw.source_flow)
        : null,
    actorUserId:
      raw.actorUserId != null
        ? String(raw.actorUserId)
        : raw.actor_user_id != null
        ? String(raw.actor_user_id)
        : null,
    actorDisplayName: actorDisplayName || 'ไม่ระบุผู้ทำรายการ',
    actorEmail:
      raw.actorEmail != null && String(raw.actorEmail).trim()
        ? String(raw.actorEmail).trim()
        : raw.actor_email != null && String(raw.actor_email).trim()
        ? String(raw.actor_email).trim()
        : null,
    actorAvatarUrl:
      typeof raw.actorAvatarUrl === 'string'
        ? raw.actorAvatarUrl
        : typeof raw.actor_avatar_url === 'string'
        ? raw.actor_avatar_url
        : null,
    summary: String(raw.summary ?? ''),
    changes: parsedChanges,
    createdAt: createdAt || '',
  };
}

function computeDateBounds(rows: FootageTransactionRecord[]): {
  earliestAt: string | null;
  latestAt: string | null;
} {
  let earliestAt: string | null = null;
  let latestAt: string | null = null;
  for (const row of rows) {
    if (!row.createdAt) continue;
    if (!earliestAt || row.createdAt < earliestAt) earliestAt = row.createdAt;
    if (!latestAt || row.createdAt > latestAt) latestAt = row.createdAt;
  }
  return { earliestAt, latestAt };
}

export async function parseTransactionBackupFile(
  file: File
): Promise<ParsedTransactionBackup> {
  if (file.size === 0) {
    throw new Error('ไฟล์ที่เลือกไม่มีข้อมูล');
  }
  if (file.size > MAX_BACKUP_IMPORT_FILE_BYTES) {
    throw new Error('ไฟล์มีขนาดใหญ่เกิน 25 MB กรุณาแยกช่วงเวลา Export ให้เล็กลง');
  }

  const lowerName = file.name.toLowerCase();
  const isJson = lowerName.endsWith('.json') || file.type === 'application/json';
  const isCsv =
    lowerName.endsWith('.csv') ||
    file.type === 'text/csv' ||
    file.type === 'application/vnd.ms-excel';

  if (!isJson && !isCsv) {
    throw new Error('รองรับเฉพาะไฟล์สำรองนามสกุล .json หรือ .csv เท่านั้น');
  }

  const text = await file.text();

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('ไฟล์ JSON เสียหายหรือไม่ใช่รูปแบบที่ถูกต้อง');
    }

    let rawRows: unknown[] = [];
    let exportedAt: string | null = null;
    let cutoffBefore: string | null = null;

    if (Array.isArray(parsed)) {
      rawRows = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.rows)) {
        rawRows = obj.rows;
      } else {
        throw new Error('ไม่พบรายการประวัติ (rows) ในไฟล์ Backup JSON นี้');
      }
      exportedAt = typeof obj.exportedAt === 'string' ? obj.exportedAt : null;
      cutoffBefore =
        typeof obj.cutoffBefore === 'string' ? obj.cutoffBefore : null;
    } else {
      throw new Error('โครงสร้างไฟล์ Backup JSON ไม่ถูกต้อง');
    }

    if (rawRows.length > MAX_BACKUP_IMPORT_ROWS) {
      throw new Error(
        `ไฟล์มีรายการเกิน ${MAX_BACKUP_IMPORT_ROWS.toLocaleString()} แถว กรุณาแยกไฟล์ให้เล็กลง`
      );
    }

    const rows: FootageTransactionRecord[] = [];
    for (let i = 0; i < rawRows.length; i += 1) {
      const item = rawRows[i];
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const record = coerceRecordFromObject(item as Record<string, unknown>, i);
      if (record) rows.push(record);
    }

    if (rows.length === 0) {
      throw new Error('ไม่พบข้อมูลประวัติกิจกรรมฟุตเทจที่อ่านได้ในไฟล์นี้');
    }

    rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const bounds = computeDateBounds(rows);
    return {
      fileName: file.name,
      fileFormat: 'JSON',
      fileSizeBytes: file.size,
      exportedAt,
      cutoffBefore,
      rows,
      summarySnapshot: computeActorSummarySnapshot(rows),
      earliestAt: bounds.earliestAt,
      latestAt: bounds.latestAt,
    };
  }

  // CSV path
  const matrix = parseCsvMatrix(text);
  if (matrix.length < 2) {
    throw new Error('ไฟล์ CSV ไม่มีแถวข้อมูล หรือมีเฉพาะส่วนหัวตาราง');
  }
  if (matrix.length - 1 > MAX_BACKUP_IMPORT_ROWS) {
    throw new Error(
      `ไฟล์ CSV มีรายการเกิน ${MAX_BACKUP_IMPORT_ROWS.toLocaleString()} แถว`
    );
  }

  const headerRow = matrix[0].map((col) => col.trim().toLowerCase());
  const hasKnownColumn =
    headerRow.includes('footage_id') ||
    headerRow.includes('footageid') ||
    headerRow.includes('action_type') ||
    headerRow.includes('actor_display_name');

  if (!hasKnownColumn) {
    throw new Error(
      'หัวคอลัมน์ในไฟล์ CSV ไม่ตรงกับรูปแบบ Backup ประวัติฟุตเทจ (ต้องมี footage_id / action_type / actor_display_name)'
    );
  }

  const rows: FootageTransactionRecord[] = [];
  for (let r = 1; r < matrix.length; r += 1) {
    const line = matrix[r];
    const obj: Record<string, unknown> = {};
    for (let c = 0; c < headerRow.length; c += 1) {
      const key = headerRow[c];
      if (!key) continue;
      obj[key] = unescapeNeutralizedCsvText(line[c] ?? '');
    }
    const record = coerceRecordFromObject(obj, r - 1);
    if (record) rows.push(record);
  }

  if (rows.length === 0) {
    throw new Error('ไม่พบแถวประวัติกิจกรรมที่อ่านได้ในไฟล์ CSV นี้');
  }

  rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const bounds = computeDateBounds(rows);
  return {
    fileName: file.name,
    fileFormat: 'CSV',
    fileSizeBytes: file.size,
    exportedAt: null,
    cutoffBefore: null,
    rows,
    summarySnapshot: computeActorSummarySnapshot(rows),
    earliestAt: bounds.earliestAt,
    latestAt: bounds.latestAt,
  };
}
