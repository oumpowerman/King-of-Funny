import * as THREE from 'three';

export type TrackChristmasDisposable = <T extends { dispose: () => void }>(res: T) => T;

export interface PixarSantaHandle {
  group: THREE.Group;
  animate: (elapsedSec: number, hopOffset?: number) => void;
}

export interface PixarReindeerHandle {
  group: THREE.Group;
  animate: (elapsedSec: number, hopOffset?: number) => void;
}

export interface PixarSnowmanHandle {
  group: THREE.Group;
  animate: (elapsedSec: number, hopOffset?: number) => void;
}

export interface SnowPointsHandle {
  points: THREE.Points;
  animate: (elapsedSec: number) => void;
}

export interface PixarChristmasPalette {
  santaRedMat: THREE.MeshPhysicalMaterial;
  whiteTrimMat: THREE.MeshStandardMaterial;
  snowMat: THREE.MeshPhysicalMaterial;
  skinMat: THREE.MeshPhysicalMaterial;
  rosyMat: THREE.MeshStandardMaterial;
  glossyEyeMat: THREE.MeshPhysicalMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  goldMat: THREE.MeshStandardMaterial;
  darkBootMat: THREE.MeshPhysicalMaterial;
  reindeerBrownMat: THREE.MeshPhysicalMaterial;
  reindeerCreamMat: THREE.MeshStandardMaterial;
  antlerMat: THREE.MeshPhysicalMaterial;
  rudolphNoseMat: THREE.MeshStandardMaterial;
  carrotMat: THREE.MeshPhysicalMaterial;
  pineGreenMat: THREE.MeshPhysicalMaterial;
  emeraldRibbonMat: THREE.MeshPhysicalMaterial;
  topHatMat: THREE.MeshPhysicalMaterial;
}

export function createRoundedChristmasBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.006
): THREE.ExtrudeGeometry {
  const r = Math.min(radius, width * 0.4, height * 0.4);
  const shape = new THREE.Shape();
  const hw = Math.max(0.002, width / 2 - bevelSize);
  const hh = Math.max(0.002, height / 2 - bevelSize);

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, depth - bevelSize * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness: bevelSize,
  });
  geo.center();
  return geo;
}

export function createPixarChristmasPalette(
  track: TrackChristmasDisposable
): PixarChristmasPalette {
  return {
    santaRedMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xc81e3a,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.32,
        clearcoatRoughness: 0.35,
      })
    ),
    whiteTrimMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xfffcf5,
        roughness: 0.82,
        metalness: 0.0,
      })
    ),
    snowMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4f9ff,
        roughness: 0.56,
        metalness: 0.02,
        clearcoat: 0.4,
        clearcoatRoughness: 0.25,
      })
    ),
    skinMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf6c6a5,
        roughness: 0.48,
        metalness: 0.02,
        clearcoat: 0.22,
      })
    ),
    rosyMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xf2707a,
        roughness: 0.55,
        metalness: 0.0,
      })
    ),
    glossyEyeMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x10131d,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
      })
    ),
    catchlightMat: track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    goldMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xf5b942,
        emissive: 0xd97706,
        emissiveIntensity: 0.25,
        roughness: 0.24,
        metalness: 0.88,
      })
    ),
    darkBootMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1b1d26,
        roughness: 0.28,
        metalness: 0.12,
        clearcoat: 0.72,
      })
    ),
    reindeerBrownMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x9b5a34,
        roughness: 0.46,
        metalness: 0.04,
        clearcoat: 0.26,
        clearcoatRoughness: 0.32,
      })
    ),
    reindeerCreamMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xf5dfc3,
        roughness: 0.6,
        metalness: 0.0,
      })
    ),
    antlerMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe6cfa8,
        roughness: 0.36,
        metalness: 0.05,
        clearcoat: 0.38,
      })
    ),
    rudolphNoseMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 1.15,
        roughness: 0.16,
        metalness: 0.08,
      })
    ),
    carrotMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf97316,
        roughness: 0.44,
        metalness: 0.02,
        clearcoat: 0.35,
      })
    ),
    pineGreenMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x15803d,
        roughness: 0.52,
        metalness: 0.04,
        clearcoat: 0.25,
      })
    ),
    emeraldRibbonMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x10b981,
        roughness: 0.34,
        metalness: 0.14,
        clearcoat: 0.6,
      })
    ),
    topHatMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e2230,
        roughness: 0.38,
        metalness: 0.1,
        clearcoat: 0.48,
      })
    ),
  };
}

