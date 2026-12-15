import { Zip, ZipPassThrough, strToU8 } from 'fflate';
import { Episode } from '../types/episode.types';
import { ComputedFootage } from '../types/footage.types';
import { CategoryTag } from '../types/tag.types';
import { extractGoogleDriveFileId } from './driveScannerService';
import {
  formatThaiShortDateDDMMYY,
  generateEditorTemplateScript,
  generateVoiceoverTemplateScript,
  resolveSlotScriptValues,
} from '../utils/episodeScriptGenerator';
import { getEpisodeCoverPreviewUrls } from './episodeCoverDriveService';

export type EpisodeZipExportPhase =
  | 'PREPARING'
  | 'FETCHING_VIDEOS'
  | 'FETCHING_COVER'
  | 'PACKING_SCRIPTS'
  | 'FINALIZING'
  | 'DONE'
  | 'ERROR';

export interface EpisodeZipExportProgress {
  phase: EpisodeZipExportPhase;
  statusLabel: string;
  completedVideos: number;
  totalVideos: number;
  bytesLoaded: number;
  totalEstimatedBytes: number;
  percent: number;
  currentFileName?: string;
}

export interface EpisodeZipExportWarning {
  rank?: number;
  footageId?: string;
  label: string;
  reason: string;
  driveUrl?: string;
}

export interface EpisodeZipExportResult {
  zipFileName: string;
  zipSizeBytes: number;
  includedVideosCount: number;
  includedCover: boolean;
  includedScriptsCount: number;
  warnings: EpisodeZipExportWarning[];
}

export type EpisodeZipExportErrorCode =
  | 'DRIVE_AUTH_REQUIRED'
  | 'DRIVE_AUTH_EXPIRED'
  | 'ABORTED'
  | 'FAILED';

export class EpisodeZipExportError extends Error {
  public readonly code: EpisodeZipExportErrorCode;

  constructor(message: string, code: EpisodeZipExportErrorCode) {
    super(message);
    this.name = 'EpisodeZipExportError';
    this.code = code;
  }
}

const RANK_ORDER_5_TO_1: Array<5 | 4 | 3 | 2 | 1> = [5, 4, 3, 2, 1];

function sanitizeZipSegment(raw: string, maxLen = 48): string {
  return (raw || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, maxLen);
}

function extractExtensionFromNameOrMime(
  name?: string,
  mimeType?: string,
  fallback = 'mp4'
): string {
  if (name) {
    const match = name.trim().toLowerCase().match(/\.([a-z0-9]{2,5})$/);
    if (match && match[1]) {
      return match[1];
    }
  }
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('quicktime')) return 'mov';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('x-matroska')) return 'mkv';
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('png')) return 'png';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  return fallback;
}

interface DriveFileMeta {
  id: string;
  name?: string;
  mimeType?: string;
  sizeBytes: number;
}

