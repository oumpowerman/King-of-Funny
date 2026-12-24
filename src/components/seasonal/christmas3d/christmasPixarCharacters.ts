import * as THREE from 'three';
import {
  buildPixarGiftBox,
  createRoundedChristmasBox,
  type PixarChristmasPalette,
  type PixarReindeerHandle,
  type PixarSantaHandle,
  type PixarSnowmanHandle,
  type TrackChristmasDisposable,
} from './christmasPixarPalette';

export function buildPixarSanta(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): PixarSantaHandle {
  const group = new THREE.Group();

  [-0.028, 0.028].forEach((lx) => {
    const boot = new THREE.Mesh(
      track(createRoundedChristmasBox(0.036, 0.024, 0.052, 0.009, 0.004)),
      pal.darkBootMat
    );
    boot.position.set(lx, 0.012, 0.008);
    boot.castShadow = true;
    group.add(boot);

    const cuff = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.02, 0.014, 14)),
      pal.whiteTrimMat
    );
    cuff.position.set(lx, 0.03, 0);
    group.add(cuff);
  });

  const bellyPoints = [
    new THREE.Vector2(0, 0.032),
    new THREE.Vector2(0.062, 0.042),
    new THREE.Vector2(0.072, 0.078),
    new THREE.Vector2(0.064, 0.118),
    new THREE.Vector2(0.04, 0.142),
    new THREE.Vector2(0, 0.144),
  ];
  const coatBody = new THREE.Mesh(
    track(new THREE.LatheGeometry(bellyPoints, 24)),
    pal.santaRedMat
  );
  coatBody.castShadow = true;
  group.add(coatBody);

  const coatHem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.061, 0.011, 10, 24)),
    pal.whiteTrimMat
  );
  coatHem.rotation.x = Math.PI / 2;
  coatHem.position.y = 0.04;
  group.add(coatHem);

  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0725, 0.0725, 0.018, 24)),
    pal.darkBootMat
  );
  belt.position.y = 0.078;
  group.add(belt);

  const buckle = new THREE.Mesh(
    track(createRoundedChristmasBox(0.028, 0.024, 0.01, 0.004, 0.002)),
    pal.goldMat
  );
  buckle.position.set(0, 0.078, 0.072);
  group.add(buckle);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.184;

  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.048, 22, 18)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  const beardMain = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.046, 18, 14)),
    pal.whiteTrimMat
  );
  beardMain.scale.set(1.06, 0.88, 0.72);
  beardMain.position.set(0, -0.022, 0.026);
  headGroup.add(beardMain);

  [-0.016, 0.016].forEach((mx) => {
    const stache = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.016, 12, 10)),
      pal.whiteTrimMat
    );
    stache.scale.set(1.3, 0.68, 0.75);
    stache.position.set(mx, -0.008, 0.046);
    stache.rotation.z = mx < 0 ? 0.25 : -0.25;
    headGroup.add(stache);
  });

  const nose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.011, 12, 12)),
    pal.rosyMat
  );
  nose.position.set(0, 0.002, 0.05);
  headGroup.add(nose);

  [-0.018, 0.018].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.007, 12, 10)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.014, 0.042);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0024, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.002, 0.0165, 0.048);
    headGroup.add(spark);

    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.009, 10, 10)),
      pal.rosyMat
    );
    cheek.scale.set(1.2, 0.7, 0.35);
    cheek.position.set(ex * 1.45, 0.0, 0.039);
    headGroup.add(cheek);
  });

  const hatBrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.046, 0.012, 12, 24)),
    pal.whiteTrimMat
  );
  hatBrim.rotation.x = Math.PI / 2 - 0.14;
  hatBrim.position.set(0, 0.032, -0.004);
  headGroup.add(hatBrim);

  const hatCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.044, 0.095, 20)),
    pal.santaRedMat
  );
  hatCone.position.set(0.012, 0.072, -0.012);
  hatCone.rotation.z = -0.34;
  hatCone.rotation.x = -0.2;
  hatCone.castShadow = true;
  headGroup.add(hatCone);

  const pom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.016, 14, 12)),
    pal.whiteTrimMat
  );
  pom.position.set(0.036, 0.112, -0.028);
  headGroup.add(pom);

  group.add(headGroup);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.068, 0.125, 0.014);
  const leftSleeve = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.017, 0.036, 6, 12)),
    pal.santaRedMat
  );
  leftSleeve.rotation.z = 0.45;
  leftSleeve.rotation.x = -0.4;
  leftSleeve.position.set(-0.012, -0.018, 0.018);
  leftArm.add(leftSleeve);

  const heldGift = buildPixarGiftBox(track, pal, 0x10b981, pal.goldMat);
  heldGift.scale.setScalar(0.55);
  heldGift.position.set(-0.02, -0.04, 0.045);
  leftArm.add(heldGift);
  group.add(leftArm);

  const waveArm = new THREE.Group();
  waveArm.position.set(0.066, 0.128, 0.012);
  const rightSleeve = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.017, 0.036, 6, 12)),
    pal.santaRedMat
  );
  rightSleeve.position.set(0.016, 0.018, 0.008);
  rightSleeve.rotation.z = -0.92;
  waveArm.add(rightSleeve);

  const rightMitten = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.016, 12, 10)),
    pal.whiteTrimMat
  );
  rightMitten.position.set(0.038, 0.038, 0.014);
  waveArm.add(rightMitten);
  group.add(waveArm);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      headGroup.rotation.y = Math.sin(elapsedSec * 1.1) * 0.12;
      headGroup.rotation.z = Math.cos(elapsedSec * 0.85) * 0.05;
      waveArm.rotation.z = Math.sin(elapsedSec * 2.8) * 0.18;
      group.position.y = hopOffset;
    },
  };
}

