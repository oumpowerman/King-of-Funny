import * as THREE from 'three';
import {
  createRoundedChristmasBox,
  type PixarChristmasPalette,
  type TrackChristmasDisposable,
} from './christmasPixarModels';

export interface UpgradedWinterKidRig {
  group: THREE.Group;
  hipGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfTail: THREE.Group;
  heldSnowball: THREE.Mesh;
}

export interface UpgradedElfRig {
  group: THREE.Group;
  hipGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  hatTipGroup: THREE.Group;
}

function buildPixarFaceFeatures(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  headGroup: THREE.Group,
  headRadius: number,
  browColorHex: number,
  hairColorHex: number
): { leftBrow: THREE.Mesh; rightBrow: THREE.Mesh } {
  const browMat = track(
    new THREE.MeshStandardMaterial({ color: browColorHex, roughness: 0.65 })
  );
  const hairMat = track(
    new THREE.MeshPhysicalMaterial({
      color: hairColorHex,
      roughness: 0.56,
      clearcoat: 0.14,
    })
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb9384a, roughness: 0.45 })
  );

  // Expressive glossy Pixar eyes + catchlights + tiltable eyebrows + rosy cheeks
  const leftBrow = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.0024, 0.0085, 4, 8)),
    browMat
  );
  leftBrow.rotation.z = Math.PI / 2;
  leftBrow.position.set(-0.013, 0.0155, headRadius - 0.002);
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.0024, 0.0085, 4, 8)),
    browMat
  );
  rightBrow.rotation.z = Math.PI / 2;
  rightBrow.position.set(0.013, 0.0155, headRadius - 0.002);
  headGroup.add(rightBrow);

  [-0.0125, 0.0125].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0056, 12, 12)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.0055, headRadius - 0.003);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0021, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0018, 0.008, headRadius + 0.002);
    headGroup.add(spark);

    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0072, 10, 8)),
      pal.rosyMat
    );
    cheek.scale.set(1.22, 0.68, 0.35);
    cheek.position.set(ex * 1.45, -0.005, headRadius - 0.0055);
    headGroup.add(cheek);
  });

  // Cute sculpted button nose
  const nose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0052, 10, 10)),
    pal.rosyMat
  );
  nose.scale.set(1.08, 0.9, 1.0);
  nose.position.set(0, -0.0005, headRadius + 0.0025);
  headGroup.add(nose);

  // Warm curved smile arc
  const smile = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0075, 0.0019, 8, 16, Math.PI * 0.88)),
    mouthMat
  );
  smile.rotation.z = Math.PI + 0.18;
  smile.position.set(0, -0.0072, headRadius - 0.0012);
  headGroup.add(smile);

  // Soft stylized hair bangs peeking out under winter headwear
  const bangAngles = [-0.42, -0.14, 0.16, 0.44];
  bangAngles.forEach((ang, idx) => {
    const tuft = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0095 + (idx % 2) * 0.0018, 10, 10)),
      hairMat
    );
    tuft.scale.set(1.15, 0.82, 0.85);
    tuft.position.set(
      Math.sin(ang) * (headRadius * 0.72),
      0.0195 - Math.abs(ang) * 0.006,
      Math.cos(ang) * (headRadius * 0.82)
    );
    headGroup.add(tuft);
  });

  return { leftBrow, rightBrow };
}

/**
 * Full Pixar-style sculpted Winter Kid:
 * Articulated winter trouser legs & fur-cuffed boots, quilted parka with buttons
 * and fluttering scarf tail, expressive face with eyebrows/smile/hair bangs,
 * ribbed knit beanie rim, and handheld snowball prop.
 */