async function fetchDriveFileMetadata(
  fileId: string,
  accessToken: string,
  signal?: AbortSignal
): Promise<DriveFileMeta> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?fields=id,name,mimeType,size&supportsAllDrives=true`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal,
    }
  );

  if (res.status === 401) {
    throw new EpisodeZipExportError(
      'สิทธิ์ Google Drive หมดอายุ กรุณาเชื่อมต่อ Google Drive ใหม่แล้วลองอีกครั้ง',
      'DRIVE_AUTH_EXPIRED'
    );
  }
  if (res.status === 403) {
    throw new Error('บัญชี Google Drive นี้ไม่มีสิทธิ์อ่านไฟล์ (HTTP 403)');
  }
  if (res.status === 404) {
    throw new Error('ไม่พบไฟล์นี้บน Google Drive หรือไฟล์ถูกลบไปแล้ว (HTTP 404)');
  }
  if (!res.ok) {
    throw new Error(`อ่านข้อมูลไฟล์จาก Google Drive ไม่สำเร็จ (HTTP ${res.status})`);
  }

  const data = (await res.json()) as {
    id: string;
    name?: string;
    mimeType?: string;
    size?: string;
  };

  return {
    id: data.id || fileId,
    name: data.name,
    mimeType: data.mimeType,
    sizeBytes: Number(data.size || 0),
  };
}

async function streamDriveFileIntoZip(params: {
  zip: Zip;
  entryPath: string;
  fileId: string;
  accessToken: string;
  signal?: AbortSignal;
  onChunkBytes: (deltaBytes: number) => void;
}): Promise<number> {
  const { zip, entryPath, fileId, accessToken, signal, onChunkBytes } = params;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      fileId
    )}?alt=media&supportsAllDrives=true`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      signal,
    }
  );

  if (res.status === 401) {
    throw new EpisodeZipExportError(
      'สิทธิ์ Google Drive หมดอายุระหว่างดาวน์โหลด กรุณาเชื่อมต่อใหม่',
      'DRIVE_AUTH_EXPIRED'
    );
  }
  if (res.status === 403) {
    throw new Error('ไม่มีสิทธิ์ดาวน์โหลดไฟล์จาก Google Drive (HTTP 403)');
  }
  if (res.status === 404) {
    throw new Error('ไม่พบไฟล์ใน Google Drive (HTTP 404)');
  }
  if (!res.ok) {
    throw new Error(`ดาวน์โหลดไฟล์ไม่สำเร็จ (HTTP ${res.status})`);
  }

  const entry = new ZipPassThrough(entryPath);
  zip.add(entry);

  let writtenBytes = 0;

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    while (true) {
      if (signal?.aborted) {
        await reader.cancel().catch(() => {});
        throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
      }
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength > 0) {
        entry.push(value, false);
        writtenBytes += value.byteLength;
        onChunkBytes(value.byteLength);
      }
    }
    entry.push(new Uint8Array(0), true);
  } else {
    const buf = new Uint8Array(await res.arrayBuffer());
    entry.push(buf, true);
    writtenBytes = buf.byteLength;
    onChunkBytes(buf.byteLength);
  }

  return writtenBytes;
}

function addTextEntryToZip(zip: Zip, entryPath: string, content: string): void {
  const entry = new ZipPassThrough(entryPath);
  zip.add(entry);
  // Prefix UTF-8 BOM so Windows Notepad / Premiere / Thai text editors render Thai cleanly
  entry.push(strToU8('\uFEFF' + content), true);
}

function buildWarningsReadmeText(
  episode: Episode,
  warnings: EpisodeZipExportWarning[]
): string {
  const lines: string[] = [
    `หมายเหตุไฟล์ที่ขาดหรือไม่สามารถดึงได้ — ${episode.id}`,
    `ชื่อตอน: ${episode.title}`,
    `เวลาที่สร้างไฟล์ ZIP: ${new Date().toLocaleString('th-TH')}`,
    '',
    'รายการที่ต้องตรวจสอบเพิ่มเติม:',
    '------------------------------------------------------------',
  ];

  warnings.forEach((w, idx) => {
    lines.push(`${idx + 1}. ${w.label}`);
    lines.push(`   สาเหตุ: ${w.reason}`);
    if (w.driveUrl) {
      lines.push(`   ลิงก์อ้างอิง: ${w.driveUrl}`);
    }
    lines.push('');
  });

  return lines.join('\n');
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 5000);
}

/**
 * Downloads 5 footage videos from Google Drive (Ranks 5 -> 1), editor & voiceover scripts,
 * and episode cover image (if present) into a single uncompressed (STORE mode) ZIP archive.
 */
