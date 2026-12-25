import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Copy,
  Check,
  Loader2,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  GitCompareArrows,
  PanelRightClose,
  PanelRightOpen,
  Smartphone,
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
import {
  buildFootageSimilarityIndex,
  searchSimilarFootages,
} from '../../utils/footageSimilarityIndex';
import { BaseModal } from '../ui/BaseModal';
import { Modal } from '../ui/Modal';
import { IOSShortcutGuideDrawer } from '../pwa/IOSShortcutGuideDrawer';
import { DirectModalTopBar } from './directModal/DirectModalTopBar';
import { DirectStepLinks } from './directModal/DirectStepLinks';
import { DirectStepDetails } from './directModal/DirectStepDetails';
import { DirectStepTagsAndNotes } from './directModal/DirectStepTagsAndNotes';
import { FootageCompareSidePanel } from './compare/FootageCompareSidePanel';
import {
  FootageDuplicateCompareModal,
  IncomingCompareTarget,
} from './compare/FootageDuplicateCompareModal';

export interface SharedFootageInitialData {
  url: string;
  suggestedTitle: string;
  fallbackNote?: string;
}

interface DirectFootageModalProps {
  sharedInitialData?: SharedFootageInitialData | null;
  onClearSharedInitialData?: () => void;
}

const MODAL_SPRING = {
  type: 'spring' as const,
  stiffness: 330,
  damping: 34,
  mass: 0.85,
};

