import * as THREE from 'three';

export interface MonitorScreenTextureHandle {
  texture: THREE.CanvasTexture;
  updateBrand: (channelName: string, channelSubtitle: string, logoSrc?: string) => void;
  setHoverBoost: (hovered: boolean) => void;
  dispose: () => void;
}

export interface LiveDeskClockHandle {
  texture: THREE.CanvasTexture;
  syncTime: (date: Date) => void;
  dispose: () => void;
}

/**
 * Generates two Pixar-inspired warm stylized character portrait canvases matching the logo's wall frames.
 */
export function createWallPortraitTexture(
  variant: 'explorer' | 'host',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (variant === 'explorer') {
      const bg = ctx.createLinearGradient(0, 0, 0, 640);
      bg.addColorStop(0, '#36689b');
      bg.addColorStop(0.5, '#6d9ec8');
      bg.addColorStop(1, '#e6b173');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 640);

      const halo = ctx.createRadialGradient(256, 260, 20, 256, 260, 220);
      halo.addColorStop(0, 'rgba(255, 238, 196, 0.36)');
      halo.addColorStop(1, 'rgba(255, 238, 196, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, 512, 640);

      ctx.fillStyle = '#29496e';
      ctx.beginPath();
      ctx.ellipse(256, 610, 200, 165, 0, Math.PI, 0);
      ctx.fill();

      ctx.fillStyle = '#a45732';
      ctx.beginPath();
      ctx.ellipse(256, 456, 108, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 205, 165, 0.28)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(256, 466, 74, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();

      const skinGrad = ctx.createRadialGradient(232, 290, 18, 256, 320, 120);
      skinGrad.addColorStop(0, '#f4bfa0');
      skinGrad.addColorStop(0.75, '#e29e78');
      skinGrad.addColorStop(1, '#c67c59');
      ctx.fillStyle = skinGrad;
      ctx.beginPath();
      ctx.ellipse(256, 320, 84, 104, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(232, 112, 82, 0.32)';
      ctx.beginPath();
      ctx.ellipse(212, 344, 24, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(300, 344, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      [226, 286].forEach((ex) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, 308, 15, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3b2419';
        ctx.beginPath();
        ctx.arc(ex + 2, 309, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#180f0b';
        ctx.beginPath();
        ctx.arc(ex + 2, 309, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 6, 304, 3.8, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = '#472a1c';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(204, 282);
      ctx.quadraticCurveTo(226, 272, 244, 282);
      ctx.moveTo(268, 280);
      ctx.quadraticCurveTo(286, 268, 308, 278);
      ctx.stroke();

      ctx.fillStyle = '#c59258';
      ctx.beginPath();
      ctx.ellipse(256, 224, 144, 36, -0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ab7942';
      ctx.beginPath();
      ctx.roundRect(172, 134, 168, 92, [54, 54, 16, 16]);
      ctx.fill();
      ctx.fillStyle = '#5c341d';
      ctx.fillRect(176, 200, 160, 16);
    } else {
      const bg = ctx.createLinearGradient(0, 0, 0, 640);
      bg.addColorStop(0, '#78b597');
      bg.addColorStop(1, '#44745d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 640);

      const spot = ctx.createRadialGradient(256, 270, 24, 256, 270, 240);
      spot.addColorStop(0, 'rgba(235, 255, 242, 0.3)');
      spot.addColorStop(1, 'rgba(235, 255, 242, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, 512, 640);

      ctx.fillStyle = '#2d473b';
      ctx.beginPath();
      ctx.ellipse(256, 624, 206, 174, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#faf6f0';
      ctx.beginPath();
      ctx.moveTo(206, 480);
      ctx.lineTo(256, 576);
      ctx.lineTo(306, 480);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e5aa85';
      ctx.fillRect(228, 418, 56, 70);
      const faceGrad = ctx.createRadialGradient(236, 290, 20, 256, 320, 124);
      faceGrad.addColorStop(0, '#f8cbb0');
      faceGrad.addColorStop(0.75, '#e8ac89');
      faceGrad.addColorStop(1, '#cd8a67');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(256, 318, 84, 106, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#241814';
      ctx.beginPath();
      ctx.ellipse(256, 224, 96, 66, 0.08, Math.PI, 0);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(186, 272, 24, 52, -0.15, 0, Math.PI * 2);
      ctx.ellipse(326, 272, 24, 52, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 226, 198, 0.22)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(248, 226, 58, 1.15 * Math.PI, 1.75 * Math.PI);
      ctx.stroke();

      [226, 286].forEach((ex) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ex, 306, 15, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2f1f19';
        ctx.beginPath();
        ctx.arc(ex, 307, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 4, 302, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.strokeStyle = '#8b4638';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(256, 354, 30, 0.16 * Math.PI, 0.84 * Math.PI);
      ctx.stroke();
    }

    const vig = ctx.createRadialGradient(256, 310, 120, 256, 320, 380);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14,12,24,0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 512, 640);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates a live digital studio desk clock CanvasTexture displaying local HH:MM in warm amber LEDs.
 */
export function createLiveDeskClockTexture(maxAnisotropy: number): LiveDeskClockHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let lastMinuteKey = '';

  const syncTime = (date: Date) => {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    const key = `${hh}:${mm}`;
    if (key === lastMinuteKey || !ctx) return;
    lastMinuteKey = key;

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 512, 192);

    const glow = ctx.createRadialGradient(256, 96, 12, 256, 96, 210);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
    glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 192);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffb347';
    ctx.font = '700 108px "JetBrains Mono", monospace';
    ctx.fillText(key, 256, 98);

    ctx.fillStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('ON AIR · STUDIO', 256, 166);

    texture.needsUpdate = true;
  };

  syncTime(new Date());

  return {
    texture,
    syncTime,
    dispose() {
      texture.dispose();
    },
  };
}

/**
 * Generates a soft radial glow texture for warm floating dust motes in the lamp beam.
 */
export function createDustParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 236, 192, 0.96)');
    grad.addColorStop(0.42, 'rgba(255, 194, 114, 0.45)');
    grad.addColorStop(1, 'rgba(255, 178, 86, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Generates a delicate wispy coffee steam sprite texture.
 */
export function createSteamWispTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    grad.addColorStop(0, 'rgba(255, 245, 232, 0.52)');
    grad.addColorStop(0.55, 'rgba(255, 236, 214, 0.18)');
    grad.addColorStop(1, 'rgba(255, 236, 214, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Creates a crisp 16:9 procedural CanvasTexture for the hero 3D monitor screen.
 * Displays the active channel's dynamic logo & name inside a warm studio video-editor lock screen.
 */
export function createMonitorScreenTexture(
  initialChannelName: string,
  initialSubtitle: string,
  initialLogoSrc: string | undefined,
  maxAnisotropy: number
): MonitorScreenTextureHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  let currentName = initialChannelName;
  let currentSubtitle = initialSubtitle;
  let currentLogoUrl = initialLogoSrc || '';
  let loadedLogoImg: HTMLImageElement | null = null;
  let isHovered = false;
  let disposed = false;

  const draw = () => {
    if (!ctx || disposed) return;
    const w = canvas.width;
    const h = canvas.height;

    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#12182b');
    bg.addColorStop(0.52, '#1f1c33');
    bg.addColorStop(1, '#312023');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const warmGlow = ctx.createRadialGradient(w * 0.5, h * 0.44, 24, w * 0.5, h * 0.44, 430);
    warmGlow.addColorStop(0, isHovered ? 'rgba(251, 146, 60, 0.36)' : 'rgba(245, 158, 11, 0.24)');
    warmGlow.addColorStop(0.6, 'rgba(234, 88, 12, 0.08)');
    warmGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = warmGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(10, 14, 26, 0.76)';
    ctx.fillRect(0, 0, w, 46);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, 46, w, 1);

    ['#fb7185', '#fbbf24', '#34d399'].forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(28 + idx * 20, 23, 5.5, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.font = '600 16px "Plus Jakarta Sans", "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STUDIO WORKSTATION', 96, 29);

    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('CMS · READY', w - 26, 29);

    const cx = w / 2;
    const logoY = 178;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = isHovered ? 'rgba(251, 191, 36, 0.85)' : 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = isHovered ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(cx - 56, logoY - 56, 112, 112, 26);
    ctx.fill();
    ctx.stroke();

    if (loadedLogoImg && loadedLogoImg.complete && loadedLogoImg.naturalWidth > 0) {
      ctx.beginPath();
      ctx.roundRect(cx - 48, logoY - 48, 96, 96, 20);
      ctx.clip();
      ctx.drawImage(loadedLogoImg, cx - 48, logoY - 48, 96, 96);
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(cx - 18, logoY - 24);
      ctx.lineTo(cx + 26, logoY);
      ctx.lineTo(cx - 18, logoY + 24);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const displayName = (currentName || 'STUDIO CMS').trim();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7ed';
    ctx.font = '700 44px "Plus Jakarta Sans", "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(displayName, cx, 296, w - 120);

    const displaySub = (currentSubtitle || 'คลังฟุตเทจและสตูดิโอวางแผนคอนเทนต์').trim();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.74)';
    ctx.font = '500 20px "IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(displaySub, cx, 336, w - 140);

    const btnW = 340;
    const btnH = 58;
    const btnX = cx - btnW / 2;
    const btnY = 376;

    const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + btnW, btnY + btnH);
    if (isHovered) {
      btnGrad.addColorStop(0, '#f59e0b');
      btnGrad.addColorStop(1, '#ea580c');
    } else {
      btnGrad.addColorStop(0, '#10b981');
      btnGrad.addColorStop(1, '#059669');
    }
    ctx.fillStyle = btnGrad;
    ctx.beginPath();
    ctx.roundRect(btnX, btnY, btnW, btnH, 16);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px "IBM Plex Sans Thai", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('คลิกหน้าจอเพื่อเข้าสู่ระบบ', cx, btnY + 37);

    const barY = h - 42;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
    ctx.fillRect(0, h - 64, w, 64);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(42, barY, w - 84, 8, 4);
    ctx.fill();

    ctx.fillStyle = isHovered ? '#fb923c' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(42, barY, (w - 84) * 0.42, 8, 4);
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(42 + (w - 84) * 0.42, barY + 4, 7, 0, Math.PI * 2);
    ctx.fill();

    texture.needsUpdate = true;
  };

  const loadLogo = (url: string) => {
    if (!url) {
      loadedLogoImg = null;
      draw();
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      loadedLogoImg = img;
      draw();
    };
    img.onerror = () => {
      if (disposed) return;
      loadedLogoImg = null;
      draw();
    };
    img.src = url;
  };

  draw();
  if (currentLogoUrl) {
    loadLogo(currentLogoUrl);
  }

  return {
    texture,
    updateBrand(channelName: string, channelSubtitle: string, logoSrc?: string) {
      currentName = channelName;
      currentSubtitle = channelSubtitle;
      const nextUrl = logoSrc || '';
      if (nextUrl !== currentLogoUrl) {
        currentLogoUrl = nextUrl;
        loadLogo(nextUrl);
      } else {
        draw();
      }
    },
    setHoverBoost(hovered: boolean) {
      if (isHovered === hovered) return;
      isHovered = hovered;
      draw();
    },
    dispose() {
      disposed = true;
      texture.dispose();
    },
  };
}
