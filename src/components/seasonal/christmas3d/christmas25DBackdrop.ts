import * as THREE from 'three';
import {
  buildPixarGiftBox,
  buildPixarReindeer,
  buildPixarSanta,
  createRoundedChristmasBox,
  type PixarChristmasPalette,
  type TrackChristmasDisposable,
} from './christmasPixarModels';

export interface SleighFlightHandle {
  group: THREE.Group;
  update: (elapsedSec: number, isGrabbed: boolean, boostEnergy: number) => void;
}

export interface ForestVillageBackdropHandle {
  group: THREE.Group;
  update: (elapsedSec: number) => void;
}

/**
 * Builds a single snow-dusted layered pine tree for the 2.5D forest backdrop.
 */
function buildBackdropPine(
  track: TrackChristmasDisposable,
  foliageMat: THREE.Material,
  snowMat: THREE.Material,
  trunkMat: THREE.Material,
  heightScale: number
): THREE.Group {
  const tree = new THREE.Group();

  const trunk = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.008, 0.012, 0.04, 8)),
    trunkMat
  );
  trunk.position.y = 0.02;
  tree.add(trunk);

  const tiers = [
    { r: 0.056, h: 0.068, y: 0.064 },
    { r: 0.045, h: 0.062, y: 0.106 },
    { r: 0.032, h: 0.054, y: 0.144 },
  ];

  tiers.forEach((t, idx) => {
    const cone = new THREE.Mesh(
      track(new THREE.ConeGeometry(t.r, t.h, 12)),
      foliageMat
    );
    cone.position.y = t.y;
    tree.add(cone);

    // Snow frosting cap on upper edge of each tier
    if (idx === 2) {
      const topSnow = new THREE.Mesh(
        track(new THREE.ConeGeometry(t.r * 0.62, t.h * 0.52, 12)),
        snowMat
      );
      topSnow.position.y = t.y + t.h * 0.25;
      tree.add(topSnow);
    } else {
      const snowRim = new THREE.Mesh(
        track(new THREE.TorusGeometry(t.r * 0.64, 0.005, 6, 12)),
        snowMat
      );
      snowRim.rotation.x = Math.PI / 2;
      snowRim.position.y = t.y - t.h * 0.22;
      tree.add(snowRim);
    }
  });

  tree.scale.setScalar(heightScale);
  return tree;
}

/**
 * Builds a cozy distant Nordic cottage with snow roof, glowing warm windows, and mini chimney.
 */
function buildDistantVillageHouse(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  wallColorHex: number,
  roofColorHex: number,
  glowMat: THREE.MeshStandardMaterial
): THREE.Group {
  const house = new THREE.Group();
  const wallMat = track(
    new THREE.MeshStandardMaterial({ color: wallColorHex, roughness: 0.78 })
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({ color: roofColorHex, roughness: 0.65 })
  );

  const body = new THREE.Mesh(
    track(createRoundedChristmasBox(0.145, 0.092, 0.11, 0.008, 0.003)),
    wallMat
  );
  body.position.y = 0.046;
  house.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.088, 0);
  roofShape.lineTo(0, 0.068);
  roofShape.lineTo(0.088, 0);
  roofShape.closePath();
  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 0.128,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.004,
      bevelThickness: 0.004,
    })
  );
  roofGeo.translate(0, 0, -0.064);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.086;
  house.add(roof);

  // Fluffy snow roof slopes
  [-1, 1].forEach((side) => {
    const cap = new THREE.Mesh(
      track(createRoundedChristmasBox(0.104, 0.015, 0.136, 0.006, 0.003)),
      pal.snowMat
    );
    cap.position.set(side * 0.043, 0.126, 0);
    cap.rotation.z = side * -0.65;
    house.add(cap);
  });

  // Glowing golden cottage windows (2 cozy panes)
  [-0.032, 0.032].forEach((wx) => {
    const win = new THREE.Mesh(
      track(createRoundedChristmasBox(0.028, 0.03, 0.006, 0.004, 0.001)),
      glowMat
    );
    win.position.set(wx, 0.052, 0.057);
    house.add(win);
  });

  // Mini chimney with snow lip
  const chim = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.022, 0.048, 0.022)),
    roofMat
  );
  chim.position.set(0.038, 0.148, -0.016);
  house.add(chim);

  return house;
}