export const DirectFootageModal: React.FC<DirectFootageModalProps> = ({
  sharedInitialData,
  onClearSharedInitialData,
}) => {
  const {
    isDirectFootageModalOpen,
    setIsDirectFootageModalOpen,
    computedFootage,
    tags,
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

  // Desktop Split-Pane Compare & iOS Shortcut Popover Modal States
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [dismissedAutoExpandKey, setDismissedAutoExpandKey] = useState<string | null>(null);
  const [isIosGuideOpen, setIsIosGuideOpen] = useState(false);

  // Viewport geometry for silky Desktop split-pane & spring height
  const [viewportMetrics, setViewportMetrics] = useState<{
    isDesktop: boolean;
    isXl: boolean;
    height: number;
  }>(() => ({
    isDesktop: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    isXl: typeof window !== 'undefined' ? window.innerWidth >= 1280 : true,
    height: typeof window !== 'undefined' ? window.innerHeight : 820,
  }));

  // Live ResizeObserver height measurement of active step content (zero height warp!)
  const stepContentRef = useRef<HTMLDivElement>(null);
  const [measuredStepHeight, setMeasuredStepHeight] = useState<number>(220);

  // Core Form Fields
  const [title, setTitle] = useState('');
  const [punchlineNote, setPunchlineNote] = useState('');
  const [driveFileUrl, setDriveFileUrl] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');

  // Metadata Fields
  const [durationSec, setDurationSec] = useState<number>(25);
  const [selectedTags, setSelectedTags] = useState<string[]>([STAGING_TAG_ID]);
  const [mascotNotes, setMascotNotes] = useState('');

  // Track Desktop & XL breakpoints + viewport height cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncViewport = () => {
      setViewportMetrics({
        isDesktop: window.innerWidth >= 1024,
        isXl: window.innerWidth >= 1280,
        height: window.innerHeight,
      });
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  // Measure active step inner height smoothly via ResizeObserver
  useEffect(() => {
    if (!isDirectFootageModalOpen) return;
    const el = stepContentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const updateHeight = () => {
      const nextHeight = Math.ceil(el.getBoundingClientRect().height);
      if (nextHeight > 40) {
        setMeasuredStepHeight(nextHeight);
      }
    };

    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isDirectFootageModalOpen, currentStep]);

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

  // High-speed Canonical ID + Thai/EN Trigram Similarity Index (scales to 10,000+ clips)
  const similarityIndex = useMemo(
    () => buildFootageSimilarityIndex(computedFootage),
    [computedFootage]
  );

  // Real-time Duplicate & Similar Footage Detection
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

  const linkSimilarResult = useMemo(() => {
    if (!isDirectFootageModalOpen) return null;
    if (!driveFileUrl.trim() && !originalUrl.trim()) return null;
    return searchSimilarFootages(
      similarityIndex,
      {
        title: '',
        originalUrl,
        driveFileUrl,
      },
      { limit: 15 }
    );
  }, [isDirectFootageModalOpen, similarityIndex, originalUrl, driveFileUrl]);

  const detailsSimilarResult = useMemo(() => {
    if (!isDirectFootageModalOpen) return null;
    if (!title.trim() && !driveFileUrl.trim() && !originalUrl.trim()) return null;
    return searchSimilarFootages(
      similarityIndex,
      {
        title,
        originalUrl,
        driveFileUrl,
        durationSec,
        tags: selectedTags,
      },
      { limit: 20 }
    );
  }, [
    isDirectFootageModalOpen,
    similarityIndex,
    title,
    originalUrl,
    driveFileUrl,
    durationSec,
    selectedTags,
  ]);

  // Unified live match signal for header badge + polite Desktop auto-expand
  const activeSimilarResult =
    currentStep === 1 ? linkSimilarResult : detailsSimilarResult ?? linkSimilarResult;
  const topActiveCandidate = activeSimilarResult?.candidates[0] ?? null;
  const activeMatchCount = activeSimilarResult?.candidates.length ?? 0;

  const autoExpandSignalKey = useMemo(() => {
    if (!topActiveCandidate) return null;
    if (
      topActiveCandidate.level === 'EXACT_MEDIA' ||
      topActiveCandidate.level === 'HIGH_SIMILARITY'
    ) {
      return `${topActiveCandidate.footage.id}:${topActiveCandidate.level}`;
    }
    return null;
  }, [topActiveCandidate]);

  const { isDesktop: isDesktopViewport, isXl: isXlViewport, height: viewportHeight } =
    viewportMetrics;

  // Polite Desktop Auto-Expand: open right compare column when an exact/high match is detected,
  // unless the user explicitly dismissed this match signal.
  useEffect(() => {
    if (!isDirectFootageModalOpen || !isDesktopViewport) return;
    if (!autoExpandSignalKey) return;
    if (dismissedAutoExpandKey === autoExpandSignalKey) return;
    setIsCompareOpen(true);
  }, [
    isDirectFootageModalOpen,
    isDesktopViewport,
    autoExpandSignalKey,
    dismissedAutoExpandKey,
  ]);

  const isDesktopSplitOpen = isDesktopViewport && isCompareOpen;
  const drawerWidthPx = isXlViewport ? 420 : 360;

  // Smooth spring target height on Desktop (zero sudden jump across Steps 1 -> 2 -> 3 or Drawer toggle!)
  const maxDesktopBodyHeight = Math.max(
    420,
    Math.min(580, Math.round(viewportHeight * 0.68))
  );
  const stepperChromeAllowance = 68;
  const minDesktopBodyHeight = isDesktopSplitOpen ? 430 : 280;
  const targetDesktopBodyHeight = Math.min(
    maxDesktopBodyHeight,
    Math.max(minDesktopBodyHeight, measuredStepHeight + stepperChromeAllowance)
  );

  const incomingCompareTarget = useMemo<IncomingCompareTarget>(
    () => ({
      title: title.trim() || getDefaultClipTitle(originalUrl || driveFileUrl),
      originalUrl: originalUrl.trim(),
      driveFileUrl: driveFileUrl.trim(),
      durationSec: durationSec || undefined,
      tags: selectedTags,
      sourceLabel: `นำเข้าฟุตเดี่ยว (~${previewNextId})`,
    }),
    [title, originalUrl, driveFileUrl, durationSec, selectedTags, previewNextId]
  );

  const isInStaging = isFootageInStaging(selectedTags);
  const realTagCount = selectedTags.filter((id) => !isStagingTagId(id)).length;

  const handleToggleCompare = () => {
    setIsCompareOpen((prev) => {
      if (prev && autoExpandSignalKey) {
        setDismissedAutoExpandKey(autoExpandSignalKey);
      }
      return !prev;
    });
  };

  const handleCloseCompare = () => {
    if (autoExpandSignalKey) {
      setDismissedAutoExpandKey(autoExpandSignalKey);
    }
    setIsCompareOpen(false);
  };

  const handleCopyFileName = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(previewFileName);
    setCopiedFileName(true);
    setTimeout(() => setCopiedFileName(false), 1600);
  };

  const goToStep = (newStep: number) => {
    if (newStep === currentStep) return;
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
    setIsCompareOpen(false);
    setDismissedAutoExpandKey(null);
    setIsIosGuideOpen(false);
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

  // GPU-accelerated Horizontal Spring Slide Carousel
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 28 : -28,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
      transition: {
        x: { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.8 },
        opacity: { duration: 0.16 },
      },
    },
    exit: (dir: number) => ({
      x: dir < 0 ? 28 : -28,
      opacity: 0,
      transition: {
        x: { duration: 0.14, ease: [0.4, 0, 1, 1] as const },
        opacity: { duration: 0.12 },
      },
    }),
  };

  const compareToggleTone = isDesktopSplitOpen
    ? 'bg-indigo-50 text-indigo-700 border-indigo-300/90 hover:bg-indigo-100/80'
    : topActiveCandidate?.level === 'EXACT_MEDIA'
    ? 'bg-rose-50 text-rose-700 border-rose-300/90 hover:bg-rose-100/80'
    : topActiveCandidate?.level === 'HIGH_SIMILARITY'
    ? 'bg-amber-50 text-amber-800 border-amber-300/90 hover:bg-amber-100/80'
    : 'bg-white/90 text-slate-700 border-indigo-100/90 hover:bg-indigo-50 hover:text-indigo-700';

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
    <>
      <Modal
        isOpen={isDirectFootageModalOpen}
        onClose={handleClose}
        title="นำเข้าฟุตเดี่ยว"
        fitWidthOnDesktop
        maxWidthClass="max-w-3xl lg:max-w-[95vw]"
        heightClass="max-h-[90dvh] lg:max-h-[88dvh]"
        bodyClassName="p-0 overflow-hidden flex flex-col bg-white/85 wood:bg-[#FFFDF9]"
        badge={
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 ml-1">
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <button
              type="button"
              onClick={handleCopyFileName}
              title={`รหัสจริงจะออกอัตโนมัติตอนบันทึก · ตัวอย่างชื่อไฟล์: ${previewFileName}`}
              aria-label={`คัดลอกชื่อไฟล์ตัวอย่าง ${previewFileName}`}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg hover:bg-indigo-50 text-indigo-700 font-mono tabular-nums font-bold text-xs cursor-pointer select-none whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40"
            >
              <span>~{previewNextId}</span>
              {copiedFileName ? (
                <Check className="w-3 h-3 text-emerald-600" />
              ) : (
                <Copy className="w-3 h-3 text-indigo-400" />
              )}
            </button>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-xs font-medium text-slate-500 whitespace-nowrap">
              {isInStaging ? 'พักรอ' : `${realTagCount} หมวด`}
            </span>
          </div>
        }
        headerRight={
          <div className="flex items-center gap-1.5">
            {/* Desktop-only quiet iOS Shortcuts icon trigger */}
            <button
              type="button"
              onClick={() => setIsIosGuideOpen(true)}
              aria-label="วิธีตั้งปุ่มแชร์ด่วนบน iPhone / iPad (iOS Shortcuts)"
              title="วิธีตั้งปุ่มแชร์ด่วนบน iPhone / iPad"
              className="hidden sm:inline-flex w-8 h-8 rounded-xl bg-white/85 hover:bg-indigo-50 text-slate-500 hover:text-indigo-700 border border-indigo-100/90 shadow-2xs items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40"
            >
              <Smartphone className="w-4 h-4" />
            </button>

            {/* Canonical Compare Toggle (Slides Right Column on Desktop, Opens Sheet on Mobile) */}
            <button
              type="button"
              onClick={handleToggleCompare}
              aria-pressed={isCompareOpen}
              aria-label={
                isDesktopSplitOpen
                  ? 'ซ่อนคอลัมน์เทียบคลังด้านขวา'
                  : 'เปิดเทียบคลังฟุตเทจ'
              }
              title={
                isDesktopSplitOpen
                  ? 'ซ่อนคอลัมน์เทียบคลัง'
                  : 'เปิดคอลัมน์เทียบคลังฟุตเทจด้านขวา'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-xl border text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-2xs shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/40 ${compareToggleTone}`}
            >
              {isDesktopViewport ? (
                isDesktopSplitOpen ? (
                  <PanelRightClose className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <PanelRightOpen className="w-3.5 h-3.5 shrink-0" />
                )
              ) : (
                <GitCompareArrows className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">เทียบคลัง</span>
              {activeMatchCount > 0 && (
                <span className="font-mono tabular-nums text-[11px]">
                  ({activeMatchCount})
                </span>
              )}
            </button>
          </div>
        }
        footer={modalFooter}
      >
        {/* Spring-Animated Height Container (Eliminates 3-Step Height Teleport & Split-Pane Jump!) */}
        <motion.div
          initial={false}
          animate={
            isDesktopViewport ? { height: targetDesktopBodyHeight } : undefined
          }
          transition={MODAL_SPRING}
          className="flex flex-col lg:flex-row flex-1 lg:flex-none min-h-0 overflow-hidden"
        >
          {/* Left Pane: Rock-Solid Fixed Width on Desktop (Never Squashes When Drawer Slides!) */}
          <div className="w-full lg:w-[620px] xl:w-[680px] shrink-0 flex flex-col min-h-0 overflow-hidden bg-gradient-to-b from-sky-50/25 via-white/80 to-pink-50/20">
            <div className="px-4 sm:px-5 pt-3 pb-2 shrink-0">
              <DirectModalTopBar
                currentStep={currentStep}
                onSelectStep={goToStep}
                canProceedToStep2={hasAnyLink}
                canProceedToStep3={hasAnyLink && hasTitle}
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin px-4 sm:px-5 pb-4 pt-1">
              <div ref={stepContentRef}>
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
                        similarResult={linkSimilarResult}
                        onViewFootage={setTraceabilityFootageId}
                        suppressCompareAction={isDesktopSplitOpen}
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
                        similarResult={detailsSimilarResult}
                        onViewFootage={setTraceabilityFootageId}
                        suppressCompareAction={isDesktopSplitOpen}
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
              </div>
            </div>
          </div>

          {/* Right Pane: Silky Framer Motion Slide-Out Drawer (0 <-> 360/420px, Zero Left-Pane Squash!) */}
          <AnimatePresence initial={false}>
            {isDesktopSplitOpen && (
              <motion.div
                key="desktop-compare-drawer"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: drawerWidthPx, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={MODAL_SPRING}
                className="hidden lg:block shrink-0 h-full overflow-hidden"
              >
                <div className="w-[360px] xl:w-[420px] h-full">
                  <FootageCompareSidePanel
                    incoming={incomingCompareTarget}
                    similarityIndex={similarityIndex}
                    allFootage={computedFootage}
                    tags={tags}
                    onViewFootage={setTraceabilityFootageId}
                    onClose={handleCloseCompare}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </Modal>

      {/* Mobile / Tablet Bottom Sheet Compare Modal (< 1024px) */}
      <FootageDuplicateCompareModal
        isOpen={!isDesktopViewport && isCompareOpen}
        onClose={handleCloseCompare}
        incoming={incomingCompareTarget}
        similarityIndex={similarityIndex}
        allFootage={computedFootage}
        tags={tags}
        onViewFootage={setTraceabilityFootageId}
      />

      {/* On-Demand Desktop iOS Shortcuts Guide Modal */}
      <BaseModal
        isOpen={isIosGuideOpen}
        onClose={() => setIsIosGuideOpen(false)}
        icon={<Smartphone className="w-4 h-4 text-indigo-600" />}
        title="ตั้งปุ่มแชร์ด่วนบน iPhone / iPad"
        maxWidthClass="max-w-lg"
        bodyClassName="p-4 bg-white/85"
      >
        <IOSShortcutGuideDrawer defaultExpanded />
      </BaseModal>
    </>
  );
};
