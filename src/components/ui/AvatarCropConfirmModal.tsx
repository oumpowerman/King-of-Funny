import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crop,
  ImagePlus,
  Loader2,
  Move,
  RefreshCw,
  RotateCcw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AvatarCropTransform,
  AvatarRotationDeg,
  clampAvatarCropOffset,
  DEFAULT_AVATAR_CROP_TRANSFORM,
  getCropCoverScale,
  ProcessedAvatarBlob,
  renderCroppedAvatarToBlob,
  validateAvatarSourceFile,
} from '../../utils/avatarImageProcessor';
import { BaseModal } from './BaseModal';

export interface AvatarCropConfirmResult {
  sourceFile: File;
  crop: AvatarCropTransform;
  processed: ProcessedAvatarBlob;
}

interface AvatarCropConfirmModalProps {
  isOpen: boolean;
  file: File | null;
  initialCrop?: AvatarCropTransform;
  previewName?: string;
  confirmLabel?: string;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onChangeFile: (file: File) => void;
  onClose: () => void;
  onConfirm: (result: AvatarCropConfirmResult) => void | Promise<void>;
}

const VIEWPORT_PX = 240;
const STAGE_PX = 288;
const PREVIEW_PX = 52;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.15;

export const AvatarCropConfirmModal: React.FC<AvatarCropConfirmModalProps> = ({
  isOpen,
  file,
  initialCrop,
  previewName,
  confirmLabel = 'ยืนยันและบันทึก',
  isSubmitting = false,
  errorMessage = null,
  onChangeFile,
  onClose,
  onConfirm,
}) => {
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [crop, setCrop] = useState<AvatarCropTransform>(
    DEFAULT_AVATAR_CROP_TRANSFORM
  );
  const [isDragging, setIsDragging] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !file) {
      setSourceUrl(null);
      setNaturalSize(null);
      setLocalError(null);
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    setSourceUrl(nextUrl);
    setNaturalSize(null);
    setLocalError(null);
    setCrop(initialCrop ? { ...initialCrop } : { ...DEFAULT_AVATAR_CROP_TRANSFORM });

    return () => {
      URL.revokeObjectURL(nextUrl);
    };
  }, [isOpen, file, initialCrop]);

  const applyClampedCrop = useCallback(
    (
      updater: (prev: AvatarCropTransform) => AvatarCropTransform,
      dims = naturalSize
    ) => {
      setCrop((prev) => {
        const next = updater(prev);
        const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next.zoom));
        if (!dims) {
          return { ...next, zoom: clampedZoom };
        }
        const clamped = clampAvatarCropOffset(
          next.offsetX,
          next.offsetY,
          clampedZoom,
          next.rotation,
          dims.width,
          dims.height,
          VIEWPORT_PX
        );
        return {
          ...next,
          zoom: clampedZoom,
          offsetX: clamped.offsetX,
          offsetY: clamped.offsetY,
        };
      });
    },
    [naturalSize]
  );

  const handleImageLoaded = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (width < 16 || height < 16) {
      setLocalError('ขนาดรูปภาพเล็กเกินไป กรุณาเลือกรูปที่ชัดเจนกว่านี้');
      return;
    }
    const dims = { width, height };
    setNaturalSize(dims);
    applyClampedCrop((prev) => prev, dims);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isSubmitting || isRendering) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startOffsetX: crop.offsetX,
      startOffsetY: crop.offsetY,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !naturalSize) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    applyClampedCrop((prev) => ({
      ...prev,
      offsetX: drag.startOffsetX + dx,
      offsetY: drag.startOffsetY + dy,
    }));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize || isSubmitting || isRendering) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    applyClampedCrop((prev) => ({
      ...prev,
      zoom: Number((prev.zoom + delta).toFixed(2)),
    }));
  };

  const handleRotate = (deltaDeg: -90 | 90) => {
    applyClampedCrop((prev) => {
      const raw = (prev.rotation + deltaDeg + 360) % 360;
      const rotation = raw as AvatarRotationDeg;
      return { ...prev, rotation };
    });
  };

  const handleZoomStep = (delta: number) => {
    applyClampedCrop((prev) => ({
      ...prev,
      zoom: Number((prev.zoom + delta).toFixed(2)),
    }));
  };

  const handleReset = () => {
    setCrop({ ...DEFAULT_AVATAR_CROP_TRANSFORM });
  };

  const handleReplacementFilePicked = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const picked = e.target.files?.[0];
    e.target.value = '';
    if (!picked) return;
    try {
      validateAvatarSourceFile(picked);
      setLocalError(null);
      onChangeFile(picked);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'ไฟล์รูปภาพไม่ถูกต้อง'
      );
    }
  };

  const handleConfirmClick = async () => {
    if (!file || !imgElementRef.current || !naturalSize || isSubmitting || isRendering) {
      return;
    }
    setLocalError(null);
    setIsRendering(true);
    try {
      const processed = await renderCroppedAvatarToBlob(
        imgElementRef.current,
        crop,
        VIEWPORT_PX
      );
      await onConfirm({
        sourceFile: file,
        crop: { ...crop },
        processed,
      });
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'ไม่สามารถครอปรูปโปรไฟล์ได้'
      );
    } finally {
      setIsRendering(false);
    }
  };

  const coverScale = naturalSize
    ? getCropCoverScale(
        naturalSize.width,
        naturalSize.height,
        crop.rotation,
        VIEWPORT_PX
      )
    : 1;
  const totalStageScale = coverScale * crop.zoom;
  const previewRatio = PREVIEW_PX / VIEWPORT_PX;
  const isBusy = isSubmitting || isRendering;
  const displayError = errorMessage || localError;
  const zoomPercent = Math.round(crop.zoom * 100);

  return (
    <BaseModal
      isOpen={isOpen && Boolean(file)}
      onClose={() => {
        if (!isBusy) onClose();
      }}
      zIndexClass="z-[60]"
      maxWidthClass="max-w-md"
      heightClass="max-h-[92dvh]"
      closeOnBackdropClick={!isBusy}
      closeOnEsc={!isBusy}
      title="ปรับตำแหน่งและครอปรูปโปรไฟล์"
      subtitle={previewName ? `สำหรับ ${previewName}` : undefined}
      icon={<Crop className="w-4 h-4 text-indigo-600" />}
      bodyClassName="p-4 bg-gradient-to-b from-stone-50/75 via-white/90 to-amber-50/35 space-y-3.5"
      footer={
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => replaceInputRef.current?.click()}
            title="เลือกไฟล์รูปภาพใหม่"
            aria-label="เลือกไฟล์รูปภาพใหม่"
            className="h-9 px-3 rounded-xl bg-white/95 hover:bg-stone-50 disabled:opacity-50 border border-stone-200/90 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span>เปลี่ยนรูป</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="h-9 px-3.5 rounded-xl bg-white/95 hover:bg-stone-50 disabled:opacity-50 border border-stone-200/90 text-xs font-semibold text-slate-600 cursor-pointer transition-colors whitespace-nowrap"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={isBusy || !naturalSize}
              onClick={() => void handleConfirmClick()}
              className="h-9 px-4 rounded-xl ios-primary-btn disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Check className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      }
    >
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleReplacementFilePicked}
        className="hidden"
      />

      {displayError && (
        <div className="p-2.5 rounded-xl bg-rose-50/95 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
          <span className="min-w-0">{displayError}</span>
        </div>
      )}

      {/* Light-Pastel Interactive 1:1 Crop Stage */}
      <div className="flex flex-col items-center gap-2">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onWheel={handleStageWheel}
          role="application"
          aria-label="พื้นที่ลากจัดตำแหน่งและซูมรูปโปรไฟล์"
          style={{ width: STAGE_PX, height: STAGE_PX }}
          className={`relative overflow-hidden rounded-2xl border border-stone-200/90 bg-gradient-to-br from-stone-100/90 via-amber-50/50 to-sky-50/60 select-none touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          {sourceUrl && (
            <img
              ref={imgElementRef}
              src={sourceUrl}
              alt="ตัวอย่างรูปภาพสำหรับครอป"
              draggable={false}
              onLoad={handleImageLoaded}
              onError={() =>
                setLocalError('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองเลือกไฟล์อื่น')
              }
              style={
                naturalSize
                  ? {
                      width: naturalSize.width,
                      height: naturalSize.height,
                      transform: `translate(-50%, -50%) translate3d(${crop.offsetX}px, ${crop.offsetY}px, 0) rotate(${crop.rotation}deg) scale(${totalStageScale})`,
                    }
                  : { opacity: 0 }
              }
              className="absolute left-1/2 top-1/2 max-w-none max-h-none pointer-events-none origin-center"
            />
          )}

          {!naturalSize && !localError && (
            <div className="absolute inset-0 flex items-center justify-center text-indigo-500">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          )}

          {/* Soft Cream Light-Theme Frosted Mask Surrounding 1:1 Crop Frame */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div
              style={{ width: VIEWPORT_PX, height: VIEWPORT_PX }}
              className="relative rounded-2xl border-2 border-indigo-400/90 shadow-[0_0_0_9999px_rgba(250,248,244,0.74)]"
            >
              {/* Rule-of-thirds Hairlines (shown gently while dragging) */}
              <div
                className={`absolute inset-0 rounded-2xl overflow-hidden transition-opacity duration-150 ${
                  isDragging ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/85" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/85" />
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/85" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/85" />
              </div>
            </div>
          </div>
        </div>

        {/* Quiet inline interaction cue */}
        <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
          <Move className="w-3 h-3 text-stone-400 shrink-0" />
          <span>ลากเพื่อจัดตำแหน่ง · เลื่อนล้อเมาส์เพื่อซูม</span>
        </div>
      </div>

      {/* Zoom Slider + Rotate/Reset + Live Mini Avatar Preview */}
      <div className="p-3 rounded-2xl bg-white/85 border border-stone-200/80 space-y-3">
        {/* Zoom Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isBusy || crop.zoom <= MIN_ZOOM}
            onClick={() => handleZoomStep(-ZOOM_STEP)}
            aria-label="ซูมออก"
            title="ซูมออก"
            className="w-8 h-8 rounded-xl bg-stone-50 hover:bg-indigo-50 disabled:opacity-40 border border-stone-200/80 text-slate-600 hover:text-indigo-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.02}
            value={crop.zoom}
            disabled={isBusy || !naturalSize}
            aria-label="ระดับการซูมรูปภาพ"
            onChange={(e) => {
              const nextZoom = Number(e.target.value);
              applyClampedCrop((prev) => ({ ...prev, zoom: nextZoom }));
            }}
            className="flex-1 h-1.5 accent-indigo-500 cursor-pointer"
          />

          <button
            type="button"
            disabled={isBusy || crop.zoom >= MAX_ZOOM}
            onClick={() => handleZoomStep(ZOOM_STEP)}
            aria-label="ซูมเข้า"
            title="ซูมเข้า"
            className="w-8 h-8 rounded-xl bg-stone-50 hover:bg-indigo-50 disabled:opacity-40 border border-stone-200/80 text-slate-600 hover:text-indigo-700 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>

          <span className="w-11 text-right text-[11px] font-mono tabular-nums font-bold text-slate-700 shrink-0">
            {zoomPercent}%
          </span>
        </div>

        {/* Rotate / Reset Controls + Live Final Preview */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy || !naturalSize}
              onClick={() => handleRotate(-90)}
              aria-label="หมุนทวนเข็มนาฬิกา 90 องศา"
              title="หมุนซ้าย 90°"
              className="w-8 h-8 rounded-xl bg-stone-50 hover:bg-indigo-50 disabled:opacity-40 border border-stone-200/80 text-slate-600 hover:text-indigo-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isBusy || !naturalSize}
              onClick={() => handleRotate(90)}
              aria-label="หมุนตามเข็มนาฬิกา 90 องศา"
              title="หมุนขวา 90°"
              className="w-8 h-8 rounded-xl bg-stone-50 hover:bg-indigo-50 disabled:opacity-40 border border-stone-200/80 text-slate-600 hover:text-indigo-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isBusy || !naturalSize}
              onClick={handleReset}
              aria-label="รีเซ็ตตำแหน่งและการหมุน"
              title="รีเซ็ตกรอบภาพ"
              className="w-8 h-8 rounded-xl bg-stone-50 hover:bg-indigo-50 disabled:opacity-40 border border-stone-200/80 text-slate-600 hover:text-indigo-700 flex items-center justify-center cursor-pointer transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <span className="ml-1 text-[11px] font-mono tabular-nums text-stone-500">
              {crop.rotation}°
            </span>
          </div>

          {/* Live 1:1 Studio Avatar Preview */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] text-stone-500">ตัวอย่างจริง</span>
            <div
              style={{ width: PREVIEW_PX, height: PREVIEW_PX }}
              className="relative overflow-hidden rounded-xl border border-indigo-200/80 bg-stone-100 shadow-2xs shrink-0"
            >
              {sourceUrl && naturalSize && (
                <img
                  src={sourceUrl}
                  alt="ตัวอย่างขนาดจริง"
                  draggable={false}
                  style={{
                    width: naturalSize.width,
                    height: naturalSize.height,
                    transform: `translate(-50%, -50%) translate3d(${crop.offsetX * previewRatio}px, ${crop.offsetY * previewRatio}px, 0) rotate(${crop.rotation}deg) scale(${totalStageScale * previewRatio})`,
                  }}
                  className="absolute left-1/2 top-1/2 max-w-none max-h-none pointer-events-none origin-center"
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </BaseModal>
  );
};
