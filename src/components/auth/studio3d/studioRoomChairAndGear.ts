import * as THREE from 'three';
import { DESK_TOP_Y } from './studioRoomArchitecture';

export interface SharedPropMaterials {
  matteBlackMat: THREE.MeshStandardMaterial;
  softRubberMat: THREE.MeshStandardMaterial;
  brushedAluminumMat: THREE.MeshPhysicalMaterial;
  chromeMat: THREE.MeshStandardMaterial;
  brassMat: THREE.MeshStandardMaterial;
  speakerWoodCheekMat: THREE.MeshStandardMaterial;
  kevlarConeMat: THREE.MeshStandardMaterial;
  quiltedLeatherMat: THREE.MeshPhysicalMaterial;
  darkLeatherMat: THREE.MeshStandardMaterial;
}

export type TrackDisposable = <T extends { dispose: () => void }>(res: T) => T;

/**
 * Helper to build a smooth beveled rounded rectangular prism via ExtrudeGeometry.
 */
export function createRoundedPanelGeo(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevel = 0.008
): THREE.ExtrudeGeometry {
  const hw = width / 2 - bevel;
  const hh = height / 2 - bevel;
  const r = Math.min(radius, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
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
    depth: Math.max(0.005, depth - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.center();
  return geo;
}

/**
 * Broadcast condenser microphone mounted on an articulated boom arm with shock mount & pop filter.
 */
export function buildBroadcastMic(
  mats: SharedPropMaterials,
  track: TrackDisposable
): THREE.Group {
  const micGroup = new THREE.Group();
  const micClamp = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.055, 0.065, 0.065)),
    mats.matteBlackMat
  );
  micClamp.position.set(0, 0.025, 0);
  micGroup.add(micClamp);

  const boomCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0.02, 0.42, 0.08),
    new THREE.Vector3(0.18, 0.54, 0.24),
    new THREE.Vector3(0.32, 0.44, 0.4),
  ]);
  const boomArm = new THREE.Mesh(
    track(new THREE.TubeGeometry(boomCurve, 22, 0.009, 10, false)),
    mats.matteBlackMat
  );
  boomArm.castShadow = true;
  micGroup.add(boomArm);

  const micHead = new THREE.Group();
  micHead.position.set(0.32, 0.41, 0.4);
  micHead.rotation.x = 0.28;
  micHead.rotation.z = -0.25;

  const shockRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.005, 10, 22)),
    mats.matteBlackMat
  );
  shockRing.rotation.x = Math.PI / 2;
  micHead.add(shockRing);

  const micBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.022, 0.02, 0.115, 20)),
    mats.brushedAluminumMat
  );
  micBody.position.y = -0.015;
  micBody.castShadow = true;
  micHead.add(micBody);

  const micGrille = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.022, 0.032, 8, 16)),
    mats.chromeMat
  );
  micGrille.position.y = 0.052;
  micHead.add(micGrille);

  const micLedMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 2.2 })
  );
  const micLedRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0225, 0.0025, 8, 20)),
    micLedMat
  );
  micLedRing.rotation.x = Math.PI / 2;
  micLedRing.position.y = 0.028;
  micHead.add(micLedRing);

  const popFilter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.052, 0.052, 0.006, 22)),
    mats.softRubberMat
  );
  popFilter.rotation.x = Math.PI / 2;
  popFilter.position.set(0.03, 0.048, 0.068);
  micHead.add(popFilter);

  micGroup.add(micHead);
  micGroup.position.set(-1.38, DESK_TOP_Y, -1.96);
  return micGroup;
}

/**
 * Single studio monitor speaker with walnut cheeks, Lathe Kevlar woofer cone, and silk dome tweeter.
 */