export function buildPixarReindeer(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): PixarReindeerHandle {
  const group = new THREE.Group();

  const legOffsets: Array<[number, number]> = [
    [-0.028, 0.032],
    [0.028, 0.032],
    [-0.028, -0.036],
    [0.028, -0.036],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const hoof = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.013, 0.015, 0.016, 12)),
      pal.darkBootMat
    );
    hoof.position.set(lx, 0.008, lz);
    hoof.castShadow = true;
    group.add(hoof);

    const leg = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.012, 0.034, 6, 10)),
      pal.reindeerBrownMat
    );
    leg.position.set(lx, 0.036, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  const torso = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.056, 22, 18)),
    pal.reindeerBrownMat
  );
  torso.scale.set(0.95, 0.92, 1.24);
  torso.position.set(0, 0.09, -0.002);
  torso.castShadow = true;
  group.add(torso);

  const bellyPatch = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.036, 16, 14)),
    pal.reindeerCreamMat
  );
  bellyPatch.scale.set(0.9, 0.95, 0.65);
  bellyPatch.position.set(0, 0.088, 0.048);
  group.add(bellyPatch);

  const tail = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.017, 12, 10)),
    pal.reindeerCreamMat
  );
  tail.scale.set(0.85, 1.2, 0.85);
  tail.position.set(0, 0.112, -0.068);
  tail.rotation.x = 0.45;
  group.add(tail);

  const collar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.01, 10, 22)),
    pal.santaRedMat
  );
  collar.rotation.x = Math.PI / 2 - 0.18;
  collar.position.set(0, 0.128, 0.034);
  group.add(collar);

  const bell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.012, 12, 12)),
    pal.goldMat
  );
  bell.position.set(0, 0.112, 0.068);
  group.add(bell);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.168, 0.04);

  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.048, 22, 18)),
    pal.reindeerBrownMat
  );
  head.scale.set(1.02, 0.96, 1.05);
  head.castShadow = true;
  headGroup.add(head);

  const muzzle = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.03, 18, 14)),
    pal.reindeerCreamMat
  );
  muzzle.scale.set(1.12, 0.82, 0.85);
  muzzle.position.set(0, -0.012, 0.042);
  headGroup.add(muzzle);

  const rudolphNose = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.014, 16, 14)),
    pal.rudolphNoseMat
  );
  rudolphNose.position.set(0, -0.002, 0.068);
  headGroup.add(rudolphNose);

  [-0.02, 0.02].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0085, 12, 12)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.014, 0.042);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.003, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0025, 0.017, 0.049);
    headGroup.add(spark);
  });

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.016, 0.038, 10)),
      pal.reindeerBrownMat
    );
    ear.position.set(side * 0.052, 0.022, -0.004);
    ear.rotation.z = side * -1.18;
    headGroup.add(ear);

    const mainBeam = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 0.038, 0),
      new THREE.Vector3(side * 0.044, 0.072, -0.006),
      new THREE.Vector3(side * 0.056, 0.108, -0.012),
    ]);
    const antlerMain = new THREE.Mesh(
      track(new THREE.TubeGeometry(mainBeam, 12, 0.0065, 8, false)),
      pal.antlerMat
    );
    antlerMain.castShadow = true;
    headGroup.add(antlerMain);

    const tine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.042, 0.068, -0.005),
      new THREE.Vector3(side * 0.024, 0.094, 0.014),
    ]);
    const antlerTine = new THREE.Mesh(
      track(new THREE.TubeGeometry(tine, 8, 0.0048, 7, false)),
      pal.antlerMat
    );
    headGroup.add(antlerTine);
  });

  group.add(headGroup);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      headGroup.rotation.y = Math.sin(elapsedSec * 0.95 + 0.8) * 0.1;
      headGroup.rotation.z = Math.sin(elapsedSec * 1.4) * 0.06;
      tail.rotation.z = Math.sin(elapsedSec * 5.2) * 0.25;
      pal.rudolphNoseMat.emissiveIntensity =
        1.05 + Math.sin(elapsedSec * 3.1) * 0.35;
      group.position.y = hopOffset;
    },
  };
}