export async function exportEpisodeProductionZip(params: {
  episode: Episode;
  computedFootageMap: Record<string, ComputedFootage>;
  tagMap: Record<string, CategoryTag>;
  accessToken: string;
  signal?: AbortSignal;
  onProgress?: (progress: EpisodeZipExportProgress) => void;
}): Promise<EpisodeZipExportResult> {
  const {
    episode,
    computedFootageMap,
    tagMap,
    accessToken,
    signal,
    onProgress,
  } = params;

  if (!accessToken) {
    throw new EpisodeZipExportError(
      'กรุณาเชื่อมต่อ Google Drive ก่อนดาวน์โหลดชุดไฟล์ ZIP',
      'DRIVE_AUTH_REQUIRED'
    );
  }

  const warnings: EpisodeZipExportWarning[] = [];
  const shortDate = formatThaiShortDateDDMMYY(episode.publishDate);
  const epNo = episode.categoryEpisodeNo || 1;

  // 1. Inspect the 5 ranking slots (Rank 5 -> 1)
  interface PlannedVideo {
    rank: 5 | 4 | 3 | 2 | 1;
    footageId: string;
    title: string;
    driveUrl: string;
    driveFileId: string;
    meta?: DriveFileMeta;
  }

  const plannedVideos: PlannedVideo[] = [];

  for (const rankNum of RANK_ORDER_5_TO_1) {
    const slot = episode.rankings.find((r) => r.rank === rankNum);
    if (!slot || !slot.footageId) {
      warnings.push({
        rank: rankNum,
        label: `อันดับ #${rankNum} (ช่องว่าง)`,
        reason: 'ยังไม่ได้เลือกฟุตเทจในอันดับนี้',
      });
      continue;
    }

    const ft = computedFootageMap[slot.footageId];
    const resolved = resolveSlotScriptValues(slot, ft);
    const clipTitle = resolved.rankTitle || ft?.title || slot.footageId;
    const driveUrl = (ft?.driveFileUrl || '').trim();
    const driveFileId = extractGoogleDriveFileId(driveUrl);

    if (!driveFileId) {
      warnings.push({
        rank: rankNum,
        footageId: slot.footageId,
        label: `อันดับ #${rankNum} · ${slot.footageId} (${clipTitle})`,
        reason: driveUrl
          ? 'ลิงก์ไม่ใช่ไฟล์ Google Drive ที่รองรับการดาวน์โหลดอัตโนมัติ'
          : 'ยังไม่ได้ผูกลิงก์ไฟล์ Google Drive ให้ฟุตเทจนี้',
        driveUrl: driveUrl || undefined,
      });
      continue;
    }

    plannedVideos.push({
      rank: rankNum,
      footageId: slot.footageId,
      title: clipTitle,
      driveUrl,
      driveFileId,
    });
  }

  onProgress?.({
    phase: 'PREPARING',
    statusLabel: `กำลังตรวจสอบไฟล์ใน Google Drive (${plannedVideos.length} คลิป)...`,
    completedVideos: 0,
    totalVideos: plannedVideos.length,
    bytesLoaded: 0,
    totalEstimatedBytes: 0,
    percent: 4,
  });

  // 2. Fetch metadata for planned videos so we get exact extensions & total estimated bytes
  let totalEstimatedBytes = 0;
  const readyVideos: PlannedVideo[] = [];

  for (const item of plannedVideos) {
    if (signal?.aborted) {
      throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
    }
    try {
      const meta = await fetchDriveFileMetadata(
        item.driveFileId,
        accessToken,
        signal
      );
      item.meta = meta;
      totalEstimatedBytes += meta.sizeBytes;
      readyVideos.push(item);
    } catch (err) {
      if (err instanceof EpisodeZipExportError) throw err;
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
      }
      warnings.push({
        rank: item.rank,
        footageId: item.footageId,
        label: `อันดับ #${item.rank} · ${item.footageId} (${item.title})`,
        reason: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์จาก Drive ได้',
        driveUrl: item.driveUrl,
      });
    }
  }

  // 3. Setup streaming fflate Zip (STORE mode via ZipPassThrough = zero CPU freeze for MP4s)
  const outputChunks: BlobPart[] = [];
  let zipTotalSize = 0;

  const zipPromise = new Promise<Blob>((resolve, reject) => {
    const zip = new Zip((err, data, final) => {
      if (err) {
        reject(err);
        return;
      }
      if (data && data.byteLength > 0) {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        outputChunks.push(copy);
        zipTotalSize += data.byteLength;
      }
      if (final) {
        resolve(new Blob(outputChunks, { type: 'application/zip' }));
      }
    });

    (async () => {
      try {
        let bytesLoaded = 0;
        let includedVideosCount = 0;

        // 3A. Stream videos sequentially (Ranks 5 -> 1) into 01_Videos/
        for (let i = 0; i < readyVideos.length; i++) {
          if (signal?.aborted) {
            throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
          }

          const item = readyVideos[i];
          const ext = extractExtensionFromNameOrMime(
            item.meta?.name,
            item.meta?.mimeType,
            'mp4'
          );
          const safeClipName = sanitizeZipSegment(item.title, 44) || item.footageId;
          const fileName = `อันดับ${item.rank}_${item.footageId}_${safeClipName}.${ext}`;
          const entryPath = `01_Videos/${fileName}`;

          const emitVideoProgress = () => {
            const videoRatio =
              totalEstimatedBytes > 0
                ? Math.min(1, bytesLoaded / totalEstimatedBytes)
                : (i + 0.5) / Math.max(1, readyVideos.length);
            const percent = Math.min(90, Math.max(8, Math.round(8 + videoRatio * 80)));
            onProgress?.({
              phase: 'FETCHING_VIDEOS',
              statusLabel: `กำลังดึงคลิป ${i + 1}/${readyVideos.length} (อันดับ #${item.rank})`,
              completedVideos: includedVideosCount,
              totalVideos: readyVideos.length,
              bytesLoaded,
              totalEstimatedBytes,
              percent,
              currentFileName: fileName,
            });
          };

          emitVideoProgress();

          try {
            await streamDriveFileIntoZip({
              zip,
              entryPath,
              fileId: item.driveFileId,
              accessToken,
              signal,
              onChunkBytes: (delta) => {
                bytesLoaded += delta;
                emitVideoProgress();
              },
            });
            includedVideosCount++;
          } catch (err) {
            if (err instanceof EpisodeZipExportError) throw err;
            if (err instanceof DOMException && err.name === 'AbortError') {
              throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
            }
            warnings.push({
              rank: item.rank,
              footageId: item.footageId,
              label: `อันดับ #${item.rank} · ${item.footageId} (${item.title})`,
              reason: err instanceof Error ? err.message : 'ดาวน์โหลดไฟล์ไม่สำเร็จ',
              driveUrl: item.driveUrl,
            });
          }
        }

        // 3B. Pack Editor Script + Voiceover TTS Script into 02_Scripts/
        onProgress?.({
          phase: 'PACKING_SCRIPTS',
          statusLabel: 'กำลังสร้างไฟล์สคริปต์ตัดต่อและเจนเสียง...',
          completedVideos: includedVideosCount,
          totalVideos: readyVideos.length,
          bytesLoaded,
          totalEstimatedBytes,
          percent: 92,
        });

        const editorScript = generateEditorTemplateScript(
          episode,
          computedFootageMap,
          tagMap
        );
        const voiceoverScript = generateVoiceoverTemplateScript(
          episode,
          computedFootageMap,
          tagMap
        );

        const editorFileName = `Template_Script_${shortDate}_EP${epNo}.txt`;
        const voiceoverFileName = `สคริปต์ ${shortDate} .txt`;

        addTextEntryToZip(zip, `02_Scripts/${editorFileName}`, editorScript);
        addTextEntryToZip(zip, `02_Scripts/${voiceoverFileName}`, voiceoverScript);

        // 3C. Include Episode Cover Image (if present) into 03_Cover/
        let includedCover = false;
        const coverInfo = getEpisodeCoverPreviewUrls(episode.masterVideoInfo);

        if (coverInfo.hasCover) {
          onProgress?.({
            phase: 'FETCHING_COVER',
            statusLabel: 'กำลังดึงไฟล์ปกคลิป...',
            completedVideos: includedVideosCount,
            totalVideos: readyVideos.length,
            bytesLoaded,
            totalEstimatedBytes,
            percent: 95,
          });

          try {
            if (coverInfo.driveFileId) {
              const coverMeta = await fetchDriveFileMetadata(
                coverInfo.driveFileId,
                accessToken,
                signal
              ).catch(() => null);
              const coverExt = extractExtensionFromNameOrMime(
                episode.masterVideoInfo?.coverFileName || coverMeta?.name,
                coverMeta?.mimeType,
                'png'
              );
              const coverBaseName = sanitizeZipSegment(
                episode.masterVideoInfo?.coverFileName?.replace(/\.[a-z0-9]{2,5}$/i, '') ||
                  `${episode.id}_Cover`,
                52
              );
              await streamDriveFileIntoZip({
                zip,
                entryPath: `03_Cover/${coverBaseName}.${coverExt}`,
                fileId: coverInfo.driveFileId,
                accessToken,
                signal,
                onChunkBytes: (delta) => {
                  bytesLoaded += delta;
                },
              });
              includedCover = true;
            } else if (coverInfo.primaryUrl) {
              const res = await fetch(coverInfo.primaryUrl, { signal });
              if (!res.ok) {
                throw new Error(`โหลดรูปปกจากลิงก์ภายนอกไม่สำเร็จ (HTTP ${res.status})`);
              }
              const buf = new Uint8Array(await res.arrayBuffer());
              const coverExt = extractExtensionFromNameOrMime(
                episode.masterVideoInfo?.coverFileName,
                res.headers.get('content-type') || undefined,
                'png'
              );
              const coverEntry = new ZipPassThrough(
                `03_Cover/${episode.id}_Cover.${coverExt}`
              );
              zip.add(coverEntry);
              coverEntry.push(buf, true);
              bytesLoaded += buf.byteLength;
              includedCover = true;
            }
          } catch (err) {
            if (err instanceof EpisodeZipExportError) throw err;
            if (err instanceof DOMException && err.name === 'AbortError') {
              throw new EpisodeZipExportError('ยกเลิกการดาวน์โหลดแล้ว', 'ABORTED');
            }
            warnings.push({
              label: 'รูปปกคลิป (Cover Image)',
              reason:
                err instanceof Error
                  ? err.message
                  : 'ไม่สามารถดึงไฟล์รูปปกเข้าชุด ZIP ได้',
              driveUrl: coverInfo.externalUrl || undefined,
            });
          }
        }

        // 3D. Attach README if any clip/cover was missing or blocked
        if (warnings.length > 0) {
          addTextEntryToZip(
            zip,
            'หมายเหตุไฟล์ที่ขาด_README.txt',
            buildWarningsReadmeText(episode, warnings)
          );
        }

        onProgress?.({
          phase: 'FINALIZING',
          statusLabel: 'กำลังประกอบไฟล์ ZIP...',
          completedVideos: includedVideosCount,
          totalVideos: readyVideos.length,
          bytesLoaded,
          totalEstimatedBytes,
          percent: 98,
        });

        zip.end();
      } catch (err) {
        reject(err);
      }
    })();
  });

  const zipBlob = await zipPromise;
  const safeEpTitle = sanitizeZipSegment(episode.title, 48) || episode.id;
  const zipFileName = `${episode.id}_${safeEpTitle}_ชุดตัดต่อ.zip`;

  triggerBlobDownload(zipBlob, zipFileName);

  const includedVideosCount =
    readyVideos.length -
    warnings.filter((w) => w.rank !== undefined && readyVideos.some((r) => r.rank === w.rank)).length;
  const hasCoverSuccess =
    getEpisodeCoverPreviewUrls(episode.masterVideoInfo).hasCover &&
    !warnings.some((w) => w.label.includes('รูปปกคลิป'));

  onProgress?.({
    phase: 'DONE',
    statusLabel: `ดาวน์โหลดเสร็จสมบูรณ์ (${includedVideosCount}/${readyVideos.length} คลิป + สคริปต์ 2 ไฟล์)`,
    completedVideos: includedVideosCount,
    totalVideos: readyVideos.length,
    bytesLoaded: zipTotalSize,
    totalEstimatedBytes: zipTotalSize,
    percent: 100,
    currentFileName: zipFileName,
  });

  return {
    zipFileName,
    zipSizeBytes: zipBlob.size,
    includedVideosCount,
    includedCover: hasCoverSuccess,
    includedScriptsCount: 2,
    warnings,
  };
}
