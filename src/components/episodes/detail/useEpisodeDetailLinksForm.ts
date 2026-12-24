import React, { useEffect, useRef, useState } from 'react';
import { Episode } from '../../../types/episode.types';
import { extractGoogleDriveFileId } from '../../../services/driveScannerService';
import { hasRealMasterDriveLink } from '../../../utils/episodeValidator';
import { normalizeAndValidateMasterLinkUrl } from './EpisodeMasterLinksForm';

interface UseEpisodeDetailLinksFormParams {
  episode: Episode | null | undefined;
  updateEpisodeMasterInfo: (
    episodeId: string,
    updates: Partial<Episode['masterVideoInfo']>,
    options?: { expectedVersion?: number | null }
  ) => void;
  onTriggerGlobalSavedNotice: () => void;
}

export function useEpisodeDetailLinksForm({
  episode,
  updateEpisodeMasterInfo,
  onTriggerGlobalSavedNotice,
}: UseEpisodeDetailLinksFormParams) {
  const [masterDriveUrl, setMasterDriveUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [tiktokUrl, setTiktokUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [performanceNote, setPerformanceNote] = useState('');
  const [linksSavedNotice, setLinksSavedNotice] = useState(false);
  const [linksValidationError, setLinksValidationError] = useState<string | null>(
    null
  );
  const linksSavedTimerRef = useRef<number | null>(null);

  const episodeId = episode?.id || null;
  const masterDriveUrlFromEp = episode?.masterVideoInfo?.masterDriveUrl || '';
  const youtubeUrlFromEp = episode?.masterVideoInfo?.youtubeUrl || '';
  const facebookUrlFromEp = episode?.masterVideoInfo?.facebookUrl || '';
  const tiktokUrlFromEp = episode?.masterVideoInfo?.tiktokUrl || '';
  const instagramUrlFromEp = episode?.masterVideoInfo?.instagramUrl || '';
  const performanceNoteFromEp =
    episode?.masterVideoInfo?.performanceNote || '';

  useEffect(() => {
    return () => {
      if (linksSavedTimerRef.current !== null) {
        window.clearTimeout(linksSavedTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!episodeId) return;
    setMasterDriveUrl(masterDriveUrlFromEp);
    setYoutubeUrl(youtubeUrlFromEp);
    setFacebookUrl(facebookUrlFromEp);
    setTiktokUrl(tiktokUrlFromEp);
    setInstagramUrl(instagramUrlFromEp);
    setPerformanceNote(performanceNoteFromEp);
  }, [
    episodeId,
    masterDriveUrlFromEp,
    youtubeUrlFromEp,
    facebookUrlFromEp,
    tiktokUrlFromEp,
    instagramUrlFromEp,
    performanceNoteFromEp,
  ]);

  const resetLinksNotices = () => {
    setLinksSavedNotice(false);
    setLinksValidationError(null);
  };

  const resetLinksDraftsFromEpisode = () => {
    setMasterDriveUrl(masterDriveUrlFromEp);
    setYoutubeUrl(youtubeUrlFromEp);
    setFacebookUrl(facebookUrlFromEp);
    setTiktokUrl(tiktokUrlFromEp);
    setInstagramUrl(instagramUrlFromEp);
    setPerformanceNote(performanceNoteFromEp);
  };

  const hasUnsavedMasterLinks = Boolean(
    episode &&
      (masterDriveUrl !== masterDriveUrlFromEp ||
        youtubeUrl !== youtubeUrlFromEp ||
        facebookUrl !== facebookUrlFromEp ||
        tiktokUrl !== tiktokUrlFromEp ||
        instagramUrl !== instagramUrlFromEp ||
        performanceNote !== performanceNoteFromEp)
  );

  const triggerLinksSavedNotice = () => {
    setLinksSavedNotice(true);
    if (linksSavedTimerRef.current !== null) {
      window.clearTimeout(linksSavedTimerRef.current);
    }
    linksSavedTimerRef.current = window.setTimeout(() => {
      setLinksSavedNotice(false);
      linksSavedTimerRef.current = null;
    }, 2600);
  };

  const handleSaveMasterLinks = (
    e: React.FormEvent,
    expectedVersion?: number | null
  ) => {
    e.preventDefault();
    if (!episode) return;
    setLinksValidationError(null);

    const driveCheck = normalizeAndValidateMasterLinkUrl(
      masterDriveUrl,
      'Google Drive'
    );
    const ytCheck = normalizeAndValidateMasterLinkUrl(youtubeUrl, 'YouTube');
    const fbCheck = normalizeAndValidateMasterLinkUrl(facebookUrl, 'Facebook');
    const ttCheck = normalizeAndValidateMasterLinkUrl(tiktokUrl, 'TikTok');
    const igCheck = normalizeAndValidateMasterLinkUrl(instagramUrl, 'Instagram');

    const failedCheck = [driveCheck, ytCheck, fbCheck, ttCheck, igCheck].find(
      (c) => !c.ok
    );
    if (failedCheck) {
      setLinksValidationError(failedCheck.error || 'รูปแบบลิงก์ไม่ถูกต้อง');
      return;
    }

    const normalizedDriveUrl = driveCheck.value;
    const normalizedNote = performanceNote.trim();
    setMasterDriveUrl(normalizedDriveUrl);
    setYoutubeUrl(ytCheck.value);
    setFacebookUrl(fbCheck.value);
    setTiktokUrl(ttCheck.value);
    setInstagramUrl(igCheck.value);
    setPerformanceNote(normalizedNote);

    const prevDriveUrl = (episode.masterVideoInfo?.masterDriveUrl || '').trim();
    const prevDriveFileId = (
      episode.masterVideoInfo?.masterDriveFileId || ''
    ).trim();
    const didDriveUrlChange = normalizedDriveUrl !== prevDriveUrl;

    let masterMediaPatch: Partial<Episode['masterVideoInfo']> = {};
    if (didDriveUrlChange) {
      if (!normalizedDriveUrl || !hasRealMasterDriveLink(normalizedDriveUrl)) {
        masterMediaPatch = {
          masterDriveFileId: '',
          masterVideoFileName: '',
          masterSizeBytes: 0,
          masterUpdatedAt: '',
        };
      } else {
        const extractedId = extractGoogleDriveFileId(normalizedDriveUrl) || '';
        const isDifferentFile =
          !prevDriveFileId || extractedId !== prevDriveFileId;
        masterMediaPatch = isDifferentFile
          ? {
              masterDriveFileId: extractedId,
              masterVideoFileName: '',
              masterSizeBytes: 0,
              masterUpdatedAt: new Date().toISOString(),
            }
          : { masterDriveFileId: extractedId };
      }
    }

    updateEpisodeMasterInfo(
      episode.id,
      {
        masterDriveUrl: normalizedDriveUrl,
        ...masterMediaPatch,
        youtubeUrl: ytCheck.value,
        facebookUrl: fbCheck.value,
        tiktokUrl: ttCheck.value,
        instagramUrl: igCheck.value,
        viewsCount: episode.masterVideoInfo?.viewsCount || 0,
        performanceNote: normalizedNote,
      },
      { expectedVersion }
    );
    triggerLinksSavedNotice();
    onTriggerGlobalSavedNotice();
  };

  const makeLinkInputHandler =
    (setter: React.Dispatch<React.SetStateAction<string>>) => (val: string) => {
      setter(val);
      setLinksValidationError(null);
      setLinksSavedNotice(false);
    };

  return {
    masterDriveUrl,
    setMasterDriveUrl,
    youtubeUrl,
    setYoutubeUrl,
    facebookUrl,
    setFacebookUrl,
    tiktokUrl,
    setTiktokUrl,
    instagramUrl,
    setInstagramUrl,
    performanceNote,
    setPerformanceNote,
    linksSavedNotice,
    linksValidationError,
    hasUnsavedMasterLinks,
    resetLinksNotices,
    resetLinksDraftsFromEpisode,
    handleSaveMasterLinks,
    makeLinkInputHandler,
  };
}