/**
 * Multi-layered 2.5D Winter Backdrop:
 * - Rolling snowy hillsides stepped by depth (Far Cool Blue-White -> Mid Soft Ivory -> Front Clear Shadow)
 * - Lush Snow-Dusted Pine Forest spanning the entire banner width
 * - Multiple Cozy Glowing Cottages tucked at staggered distances
 * - Warm glowing village lantern posts
 */
export function buildLayeredSnowHillsAndForest(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): ForestVillageBackdropHandle {
  const group = new THREE.Group();

  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c3a24, roughness: 0.82 })
  );
  const farPineMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2d6a5b,
      roughness: 0.72,
      metalness: 0.02,
    })
  );
  const midPineMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x166534,
      roughness: 0.58,
      metalness: 0.02,
      clearcoat: 0.18,
    })
  );
  const frostedSnowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6f2ff,
      roughness: 0.74,
    })
  );
  const midSnowHillMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.7,
      transparent: true,
      opacity: 0.78,
    })
  );
  const warmWinMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    })
  );

  // 1. Far Rolling Snow Ridge (z = -0.68, raised y for authentic 2.5D depth)
  const buildHillStrip = (
    z: number,
    baseY: number,
    amp1: number,
    amp2: number,
    phase: number,
    mat: THREE.Material
  ) => {
    const shape = new THREE.Shape();
    const halfSpan = 3.2;
    const segs = 48;
    shape.moveTo(-halfSpan, -0.05);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const x = -halfSpan + u * halfSpan * 2;
      const y =
        baseY +
        Math.sin(x * 1.35 + phase) * amp1 +
        Math.cos(x * 2.7 - phase) * amp2;
      shape.lineTo(x, y);
    }
    shape.lineTo(halfSpan, -0.05);
    shape.closePath();

    const geo = track(new THREE.ShapeGeometry(shape));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = z;
    group.add(mesh);
  };

  buildHillStrip(-0.74, 0.068, 0.022, 0.012, 0.4, frostedSnowMat);
  buildHillStrip(-0.46, 0.042, 0.015, 0.008, 2.1, midSnowHillMat);

  // 2. Lush Pine Forest across Far & Mid Ridges (varied heights & silhouettes)
  const farTrees: Array<[number, number, number]> = [
    [-2.15, 0.055, 0.92],
    [-1.92, 0.062, 1.15],
    [-1.68, 0.058, 0.85],
    [-1.42, 0.064, 1.05],
    [-1.18, 0.054, 0.82],
    [-0.95, 0.062, 1.12],
    [-0.68, 0.056, 0.88],
    [-0.42, 0.064, 1.08],
    [-0.14, 0.058, 0.9],
    [0.24, 0.062, 1.14],
    [0.48, 0.056, 0.86],
    [0.72, 0.064, 1.06],
    [0.98, 0.055, 0.94],
    [1.24, 0.062, 1.18],
    [1.5, 0.058, 0.88],
    [1.76, 0.064, 1.08],
    [2.02, 0.056, 0.95],
  ];

  farTrees.forEach(([tx, ty, sc], idx) => {
    const pine = buildBackdropPine(
      track,
      idx % 2 === 0 ? farPineMat : midPineMat,
      frostedSnowMat,
      trunkMat,
      sc
    );
    pine.position.set(tx, ty, -0.68 + (idx % 3) * 0.04);
    group.add(pine);
  });

  // Midground Accent Pines framing the cottages
  const midTrees: Array<[number, number, number]> = [
    [-1.56, 0.036, 0.74],
    [-0.82, 0.038, 0.78],
    [0.58, 0.036, 0.76],
    [1.36, 0.038, 0.82],
    [1.88, 0.036, 0.72],
  ];
  midTrees.forEach(([tx, ty, sc], idx) => {
    const pine = buildBackdropPine(track, midPineMat, pal.snowMat, trunkMat, sc);
    pine.position.set(tx, ty, -0.4 + (idx % 2) * 0.04);
    group.add(pine);
  });

  // 3. Additional Cozy Background Cottages (forming a true winter village!)
  const chaletLeft = buildDistantVillageHouse(
    track,
    pal,
    0xf5e6d3,
    0x7c2d12,
    warmWinMat
  );
  chaletLeft.position.set(-0.56, 0.042, -0.44);
  chaletLeft.rotation.y = 0.22;
  chaletLeft.scale.setScalar(0.68);
  group.add(chaletLeft);

  const cabinMidRight = buildDistantVillageHouse(
    track,
    pal,
    0xe2e8f0,
    0x1e3a5f,
    warmWinMat
  );
  cabinMidRight.position.set(0.84, 0.044, -0.45);
  cabinMidRight.rotation.y = -0.2;
  cabinMidRight.scale.setScalar(0.74);
  group.add(cabinMidRight);

  const cabinFarRight = buildDistantVillageHouse(
    track,
    pal,
    0xfef3c7,
    0x991b1b,
    warmWinMat
  );
  cabinFarRight.position.set(1.62, 0.046, -0.48);
  cabinFarRight.rotation.y = -0.26;
  cabinFarRight.scale.setScalar(0.64);
  group.add(cabinFarRight);

  // 4. Warm Glowing Village Lantern Posts
  const postMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.65 })
  );
  [-1.08, -0.22, 0.44, 1.16].forEach((lx) => {
    const post = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.004, 0.006, 0.115, 8)),
      postMat
    );
    post.position.set(lx, 0.088, -0.34);
    group.add(post);

    const bulb = new THREE.Mesh(
      track(createRoundedChristmasBox(0.018, 0.022, 0.018, 0.004, 0.001)),
      warmWinMat
    );
    bulb.position.set(lx, 0.15, -0.34);
    group.add(bulb);
  });

  return {
    group,
    update(elapsedSec: number) {
      warmWinMat.emissiveIntensity = 1.3 + Math.sin(elapsedSec * 2.2) * 0.18;
    },
  };
}