export function buildStudioSpeaker(
  x: number,
  z: number,
  rotY: number,
  mats: SharedPropMaterials,
  track: TrackDisposable
): THREE.Group {
  const spk = new THREE.Group();
  const cabinet = new THREE.Mesh(
    track(createRoundedPanelGeo(0.165, 0.255, 0.185, 0.014, 0.006)),
    mats.matteBlackMat
  );
  cabinet.position.y = 0.13;
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  spk.add(cabinet);

  [-0.084, 0.084].forEach((sx) => {
    const cheek = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.008, 0.23, 0.165)),
      mats.speakerWoodCheekMat
    );
    cheek.position.set(sx, 0.13, 0);
    spk.add(cheek);
  });

  const wooferPoints = [
    new THREE.Vector2(0.014, 0.004),
    new THREE.Vector2(0.054, 0.02),
    new THREE.Vector2(0.058, 0.02),
  ];
  const woofer = new THREE.Mesh(
    track(new THREE.LatheGeometry(wooferPoints, 24)),
    mats.kevlarConeMat
  );
  woofer.rotation.x = Math.PI / 2;
  woofer.position.set(0, 0.095, 0.075);
  spk.add(woofer);

  const surround = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.056, 0.007, 10, 24)),
    mats.softRubberMat
  );
  surround.position.set(0, 0.095, 0.094);
  spk.add(surround);

  const dustCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 14, 12)), mats.matteBlackMat);
  dustCap.scale.z = 0.5;
  dustCap.position.set(0, 0.095, 0.08);
  spk.add(dustCap);

  const tweeterRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.024, 0.004, 10, 20)),
    mats.brushedAluminumMat
  );
  tweeterRing.position.set(0, 0.195, 0.094);
  spk.add(tweeterRing);

  const tweeterDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.018, 14, 12)),
    mats.softRubberMat
  );
  tweeterDome.scale.z = 0.5;
  tweeterDome.position.set(0, 0.195, 0.092);
  spk.add(tweeterDome);

  const pwrLed = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.004, 8, 8)),
    track(new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffc857, emissiveIntensity: 2.0 }))
  );
  pwrLed.position.set(0.058, 0.228, 0.094);
  spk.add(pwrLed);

  spk.position.set(x, DESK_TOP_Y, z);
  spk.rotation.y = rotY;
  return spk;
}

/**
 * Lathe-turned ceramic coffee mug on a cork coaster with 5 animated rising steam sprites.
 */
export function buildCoffeeMugWithSteam(
  mats: SharedPropMaterials,
  steamTex: THREE.CanvasTexture,
  track: TrackDisposable
): { mugGroup: THREE.Group; steamSprites: THREE.Sprite[]; steamBaseY: number } {
  const mugGroup = new THREE.Group();
  const ceramicMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8cbb6,
      roughness: 0.36,
      metalness: 0.02,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
    })
  );
  const coffeeSurfaceMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x2a1408,
      roughness: 0.08,
      clearcoat: 1.0,
    })
  );
  const mugProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.038, 0),
    new THREE.Vector2(0.044, 0.016),
    new THREE.Vector2(0.046, 0.088),
    new THREE.Vector2(0.043, 0.095),
    new THREE.Vector2(0.038, 0.094),
    new THREE.Vector2(0.038, 0.072),
  ];
  const mugBody = new THREE.Mesh(track(new THREE.LatheGeometry(mugProfile, 26)), ceramicMat);
  mugBody.castShadow = true;
  mugGroup.add(mugBody);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.042, 0.078, 0),
    new THREE.Vector3(0.074, 0.068, 0),
    new THREE.Vector3(0.072, 0.03, 0),
    new THREE.Vector3(0.041, 0.022, 0),
  ]);
  const mugHandle = new THREE.Mesh(
    track(new THREE.TubeGeometry(handleCurve, 16, 0.007, 10, false)),
    ceramicMat
  );
  mugHandle.castShadow = true;
  mugGroup.add(mugHandle);

  const mugBand = new THREE.Mesh(track(new THREE.TorusGeometry(0.0455, 0.003, 8, 26)), mats.brassMat);
  mugBand.rotation.x = Math.PI / 2;
  mugBand.position.y = 0.022;
  mugGroup.add(mugBand);

  const coffeeDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.038, 20)), coffeeSurfaceMat);
  coffeeDisc.rotation.x = -Math.PI / 2;
  coffeeDisc.position.y = 0.082;
  mugGroup.add(coffeeDisc);

  const coaster = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.056, 0.058, 0.006, 22)),
    mats.speakerWoodCheekMat
  );
  coaster.position.y = 0.003;
  mugGroup.add(coaster);

  mugGroup.position.set(0.08, DESK_TOP_Y, -1.26);
  mugGroup.rotation.y = -0.65;

  const steamSprites: THREE.Sprite[] = [];
  const steamBaseY = DESK_TOP_Y + 0.105;
  for (let s = 0; s < 5; s++) {
    const sMat = track(
      new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      })
    );
    const sprite = new THREE.Sprite(sMat);
    sprite.position.set(0.08, steamBaseY + s * 0.035, -1.26);
    sprite.scale.set(0.055, 0.055, 1);
    steamSprites.push(sprite);
  }

  return { mugGroup, steamSprites, steamBaseY };
}

/**
 * Sculpted over-ear studio headphones resting on the desk with curved trailing audio cord.
 */
