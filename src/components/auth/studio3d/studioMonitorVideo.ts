import * as THREE from 'three';

export const DEFAULT_STUDIO_MONITOR_VIDEO_SRC = '/assets/studio-monitor-intro.mp4';

export interface StudioMonitorVideoHandle {
  setShouldPlay: (shouldPlay: boolean) => void;
  setHoverBoost: (hovered: boolean) => void;
  dispose: () => void;
}

interface StudioMonitorVideoParams {
  screenMat: THREE.MeshStandardMaterial;
  fallbackTexture: THREE.CanvasTexture;
  videoSrc: string;
  maxAnisotropy: number;
  initialShouldPlay: boolean;
}

const BASE_SCREEN_EMISSIVE = 0.56;
const VIDEO_SCREEN_EMISSIVE = 0.62;
const VIDEO_HOVER_EMISSIVE = 0.72;

/**
 * Manages a muted looping MP4 VideoTexture on the 3D studio monitor screen.
 * Keeps the procedural CanvasTexture visible until the first video frame is ready
 * (zero black frames), pauses automatically when off-view/hidden, and disposes cleanly.
 */
export function createStudioMonitorVideoController({
  screenMat,
  fallbackTexture,
  videoSrc,
  maxAnisotropy,
  initialShouldPlay,
}: StudioMonitorVideoParams): StudioMonitorVideoHandle {
  let disposed = false;
  let shouldPlay = initialShouldPlay;
  let isVideoActive = false;
  let isHovered = false;
  let hasFailed = false;
  let gestureRetryAttached = false;

  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');

  const videoTexture = new THREE.VideoTexture(video);
  videoTexture.colorSpace = THREE.SRGBColorSpace;
  videoTexture.minFilter = THREE.LinearFilter;
  videoTexture.magFilter = THREE.LinearFilter;
  videoTexture.generateMipmaps = false;
  videoTexture.anisotropy = maxAnisotropy;

  const syncMaterialEmissive = () => {
    if (disposed) return;
    if (isVideoActive) {
      screenMat.emissiveIntensity = isHovered
        ? VIDEO_HOVER_EMISSIVE
        : VIDEO_SCREEN_EMISSIVE;
    } else {
      screenMat.emissiveIntensity = BASE_SCREEN_EMISSIVE;
    }
  };

  const applyFallbackTexture = () => {
    if (disposed) return;
    isVideoActive = false;
    if (screenMat.map !== fallbackTexture || screenMat.emissiveMap !== fallbackTexture) {
      screenMat.map = fallbackTexture;
      screenMat.emissiveMap = fallbackTexture;
      screenMat.needsUpdate = true;
    }
    syncMaterialEmissive();
  };

  const activateVideoTextureIfReady = () => {
    if (disposed || hasFailed || !shouldPlay) return;
    if (
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      video.videoWidth > 0 &&
      video.videoHeight > 0
    ) {
      if (!isVideoActive) {
        isVideoActive = true;
        screenMat.map = videoTexture;
        screenMat.emissiveMap = videoTexture;
        screenMat.needsUpdate = true;
      }
      syncMaterialEmissive();
    }
  };

  const detachGestureRetry = () => {
    if (!gestureRetryAttached) return;
    gestureRetryAttached = false;
    window.removeEventListener('pointerdown', handleGestureRetry);
    window.removeEventListener('keydown', handleGestureRetry);
  };

  const handleGestureRetry = () => {
    detachGestureRetry();
    attemptPlay();
  };

  const attachGestureRetry = () => {
    if (gestureRetryAttached || disposed || hasFailed) return;
    gestureRetryAttached = true;
    window.addEventListener('pointerdown', handleGestureRetry, { passive: true });
    window.addEventListener('keydown', handleGestureRetry, { passive: true });
  };

  const attemptPlay = () => {
    if (disposed || hasFailed) return;
    if (!shouldPlay || document.visibilityState !== 'visible') {
      if (!video.paused) {
        video.pause();
      }
      return;
    }

    if (!video.src) {
      video.src = videoSrc;
      video.load();
    }

    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (disposed) return;
          detachGestureRetry();
          activateVideoTextureIfReady();
        })
        .catch(() => {
          // Autoplay may be deferred by strict browser settings until first interaction;
          // keep fallback CanvasTexture visible and retry quietly on first gesture.
          if (!disposed && shouldPlay) {
            attachGestureRetry();
          }
        });
    } else {
      activateVideoTextureIfReady();
    }
  };

  const handleFrameReady = () => {
    if (disposed || hasFailed) return;
    if (shouldPlay && !video.paused) {
      activateVideoTextureIfReady();
    } else if (shouldPlay && document.visibilityState === 'visible') {
      attemptPlay();
    }
  };

  const handlePlaying = () => {
    if (disposed || hasFailed) return;
    detachGestureRetry();
    activateVideoTextureIfReady();
  };

  const handleError = () => {
    hasFailed = true;
    detachGestureRetry();
    applyFallbackTexture();
  };

  const handleVisibilityChange = () => {
    if (disposed || hasFailed) return;
    if (document.visibilityState === 'visible' && shouldPlay) {
      attemptPlay();
    } else if (!video.paused) {
      video.pause();
    }
  };

  video.addEventListener('loadeddata', handleFrameReady);
  video.addEventListener('canplay', handleFrameReady);
  video.addEventListener('playing', handlePlaying);
  video.addEventListener('error', handleError);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  if (shouldPlay && videoSrc) {
    video.src = videoSrc;
    attemptPlay();
  }

  return {
    setShouldPlay(nextShouldPlay: boolean) {
      if (disposed || shouldPlay === nextShouldPlay) return;
      shouldPlay = nextShouldPlay;
      if (shouldPlay) {
        if (!hasFailed && videoSrc) {
          attemptPlay();
        }
      } else {
        detachGestureRetry();
        if (!video.paused) {
          video.pause();
        }
      }
    },
    setHoverBoost(hovered: boolean) {
      if (disposed || isHovered === hovered) return;
      isHovered = hovered;
      syncMaterialEmissive();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      detachGestureRetry();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      video.removeEventListener('loadeddata', handleFrameReady);
      video.removeEventListener('canplay', handleFrameReady);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('error', handleError);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore media teardown errors during unmount
      }
      videoTexture.dispose();
    },
  };
}
