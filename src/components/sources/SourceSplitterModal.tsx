import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle } from 'lucide-react';
import { SplitClipDraft, useCMS } from '../../context/CMSContext';
import { SourcePlatform } from '../../types/source.types';
import { generateNextId } from '../../utils/fileNameGenerator';
import { useEntitySoftPresence } from '../../hooks/useEntitySoftPresence';
import { SoftPresenceBanner } from '../concurrency/SoftPresenceBanner';
import { Modal } from '../ui/Modal';
import { SourceSplitterTopBar } from './sourceSplitter/SourceSplitterTopBar';
import { SourceStepInfo } from './sourceSplitter/SourceStepInfo';
import { SourceStepClips } from './sourceSplitter/SourceStepClips';

export const SourceSplitterModal: React.FC = () => {
  const {
    isSourceSplitterModalOpen,
    setIsSourceSplitterModalOpen,
    activeSourceForSplitting,
    sources,
    computedFootage,
    createSourceWithSplitFootage,
    appendSplitFootageToSource,
  } = useCMS();

  // Step and Slide State (Step 1: ข้อมูลต้นฉบับ, Step 2: รายการช็อต)
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [direction, setDirection] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Source Fields (Brand new SRC-XXXX)
  const [title, setTitle] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [driveFolderUrl, setDriveFolderUrl] = useState('');
  const [platform, setPlatform] = useState<SourcePlatform>('FACEBOOK');
  const [channelOrCreator, setChannelOrCreator] = useState('');
  const [totalDuration, setTotalDuration] = useState('01:30:00');
  const [sourceTags, setSourceTags] = useState<string[]>(['TAG-0003']);

  // Multi-row Split Clips List
  const [clips, setClips] = useState<SplitClipDraft[]>([
    {
      title: '',
      timestampRange: '05:10 - 05:50',
      tags: [],
      mascotNotes: '',
    },
    {
      title: '',
      timestampRange: '18:20 - 19:00',
      tags: [],
      mascotNotes: '',
    },
  ]);

  const initializedSessionKeyRef = useRef<string | null>(null);
  const sourceBaseVersionRef = useRef<number | null>(null);
  const [sourceBaseVersionState, setSourceBaseVersionState] = useState<number | null>(null);

  const activeSourceId = activeSourceForSplitting?.id ?? null;
  const activeSourceVersion =
    typeof activeSourceForSplitting?.version === 'number'
      ? activeSourceForSplitting.version
      : null;

  const { peers: presencePeers } = useEntitySoftPresence({
    entityKind: 'source',
    entityId: activeSourceId,
    mode: 'EDITING',
    enabled: isSourceSplitterModalOpen && Boolean(activeSourceId),
  });

  // Sync state ONLY when modal opens or switches to a different source (never wipe typed clips on Cloud drift)
  useEffect(() => {
    if (!isSourceSplitterModalOpen) {
      initializedSessionKeyRef.current = null;
      sourceBaseVersionRef.current = null;
      setSourceBaseVersionState(null);
      return;
    }

    const sessionKey = activeSourceId || '__NEW_SOURCE__';
    if (initializedSessionKeyRef.current === sessionKey) {
      return;
    }
    initializedSessionKeyRef.current = sessionKey;

    if (activeSourceForSplitting) {
      sourceBaseVersionRef.current = activeSourceVersion;
      setSourceBaseVersionState(activeSourceVersion);
      setTitle(activeSourceForSplitting.title);
      setOriginalUrl(activeSourceForSplitting.originalUrl);
      setDriveFolderUrl(activeSourceForSplitting.driveFolderUrl || '');
      setPlatform(activeSourceForSplitting.platform);
      setChannelOrCreator(activeSourceForSplitting.channelOrCreator || '');
      setTotalDuration(activeSourceForSplitting.totalDuration || '01:30:00');
      setSourceTags([...activeSourceForSplitting.tags]);
      setClips([
        {
          title: '',
          timestampRange: '02:05:10 - 02:05:50',
          tags: [...activeSourceForSplitting.tags],
          mascotNotes: '',
        },
      ]);
      // Jump directly to Step 2 for existing source
      setCurrentStep(2);
      setDirection(1);
    } else {
      sourceBaseVersionRef.current = null;
      setSourceBaseVersionState(null);
      setTitle('');
      setOriginalUrl('');
      setDriveFolderUrl('');
      setPlatform('FACEBOOK');
      setChannelOrCreator('');
      setTotalDuration('01:30:00');
      setSourceTags(['TAG-0003']);
      setClips([
        {
          title: '',
          timestampRange: '05:10 - 05:50',
          tags: [],
          mascotNotes: '',
        },
        {
          title: '',
          timestampRange: '18:20 - 19:00',
          tags: [],
          mascotNotes: '',
        },
      ]);
      setCurrentStep(1);
      setDirection(1);
    }
  }, [activeSourceForSplitting, activeSourceId, activeSourceVersion, isSourceSplitterModalOpen]);

  const hasCloudDrift =
    Boolean(activeSourceForSplitting) &&
    activeSourceVersion !== null &&
    sourceBaseVersionState !== null &&
    activeSourceVersion > sourceBaseVersionState;

  const handleReloadLatestSource = () => {
    if (!activeSourceForSplitting) return;
    setTitle(activeSourceForSplitting.title);
    setOriginalUrl(activeSourceForSplitting.originalUrl);
    setDriveFolderUrl(activeSourceForSplitting.driveFolderUrl || '');
    setPlatform(activeSourceForSplitting.platform);
    setChannelOrCreator(activeSourceForSplitting.channelOrCreator || '');
    setTotalDuration(activeSourceForSplitting.totalDuration || '01:30:00');
    setSourceTags([...activeSourceForSplitting.tags]);
    sourceBaseVersionRef.current = activeSourceVersion;
    setSourceBaseVersionState(activeSourceVersion);
  };

  const nextSourceId = generateNextId(
    'SRC',
    sources.map((s) => s.id)
  );

  const baseFootageIdNumber = (() => {
    let max = 0;
    for (const f of computedFootage) {
      const m = f.id.match(/^FT-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > max) max = n;
      }
    }
    return max;
  })();

  const goToStep = (newStep: number) => {
    setDirection(newStep > currentStep ? 1 : -1);
    setCurrentStep(newStep);
  };

  const handleAddClipRow = () => {
    setClips((prev) => [
      ...prev,
      {
        title: '',
        timestampRange: '',
        tags: activeSourceForSplitting ? [...activeSourceForSplitting.tags] : [],
        mascotNotes: '',
      },
    ]);
  };

  const handleRemoveClipRow = (index: number) => {
    if (clips.length <= 1) return;
    setClips((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleUpdateClipRow = (index: number, updates: Partial<SplitClipDraft>) => {
    setClips((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...updates } : item))
    );
  };

  const handleClose = () => {
    if (isSaving) return;
    setSaveError(null);
    setIsSourceSplitterModalOpen(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isSaving) return;
    const validClips = clips.filter((c) => c.title.trim() !== '');
    if (validClips.length === 0) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      if (activeSourceForSplitting) {
        const expectedVersion =
          typeof sourceBaseVersionRef.current === 'number'
            ? sourceBaseVersionRef.current
            : activeSourceVersion;
        await appendSplitFootageToSource(activeSourceForSplitting.id, validClips, {
          expectedVersion,
        });
      } else {
        if (!title.trim()) return;
        await createSourceWithSplitFootage(
          {
            title: title.trim(),
            originalUrl:
              originalUrl.trim() || 'https://www.facebook.com/watch/live/?v=new_stream',
            platform,
            channelOrCreator: channelOrCreator.trim(),
            totalDuration: totalDuration.trim(),
            tags: sourceTags.length > 0 ? sourceTags : ['TAG-0001'],
            driveFolderUrl: driveFolderUrl.trim(),
            notes: '',
          },
          validClips
        );
      }

      setIsSourceSplitterModalOpen(false);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถออกรหัส FT-xxxx จากฐานข้อมูลกลางได้ กรุณาลองใหม่อีกครั้ง'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Distinctive 100px Horizontal Slide & Fade Carousel
  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 100 : -100,
      opacity: 0,
      filter: 'blur(3px)',
    }),
    center: {
      x: 0,
      opacity: 1,
      filter: 'blur(0px)',
      transition: {
        x: { type: 'spring' as const, stiffness: 280, damping: 26 },
        opacity: { duration: 0.22 },
        filter: { duration: 0.2 },
      },
    },
    exit: (dir: number) => ({
      x: dir < 0 ? 100 : -100,
      opacity: 0,
      filter: 'blur(3px)',
      transition: {
        x: { type: 'spring' as const, stiffness: 280, damping: 26 },
        opacity: { duration: 0.18 },
        filter: { duration: 0.16 },
      },
    }),
  };

  const currentSourceId = activeSourceForSplitting ? activeSourceForSplitting.id : nextSourceId;
  const initialShotOffset = activeSourceForSplitting
    ? activeSourceForSplitting.splitFootageIds.length
    : 0;

  return (
    <Modal
      isOpen={isSourceSplitterModalOpen}
      onClose={handleClose}
      zIndexClass="z-[52]"
      title={activeSourceForSplitting ? `หั่นช็อตเพิ่ม: ${currentSourceId}` : 'หั่นคลิปยาว'}
      subtitle={
        activeSourceForSplitting
          ? `ต้นฉบับ: ${activeSourceForSplitting.title}`
          : 'สร้างต้นฉบับและแยกช็อตฮาเข้าคลัง'
      }
      maxWidthClass="max-w-4xl"
      headerContent={
        <SourceSplitterTopBar
          sourceId={currentSourceId}
          sourceTitle={title}
          originalUrl={originalUrl}
          platform={platform}
          clipCount={clips.length}
          currentStep={currentStep}
          onSelectStep={goToStep}
          isExistingSource={Boolean(activeSourceForSplitting)}
          canProceedToStep2={Boolean(title.trim() && originalUrl.trim())}
        />
      }
    >
      <div className="space-y-4">
        {activeSourceForSplitting && (
          <SoftPresenceBanner
            peers={presencePeers}
            hasCloudDrift={hasCloudDrift}
            cloudVersion={activeSourceForSplitting.version}
            cloudUpdatedAt={activeSourceForSplitting.updatedAt}
            cloudUpdatedByName={activeSourceForSplitting.updatedByName}
            onReloadLatest={handleReloadLatestSource}
          />
        )}

        {saveError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2 text-xs text-rose-900"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span className="font-semibold leading-relaxed">{saveError}</span>
          </div>
        )}

        {/* Sliding Step Carousel Container with 100px Motion Slide */}
        <div className="overflow-hidden relative min-h-[360px] px-1 py-1">
          <AnimatePresence initial={false} custom={direction} mode="wait">
            {currentStep === 1 && (
              <motion.div
                key="source-step-1"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <SourceStepInfo
                  title={title}
                  setTitle={setTitle}
                  originalUrl={originalUrl}
                  setOriginalUrl={setOriginalUrl}
                  driveFolderUrl={driveFolderUrl}
                  setDriveFolderUrl={setDriveFolderUrl}
                  platform={platform}
                  setPlatform={setPlatform}
                  channelOrCreator={channelOrCreator}
                  setChannelOrCreator={setChannelOrCreator}
                  totalDuration={totalDuration}
                  setTotalDuration={setTotalDuration}
                  sourceTags={sourceTags}
                  setSourceTags={setSourceTags}
                  isExistingSource={Boolean(activeSourceForSplitting)}
                  onNext={() => goToStep(2)}
                />
              </motion.div>
            )}

            {currentStep === 2 && (
              <motion.div
                key="source-step-2"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <SourceStepClips
                  clips={clips}
                  baseFootageIdNumber={baseFootageIdNumber}
                  initialShotOffset={initialShotOffset}
                  isSaving={isSaving}
                  onAddClip={handleAddClipRow}
                  onRemoveClip={handleRemoveClipRow}
                  onUpdateClip={handleUpdateClipRow}
                  onBack={() => goToStep(1)}
                  onSubmit={(e) => void handleSubmit(e)}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Modal>
  );
};
