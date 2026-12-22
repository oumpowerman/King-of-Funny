import * as THREE from 'three';
import {
  createDeskMatTexture,
  createDustParticleTexture,
  createStudioFloorMaps,
  createWallPlasterBumpMap,
  createWallPortraitTexture,
  createWalnutWoodMaps,
} from './studioRoomTextures';

export const DESK_TOP_Y = 0.78;
export const SIDE_SHELF_TOP_Y = 0.72;

export interface StudioArchitectureHandle {
  group: THREE.Group;
  dustPoints: THREE.Points;
  dustBasePositions: Float32Array;
  sideShelfRgbMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

/**
 * Helper to create a beveled horizontal walnut desk/shelf slab via ExtrudeGeometry.
 */
function createBeveledSlabGeometry(
  width: number,
  depth: number,
  thickness: number,
  cornerRadius = 0.035,
  bevel = 0.006
): THREE.ExtrudeGeometry {
  const hw = width / 2 - bevel;
  const hd = depth / 2 - bevel;
  const r = Math.min(cornerRadius, hw * 0.4, hd * 0.4);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, thickness - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Builds the cozy Pixar-grade creator room enclosure: textured walls, acoustic slats,
 * hardwood plank floor, beveled satin walnut desk with woven stitched desk mat,
 * glowing RGB side credenza, amber-lit floating top bookshelf with detailed books & potted plant,
 * glazed wooden wall portraits, and floating lamp dust motes.
 */
export function buildStudioRoomArchitecture(
  maxAnisotropy: number
): StudioArchitectureHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const walnutMaps = track(createWalnutWoodMaps(maxAnisotropy));
  const floorMaps = track(createStudioFloorMaps(maxAnisotropy));
  const wallBump = track(createWallPlasterBumpMap(maxAnisotropy));
  const deskMatTex = track(createDeskMatTexture(maxAnisotropy));
  const explorerArtTex = track(createWallPortraitTexture('explorer', maxAnisotropy));
  const hostArtTex = track(createWallPortraitTexture('host', maxAnisotropy));
  const dustTex = track(createDustParticleTexture());

  // Core Tactile PBR Materials (deep indigo walls for rich Pixar contrast)
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x131b32,
      bumpMap: wallBump,
      bumpScale: 0.008,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const accentWallMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1526,
      bumpMap: wallBump,
      bumpScale: 0.008,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x101524,
      roughness: 0.62,
      metalness: 0.14,
    })
  );
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.012,
      roughness: 0.62,
      metalness: 0.08,
    })
  );
  const walnutMat = track(
    new THREE.MeshStandardMaterial({
      map: walnutMaps.map,
      bumpMap: walnutMaps.bumpMap,
      bumpScale: 0.009,
      roughnessMap: walnutMaps.roughnessMap,
      roughness: 0.48,
      metalness: 0.05,
    })
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a1f2c,
      roughness: 0.34,
      metalness: 0.8,
    })
  );
  const deskMatPad = track(
    new THREE.MeshStandardMaterial({
      map: deskMatTex,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const oakFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xa87549,
      bumpMap: walnutMaps.bumpMap,
      bumpScale: 0.005,
      roughness: 0.44,
      metalness: 0.06,
    })
  );
  const frameGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.24,
      metalness: 0.0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.28,
      transparent: true,
      opacity: 0.03,
      depthWrite: false,
    })
  );
  const goldFoilMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.28,
      metalness: 0.85,
    })
  );

  // 1. Room Floor, Walls, Baseboards & Acoustic Walnut Slat Panel
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(11, 9)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -0.4);
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(track(new THREE.PlaneGeometry(11, 5.5)), wallMat);
  backWall.position.set(0, 2.75, -2.2);
  backWall.receiveShadow = true;
  group.add(backWall);

  const leftWall = new THREE.Mesh(track(new THREE.PlaneGeometry(8.5, 5.5)), accentWallMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-3.4, 2.75, 1.0);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(track(new THREE.PlaneGeometry(8.5, 5.5)), accentWallMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(3.8, 2.75, 1.0);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  const backBaseboard = new THREE.Mesh(track(new THREE.BoxGeometry(11, 0.12, 0.04)), trimMat);
  backBaseboard.position.set(0, 0.06, -2.18);
  group.add(backBaseboard);

  // Left-wall acoustic walnut slat backing + slats
  const acousticBacking = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 2.38, 1.48)), trimMat);
  acousticBacking.position.set(-3.39, 1.85, -1.2);
  group.add(acousticBacking);

  const slatGeo = track(new THREE.BoxGeometry(0.032, 2.34, 0.095));
  for (let i = 0; i < 8; i++) {
    const slat = new THREE.Mesh(slatGeo, walnutMat);
    slat.position.set(-3.368, 1.85, -1.84 + i * 0.185);
    slat.receiveShadow = true;
    group.add(slat);
  }

  // 2. Main Sculpted Beveled Walnut Desk
  const deskGroup = new THREE.Group();
  const deskSlab = new THREE.Mesh(
    track(createBeveledSlabGeometry(2.4, 0.98, 0.056, 0.04, 0.008)),
    walnutMat
  );
  deskSlab.position.set(-0.46, DESK_TOP_Y - 0.028, -1.58);
  deskSlab.castShadow = true;
  deskSlab.receiveShadow = true;
  deskGroup.add(deskSlab);

  // Recessed metallic cable grommet on desk right-rear
  const grommet = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.034, 0.008, 20)), darkMetalMat);
  grommet.position.set(0.02, DESK_TOP_Y + 0.001, -1.94);
  deskGroup.add(grommet);

  // Powder-coated steel desk legs with rubber leveling feet
  const legVertGeo = track(new THREE.BoxGeometry(0.056, DESK_TOP_Y - 0.056, 0.056));
  const legBarGeo = track(new THREE.BoxGeometry(0.056, 0.044, 0.86));
  const rubberFootGeo = track(new THREE.CylinderGeometry(0.024, 0.028, 0.014, 14));
  [-1.54, 0.62].forEach((lx) => {
    const frontLeg = new THREE.Mesh(legVertGeo, darkMetalMat);
    frontLeg.position.set(lx, (DESK_TOP_Y - 0.056) / 2, -1.18);
    frontLeg.castShadow = true;
    deskGroup.add(frontLeg);

    const backLeg = new THREE.Mesh(legVertGeo, darkMetalMat);
    backLeg.position.set(lx, (DESK_TOP_Y - 0.056) / 2, -1.96);
    backLeg.castShadow = true;
    deskGroup.add(backLeg);

    const footBar = new THREE.Mesh(legBarGeo, darkMetalMat);
    footBar.position.set(lx, 0.032, -1.57);
    deskGroup.add(footBar);

    [-1.18, -1.96].forEach((lz) => {
      const foot = new THREE.Mesh(rubberFootGeo, trimMat);
      foot.position.set(lx, 0.007, lz);
      deskGroup.add(foot);
    });
  });

  const beam = new THREE.Mesh(track(new THREE.BoxGeometry(2.14, 0.045, 0.05)), darkMetalMat);
  beam.position.set(-0.46, DESK_TOP_Y - 0.085, -1.88);
  deskGroup.add(beam);

  // Stitched woven fabric desk mat
  const matMesh = new THREE.Mesh(track(new THREE.BoxGeometry(1.08, 0.008, 0.45)), deskMatPad);
  matMesh.position.set(-0.52, DESK_TOP_Y + 0.004, -1.35);
  matMesh.receiveShadow = true;
  deskGroup.add(matMesh);

  // Warm ambient LED strip tucked along the back edge of the desk (subtle HDR bloom)
  const deskLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffc066,
      emissive: 0xff8c24,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    })
  );
  const deskLedStrip = new THREE.Mesh(track(new THREE.BoxGeometry(2.26, 0.016, 0.016)), deskLedMat);
  deskLedStrip.position.set(-0.46, DESK_TOP_Y - 0.022, -2.075);
  deskGroup.add(deskLedStrip);
  group.add(deskGroup);

  // 3. Right Side Return Shelf / Credenza (with glowing RGB strip)
  const sideShelfGroup = new THREE.Group();
  const sideTop = new THREE.Mesh(
    track(createBeveledSlabGeometry(1.4, 0.74, 0.05, 0.03, 0.006)),
    walnutMat
  );
  sideTop.position.set(1.48, SIDE_SHELF_TOP_Y - 0.025, -1.72);
  sideTop.castShadow = true;
  sideTop.receiveShadow = true;
  sideShelfGroup.add(sideTop);

  const sideBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.28, SIDE_SHELF_TOP_Y - 0.05, 0.64)),
    trimMat
  );
  sideBody.position.set(1.48, (SIDE_SHELF_TOP_Y - 0.05) / 2, -1.72);
  sideBody.receiveShadow = true;
  sideShelfGroup.add(sideBody);

  // Subtle brass drawer pull handle on credenza front
  const drawerPull = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.014, 0.018)), goldFoilMat);
  drawerPull.position.set(1.48, 0.48, -1.39);
  sideShelfGroup.add(drawerPull);

  const sideShelfRgbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.85,
      roughness: 0.2,
    })
  );
  const sideRgbStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.32, 0.015, 0.016)),
    sideShelfRgbMat
  );
  sideRgbStrip.position.set(1.48, SIDE_SHELF_TOP_Y - 0.058, -1.365);
  sideShelfGroup.add(sideRgbStrip);
  group.add(sideShelfGroup);

  // 4. Floating Wooden Top Shelf with Warm Amber Under-Shelf LED, Detailed Books & Plant
  const topShelfGroup = new THREE.Group();
  const shelfPlank = new THREE.Mesh(
    track(createBeveledSlabGeometry(2.38, 0.35, 0.058, 0.02, 0.006)),
    walnutMat
  );
  shelfPlank.position.set(1.02, 2.02, -2.01);
  shelfPlank.castShadow = true;
  shelfPlank.receiveShadow = true;
  topShelfGroup.add(shelfPlank);

  const underShelfLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xff9b26,
      emissiveIntensity: 2.15,
      roughness: 0.2,
    })
  );
  const underShelfLed = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.26, 0.016, 0.022)),
    underShelfLedMat
  );
  underShelfLed.position.set(1.02, 1.984, -2.14);
  topShelfGroup.add(underShelfLed);

  const shelfTopSurfaceY = 2.02 + 0.029;

  // Hardcover books with gold spine bands
  const bookSpecs = [
    { x: 0.98, h: 0.28, w: 0.056, color: 0x2e587d, tilt: 0 },
    { x: 1.045, h: 0.24, w: 0.048, color: 0xb85c77, tilt: 0 },
    { x: 1.106, h: 0.30, w: 0.058, color: 0x357864, tilt: 0 },
    { x: 1.17, h: 0.26, w: 0.05, color: 0xd68538, tilt: 0 },
    { x: 1.255, h: 0.25, w: 0.05, color: 0x4b558c, tilt: -0.22 },
    { x: 1.58, h: 0.27, w: 0.054, color: 0x8f4747, tilt: 0 },
    { x: 1.646, h: 0.22, w: 0.048, color: 0x4b7d60, tilt: 0 },
  ];
  bookSpecs.forEach((b) => {
    const bookGroup = new THREE.Group();
    const bMat = track(
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.65, metalness: 0.04 })
    );
    const cover = new THREE.Mesh(track(new THREE.BoxGeometry(b.w, b.h, 0.21)), bMat);
    cover.castShadow = true;
    bookGroup.add(cover);

    // Cream page block inset + metallic gold spine stripe
    const band = new THREE.Mesh(track(new THREE.BoxGeometry(b.w + 0.002, 0.014, 0.012)), goldFoilMat);
    band.position.set(0, b.h * 0.26, 0.102);
    bookGroup.add(band);

    bookGroup.position.set(b.x, shelfTopSurfaceY + b.h / 2, -2.0);
    bookGroup.rotation.z = b.tilt;
    topShelfGroup.add(bookGroup);
  });

  // Cozy terracotta potted succulent plant on the left side of the floating shelf
  const plantGroup = new THREE.Group();
  const potMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc26948, roughness: 0.68, metalness: 0.04 })
  );
  const leafMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3f915b, roughness: 0.45, metalness: 0.05 })
  );
  const potPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.046, 0),
    new THREE.Vector2(0.062, 0.105),
    new THREE.Vector2(0.068, 0.115),
    new THREE.Vector2(0.065, 0.132),
    new THREE.Vector2(0.054, 0.132),
  ];
  const pot = new THREE.Mesh(track(new THREE.LatheGeometry(potPoints, 20)), potMat);
  pot.castShadow = true;
  plantGroup.add(pot);

  // Rosette of sculpted succulent leaves
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const tier = i < 5 ? 0 : 1;
    const leaf = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.016, 0.042, 6, 10)), leafMat);
    const rad = tier === 0 ? 0.036 : 0.018;
    leaf.position.set(Math.cos(angle) * rad, 0.145 + tier * 0.022, Math.sin(angle) * rad);
    leaf.rotation.z = -Math.cos(angle) * (tier === 0 ? 0.72 : 0.35);
    leaf.rotation.x = Math.sin(angle) * (tier === 0 ? 0.72 : 0.35);
    plantGroup.add(leaf);
  }
  plantGroup.position.set(0.46, shelfTopSurfaceY, -1.98);
  topShelfGroup.add(plantGroup);
  group.add(topShelfGroup);

  // 5. Two Wooden Framed Wall Portraits with Clearcoated Reflective Glass Pane
  const buildWallFrame = (
    x: number,
    y: number,
    artTexture: THREE.CanvasTexture
  ): THREE.Group => {
    const frameGroup = new THREE.Group();
    const outerW = 0.56;
    const outerH = 0.68;
    const border = 0.038;
    const depth = 0.036;

    const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(outerW, border, depth)), oakFrameMat);
    topBar.position.set(0, outerH / 2 - border / 2, 0);
    topBar.castShadow = true;
    frameGroup.add(topBar);

    const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(outerW, border, depth)), oakFrameMat);
    botBar.position.set(0, -outerH / 2 + border / 2, 0);
    botBar.castShadow = true;
    frameGroup.add(botBar);

    const leftBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(border, outerH - border * 2, depth)),
      oakFrameMat
    );
    leftBar.position.set(-outerW / 2 + border / 2, 0, 0);
    frameGroup.add(leftBar);

    const rightBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(border, outerH - border * 2, depth)),
      oakFrameMat
    );
    rightBar.position.set(outerW / 2 - border / 2, 0, 0);
    frameGroup.add(rightBar);

    const artMat = track(
      new THREE.MeshStandardMaterial({
        map: artTexture,
        roughness: 0.78,
        metalness: 0.0,
      })
    );
    const artW = outerW - border * 1.9;
    const artH = outerH - border * 1.9;
    const canvasPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(artW, artH)), artMat);
    canvasPlane.position.z = 0.004;
    frameGroup.add(canvasPlane);

    // Subtle reflective picture glass over art
    const glassPane = new THREE.Mesh(track(new THREE.PlaneGeometry(artW, artH)), frameGlassMat);
    glassPane.position.z = 0.015;
    frameGroup.add(glassPane);

    frameGroup.position.set(x, y, -2.18);
    return frameGroup;
  };

  group.add(buildWallFrame(-1.24, 2.08, explorerArtTex));
  group.add(buildWallFrame(-0.56, 2.08, hostArtTex));

  // 6. Floating Warm Studio Dust Motes inside the Lamp Beam
  const dustCount = 54;
  const dustBasePositions = new Float32Array(dustCount * 3);
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const px = -1.55 + ((i * 73) % 100) / 100 * 3.0;
    const py = 0.92 + ((i * 41) % 100) / 100 * 1.48;
    const pz = -1.95 + ((i * 29) % 100) / 100 * 1.5;
    dustBasePositions[i * 3] = px;
    dustBasePositions[i * 3 + 1] = py;
    dustBasePositions[i * 3 + 2] = pz;
    dustPositions[i * 3] = px;
    dustPositions[i * 3 + 1] = py;
    dustPositions[i * 3 + 2] = pz;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      map: dustTex,
      size: 0.03,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  return {
    group,
    dustPoints,
    dustBasePositions,
    sideShelfRgbMat,
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
