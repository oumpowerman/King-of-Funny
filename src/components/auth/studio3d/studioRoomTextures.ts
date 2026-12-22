import * as THREE from 'three';

export {
  createDustParticleTexture,
  createLiveDeskClockTexture,
  createMonitorScreenTexture,
  createSteamWispTexture,
  createWallPortraitTexture,
} from './studioRoomArtworkTextures';
export type {
  LiveDeskClockHandle,
  MonitorScreenTextureHandle,
} from './studioRoomArtworkTextures';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates rich satin walnut wood albedo, bump, and roughness maps for the creator desk & shelves.
 */
export function createWalnutWoodMaps(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    const grad = aCtx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, '#784b2e');
    grad.addColorStop(0.35, '#8a5837');
    grad.addColorStop(0.7, '#72462b');
    grad.addColorStop(1, '#683f26');
    aCtx.fillStyle = grad;
    aCtx.fillRect(0, 0, size, size);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    rCtx.fillStyle = '#747474';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 190; i++) {
      const y = (i / 190) * size;
      const isDark = i % 2 === 0;
      const alpha = 0.045 + ((i * 31) % 10) * 0.009;
      const width = 0.9 + (i % 3) * 0.9;

      const drawWave = (ctx: CanvasRenderingContext2D, stroke: string) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= size; x += 48) {
          const wave =
            Math.sin(x * 0.014 + i * 0.52) * 5.2 +
            Math.cos(x * 0.032 - i * 0.25) * 1.8;
          ctx.lineTo(x, y + wave);
        }
        ctx.stroke();
      };

      drawWave(
        aCtx,
        isDark ? `rgba(34, 17, 8, ${alpha})` : `rgba(196, 138, 86, ${alpha * 0.72})`
      );
      drawWave(
        bCtx,
        isDark ? `rgba(48, 48, 48, ${alpha * 1.5})` : `rgba(180, 180, 180, ${alpha})`
      );
      drawWave(
        rCtx,
        isDark ? `rgba(148, 148, 148, ${alpha * 1.3})` : `rgba(90, 90, 90, ${alpha})`
      );
    }

    const knot = aCtx.createRadialGradient(340, 220, 4, 340, 220, 46);
    knot.addColorStop(0, 'rgba(42, 20, 10, 0.34)');
    knot.addColorStop(0.6, 'rgba(65, 34, 18, 0.14)');
    knot.addColorStop(1, 'rgba(65, 34, 18, 0)');
    aCtx.fillStyle = knot;
    aCtx.fillRect(280, 160, 120, 120);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 1);
  roughnessMap.anisotropy = maxAnisotropy;

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose() {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates dark studio hardwood floor plank albedo + bump maps.
 */
export function createStudioFloorMaps(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  if (aCtx && bCtx) {
    aCtx.fillStyle = '#1d171c';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    const plankRows = 8;
    const rowH = size / plankRows;
    for (let r = 0; r < plankRows; r++) {
      const shade = 29 + ((r * 17) % 11);
      aCtx.fillStyle = `rgb(${shade + 11}, ${shade + 2}, ${shade + 3})`;
      aCtx.fillRect(0, r * rowH + 2, size, rowH - 3);

      for (let g = 0; g < 6; g++) {
        aCtx.fillStyle = 'rgba(0, 0, 0, 0.08)';
        aCtx.fillRect(0, r * rowH + 6 + g * 9, size, 1.5);
      }

      aCtx.fillStyle = 'rgba(8, 7, 13, 0.72)';
      aCtx.fillRect(0, r * rowH, size, 2.5);
      bCtx.fillStyle = '#1e1e1e';
      bCtx.fillRect(0, r * rowH, size, 3);

      const jointX = ((r * 173 + 96) % 400) + 50;
      aCtx.fillRect(jointX, r * rowH, 2.5, rowH);
      bCtx.fillRect(jointX, r * rowH, 3, rowH);
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 4);
  bumpMap.anisotropy = maxAnisotropy;

  return {
    map,
    bumpMap,
    dispose() {
      map.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Generates quilted espresso leather albedo + bump + roughness maps with subtle saddle stitching
 * for the contoured creator gaming chair.
 */
export function createStitchedLeatherMaps(maxAnisotropy: number): PbrTextureSet {
  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  if (aCtx && bCtx && rCtx) {
    aCtx.fillStyle = '#603b28';
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#929292';
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#888888';
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1600; i++) {
      const px = (i * 197) % size;
      const py = (i * 353) % size;
      const rad = 1.2 + (i % 3) * 0.7;
      aCtx.fillStyle = i % 2 === 0 ? 'rgba(32, 16, 10, 0.07)' : 'rgba(150, 96, 66, 0.06)';
      aCtx.beginPath();
      aCtx.arc(px, py, rad, 0, Math.PI * 2);
      aCtx.fill();

      bCtx.fillStyle = i % 2 === 0 ? 'rgba(110,110,110,0.28)' : 'rgba(165,165,165,0.22)';
      bCtx.beginPath();
      bCtx.arc(px, py, rad, 0, Math.PI * 2);
      bCtx.fill();
    }

    const step = 64;
    aCtx.strokeStyle = 'rgba(34, 18, 11, 0.55)';
    aCtx.lineWidth = 3;
    bCtx.strokeStyle = '#383838';
    bCtx.lineWidth = 5;
    rCtx.strokeStyle = '#c4c4c4';
    rCtx.lineWidth = 4;

    const drawGrid = (ctx: CanvasRenderingContext2D) => {
      for (let offset = -size; offset <= size * 2; offset += step) {
        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset + size, size);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset - size, size);
        ctx.stroke();
      }
    };
    drawGrid(aCtx);
    drawGrid(bCtx);
    drawGrid(rCtx);

    aCtx.strokeStyle = 'rgba(218, 152, 92, 0.65)';
    aCtx.lineWidth = 1.6;
    aCtx.setLineDash([5, 5]);
    drawGrid(aCtx);
    aCtx.setLineDash([]);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAnisotropy;

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose() {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a fine woven dark fabric desk mat texture with subtle stitched perimeter border.
 */
export function createDeskMatTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#191e2b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.028)';
    ctx.lineWidth = 1;
    for (let x = -h; x < w + h; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.setLineDash([]);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  return texture;
}

/**
 * Generates a soft micro-plaster bump texture for the studio walls.
 */
export function createWallPlasterBumpMap(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const x = (i * 89) % size;
      const y = (i * 163) % size;
      const v = 114 + ((i * 23) % 28);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