export function buildPixarSnowman(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): PixarSnowmanHandle {
  const group = new THREE.Group();

  const baseSnow = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.066, 24, 18)),
    pal.snowMat
  );
  baseSnow.scale.set(1.06, 0.9, 1.04);
  baseSnow.position.y = 0.056;
  baseSnow.castShadow = true;
  group.add(baseSnow);

  const torsoSnow = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.05, 22, 16)),
    pal.snowMat
  );
  torsoSnow.scale.set(1.04, 0.92, 1.02);
  torsoSnow.position.y = 0.132;
  torsoSnow.castShadow = true;
  group.add(torsoSnow);

  [0.118, 0.145].forEach((by) => {
    const btn = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0065, 10, 10)),
      pal.glossyEyeMat
    );
    btn.position.set(0, by, 0.049);
    group.add(btn);
  });

  const scarf = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.038, 0.011, 10, 22)),
    pal.santaRedMat
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.172;
  group.add(scarf);

  const scarfTail = new THREE.Mesh(
    track(createRoundedChristmasBox(0.02, 0.052, 0.009, 0.004, 0.002)),
    pal.santaRedMat
  );
  scarfTail.position.set(0.026, 0.148, 0.044);
  scarfTail.rotation.z = -0.2;
  scarfTail.rotation.x = -0.15;
  group.add(scarfTail);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.214;

  const headSnow = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.04, 22, 18)),
    pal.snowMat
  );
  headSnow.castShadow = true;
  headGroup.add(headSnow);

  const carrot = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.009, 0.036, 12)),
    pal.carrotMat
  );
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, -0.002, 0.05);
  headGroup.add(carrot);

  [-0.015, 0.015].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.006, 10, 10)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.01, 0.036);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.002, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0018, 0.012, 0.041);
    headGroup.add(spark);

    const blush = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0075, 10, 10)),
      pal.rosyMat
    );
    blush.scale.set(1.2, 0.68, 0.35);
    blush.position.set(ex * 1.48, -0.005, 0.034);
    headGroup.add(blush);
  });

  const hatBrim = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.044, 0.044, 0.006, 22)),
    pal.topHatMat
  );
  hatBrim.position.y = 0.032;
  hatBrim.rotation.z = -0.08;
  headGroup.add(hatBrim);

  const hatBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0285, 0.0285, 0.011, 20)),
    pal.santaRedMat
  );
  hatBand.position.set(0.003, 0.04, 0);
  hatBand.rotation.z = -0.08;
  headGroup.add(hatBand);

  const hatCrown = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.026, 0.028, 0.038, 20)),
    pal.topHatMat
  );
  hatCrown.position.set(0.005, 0.06, 0);
  hatCrown.rotation.z = -0.08;
  hatCrown.castShadow = true;
  headGroup.add(hatCrown);

  const holly = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.006, 10, 10)),
    pal.pineGreenMat
  );
  holly.position.set(0.027, 0.04, 0.016);
  headGroup.add(holly);

  group.add(headGroup);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.046, 0.146, 0);
  const leftStick = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.004, 0.005, 0.048, 8)),
    pal.reindeerBrownMat
  );
  leftStick.rotation.z = 0.95;
  leftStick.position.set(-0.02, 0.01, 0.006);
  leftArm.add(leftStick);
  const leftMitten = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.011, 10, 10)),
    pal.santaRedMat
  );
  leftMitten.position.set(-0.04, 0.022, 0.01);
  leftArm.add(leftMitten);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.046, 0.146, 0);
  const rightStick = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.004, 0.005, 0.048, 8)),
    pal.reindeerBrownMat
  );
  rightStick.rotation.z = -1.05;
  rightStick.position.set(0.02, 0.014, 0.006);
  rightArm.add(rightStick);
  const rightMitten = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.011, 10, 10)),
    pal.santaRedMat
  );
  rightMitten.position.set(0.04, 0.026, 0.01);
  rightArm.add(rightMitten);
  group.add(rightArm);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      headGroup.rotation.z = Math.sin(elapsedSec * 1.35) * 0.08;
      headGroup.rotation.y = Math.cos(elapsedSec * 0.9) * 0.12;
      leftArm.rotation.z = Math.sin(elapsedSec * 2.2) * 0.15;
      rightArm.rotation.z = -Math.sin(elapsedSec * 2.5) * 0.22;
      group.position.y = hopOffset;
    },
  };
}
