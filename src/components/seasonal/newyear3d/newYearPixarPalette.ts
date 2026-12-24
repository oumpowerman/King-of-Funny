import * as THREE from 'three';

export type TrackNewYearDisposable = <T extends { dispose: () => void }>(res: T) => T;

export interface NewYearAnimationHandle {
  group: THREE.Group;
  animate: (elapsedSec: number, hopOffset?: number) => void;
}

export interface NewYearFireworkPointsHandle {
  points: THREE.Points;
  animate: (elapsedSec: number) => void;
}

export interface NewYearPixarPalette {
  goldMat: THREE.MeshPhysicalMaterial;
  roseGoldMat: THREE.MeshPhysicalMaterial;
  midnightNavyMat: THREE.MeshPhysicalMaterial;
  ivoryMat: THREE.MeshStandardMaterial;
  partyCoralMat: THREE.MeshPhysicalMaterial;
  partyTealMat: THREE.MeshPhysicalMaterial;
  bottleGlassMat: THREE.MeshPhysicalMaterial;
  corkMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshPhysicalMaterial;
  rosyMat: THREE.MeshStandardMaterial;
  glossyEyeMat: THREE.MeshPhysicalMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  sparkleGoldMat: THREE.MeshStandardMaterial;
}

/**
 * Returns the target New Year calendar number automatically:
 * Nov–Dec celebrates the upcoming year; Jan–Oct shows current year.
 */
export function getDynamicNewYearNumber(now: Date = new Date()): number {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-indexed (10 = Nov, 11 = Dec)
  return month >= 10 ? year + 1 : year;
}

export function createRoundedNewYearBox(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.005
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

export function createNewYearPixarPalette(
  track: TrackNewYearDisposable
): NewYearPixarPalette {
  return {
    goldMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7c348,
        emissive: 0xd97706,
        emissiveIntensity: 0.22,
        roughness: 0.22,
        metalness: 0.9,
        clearcoat: 0.48,
        clearcoatRoughness: 0.16,
      })
    ),
    roseGoldMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4978e,
        emissive: 0xc2410c,
        emissiveIntensity: 0.14,
        roughness: 0.26,
        metalness: 0.82,
        clearcoat: 0.42,
      })
    ),
    midnightNavyMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x16213e,
        roughness: 0.36,
        metalness: 0.16,
        clearcoat: 0.56,
        clearcoatRoughness: 0.22,
      })
    ),
    ivoryMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xfffaf0,
        roughness: 0.72,
        metalness: 0.02,
      })
    ),
    partyCoralMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe11d48,
        roughness: 0.36,
        metalness: 0.06,
        clearcoat: 0.42,
      })
    ),
    partyTealMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        roughness: 0.36,
        metalness: 0.08,
        clearcoat: 0.48,
      })
    ),
    bottleGlassMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f5132,
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    ),
    corkMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xc29b61,
        roughness: 0.88,
        metalness: 0.0,
      })
    ),
    skinMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7caa7,
        roughness: 0.46,
        metalness: 0.02,
        clearcoat: 0.22,
      })
    ),
    rosyMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xf47280,
        roughness: 0.55,
        metalness: 0.0,
      })
    ),
    glossyEyeMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0e131f,
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    ),
    catchlightMat: track(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    sparkleGoldMat: track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.25,
        roughness: 0.18,
        metalness: 0.45,
      })
    ),
  };
}

// 7-segment bitmask: [top, topRight, bottomRight, bottom, bottomLeft, topLeft, middle]
const SEGMENT_MAP: Record<string, [number, number, number, number, number, number, number]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
};

function buildRoundedDigitMeshGroup(
  track: TrackNewYearDisposable,
  digitChar: string,
  mat: THREE.Material
): THREE.Group {
  const g = new THREE.Group();
  const mask = SEGMENT_MAP[digitChar] || SEGMENT_MAP['0'];

  const segLen = 0.032;
  const segThick = 0.011;
  const segDepth = 0.014;
  const hGeo = track(createRoundedNewYearBox(segLen, segThick, segDepth, 0.004, 0.002));
  const vGeo = track(createRoundedNewYearBox(segThick, segLen, segDepth, 0.004, 0.002));

  const halfW = 0.0155;
  const halfH = 0.0165;

  const placements: Array<{ active: number; geo: THREE.BufferGeometry; x: number; y: number }> = [
    { active: mask[0], geo: hGeo, x: 0, y: halfH * 2 },
    { active: mask[1], geo: vGeo, x: halfW, y: halfH },
    { active: mask[2], geo: vGeo, x: halfW, y: -halfH },
    { active: mask[3], geo: hGeo, x: 0, y: -halfH * 2 },
    { active: mask[4], geo: vGeo, x: -halfW, y: -halfH },
    { active: mask[5], geo: vGeo, x: -halfW, y: halfH },
    { active: mask[6], geo: hGeo, x: 0, y: 0 },
  ];

  placements.forEach((p) => {
    if (!p.active) return;
    const mesh = new THREE.Mesh(p.geo, mat);
    mesh.position.set(p.x, p.y, 0);
    mesh.castShadow = true;
    g.add(mesh);
  });

  return g;
}