export function buildUpgradedWinterKid(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  opts: {
    parkaColorHex: number;
    pantsColorHex: number;
    hatColorHex: number;
    scarfColorHex: number;
    hairColorHex: number;
  }
): UpgradedWinterKidRig {
  const group = new THREE.Group();
  const hipGroup = new THREE.Group();
  group.add(hipGroup);

  const parkaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: opts.parkaColorHex,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.3,
    })
  );
  const pantsMat = track(
    new THREE.MeshPhysicalMaterial({
      color: opts.pantsColorHex,
      roughness: 0.62,
      metalness: 0.02,
      clearcoat: 0.1,
    })
  );
  const hatMat = track(
    new THREE.MeshPhysicalMaterial({
      color: opts.hatColorHex,
      roughness: 0.66,
      metalness: 0.02,
    })
  );
  const scarfMat = track(
    new THREE.MeshStandardMaterial({ color: opts.scarfColorHex, roughness: 0.72 })
  );

  // 1. Articulated Legs + Fur Cuffs + Snow Boots (hip pivot y = 0.046)
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.017, 0.046, 0);

    const pantLeg = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0115, 0.018, 5, 10)),
      pantsMat
    );
    pantLeg.position.y = -0.014;
    pantLeg.castShadow = true;
    legPivot.add(pantLeg);

    const ankleCuff = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0115, 0.0042, 8, 14)),
      pal.whiteTrimMat
    );
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.y = -0.027;
    legPivot.add(ankleCuff);

    const boot = new THREE.Mesh(
      track(createRoundedChristmasBox(0.023, 0.017, 0.036, 0.007, 0.0025)),
      pal.darkBootMat
    );
    boot.position.set(0, -0.037, 0.006);
    boot.castShadow = true;
    legPivot.add(boot);

    hipGroup.add(legPivot);
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // 2. Quilted Puffy Parka Torso (pivot at waist y = 0.042)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.042;
  hipGroup.add(torsoGroup);

  const parkaPts = [
    new THREE.Vector2(0, -0.006),
    new THREE.Vector2(0.041, 0.0),
    new THREE.Vector2(0.046, 0.028),
    new THREE.Vector2(0.038, 0.056),
    new THREE.Vector2(0.024, 0.072),
    new THREE.Vector2(0, 0.074),
  ];
  const parka = new THREE.Mesh(
    track(new THREE.LatheGeometry(parkaPts, 20)),
    parkaMat
  );
  parka.castShadow = true;
  torsoGroup.add(parka);

  // Fluffy scalloped bottom fur trim + cozy button placket
  const furHem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.0405, 0.007, 8, 22)),
    pal.whiteTrimMat
  );
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.002;
  torsoGroup.add(furHem);

  const placket = new THREE.Mesh(
    track(createRoundedChristmasBox(0.011, 0.058, 0.008, 0.003, 0.001)),
    pal.whiteTrimMat
  );
  placket.position.set(0, 0.036, 0.039);
  torsoGroup.add(placket);

  [0.02, 0.038, 0.055].forEach((by) => {
    const btn = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0034, 8, 8)),
      pal.goldMat
    );
    btn.position.set(0, by, 0.0435);
    torsoGroup.add(btn);
  });

  // Cozy neck scarf + fluttering sculpted scarf tail
  const scarfCollar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.027, 0.009, 10, 20)),
    scarfMat
  );
  scarfCollar.rotation.x = Math.PI / 2;
  scarfCollar.position.y = 0.071;
  torsoGroup.add(scarfCollar);

  const scarfTail = new THREE.Group();
  scarfTail.position.set(-0.022, 0.068, 0.02);
  const tailRibbon = new THREE.Mesh(
    track(createRoundedChristmasBox(0.015, 0.036, 0.008, 0.004, 0.0015)),
    scarfMat
  );
  tailRibbon.position.set(-0.004, -0.018, 0.004);
  tailRibbon.rotation.z = -0.22;
  tailRibbon.rotation.x = -0.18;
  scarfTail.add(tailRibbon);
  torsoGroup.add(scarfTail);

  // 3. Expressive Pixar Head + Ribbed Knit Beanie
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.104;
  torsoGroup.add(headGroup);

  const headRadius = 0.0355;
  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(headRadius, 22, 18)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  const { leftBrow, rightBrow } = buildPixarFaceFeatures(
    track,
    pal,
    headGroup,
    headRadius,
    opts.hairColorHex,
    opts.hairColorHex
  );

  // Beanie Crown
  const hatDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0375, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hatMat
  );
  hatDome.position.set(0, 0.006, -0.002);
  hatDome.rotation.x = -0.22;
  hatDome.castShadow = true;
  headGroup.add(hatDome);

  // Chunky 14-rib knitted cuff band around hat rim
  const knitCuffGroup = new THREE.Group();
  knitCuffGroup.position.set(0, 0.012, -0.002);
  knitCuffGroup.rotation.x = -0.22;
  const ribGeo = track(new THREE.CapsuleGeometry(0.0052, 0.0085, 4, 8));
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, i % 2 === 0 ? pal.whiteTrimMat : scarfMat);
    rib.position.set(Math.sin(ang) * 0.0365, 0, Math.cos(ang) * 0.0365);
    rib.rotation.y = ang;
    knitCuffGroup.add(rib);
  }
  headGroup.add(knitCuffGroup);

  const pom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0125, 12, 12)),
    pal.whiteTrimMat
  );
  pom.position.set(0, 0.044, -0.015);
  headGroup.add(pom);

  // 4. Articulated Mittens Arms + Attachable Held Snowball (in right hand!)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.042, 0.058, 0.004);

    const sleeve = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0115, 0.025, 5, 10)),
      parkaMat
    );
    sleeve.position.set(side * 0.005, -0.015, 0.004);
    sleeve.rotation.z = side * -0.28;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const cuff = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0115, 0.004, 6, 12)),
      pal.whiteTrimMat
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.008, -0.026, 0.005);
    arm.add(cuff);

    const mitten = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 12, 10)),
      scarfMat
    );
    mitten.position.set(side * 0.01, -0.036, 0.007);
    arm.add(mitten);

    const thumb = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0052, 8, 8)),
      scarfMat
    );
    thumb.position.set(side * 0.003, -0.033, 0.014);
    arm.add(thumb);

    torsoGroup.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const heldSnowball = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.013, 12, 10)),
    pal.snowMat
  );
  heldSnowball.position.set(0.009, -0.042, 0.018);
  heldSnowball.castShadow = true;
  heldSnowball.visible = false;
  rightArm.add(heldSnowball);

  return {
    group,
    hipGroup,
    torsoGroup,
    headGroup,
    leftBrow,
    rightBrow,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    scarfTail,
    heldSnowball,
  };
}