export function buildPixarGiftBox(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  boxColorHex = 0x10b981,
  ribbonMat: THREE.Material = pal.goldMat
): THREE.Group {
  const gift = new THREE.Group();
  const boxMat = track(
    new THREE.MeshPhysicalMaterial({
      color: boxColorHex,
      roughness: 0.36,
      metalness: 0.08,
      clearcoat: 0.55,
    })
  );

  const base = new THREE.Mesh(
    track(createRoundedChristmasBox(0.068, 0.056, 0.068, 0.009, 0.004)),
    boxMat
  );
  base.position.y = 0.028;
  base.castShadow = true;
  gift.add(base);

  const lid = new THREE.Mesh(
    track(createRoundedChristmasBox(0.075, 0.016, 0.075, 0.008, 0.003)),
    boxMat
  );
  lid.position.y = 0.058;
  lid.castShadow = true;
  gift.add(lid);

  const ribX = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.077, 0.068, 0.014)),
    ribbonMat
  );
  ribX.position.y = 0.034;
  gift.add(ribX);

  const ribZ = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.014, 0.068, 0.077)),
    ribbonMat
  );
  ribZ.position.y = 0.034;
  gift.add(ribZ);

  [-0.011, 0.011].forEach((bx, idx) => {
    const bowLoop = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.011, 0.0038, 8, 16)),
      ribbonMat
    );
    bowLoop.position.set(bx, 0.072, 0);
    bowLoop.rotation.y = idx === 0 ? 0.3 : -0.3;
    bowLoop.rotation.x = 0.35;
    gift.add(bowLoop);
  });

  return gift;
}

export function buildPixarMiniChristmasTree(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): THREE.Group {
  const tree = new THREE.Group();

  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.72 })
  );
  const pot = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.044, 0.034, 0.042, 18)),
    pal.santaRedMat
  );
  pot.position.y = 0.021;
  pot.castShadow = true;
  tree.add(pot);

  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.018, 0.022, 0.045, 12)),
    trunkMat
  );
  trunk.position.y = 0.056;
  tree.add(trunk);

  const tiers = [
    { r: 0.095, h: 0.09, y: 0.11 },
    { r: 0.076, h: 0.082, y: 0.168 },
    { r: 0.054, h: 0.072, y: 0.22 },
  ];

  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(
      track(new THREE.ConeGeometry(t.r, t.h, 20)),
      pal.pineGreenMat
    );
    cone.position.y = t.y;
    cone.castShadow = true;
    tree.add(cone);

    const snowCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(t.r * 0.72, 0.0085, 8, 18)),
      pal.snowMat
    );
    snowCollar.rotation.x = Math.PI / 2;
    snowCollar.position.y = t.y - t.h * 0.28;
    tree.add(snowCollar);

    const bulbMat = idx % 2 === 0 ? pal.santaRedMat : pal.goldMat;
    for (let b = 0; b < 4; b++) {
      const angle = (b * Math.PI) / 2 + idx * 0.55;
      const orb = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.009, 10, 10)),
        bulbMat
      );
      orb.position.set(
        Math.cos(angle) * (t.r * 0.75),
        t.y - t.h * 0.22,
        Math.sin(angle) * (t.r * 0.75)
      );
      tree.add(orb);
    }
  });

  const starGeo = track(new THREE.OctahedronGeometry(0.022, 0));
  const star = new THREE.Mesh(starGeo, pal.goldMat);
  star.scale.set(1, 1.25, 0.55);
  star.position.y = 0.272;
  tree.add(star);

  return tree;
}

export function createSnowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(232, 244, 255, 0.85)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 48, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildSnowParticlePoints(
  track: TrackChristmasDisposable,
  params: {
    count: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    size: number;
    fallSpeed: number;
    opacity?: number;
  }
): SnowPointsHandle {
  const {
    count,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    size,
    fallSpeed,
    opacity = 0.85,
  } = params;

  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = minX + Math.random() * (maxX - minX);
    positions[i * 3 + 1] = minY + Math.random() * (maxY - minY);
    positions[i * 3 + 2] = minZ + Math.random() * (maxZ - minZ);
    seeds[i * 3] = positions[i * 3];
    seeds[i * 3 + 1] = positions[i * 3 + 1];
    seeds[i * 3 + 2] = Math.random() * Math.PI * 2;
  }

  const geo = track(new THREE.BufferGeometry());
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);

  const tex = track(createSnowSpriteTexture());
  const mat = track(
    new THREE.PointsMaterial({
      map: tex,
      size,
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const ySpan = Math.max(0.1, maxY - minY);

  return {
    points,
    animate(elapsedSec: number) {
      for (let i = 0; i < count; i++) {
        const baseX = seeds[i * 3];
        const baseY = seeds[i * 3 + 1];
        const phase = seeds[i * 3 + 2];
        const fallOffset = (elapsedSec * fallSpeed + i * 0.13) % ySpan;
        let nextY = baseY - fallOffset;
        if (nextY < minY) nextY += ySpan;
        const swayX = baseX + Math.sin(elapsedSec * 1.15 + phase) * 0.03;
        posAttr.setXYZ(i, swayX, nextY, positions[i * 3 + 2]);
      }
      posAttr.needsUpdate = true;
    },
  };
}