export function buildStudioHeadphones(
  mats: SharedPropMaterials,
  track: TrackDisposable
): THREE.Group {
  const hpGroup = new THREE.Group();
  const hpBand = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.098, 0.015, 14, 32, Math.PI * 1.18)),
    mats.darkLeatherMat
  );
  hpBand.rotation.x = Math.PI / 2;
  hpBand.rotation.z = -0.25;
  hpBand.position.set(0, 0.04, 0);
  hpBand.castShadow = true;
  hpGroup.add(hpBand);

  [-0.09, 0.09].forEach((sideX) => {
    const cup = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.048, 0.042, 0.036, 24)),
      mats.matteBlackMat
    );
    cup.position.set(sideX, 0.038, 0.046);
    cup.rotation.z = sideX < 0 ? 0.24 : -0.24;
    cup.castShadow = true;
    hpGroup.add(cup);

    const pad = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.037, 0.016, 12, 24)),
      mats.softRubberMat
    );
    pad.position.set(sideX, 0.022, 0.046);
    pad.rotation.x = Math.PI / 2;
    hpGroup.add(pad);

    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.036, 0.0045, 10, 24)),
      mats.brassMat
    );
    ring.position.set(sideX, 0.056, 0.046);
    ring.rotation.x = Math.PI / 2;
    hpGroup.add(ring);
  });

  const hpCableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.09, 0.025, 0.075),
    new THREE.Vector3(-0.18, 0.008, 0.14),
    new THREE.Vector3(-0.32, 0.007, 0.08),
    new THREE.Vector3(-0.36, 0.007, -0.08),
  ]);
  const hpCable = new THREE.Mesh(
    track(new THREE.TubeGeometry(hpCableCurve, 24, 0.0038, 8, false)),
    mats.softRubberMat
  );
  hpGroup.add(hpCable);

  hpGroup.position.set(-1.24, DESK_TOP_Y + 0.002, -1.24);
  hpGroup.rotation.y = 0.55;
  return hpGroup;
}

/**
 * Clearcoated tempered-glass RGB gaming PC tower with 3 spinning 7-blade fans & internal GPU/RAM glow.
 */
export function buildStudioPcTower(
  mats: SharedPropMaterials,
  track: TrackDisposable
): {
  pcGroup: THREE.Group;
  pcFans: THREE.Group[];
  pcFanRingMats: THREE.MeshStandardMaterial[];
} {
  const pcGroup = new THREE.Group();
  const pcChassis = new THREE.Mesh(
    track(createRoundedPanelGeo(0.245, 0.485, 0.445, 0.014, 0.006)),
    mats.matteBlackMat
  );
  pcChassis.position.y = 0.252;
  pcChassis.castShadow = true;
  pcChassis.receiveShadow = true;
  pcGroup.add(pcChassis);

  [-0.09, 0.09].forEach((fx) => {
    [-0.17, 0.17].forEach((fz) => {
      const foot = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.018, 0.02, 0.014, 12)),
        mats.brushedAluminumMat
      );
      foot.position.set(fx, 0.007, fz);
      pcGroup.add(foot);
    });
  });

  const pcGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1120,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    })
  );
  const pcFrontGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.215, 0.445)), pcGlassMat);
  pcFrontGlass.position.set(0, 0.252, 0.226);
  pcGroup.add(pcFrontGlass);

  const pcSideGlass = new THREE.Mesh(track(new THREE.PlaneGeometry(0.39, 0.42)), pcGlassMat);
  pcSideGlass.rotation.y = -Math.PI / 2;
  pcSideGlass.position.set(-0.126, 0.252, 0);
  pcGroup.add(pcSideGlass);

  const pcFans: THREE.Group[] = [];
  const pcFanRingMats: THREE.MeshStandardMaterial[] = [];
  const fanColors = [0x22c55e, 0x10b981, 0x06b6d4];
  fanColors.forEach((hex, i) => {
    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 0.12 + i * 0.132, 0.216);

    const ringMat = track(
      new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 1.95,
        roughness: 0.22,
      })
    );
    pcFanRingMats.push(ringMat);

    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.054, 0.0075, 12, 28)), ringMat);
    fanGroup.add(ring);

    const hub = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.015, 0.015, 0.012, 14)),
      mats.matteBlackMat
    );
    hub.rotation.x = Math.PI / 2;
    fanGroup.add(hub);

    const bladeGeo = track(new THREE.BoxGeometry(0.09, 0.013, 0.004));
    for (let b = 0; b < 7; b++) {
      const blade = new THREE.Mesh(bladeGeo, mats.brushedAluminumMat);
      blade.rotation.z = (b * Math.PI * 2) / 7;
      fanGroup.add(blade);
    }

    pcFans.push(fanGroup);
    pcGroup.add(fanGroup);
  });

  const gpuBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, 0.02, 0.28)), pcFanRingMats[0]);
  gpuBar.position.set(-0.118, 0.22, -0.02);
  pcGroup.add(gpuBar);

  [-0.018, 0.004].forEach((rz) => {
    const ramStick = new THREE.Mesh(track(new THREE.BoxGeometry(0.008, 0.11, 0.01)), pcFanRingMats[2]);
    ramStick.position.set(-0.116, 0.34, rz);
    pcGroup.add(ramStick);
  });

  pcGroup.position.set(0.32, DESK_TOP_Y, -1.78);
  pcGroup.rotation.y = -0.24;
  return { pcGroup, pcFans, pcFanRingMats };
}