/**
 * Pixar-toy 3D Gold Year Signboard (bottom-center pivot).
 * Renders the 4-digit year in solid beveled 3D metallic gold segments on a midnight-navy marquee.
 */
export function buildPixarGoldYearSign(
  track: TrackNewYearDisposable,
  pal: NewYearPixarPalette,
  yearNumber: number = getDynamicNewYearNumber()
): NewYearAnimationHandle {
  const group = new THREE.Group();

  // Golden pedestal feet
  [-0.085, 0.085].forEach((fx) => {
    const foot = new THREE.Mesh(
      track(createRoundedNewYearBox(0.042, 0.014, 0.056, 0.005, 0.002)),
      pal.goldMat
    );
    foot.position.set(fx, 0.007, 0);
    foot.castShadow = true;
    group.add(foot);
  });

  // Outer gold marquee frame & inner midnight navy backdrop
  const frame = new THREE.Mesh(
    track(createRoundedNewYearBox(0.244, 0.116, 0.03, 0.016, 0.005)),
    pal.goldMat
  );
  frame.position.y = 0.068;
  frame.castShadow = true;
  group.add(frame);

  const plaque = new THREE.Mesh(
    track(createRoundedNewYearBox(0.222, 0.094, 0.034, 0.012, 0.003)),
    pal.midnightNavyMat
  );
  plaque.position.y = 0.068;
  group.add(plaque);

  // Sculpted 3D digits
  const yearStr = String(yearNumber).slice(-4).padStart(4, '2');
  const spacing = 0.048;
  const startX = -((yearStr.length - 1) * spacing) / 2;
  const digitMeshes = new THREE.Group();
  digitMeshes.position.set(0, 0.068, 0.019);

  for (let i = 0; i < yearStr.length; i++) {
    const dg = buildRoundedDigitMeshGroup(track, yearStr[i], pal.goldMat);
    dg.position.x = startX + i * spacing;
    digitMeshes.add(dg);
  }
  group.add(digitMeshes);

  // Corner festive 3D star toppers
  const cornerStars: THREE.Mesh[] = [];
  [-0.106, 0.106].forEach((sx) => {
    const star = new THREE.Mesh(
      track(new THREE.OctahedronGeometry(0.014, 0)),
      pal.sparkleGoldMat
    );
    star.scale.set(1, 1.25, 0.55);
    star.position.set(sx, 0.132, 0.004);
    group.add(star);
    cornerStars.push(star);
  });

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      cornerStars.forEach((s, idx) => {
        s.rotation.y = elapsedSec * (idx === 0 ? 1.8 : -1.8);
      });
      group.position.y = hopOffset;
    },
  };
}

export function buildPixarNewYearGiftBox(
  track: TrackNewYearDisposable,
  pal: NewYearPixarPalette,
  boxColorHex = 0x1e293b,
  ribbonMat: THREE.Material = pal.goldMat
): THREE.Group {
  const gift = new THREE.Group();
  const boxMat = track(
    new THREE.MeshPhysicalMaterial({
      color: boxColorHex,
      roughness: 0.34,
      metalness: 0.12,
      clearcoat: 0.58,
    })
  );

  const base = new THREE.Mesh(
    track(createRoundedNewYearBox(0.066, 0.054, 0.066, 0.009, 0.004)),
    boxMat
  );
  base.position.y = 0.027;
  base.castShadow = true;
  gift.add(base);

  const lid = new THREE.Mesh(
    track(createRoundedNewYearBox(0.073, 0.015, 0.073, 0.008, 0.003)),
    boxMat
  );
  lid.position.y = 0.056;
  lid.castShadow = true;
  gift.add(lid);

  const ribX = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.065, 0.013)), ribbonMat);
  ribX.position.y = 0.033;
  gift.add(ribX);

  const ribZ = new THREE.Mesh(track(new THREE.BoxGeometry(0.013, 0.065, 0.075)), ribbonMat);
  ribZ.position.y = 0.033;
  gift.add(ribZ);

  [-0.01, 0.01].forEach((bx, idx) => {
    const bowLoop = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.01, 0.0036, 8, 16)),
      ribbonMat
    );
    bowLoop.position.set(bx, 0.07, 0);
    bowLoop.rotation.y = idx === 0 ? 0.32 : -0.32;
    bowLoop.rotation.x = 0.35;
    gift.add(bowLoop);
  });

  return gift;
}

