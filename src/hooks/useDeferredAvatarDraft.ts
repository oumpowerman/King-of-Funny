import { useCallback, useEffect, useRef, useState } from 'react';
import { AvatarCropConfirmResult } from '../components/ui/AvatarCropConfirmModal';
import { DeferredAvatarDraft } from '../utils/avatarImageProcessor';

/**
 * Manages a local cropped avatar draft in memory without uploading to Cloud
 * until the parent form is actually submitted. Always revokes previous
 * `blob:` preview URLs on replace, clear, or unmount.
 */
export function useDeferredAvatarDraft() {
  const [draft, setDraft] = useState<DeferredAvatarDraft | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const revokeUrl = (url: string | null) => {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  };

  const setFromCropResult = useCallback((result: AvatarCropConfirmResult) => {
    const nextUrl = URL.createObjectURL(result.processed.blob);
    revokeUrl(previewUrlRef.current);
    previewUrlRef.current = nextUrl;
    setDraft({
      sourceFile: result.sourceFile,
      crop: result.crop,
      processed: result.processed,
      previewUrl: nextUrl,
    });
  }, []);

  const clearDraft = useCallback(() => {
    revokeUrl(previewUrlRef.current);
    previewUrlRef.current = null;
    setDraft(null);
  }, []);

  useEffect(() => {
    return () => {
      revokeUrl(previewUrlRef.current);
      previewUrlRef.current = null;
    };
  }, []);

  return {
    draft,
    previewUrl: draft?.previewUrl ?? null,
    setFromCropResult,
    clearDraft,
  };
}
