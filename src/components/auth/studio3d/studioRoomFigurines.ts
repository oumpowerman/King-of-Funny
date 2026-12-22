import * as THREE from 'three';
import { DESK_TOP_Y, SIDE_SHELF_TOP_Y } from './studioRoomArchitecture';

export interface StudioFigurinesHandle {
  group: THREE.Group;
  animate: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Helper to create a smooth chamfered/rounded box using ExtrudeGeometry for Pixar-style sculpted silhouettes.
 */
function createRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  bevelSize = 0.008
): THREE.ExtrudeGeometry {
  const r = Math.min(radius, width * 0.4, height * 0.4);
  const shape = new THREE.Shape();
  const hw = width / 2 - bevelSize;
  const hh = height / 2 - bevelSize;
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

/**
 * Builds the 4 signature Pixar-style high-craft desk figurines inspired by the logo room:
 * 1. Retro Blue-Orange Robot (chamfered body, glass chest gauge, coiled neck, pincer arms)
 * 2. Silver-Red Mini Robot (anodized rounded head, glowing ruby visor, chest EQ LEDs)
 * 3. Cute White Mascot Buddy (organic pear body, rosy blush cheeks, glossy catchlight eyes)
 * 4. Playful Green Horned Monster (sculpted body, ribbed belly, curved ivory horns, cheeky fangs)
 */
export function buildStudioFigurines(): StudioFigurinesHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  // Shared Pixar-grade toy finishes (varied clearcoat, roughness & metalness)
  const brushedSteelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 0.24, metalness: 0.88 })
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9a24c, roughness: 0.28, metalness: 0.86 })
  );
  const glossyEyeDarkMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x10131c,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );
  const catchlightMat = track(
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  const warmEyeGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffc857,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    })
  );

  // =========================================================================
  // 1. RETRO BLUE-ORANGE ROBOT (Left of Monitor — Pixar Vinyl/Tin Toy Finish)
  // =========================================================================
  const blueBot = new THREE.Group();
  const botBlueMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b76b8,
      roughness: 0.34,
      metalness: 0.38,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    })
  );
  const botOrangeMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2822c,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.2,
    })
  );
  const gaugeGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbf4ff,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.55,
    })
  );

  // Rounded dual-tone boots & articulated capsule legs
  [-0.032, 0.032].forEach((lx) => {
    const boot = new THREE.Mesh(
      track(createRoundedBoxGeometry(0.04, 0.026, 0.056, 0.01, 0.004)),
      botOrangeMat
    );
    boot.position.set(lx, 0.013, 0.008);
    boot.castShadow = true;
    blueBot.add(boot);

    const leg = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.014, 0.036, 6, 12)), botBlueMat);
    leg.position.set(lx, 0.05, 0);
    leg.castShadow = true;
    blueBot.add(leg);
  });

  // Waist hip ring
  const waist = new THREE.Mesh(track(new THREE.CylinderGeometry(0.044, 0.04, 0.016, 18)), brushedSteelMat);
  waist.position.y = 0.076;
  blueBot.add(waist);

  // Beveled torso with recessed brass chest gauge & glass crystal dome
  const torso = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.114, 0.106, 0.084, 0.018, 0.007)),
    botBlueMat
  );
  torso.position.y = 0.134;
  torso.castShadow = true;
  blueBot.add(torso);

  const chestPlate = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.072, 0.054, 0.014, 0.009, 0.003)),
    botOrangeMat
  );
  chestPlate.position.set(0, 0.136, 0.041);
  blueBot.add(chestPlate);

  const gaugeRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.016, 0.0035, 10, 20)), brassMat);
  gaugeRim.position.set(-0.014, 0.136, 0.049);
  blueBot.add(gaugeRim);

  const gaugeFace = new THREE.Mesh(track(new THREE.CircleGeometry(0.015, 16)), warmEyeGlowMat);
  gaugeFace.position.set(-0.014, 0.136, 0.048);
  blueBot.add(gaugeFace);

  const gaugeGlass = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.016, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    gaugeGlassMat
  );
  gaugeGlass.rotation.x = Math.PI / 2;
  gaugeGlass.position.set(-0.014, 0.136, 0.048);
  blueBot.add(gaugeGlass);

  // Chest toggle buttons
  [0.013, 0.025].forEach((bx, idx) => {
    const btn = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.008, 10)),
      idx === 0 ? brushedSteelMat : warmEyeGlowMat
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, 0.142, 0.049);
    blueBot.add(btn);
  });

  // Coiled spring neck
  const neckRings = [0.194, 0.201, 0.208];
  neckRings.forEach((ny) => {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.017, 0.0032, 8, 16)), brushedSteelMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ny;
    blueBot.add(ring);
  });

  // Expressive animated head sub-group
  const blueBotHeadGroup = new THREE.Group();
  blueBotHeadGroup.position.y = 0.248;

  const headBox = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.104, 0.082, 0.084, 0.018, 0.007)),
    botBlueMat
  );
  headBox.castShadow = true;
  blueBotHeadGroup.add(headBox);

  // Ear bolts
  [-0.056, 0.056].forEach((ex) => {
    const ear = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.016, 16)), botOrangeMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(ex, 0.002, 0);
    blueBotHeadGroup.add(ear);
  });

  // Glowing vintage eyes with brass bezels + cute visor brow
  [-0.023, 0.023].forEach((ex) => {
    const eyeRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.0145, 0.0032, 10, 18)), brassMat);
    eyeRim.position.set(ex, 0.008, 0.042);
    blueBotHeadGroup.add(eyeRim);

    const eyeLens = new THREE.Mesh(track(new THREE.SphereGeometry(0.0125, 14, 12)), warmEyeGlowMat);
    eyeLens.scale.z = 0.45;
    eyeLens.position.set(ex, 0.008, 0.041);
    blueBotHeadGroup.add(eyeLens);

    const pupil = new THREE.Mesh(track(new THREE.SphereGeometry(0.005, 10, 10)), glossyEyeDarkMat);
    pupil.position.set(ex, 0.008, 0.047);
    blueBotHeadGroup.add(pupil);
  });

  // Cute grille smile plate
  const mouthPlate = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.046, 0.013, 0.008, 0.005, 0.002)),
    brushedSteelMat
  );
  mouthPlate.position.set(0, -0.02, 0.041);
  blueBotHeadGroup.add(mouthPlate);

  // Tapered antenna with glowing orange tip
  const antBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.016, 0.012, 14)), brushedSteelMat);
  antBase.position.y = 0.044;
  blueBotHeadGroup.add(antBase);

  const antStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0035, 0.006, 0.042, 10)), brushedSteelMat);
  antStem.position.y = 0.068;
  blueBotHeadGroup.add(antStem);

  const antOrbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff8c38,
      emissive: 0xff6b1a,
      emissiveIntensity: 1.45,
      roughness: 0.22,
    })
  );
  const antOrb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0125, 16, 14)),
    antOrbMat
  );
  antOrb.position.y = 0.094;
  blueBotHeadGroup.add(antOrb);
  blueBot.add(blueBotHeadGroup);

  // Articulated arms with domed shoulders & C-clamp pincer hands
  [-1, 1].forEach((side) => {
    const shoulder = new THREE.Mesh(track(new THREE.SphereGeometry(0.019, 14, 12)), botOrangeMat);
    shoulder.position.set(side * 0.066, 0.162, 0);
    blueBot.add(shoulder);

    const arm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.011, 0.048, 6, 12)), brushedSteelMat);
    arm.position.set(side * 0.075, 0.122, 0.012);
    arm.rotation.x = -0.32;
    arm.rotation.z = side * 0.12;
    arm.castShadow = true;
    blueBot.add(arm);

    const claw = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.014, 0.0045, 8, 16, Math.PI * 1.45)),
      botOrangeMat
    );
    claw.position.set(side * 0.078, 0.088, 0.028);
    claw.rotation.y = Math.PI / 2;
    claw.rotation.x = 0.3;
    blueBot.add(claw);
  });

  blueBot.position.set(-1.35, DESK_TOP_Y, -1.72);
  blueBot.rotation.y = 0.42;
  group.add(blueBot);

  // =========================================================================
  // 2. SILVER-RED MINI ROBOT (Right of Monitor — Retro Chrome Collectible)
  // =========================================================================
  const silverBot = new THREE.Group();
  const silverBodyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xb9c4d4,
      roughness: 0.22,
      metalness: 0.82,
      clearcoat: 0.5,
      clearcoatRoughness: 0.15,
    })
  );
  const rubyVisorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe63946,
      emissive: 0xe63946,
      emissiveIntensity: 1.45,
      roughness: 0.1,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  const redAccentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd93838,
      roughness: 0.32,
      metalness: 0.25,
      clearcoat: 0.65,
    })
  );

  // Boots & legs
  [-0.024, 0.024].forEach((lx) => {
    const foot = new THREE.Mesh(
      track(createRoundedBoxGeometry(0.032, 0.02, 0.044, 0.008, 0.003)),
      redAccentMat
    );
    foot.position.set(lx, 0.01, 0.006);
    silverBot.add(foot);
    const leg = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.011, 0.026, 6, 10)), silverBodyMat);
    leg.position.set(lx, 0.038, 0);
    silverBot.add(leg);
  });

  // Chamfered torso with 3 glowing equalizer bars
  const sTorso = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.094, 0.088, 0.068, 0.015, 0.006)),
    silverBodyMat
  );
  sTorso.position.y = 0.102;
  sTorso.castShadow = true;
  silverBot.add(sTorso);

  const eqColors = [0x38bdf8, 0x34d399, 0xfbbf24];
  eqColors.forEach((hex, idx) => {
    const barMat = track(
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.2 })
    );
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.011, 0.018 + idx * 0.006, 0.008)), barMat);
    bar.position.set(-0.018 + idx * 0.018, 0.102, 0.035);
    silverBot.add(bar);
  });

  // Rounded helmet head + glossy glowing ruby visor
  const sHead = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.09, 0.068, 0.072, 0.018, 0.007)),
    silverBodyMat
  );
  sHead.position.y = 0.184;
  sHead.castShadow = true;
  silverBot.add(sHead);

  const sVisor = new THREE.Mesh(
    track(createRoundedBoxGeometry(0.068, 0.024, 0.014, 0.008, 0.003)),
    rubyVisorMat
  );
  sVisor.position.set(0, 0.186, 0.034);
  silverBot.add(sVisor);

  // Twin side ear antennae + crown red orb
  [-0.048, 0.048].forEach((ex) => {
    const ear = new THREE.Mesh(track(new THREE.SphereGeometry(0.012, 12, 10)), redAccentMat);
    ear.position.set(ex, 0.186, 0);
    silverBot.add(ear);
  });
  const sCrownStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.003, 0.005, 0.026, 8)), brushedSteelMat);
  sCrownStem.position.y = 0.228;
  silverBot.add(sCrownStem);
  const sCrownOrb = new THREE.Mesh(track(new THREE.SphereGeometry(0.01, 12, 10)), rubyVisorMat);
  sCrownOrb.position.y = 0.244;
  silverBot.add(sCrownOrb);

  // Arms
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.01, 0.042, 6, 10)), silverBodyMat);
    arm.position.set(side * 0.058, 0.102, 0.008);
    arm.rotation.z = side * 0.16;
    silverBot.add(arm);
  });

  silverBot.position.set(-0.04, DESK_TOP_Y, -1.7);
  silverBot.rotation.y = -0.22;
  group.add(silverBot);

  // =========================================================================
  // 3. CUTE ROUND WHITE MASCOT BUDDY (Pixar Vinyl Figure with Blush & Scarf)
  // =========================================================================
  const buddy = new THREE.Group();
  const ivoryVinylMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xd8d2c8,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
    })
  );
  const blushMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf4978e, roughness: 0.65, metalness: 0 })
  );

  // Stubby rounded feet
  [-0.02, 0.02].forEach((fx) => {
    const foot = new THREE.Mesh(track(new THREE.SphereGeometry(0.016, 14, 12)), ivoryVinylMat);
    foot.scale.set(1, 0.65, 1.25);
    foot.position.set(fx, 0.01, 0.008);
    buddy.add(foot);
  });

  // Organic pear torso (LatheGeometry)
  const buddyTorsoPoints = [
    new THREE.Vector2(0.0, 0.012),
    new THREE.Vector2(0.042, 0.02),
    new THREE.Vector2(0.048, 0.048),
    new THREE.Vector2(0.036, 0.082),
    new THREE.Vector2(0.022, 0.094),
    new THREE.Vector2(0.0, 0.096),
  ];
  const buddyBody = new THREE.Mesh(track(new THREE.LatheGeometry(buddyTorsoPoints, 24)), ivoryVinylMat);
  buddyBody.castShadow = true;
  buddy.add(buddyBody);

  // Cute cozy orange collar/scarf accent
  const buddyScarf = new THREE.Mesh(track(new THREE.TorusGeometry(0.028, 0.0085, 10, 22)), botOrangeMat);
  buddyScarf.rotation.x = Math.PI / 2;
  buddyScarf.position.y = 0.092;
  buddy.add(buddyScarf);

  // Pixar oversized rounded head with rosy cheeks & catchlight eyes
  const buddyHead = new THREE.Group();
  buddyHead.position.y = 0.136;

  const headSphere = new THREE.Mesh(track(new THREE.SphereGeometry(0.052, 24, 20)), ivoryVinylMat);
  headSphere.scale.set(1.06, 0.98, 0.96);
  headSphere.castShadow = true;
  buddyHead.add(headSphere);

  [-0.019, 0.019].forEach((ex) => {
    const eye = new THREE.Mesh(track(new THREE.SphereGeometry(0.008, 12, 12)), glossyEyeDarkMat);
    eye.position.set(ex, 0.004, 0.046);
    buddyHead.add(eye);

    const spark = new THREE.Mesh(track(new THREE.SphereGeometry(0.0026, 8, 8)), catchlightMat);
    spark.position.set(ex + 0.0025, 0.007, 0.0525);
    buddyHead.add(spark);

    const blush = new THREE.Mesh(track(new THREE.SphereGeometry(0.01, 10, 10)), blushMat);
    blush.scale.set(1.25, 0.65, 0.3);
    blush.position.set(ex * 1.45, -0.009, 0.043);
    buddyHead.add(blush);
  });

  // Cheerful waving stubby arms
  const leftWaveArm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.011, 0.026, 6, 10)), ivoryVinylMat);
  leftWaveArm.position.set(-0.046, 0.068, 0.012);
  leftWaveArm.rotation.z = 0.65;
  buddy.add(leftWaveArm);

  const rightWaveArm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.011, 0.028, 6, 10)), ivoryVinylMat);
  rightWaveArm.position.set(0.048, 0.082, 0.014);
  rightWaveArm.rotation.z = -1.15;
  buddy.add(rightWaveArm);

  buddy.add(buddyHead);
  buddy.position.set(0.11, DESK_TOP_Y, -1.54);
  buddy.rotation.y = -0.35;
  group.add(buddy);

  // =========================================================================
  // 4. PLAYFUL GREEN HORNED MINI MONSTER (Right Side Shelf — Logo Mascot)
  // =========================================================================
  const monster = new THREE.Group();
  const monsterGreenMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x1c9451,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
    })
  );
  const monsterBellyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x99d977, roughness: 0.52, metalness: 0.02 })
  );
  const hornMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1e1c1,
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.45,
    })
  );
  const scleraMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfffdf5,
      roughness: 0.12,
      clearcoat: 1.0,
    })
  );
  const mouthDarkMat = track(new THREE.MeshStandardMaterial({ color: 0x45121d, roughness: 0.6 }));
  const irisGoldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.45 })
  );

  // Sculpted plump body
  const mBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.102, 28, 24)), monsterGreenMat);
  mBody.scale.set(1.06, 1.14, 0.94);
  mBody.position.y = 0.14;
  mBody.castShadow = true;
  monster.add(mBody);

  // Layered ribbed lime belly scales
  [0.095, 0.118, 0.14].forEach((by, i) => {
    const scaleRadius = 0.056 - i * 0.005;
    const plate = new THREE.Mesh(track(new THREE.SphereGeometry(scaleRadius, 18, 12)), monsterBellyMat);
    plate.scale.set(1.05, 0.36, 0.55);
    plate.position.set(0, by, 0.068 - i * 0.004);
    monster.add(plate);
  });

  // Chunky feet with tiny ivory claws
  [-0.05, 0.05].forEach((fx) => {
    const leg = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.026, 0.028, 6, 12)), monsterGreenMat);
    leg.position.set(fx, 0.036, 0.006);
    leg.castShadow = true;
    monster.add(leg);

    const foot = new THREE.Mesh(track(new THREE.SphereGeometry(0.034, 14, 12)), monsterGreenMat);
    foot.scale.set(1, 0.55, 1.32);
    foot.position.set(fx, 0.018, 0.022);
    monster.add(foot);

    [-0.013, 0, 0.013].forEach((cx) => {
      const claw = new THREE.Mesh(track(new THREE.ConeGeometry(0.006, 0.016, 8)), hornMat);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(fx + cx, 0.012, 0.064);
      monster.add(claw);
    });
  });

  // Curved TubeGeometry ivory horns (Pixar tapered curve!)
  [-1, 1].forEach((side) => {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.052, 0.228, 0.008),
      new THREE.Vector3(side * 0.088, 0.264, 0.014),
      new THREE.Vector3(side * 0.082, 0.302, 0.024),
    ]);
    const hornTube = new THREE.Mesh(track(new THREE.TubeGeometry(hornCurve, 14, 0.016, 10, false)), hornMat);
    hornTube.castShadow = true;
    monster.add(hornTube);

    const hornTip = new THREE.Mesh(track(new THREE.ConeGeometry(0.016, 0.032, 10)), hornMat);
    hornTip.position.set(side * 0.08, 0.312, 0.026);
    hornTip.rotation.z = side * 0.24;
    monster.add(hornTip);

    // Cute pointed ears
    const ear = new THREE.Mesh(track(new THREE.ConeGeometry(0.024, 0.056, 10)), monsterGreenMat);
    ear.position.set(side * 0.112, 0.194, -0.004);
    ear.rotation.z = side * -1.15;
    monster.add(ear);

    // Playful raised stubby arms
    const arm = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.02, 0.044, 6, 12)), monsterGreenMat);
    arm.position.set(side * 0.106, 0.136, 0.026);
    arm.rotation.z = side * -0.58;
    arm.rotation.x = -0.35;
    arm.castShadow = true;
    monster.add(arm);
  });

  // Oversized expressive cartoon eyes with iris + pupil + specular catchlight
  [-0.035, 0.035].forEach((ex) => {
    const sclera = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 18, 16)), scleraMat);
    sclera.position.set(ex, 0.188, 0.074);
    monster.add(sclera);

    const iris = new THREE.Mesh(track(new THREE.SphereGeometry(0.015, 14, 12)), irisGoldMat);
    iris.position.set(ex, 0.188, 0.088);
    monster.add(iris);

    const pupil = new THREE.Mesh(track(new THREE.SphereGeometry(0.009, 12, 10)), glossyEyeDarkMat);
    pupil.position.set(ex, 0.188, 0.096);
    monster.add(pupil);

    const spark = new THREE.Mesh(track(new THREE.SphereGeometry(0.004, 8, 8)), catchlightMat);
    spark.position.set(ex + 0.005, 0.194, 0.102);
    monster.add(spark);
  });

  // Cheeky open grin with two tiny ivory fangs
  const mouthCavity = new THREE.Mesh(track(new THREE.SphereGeometry(0.036, 16, 12)), mouthDarkMat);
  mouthCavity.scale.set(1.25, 0.52, 0.42);
  mouthCavity.position.set(0, 0.146, 0.084);
  monster.add(mouthCavity);

  [-0.022, 0.022].forEach((fx) => {
    const fang = new THREE.Mesh(track(new THREE.ConeGeometry(0.0065, 0.018, 8)), hornMat);
    fang.rotation.x = Math.PI;
    fang.position.set(fx, 0.154, 0.098);
    monster.add(fang);
  });

  monster.position.set(1.26, SIDE_SHELF_TOP_Y, -1.62);
  monster.rotation.y = -0.52;
  group.add(monster);

  return {
    group,
    animate(elapsedSec: number) {
      // Ultra-gentle Pixar toy life micro-motion (antenna/head bob & buddy cheerful wave)
      blueBotHeadGroup.rotation.y = Math.sin(elapsedSec * 0.9) * 0.08;
      blueBotHeadGroup.rotation.z = Math.cos(elapsedSec * 0.7) * 0.035;
      rightWaveArm.rotation.z = -1.15 + Math.sin(elapsedSec * 2.1) * 0.12;
      monster.position.y = SIDE_SHELF_TOP_Y + Math.max(0, Math.sin(elapsedSec * 1.4)) * 0.004;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