/**
 * Pixar Celebration Bottle with gold foil neck, cream celebratory label & popped foam bubbles.
 */
export function buildPixarChampagnePopBottle(
  track: TrackNewYearDisposable,
  pal: NewYearPixarPalette
): NewYearAnimationHandle {
  const group = new THREE.Group();

  const bodyPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.034, 0),
    new THREE.Vector2(0.036, 0.072),
    new THREE.Vector2(0.022, 0.118),
    new THREE.Vector2(0.014, 0.155),
    new THREE.Vector2(0.016, 0.165),
    new THREE.Vector2(0.011, 0.165),
    new THREE.Vector2(0, 0.165),
  ];
  const bottle = new THREE.Mesh(
    track(new THREE.LatheGeometry(bodyPts, 22)),
    pal.bottleGlassMat
  );
  bottle.castShadow = true;
  group.add(bottle);

  // Gold foil sleeve & belly label band
  const foil = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0155, 0.022, 0.052, 20)),
    pal.goldMat
  );
  foil.position.y = 0.136;
  group.add(foil);

  const labelBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0365, 0.0365, 0.038, 22)),
    pal.ivoryMat
  );
  labelBand.position.y = 0.048;
  group.add(labelBand);

  // Effervescent bubble foam + floating popped cork
  const foamGroup = new THREE.Group();
  foamGroup.position.y = 0.172;
  const bubbleOffsets: Array<[number, number, number, number]> = [
    [0, 0.008, 0, 0.015],
    [-0.011, 0.022, 0.006, 0.011],
    [0.012, 0.026, -0.004, 0.012],
    [0.002, 0.038, 0.007, 0.009],
  ];
  bubbleOffsets.forEach(([bx, by, bz, r]) => {
    const bubble = new THREE.Mesh(
      track(new THREE.SphereGeometry(r, 12, 10)),
      pal.ivoryMat
    );
    bubble.position.set(bx, by, bz);
    foamGroup.add(bubble);
  });

  const cork = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.013, 0.01, 0.024, 14)),
    pal.corkMat
  );
  cork.position.set(0.008, 0.062, 0.004);
  cork.rotation.z = -0.24;
  foamGroup.add(cork);
  group.add(foamGroup);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      foamGroup.position.y = 0.172 + Math.sin(elapsedSec * 2.8) * 0.005;
      cork.rotation.z = -0.24 + Math.sin(elapsedSec * 2.1) * 0.08;
      group.position.y = hopOffset;
    },
  };
}

function createStarSparkTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(24, 24, 1, 24, 24, 22);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.32, 'rgba(253, 230, 138, 0.92)');
    grad.addColorStop(0.7, 'rgba(245, 158, 11, 0.25)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 48, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildNewYearFireworkPoints(
  track: TrackNewYearDisposable,
  params: {
    count: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    size: number;
    riseSpeed: number;
    opacity?: number;
  }
): NewYearFireworkPointsHandle {
  const {
    count,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    size,
    riseSpeed,
    opacity = 0.9,
  } = params;

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  const sparklePalette = [
    new THREE.Color(0xfde047), // Champagne Gold
    new THREE.Color(0xfb7185), // Rose Pink
    new THREE.Color(0x38bdf8), // Celebration Sky
    new THREE.Color(0xfbbf24), // Amber Gold
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = minX + Math.random() * (maxX - minX);
    positions[i * 3 + 1] = minY + Math.random() * (maxY - minY);
    positions[i * 3 + 2] = minZ + Math.random() * (maxZ - minZ);
    seeds[i * 3] = positions[i * 3];
    seeds[i * 3 + 1] = positions[i * 3 + 1];
    seeds[i * 3 + 2] = Math.random() * Math.PI * 2;

    const c = sparklePalette[i % sparklePalette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const geo = track(new THREE.BufferGeometry());
  const posAttr = new THREE.BufferAttribute(positions, 3);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const tex = track(createStarSparkTexture());
  const mat = track(
    new THREE.PointsMaterial({
      map: tex,
      size,
      transparent: true,
      opacity,
      vertexColors: true,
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
        const riseOffset = (elapsedSec * riseSpeed + i * 0.17) % ySpan;
        let nextY = baseY + riseOffset;
        if (nextY > maxY) nextY -= ySpan;
        const swirlX = baseX + Math.sin(elapsedSec * 1.45 + phase) * 0.032;
        posAttr.setXYZ(i, swirlX, nextY, positions[i * 3 + 2]);
      }
      posAttr.needsUpdate = true;
    },
  };
}