/**
 * Full Pixar-style Referee & Cheerleader Elf:
 * Pointed elf ears, curved candy-striped cap with swinging gold jingle bell,
 * scalloped festive tunic, striped tights, curled elf shoes, and full rig joints.
 */
export function buildUpgradedPixarElf(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): UpgradedElfRig {
  const group = new THREE.Group();
  const hipGroup = new THREE.Group();
  group.add(hipGroup);

  const elfGreenMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x15803d,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.25,
    })
  );
  const creamTightsMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
  );

  // 1. Striped Legs & Curled Elf Shoes (hip pivot y = 0.046)
  const buildElfLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.016, 0.046, 0);

    const upperLeg = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.009, 0.018, 5, 10)),
      side === -1 ? pal.santaRedMat : creamTightsMat
    );
    upperLeg.position.y = -0.014;
    legPivot.add(upperLeg);

    const stripeBand = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0096, 0.0096, 0.008, 12)),
      side === -1 ? creamTightsMat : pal.santaRedMat
    );
    stripeBand.position.y = -0.015;
    legPivot.add(stripeBand);

    const shoe = new THREE.Mesh(
      track(createRoundedChristmasBox(0.019, 0.013, 0.032, 0.006, 0.002)),
      elfGreenMat
    );
    shoe.position.set(0, -0.035, 0.006);
    shoe.castShadow = true;
    legPivot.add(shoe);

    const curledTip = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.0065, 0.016, 10)),
      elfGreenMat
    );
    curledTip.rotation.x = 0.65;
    curledTip.position.set(0, -0.03, 0.023);
    legPivot.add(curledTip);

    const toeBell = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0042, 8, 8)),
      pal.goldMat
    );
    toeBell.position.set(0, -0.023, 0.028);
    legPivot.add(toeBell);

    hipGroup.add(legPivot);
    return legPivot;
  };
  const leftLeg = buildElfLeg(-1);
  const rightLeg = buildElfLeg(1);

  // 2. Tailored Elf Tunic + Brass Belt + Scalloped Collar
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.042;
  hipGroup.add(torsoGroup);

  const tunicPts = [
    new THREE.Vector2(0, -0.006),
    new THREE.Vector2(0.039, 0.0),
    new THREE.Vector2(0.037, 0.026),
    new THREE.Vector2(0.033, 0.052),
    new THREE.Vector2(0.022, 0.068),
    new THREE.Vector2(0, 0.07),
  ];
  const tunic = new THREE.Mesh(
    track(new THREE.LatheGeometry(tunicPts, 20)),
    elfGreenMat
  );
  tunic.castShadow = true;
  torsoGroup.add(tunic);

  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0365, 0.0375, 0.011, 20)),
    pal.darkBootMat
  );
  belt.position.y = 0.026;
  torsoGroup.add(belt);

  const buckle = new THREE.Mesh(
    track(createRoundedChristmasBox(0.015, 0.013, 0.006, 0.0025, 0.001)),
    pal.goldMat
  );
  buckle.position.set(0, 0.026, 0.036);
  torsoGroup.add(buckle);

  // Scalloped crimson & snow collar petals around shoulders
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const petal = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.011, 0.018, 8)),
      i % 2 === 0 ? pal.santaRedMat : pal.whiteTrimMat
    );
    petal.rotation.z = Math.PI;
    petal.position.set(Math.sin(ang) * 0.025, 0.062, Math.cos(ang) * 0.025);
    torsoGroup.add(petal);
  }

  // Cute golden referee whistle charm on chest
  const whistle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 10)),
    pal.goldMat
  );
  whistle.rotation.z = Math.PI / 2;
  whistle.position.set(0.007, 0.048, 0.035);
  torsoGroup.add(whistle);

  // 3. Expressive Pixar Elf Head + Pointed Elf Ears + Swinging Hat Bell
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.1;
  torsoGroup.add(headGroup);

  const headRadius = 0.0335;
  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(headRadius, 20, 18)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  const { leftBrow, rightBrow } = buildPixarFaceFeatures(
    track,
    pal,
    headGroup,
    headRadius,
    0x7c2d12,
    0x92400e
  );

  // Signature pointed Pixar Elf Ears!
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.009, 0.025, 10)),
      pal.skinMat
    );
    ear.position.set(side * 0.039, 0.003, 0.002);
    ear.rotation.z = side * -1.2;
    ear.rotation.y = side * -0.2;
    headGroup.add(ear);
  });

  // Fluffy snow rim & curved Elf Hat with dangling bell
  const hatRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.033, 0.0075, 10, 20)),
    pal.whiteTrimMat
  );
  hatRim.rotation.x = Math.PI / 2 - 0.2;
  hatRim.position.set(0, 0.018, -0.002);
  headGroup.add(hatRim);

  const hatTipGroup = new THREE.Group();
  hatTipGroup.position.set(0, 0.022, -0.004);
  const hatCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.03, 0.068, 18)),
    pal.santaRedMat
  );
  hatCone.position.set(0.008, 0.028, -0.01);
  hatCone.rotation.z = -0.28;
  hatCone.rotation.x = -0.25;
  hatTipGroup.add(hatCone);

  const hatStripe = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.018, 0.0045, 8, 16)),
    elfGreenMat
  );
  hatStripe.rotation.x = Math.PI / 2 - 0.25;
  hatStripe.rotation.y = -0.26;
  hatStripe.position.set(0.008, 0.03, -0.01);
  hatTipGroup.add(hatStripe);

  const bell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0105, 12, 10)),
    pal.goldMat
  );
  bell.position.set(0.022, 0.056, -0.024);
  hatTipGroup.add(bell);
  headGroup.add(hatTipGroup);

  // 4. Expressive Cheer Arms
  const buildElfArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.037, 0.056, 0.004);

    const sleeve = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0095, 0.023, 5, 10)),
      elfGreenMat
    );
    sleeve.position.set(side * 0.004, -0.013, 0.004);
    sleeve.rotation.z = side * -0.28;
    arm.add(sleeve);

    const wristTrim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.0098, 0.0036, 6, 12)),
      pal.whiteTrimMat
    );
    wristTrim.rotation.x = Math.PI / 2;
    wristTrim.position.set(side * 0.007, -0.024, 0.005);
    arm.add(wristTrim);

    const mitten = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0105, 10, 10)),
      pal.santaRedMat
    );
    mitten.position.set(side * 0.009, -0.033, 0.007);
    arm.add(mitten);

    torsoGroup.add(arm);
    return arm;
  };
  const leftArm = buildElfArm(-1);
  const rightArm = buildElfArm(1);

  return {
    group,
    hipGroup,
    torsoGroup,
    headGroup,
    leftBrow,
    rightBrow,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    hatTipGroup,
  };
}
