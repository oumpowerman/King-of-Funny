import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Copy,
  Check,
  Layers,
  Loader2,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
} from 'lucide-react';
import { useCMS } from '../../context/CMSContext';
import {
  STAGING_TAG_ID,
  isFootageInStaging,
  isStagingTagId,
  normalizeFootageTags,
} from '../../services/seedData';
import { generateNextId, generateStandardFileName } from '../../utils/fileNameGenerator';
import { detectPlatformFromUrl, getDefaultClipTitle } from '../../utils/platformDetector';
import { findDuplicateFootage } from '../../utils/duplicateDetector';
import { Modal } from '../ui/Modal';
import { DirectModalTopBar } from './directModal/DirectModalTopBar';
import { DirectStepLinks } from './directModal/DirectStepLinks';
import { DirectStepDetails } from './directModal/DirectStepDetails';
import { DirectStepTagsAndNotes } from './directModal/DirectStepTagsAndNotes';

export interface SharedFootageInitialData {
  url: string;
  suggestedTitle: string;
  fallbackNote?: string;
}

interface DirectFootageModalProps {
  sharedInitialData?: SharedFootageInitialData | null;
  onClearSharedInitialData?: () => void;
}

export const DirectFootageModal: React.FC<DirectFootageModalProps> = ({
  sharedInitialData,
  onClearSharedInitialData,
}) => {
  const {
    isDirectFootageModalOpen,
    setIsDirectFootageModalOpen,
    computedFootage,
    addDirectFootage,
    setActiveTab,
    setTraceabilityFootageId,
  } = useCMS();

  // Wizard Navigation State
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [direction, setDirection] = useState<number>(1);
  const [copiedFileName, setCopiedFileName] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Core Form Fields
  const [title, setTitle] = useState('');
  const [punchlineNote, setPunchlineNote] = useState('');
  const [driveFileUrl, setDriveFileUrl] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');

  // Metadata Fields
  const [durationSec, setDurationSec] = useState<number>(25);
  const [selectedTags, setSelectedTags] = useState<string[]>([STAGING_TAG_ID]);
  const [mascotNotes, setMascotNotes] = useState('');

  // Populate fields when launched via Web Share Target
  useEffect(() => {
    if (isDirectFootageModalOpen && sharedInitialData) {
      const incomingUrl = (sharedInitialData.url || '').trim();
      const detected = detectPlatformFromUrl(incomingUrl);
      if (detected?.type === 'GOOGLE_DRIVE') {
        setDriveFileUrl(incomingUrl);
        setOriginalUrl('');
      } else {
        setOriginalUrl(incomingUrl);
        setDriveFileUrl('');
      }

      setTitle(sharedInitialData.suggestedTitle || '');
      setMascotNotes(sharedInitialData.fallbackNote || '');
      setCurrentStep(1);
    }
  }, [isDirectFootageModalOpen, sharedInitialData]);

  // Auto-ID & File Name Calculation
  const previewNextId = generateNextId(
    'FT',
    computedFootage.map((f) => f.id)
  );
  const previewFileName = generateStandardFileName(
    previewNextId,
    title || getDefaultClipTitle(originalUrl || driveFileUrl)
  );

  // Validation States
  const hasTitle = Boolean(title.trim());
  const hasDriveUrl = Boolean(driveFileUrl.trim());
  const hasOriginalUrl = Boolean(originalUrl.trim());
  const hasAnyLink = hasDriveUrl || hasOriginalUrl;
  const canSubmit = hasTitle && hasAnyLink;

  // Real-time Duplicate Footage Detection
  const linkDuplicateMatch = useMemo(() => {
    if (!driveFileUrl.trim() && !originalUrl.trim()) return null;
    return findDuplicateFootage(computedFootage, {
      originalUrl,
      driveFileUrl,
    });
  }, [computedFootage, originalUrl, driveFileUrl]);

  const titleDuplicateMatch = useMemo(() => {
    if (!title.trim() && !driveFileUrl.trim() && !originalUrl.trim()) return null;
    return findDuplicateFootage(computedFootage, {
      title,
      originalUrl,
      driveFileUrl,
    });
  }, [computedFootage, title, originalUrl, driveFileUrl]);

  const isInStaging = isFootageInStaging(selectedTags);
  const realTagCount = selectedTags.filter((id) => !isStagingTagId(id)).length;

  const handleCopyFileName = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(previewFileName);
    setCopiedFileName(true);
    setTimeout(() => setCopiedFileName(false), 1600);
  };

  const goToStep = (newStep: number) => {
    setDirection(newStep > currentStep ? 1 : -1);
    setCurrentStep(newStep);
  };

  const handleSuggestedTitle = (suggested: string) => {
    if (suggested && !title.trim()) {
      setTitle(suggested);
    }
  };

  const handleReset = () => {
    setTitle('');
    setPunchlineNote('');
    setDriveFileUrl('');
    setOriginalUrl('');
    setDurationSec(25);
    setSelectedTags([STAGING_TAG_ID]);
    setMascotNotes('');
    setSaveError(null);
    setIsSaving(false);
    setCurrentStep(1);
    setDirection(1);
    onClearSharedInitialData?.();
  };

  const handleClose = () => {
    if (isSaving) return;
    handleReset();
    setIsDirectFootageModalOpen(false);
  };

  // Quick Save from Step 1 or Step 2 (awaits server-allocated FT-xxxx ID; fail-closed on error)
  const handleQuickSave = async () => {
    if (!hasAnyLink || isSaving) return;

    const finalTitle =
      title.trim() || getDefaultClipTitle(originalUrl.trim() || driveFileUrl.trim());
    const detected = detectPlatformFromUrl(originalUrl.trim() || driveFileUrl.trim());
    const autoNote =
      mascotNotes.trim() ||
      (!hasDriveUrl && detected
        ? `บันทึกด่วนจาก ${detected.name} (รอดาวน์โหลดฝากลิงก์ Google Drive)`
        : '');

    setIsSaving(true);
    setSaveError(null);
    try {
      await addDirectFootage({
        title: finalTitle,
        originalUrl: originalUrl.trim(),
        tags: normalizeFootageTags(selectedTags),
        driveFileUrl: driveFileUrl.trim(),
        punchlineNote: punchlineNote.trim(),
        mascotNotes: autoNote,
        durationSec: durationSec || 25,
      });

      if (!hasDriveUrl) {
        setActiveTab('FOOTAGE_LIBRARY');
      }

      handleReset();
      setIsDirectFootageModalOpen(false);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถออกรหัส FT-xxxx และบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSubmit || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      await addDirectFootage({
        title: title.trim(),
        originalUrl: originalUrl.trim(),
        tags: normalizeFootageTags(selectedTags),
        driveFileUrl: driveFileUrl.trim(),
        punchlineNote: punchlineNote.trim(),
        mascotNotes: mascotNotes.trim(),
        durationSec: durationSec || 25,
      });

      if (!hasDriveUrl) {
        setActiveTab('FOOTAGE_LIBRARY');
      }

      handleReset();
      setIsDirectFootageModalOpen(false);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถออกรหัส FT-xxxx และบันทึกข้อมูลได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // GPU-accelerated Horizontal Slide & Fade Carousel (zero filter/layout conflict)
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 36 : -36,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
      transition: {
        x: { type: 'spring' as const, stiffness: 360, damping: 32 },
        opacity: { duration: 0.16 },
      },
    },
    exit: (dir: number) => ({
      x: dir < 0 ? 36 : -36,
      opacity: 0,
      transition: {
        x: { duration: 0.14, ease: [0.4, 0, 1, 1] as const },
        opacity: { duration: 0.12 },
      },
    }),
  };

  const modalFooter = (
    <div className="w-full flex items-center justify-between gap-2">
      {currentStep > 1 ? (
        <button
          type="button"
          onClick={() => goToStep(currentStep - 1)}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/80 rounded-xl cursor-pointer shrink-0 whitespace-nowrap transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span>กลับ</span>
        </button>
      ) : (
        <div />
      )}

      <div className="flex items-center gap-2 ml-auto">
        {currentStep < 3 && (
          <>
            <button
              type="button"
              disabled={!hasAnyLink || isSaving}
              onClick={() => void handleQuickSave()}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap ${
                hasAnyLink && !isSaving
                  ? 'bg-pink-50/90 hover:bg-pink-100/85 text-pink-700 border-pink-200/90 shadow-2xs cursor-pointer'
                  : 'bg-slate-100/80 text-slate-400 border-slate-200/80 cursor-not-allowed'
              }`}
              title="บันทึกเข้าคลังทันที (ออกรหัส FT จริงจากเซิร์ฟเวอร์อัตโนมัติ)"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{isSaving ? 'กำลังจองรหัส...' : 'บันทึกด่วน'}</span>
            </button>

            <button
              type="button"
              disabled={(currentStep === 1 ? !hasAnyLink : !hasTitle) || isSaving}
              onClick={() => goToStep(currentStep + 1)}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap ${
                (currentStep === 1 ? hasAnyLink : hasTitle) && !isSaving
                  ? 'ios-primary-btn text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200/70 cursor-not-allowed'
              }`}
            >
              <span>ถัดไป</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </>
        )}

        {currentStep === 3 && (
          <motion.button
            type="button"
            disabled={!canSubmit || isSaving}
            onClick={() => void handleSubmit()}
            whileHover={canSubmit && !isSaving ? { scale: 1.01 } : undefined}
            whileTap={canSubmit && !isSaving ? { scale: 0.98 } : undefined}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap ${
              canSubmit && !isSaving
                ? 'ios-primary-btn text-white cursor-pointer'
                : 'bg-slate-100 text-slate-400 border border-slate-200/70 cursor-not-allowed'
            }`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                <span>กำลังออกรหัสและบันทึก...</span>
              </>
            ) : hasDriveUrl ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>บันทึกพร้อมใช้</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                <span>บันทึกเข้าคิว</span>
              </>
            )}
          </motion.button>
        )}
      </div>
    </div>
  );

  return (
    <Modal
      isOpen={isDirectFootageModalOpen}
      onClose={handleClose}
      title="นำเข้าฟุตเดี่ยว"
      maxWidthClass="max-w-xl"
      heightClass="h-[82dvh] sm:h-[620px] max-h-[90dvh] sm:max-h-[85dvh]"
      bodyClassName="p-3.5 sm:p-5 bg-gradient-to-b from-sky-50/30 via-white/75 to-pink-50/30"
      badge={
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopyFileName}
            title={`รหัสจริงจะออกอัตโนมัติตอนบันทึก · ตัวอย่างชื่อไฟล์: ${previewFileName}`}
            aria-label={`คัดลอกชื่อไฟล์ตัวอย่าง ${previewFileName}`}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-sky-50 via-indigo-50 to-pink-50 hover:from-sky-100 hover:to-pink-100 text-indigo-700 border border-indigo-200/80 font-mono tabular-nums font-bold text-[11px] cursor-pointer select-none whitespace-nowrap transition-colors"
          >
            <span>~{previewNextId}</span>
            {copiedFileName ? (
              <Check className="w-2.5 h-2.5 text-emerald-600" />
            ) : (
              <Copy className="w-2.5 h-2.5 text-indigo-400" />
            )}
          </button>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold border whitespace-nowrap ${
              isInStaging
                ? 'bg-white/85 text-slate-600 border-indigo-100/90'
                : 'bg-sky-50/90 text-indigo-700 border-sky-200/80'
            }`}
          >
            <Layers className="w-2.5 h-2.5 shrink-0 text-indigo-400" />
            <span>{isInStaging ? 'พักรอ' : `${realTagCount} หมวด`}</span>
          </span>
        </div>
      }
      headerContent={
        <DirectModalTopBar
          currentStep={currentStep}
          onSelectStep={goToStep}
          canProceedToStep2={hasAnyLink}
          canProceedToStep3={hasAnyLink && hasTitle}
        />
      }
      footer={modalFooter}
    >
      {saveError && (
        <div
          role="alert"
          className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2 text-xs text-rose-900"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="font-semibold leading-relaxed">{saveError}</span>
        </div>
      )}
      <AnimatePresence initial={false} custom={direction} mode="wait">
        {currentStep === 1 && (
          <motion.div
            key="step-1"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <DirectStepLinks
              originalUrl={originalUrl}
              setOriginalUrl={setOriginalUrl}
              driveFileUrl={driveFileUrl}
              setDriveFileUrl={setDriveFileUrl}
              duplicateMatch={linkDuplicateMatch}
              onViewFootage={setTraceabilityFootageId}
              onSuggestedTitle={handleSuggestedTitle}
            />
          </motion.div>
        )}

        {currentStep === 2 && (
          <motion.div
            key="step-2"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <DirectStepDetails
              title={title}
              setTitle={setTitle}
              punchlineNote={punchlineNote}
              setPunchlineNote={setPunchlineNote}
              durationSec={durationSec}
              setDurationSec={setDurationSec}
              previewFileName={previewFileName}
              duplicateMatch={titleDuplicateMatch}
              onViewFootage={setTraceabilityFootageId}
              onNext={() => goToStep(3)}
            />
          </motion.div>
        )}

        {currentStep === 3 && (
          <motion.div
            key="step-3"
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <DirectStepTagsAndNotes
              selectedTags={selectedTags}
              setSelectedTags={setSelectedTags}
              mascotNotes={mascotNotes}
              setMascotNotes={setMascotNotes}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
};
