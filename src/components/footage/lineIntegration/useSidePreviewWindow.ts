import { useCallback, useEffect, useState } from 'react';
import { openUrlInReusableSidePopup } from '../../../utils/sidePreviewPopup';

export interface PopupBlockedState {
  footageId?: string;
  url: string;
}

export function useSidePreviewWindow(isModalOpen: boolean) {
  const [activePreviewFootageId, setActivePreviewFootageId] = useState<
    string | null
  >(null);
  const [popupBlocked, setPopupBlocked] = useState<PopupBlockedState | null>(
    null
  );

  useEffect(() => {
    if (!isModalOpen) {
      setActivePreviewFootageId(null);
      setPopupBlocked(null);
    }
  }, [isModalOpen]);

  const openSidePreview = useCallback(
    (rawUrl?: string | null, footageId?: string) => {
      const result = openUrlInReusableSidePopup(rawUrl);
      if (result.status === 'INVALID_URL') {
        return;
      }

      if (result.status === 'BLOCKED') {
        setPopupBlocked({ footageId, url: result.url });
        return;
      }

      setPopupBlocked(null);
      if (footageId) {
        setActivePreviewFootageId(footageId);
      }
    },
    []
  );

  const dismissPopupBlocked = useCallback(() => {
    setPopupBlocked(null);
  }, []);

  return {
    activePreviewFootageId,
    popupBlocked,
    openSidePreview,
    dismissPopupBlocked,
  };
}
