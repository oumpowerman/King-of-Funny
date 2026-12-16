import React from 'react';
import {
  Clock,
  ExternalLink,
  Film,
  FolderEdit,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import { isFootageInStaging, STAGING_TAG_ID } from '../../services/seedData';
import {
  formatClipDurationBadge,
  getFootageVideoPreviewInfo,
} from '../../utils/videoPreviewUtils';
import { GoogleDriveIcon } from '../ui/GoogleDriveIcon';
import { Modal } from '../ui/Modal';
import { StatusBadge } from '../ui/StatusBadge';
import { TagPill } from '../ui/TagPill';

export const VideoPreviewModal: React.FC = () => {
  const {
    previewFootageId,
    setPreviewFootageId,
    setTraceabilityFootageId,
    computedFootageMap,
    sources,
    tagMap,
    settings,
  } = useCMS();

  if (!previewFootageId) return null;

  const footage = computedFootageMap[previewFootageId];
  const rawSource = !footage
    ? sources.find((s) => s.id === previewFootageId)
    : undefined;

  if (!footage && !rawSource) return null;

  // Build unified preview target for either a Footage item or a RawSource parent item
  const fallbackChildFootage = rawSource
    ? rawSource.splitFootageIds.map((fid) => computedFootageMap[fid]).find(Boolean)
    : undefined;

  const previewTarget = footage
    ? footage
    : {
        id: rawSource!.id,
        title: rawSource!.title,
        originalUrl: rawSource!.originalUrl || '',
        driveFileUrl: fallbackChildFootage?.driveFileUrl || '',
        thumbnailUrl: fallbackChildFootage?.thumbnailUrl || '',
        timestampRange: rawSource!.totalDuration || null,
        durationSec: undefined,
      };

  const preview = getFootageVideoPreviewInfo(previewTarget);
  const durationBadge = formatClipDurationBadge(previewTarget);
  const itemTags = footage ? footage.tags : rawSource?.tags || [];
  const inStaging = isFootageInStaging(itemTags);

  const handleOpenFullDetail = () => {
    if (footage) {
      const id = footage.id;
      setPreviewFootageId(null);
      setTraceabilityFootageId(id);
    } else if (fallbackChildFootage) {
      const id = fallbackChildFootage.id;
      setPreviewFootageId(null);
      setTraceabilityFootageId(id);
    }
  };

  return (
    <Modal
      isOpen={Boolean(previewFootageId)}
      onClose={() => setPreviewFootageId(null)}
      zIndexClass="z-[56]"
      title={`${previewTarget.id} • ${previewTarget.title}`}
      subtitle={
        footage
          ? footage.standardFileName
          : `${rawSource?.platform || 'Live Source'} • ${rawSource?.channelOrCreator || ''}`
      }
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {/* Top Metadata Strip: Cooldown Status + Category Tags + Duration */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/50 border border-indigo-100/90 rounded-xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {inStaging ? (
              <TagPill tag={tagMap[STAGING_TAG_ID]} />
            ) : (
              Array.from(new Set(itemTags || [])).map((tid) => <TagPill key={tid} tag={tagMap[tid]} />)
            )}
            {durationBadge && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-100 text-xs font-mono tabular-nums font-bold text-slate-700">
                <Clock className="w-3 h-3 text-indigo-600" />
                <span>{durationBadge}</span>
              </span>
            )}
          </div>

          {footage ? (
            <StatusBadge
              status={footage.cooldownStatus}
              daysSinceLastUse={footage.daysSinceLastUsed}
              cooldownDays={settings.cooldownDays}
              greenReadyDays={settings.greenReadyDays}
              usageLast90Days={footage.usageLast90Days}
              totalUsageCount={footage.totalUsageCount}
              maxTotalUsageCount={settings.maxTotalUsageCount}
            />
          ) : (
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
              ไลฟ์ต้นฉบับ ({rawSource?.splitFootageIds.length || 0} คลิปย่อย)
            </span>
          )}
        </div>

        {/* Responsive Video Player Container (Taller on mobile so Google Drive / Social controls never clip) */}
        <div
          className={`w-full rounded-2xl overflow-hidden border border-indigo-200/80 bg-slate-950 shadow-xs relative ${
            preview.provider === 'TIKTOK' || preview.provider === 'INSTAGRAM'
              ? 'aspect-[9/13] max-h-[62vh] min-h-[340px]'
              : 'aspect-[4/3] min-h-[280px] sm:aspect-video sm:min-h-[360px]'
          }`}
        >
          {preview.embedUrl ? (
            <iframe
              key={preview.embedUrl}
              src={preview.embedUrl}
              title={previewTarget.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="absolute inset-0 w-full h-full border-0"
            />
          ) : preview.thumbnailUrl ? (
            <div className="w-full h-full relative flex flex-col items-center justify-center bg-sky-50/40">
              <img
                src={preview.thumbnailUrl}
                alt={previewTarget.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/15 flex flex-col items-center justify-center p-6 text-center gap-3">
                <span className="px-3 py-1 rounded-lg bg-white/95 text-slate-800 text-xs font-extrabold shadow-xs">
                  พรีวิวจาก {preview.providerLabel}
                </span>
                <p className="text-sm font-bold text-white max-w-md drop-shadow-xs">
                  {previewTarget.title}
                </p>
                {preview.externalUrl && (
                  <a
                    href={preview.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs font-bold transition-colors shadow-sm"
                  >
                    <span>เปิดดูคลิปบน {preview.providerLabel}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-white via-sky-50/40 to-pink-50/40 flex flex-col items-center justify-center p-6 text-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white border border-indigo-100 shadow-2xs flex items-center justify-center text-indigo-600">
                <Film className="w-6 h-6 text-indigo-600" />
              </div>
              <div className="space-y-1 max-w-md">
                <p className="text-sm font-bold text-slate-800">
                  ยังไม่มีลิงก์วิดีโอ Google Drive หรือ Social ที่พร้อมเล่น
                </p>
                <p className="text-xs text-slate-500">
                  คุณสามารถเพิ่มหรือแก้ไขลิงก์ Google Drive / Social ของรายการนี้ได้ในหน้ารายละเอียด
                </p>
              </div>
              {(footage || fallbackChildFootage) && (
                <button
                  type="button"
                  onClick={handleOpenFullDetail}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  เพิ่ม / แก้ไขลิงก์วิดีโอ
                </button>
              )}
            </div>
          )}
        </div>

        {/* Optional Mascot Notes / Source Notes */}
        {(footage?.mascotNotes || rawSource?.notes) && (
          <div className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-xs text-slate-700">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              {footage?.mascotNotes || rawSource?.notes}
            </span>
          </div>
        )}

        {/* Bottom Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-100/90">
          <div className="flex flex-wrap items-center gap-2">
            {preview.externalUrl && (
              <a
                href={preview.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-50 text-slate-700 border border-indigo-200/80 text-xs font-bold transition-colors shadow-2xs"
              >
                {preview.provider === 'DRIVE' ? (
                  <>
                    <GoogleDriveIcon className="w-3.5 h-3.5" />
                    <span>เปิดใน Google Drive</span>
                  </>
                ) : preview.provider === 'YOUTUBE' ? (
                  <>
                    <Youtube className="w-3.5 h-3.5 text-rose-500" />
                    <span>เปิดใน YouTube</span>
                  </>
                ) : (
                  <span>เปิดใน {preview.providerLabel}</span>
                )}
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
            )}

            {preview.secondarySocialUrl && (
              <a
                href={preview.secondarySocialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-indigo-50 text-slate-700 border border-indigo-200/80 text-xs font-bold transition-colors shadow-2xs"
              >
                <span>เปิดลิงก์ต้นทาง (Social)</span>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>
            )}
          </div>

          <div className="flex items-center gap-2">
            {(footage || fallbackChildFootage) && (
              <button
                type="button"
                onClick={handleOpenFullDetail}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors cursor-pointer"
              >
                <FolderEdit className="w-3.5 h-3.5" />
                <span>แก้ไขหมวดหมู่ / ดูประวัติ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setPreviewFootageId(null)}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-700 hover:to-sky-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