/**
 * Pixar-toy Flying Santa Sleigh pulled by a mini galloping Rudolph Reindeer,
 * loaded with wrapped presents and trailing golden magic stardust sparkles!
 */
export function buildPixarSantaSleigh(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): SleighFlightHandle {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);

  // Curved Crimson & Gold Sleigh Body (facing +X so it glides gracefully left-to-right)
  const sleighGroup = new THREE.Group();
  sleighGroup.position.set(-0.075, 0, 0);

  // Twin golden curved ski runners
  [-0.036, 0.036].forEach((rz) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.085, 0.006, rz),
      new THREE.Vector3(0.045, 0.006, rz),
      new THREE.Vector3(0.088, 0.022, rz),
      new THREE.Vector3(0.098, 0.044, rz),
    ]);
    const runner = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 16, 0.0055, 8, false)),
      pal.goldMat
    );
    sleighGroup.add(runner);

    [-0.045, 0.035].forEach((sx) => {
      const strut = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 8)),
        pal.goldMat
      );
      strut.position.set(sx, 0.018, rz);
      sleighGroup.add(strut);
    });
  });

  // Crimson rounded sleigh hull + high curved backrest + gold trim rim
  const hull = new THREE.Mesh(
    track(createRoundedChristmasBox(0.145, 0.044, 0.082, 0.012, 0.004)),
    pal.santaRedMat
  );
  hull.position.set(0, 0.044, 0);
  hull.castShadow = true;
  sleighGroup.add(hull);

  const backrest = new THREE.Mesh(
    track(createRoundedChristmasBox(0.032, 0.068, 0.082, 0.01, 0.004)),
    pal.santaRedMat
  );
  backrest.position.set(-0.062, 0.074, 0);
  backrest.rotation.z = 0.22;
  sleighGroup.add(backrest);

  const goldTrim = new THREE.Mesh(
    track(createRoundedChristmasBox(0.15, 0.01, 0.088, 0.004, 0.002)),
    pal.goldMat
  );
  goldTrim.position.set(0, 0.066, 0);
  sleighGroup.add(goldTrim);

  // Santa seated happily inside the sleigh, waving toward viewer
  const santa = buildPixarSanta(track, pal);
  santa.group.scale.setScalar(0.62);
  santa.group.position.set(0.015, 0.045, 0);
  santa.group.rotation.y = Math.PI * 0.35;
  sleighGroup.add(santa.group);

  // Pile of wrapped gifts tucked behind Santa
  const gift1 = buildPixarGiftBox(track, pal, 0x10b981, pal.goldMat);
  gift1.scale.setScalar(0.54);
  gift1.position.set(-0.035, 0.066, 0.012);
  gift1.rotation.y = 0.3;
  sleighGroup.add(gift1);

  const gift2 = buildPixarGiftBox(track, pal, 0x2563eb, pal.goldMat);
  gift2.scale.setScalar(0.45);
  gift2.position.set(-0.042, 0.066, -0.02);
  gift2.rotation.y = -0.4;
  sleighGroup.add(gift2);

  rig.add(sleighGroup);

  // Miniature Galloping Lead Reindeer pulling the sleigh out front (+X)
  const leadDeer = buildPixarReindeer(track, pal);
  leadDeer.group.scale.setScalar(0.48);
  leadDeer.group.position.set(0.115, 0.028, 0);
  leadDeer.group.rotation.y = Math.PI / 2;
  rig.add(leadDeer.group);

  // Golden magic reins connecting reindeer collar to sleigh front
  const reinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.005, 0.068, 0),
    new THREE.Vector3(0.055, 0.052, 0),
    new THREE.Vector3(0.105, 0.088, 0),
  ]);
  const reins = new THREE.Mesh(
    track(new THREE.TubeGeometry(reinCurve, 12, 0.0028, 6, false)),
    pal.goldMat
  );
  rig.add(reins);

  // Sparkling Magic Stardust Trail behind the sleigh runners
  const starGeo = track(new THREE.OctahedronGeometry(0.009, 0));
  const starMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );
  const trailStars: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    rig.add(s);
    trailStars.push(s);
  }

  return {
    group,
    update(elapsedSec: number, isGrabbed: boolean, boostEnergy: number) {
      santa.animate(elapsedSec, 0);
      leadDeer.animate(elapsedSec, 0);

      // Galloping airborne pitch & bouncy reindeer prance
      const gallop = Math.sin(elapsedSec * 7.2);
      leadDeer.group.position.y = 0.028 + Math.abs(gallop) * 0.018;
      leadDeer.group.rotation.x = gallop * 0.16;

      // Gentle sleigh float bob + banking tilt
      const floatBob = isGrabbed ? 0 : Math.sin(elapsedSec * 2.4) * 0.012;
      rig.position.y = floatBob + boostEnergy * 0.025;
      rig.rotation.z = isGrabbed
        ? 0
        : Math.cos(elapsedSec * 2.4) * 0.065 + boostEnergy * 0.14;

      // Twinkling stardust trail streaming behind the sleigh (-X)
      for (let i = 0; i < trailStars.length; i++) {
        const phase = (elapsedSec * 1.65 + i / trailStars.length) % 1;
        const st = trailStars[i];
        st.position.set(
          -0.155 - phase * 0.17,
          0.018 + Math.sin(phase * 6 + i) * 0.018,
          Math.cos(phase * 5 + i) * 0.025
        );
        st.rotation.y = elapsedSec * 3.5 + i;
        const sc = Math.max(0.1, (1 - phase) * (1.1 + boostEnergy * 0.7));
        st.scale.setScalar(sc);
      }
    },
  };
}