/**
 * Sculpted diamond-quilted stitched-leather racing gaming chair (left invitingly empty for the user).
 */
export function buildStudioGamingChair(
  mats: SharedPropMaterials,
  track: TrackDisposable
): THREE.Group {
  const chairGroup = new THREE.Group();

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.018, 0.3, 6, 12)),
      mats.matteBlackMat
    );
    arm.rotation.x = Math.PI / 2;
    arm.rotation.z = -angle;
    arm.position.set(Math.sin(angle) * 0.165, 0.068, Math.cos(angle) * 0.165);
    chairGroup.add(arm);

    const wheel = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.029, 0.029, 0.038, 16)),
      mats.softRubberMat
    );
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.sin(angle) * 0.315, 0.029, Math.cos(angle) * 0.315);
    chairGroup.add(wheel);
  }

  const piston = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.034, 0.36, 18)),
    mats.chromeMat
  );
  piston.position.y = 0.25;
  chairGroup.add(piston);

  const seatBase = new THREE.Mesh(
    track(createRoundedPanelGeo(0.52, 0.11, 0.52, 0.045, 0.018)),
    mats.quiltedLeatherMat
  );
  seatBase.position.set(0, 0.47, 0);
  seatBase.castShadow = true;
  seatBase.receiveShadow = true;
  chairGroup.add(seatBase);

  [-0.245, 0.245].forEach((bx) => {
    const bolster = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.048, 0.42, 8, 14)),
      mats.darkLeatherMat
    );
    bolster.rotation.x = Math.PI / 2;
    bolster.position.set(bx, 0.505, 0.01);
    bolster.castShadow = true;
    chairGroup.add(bolster);
  });

  const backrest = new THREE.Mesh(
    track(createRoundedPanelGeo(0.49, 0.88, 0.11, 0.085, 0.022)),
    mats.quiltedLeatherMat
  );
  backrest.position.set(0, 0.93, -0.23);
  backrest.rotation.x = -0.1;
  backrest.castShadow = true;
  chairGroup.add(backrest);

  [-0.235, 0.235].forEach((sx) => {
    const wing = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.052, 0.68, 8, 14)),
      mats.darkLeatherMat
    );
    wing.position.set(sx, 0.91, -0.195);
    wing.rotation.x = -0.1;
    wing.rotation.z = sx < 0 ? -0.05 : 0.05;
    wing.castShadow = true;
    chairGroup.add(wing);
  });

  const lumbarPillow = new THREE.Mesh(
    track(createRoundedPanelGeo(0.32, 0.14, 0.085, 0.04, 0.02)),
    mats.darkLeatherMat
  );
  lumbarPillow.position.set(0, 0.64, -0.155);
  chairGroup.add(lumbarPillow);

  const headrest = new THREE.Mesh(
    track(createRoundedPanelGeo(0.28, 0.135, 0.085, 0.045, 0.022)),
    mats.darkLeatherMat
  );
  headrest.position.set(0, 1.255, -0.185);
  chairGroup.add(headrest);

  [-0.098, 0.098].forEach((cx) => {
    const grommet = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.032, 0.008, 10, 18)),
      mats.brushedAluminumMat
    );
    grommet.scale.set(0.95, 1.35, 1);
    grommet.position.set(cx, 1.12, -0.192);
    chairGroup.add(grommet);
  });

  [-0.31, 0.31].forEach((ax) => {
    const stem = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.018, 0.19, 6, 12)),
      mats.matteBlackMat
    );
    stem.position.set(ax, 0.58, -0.02);
    chairGroup.add(stem);
    const pad = new THREE.Mesh(
      track(createRoundedPanelGeo(0.082, 0.032, 0.27, 0.016, 0.008)),
      mats.darkLeatherMat
    );
    pad.position.set(ax, 0.695, 0.02);
    chairGroup.add(pad);
  });

  chairGroup.position.set(0.66, 0, -0.64);
  chairGroup.rotation.y = -2.42;
  return chairGroup;
}
