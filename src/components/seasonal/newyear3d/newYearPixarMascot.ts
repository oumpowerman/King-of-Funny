import * as THREE from 'three';
import {
  buildPixarNewYearGiftBox,
  createRoundedNewYearBox,
  type NewYearAnimationHandle,
  type NewYearPixarPalette,
  type TrackNewYearDisposable,
} from './newYearPixarPalette';

/**
 * Pixar-toy New Year Party Mascot (bottom-center pivot).
 * Dressed in midnight-navy tux sweater with gold star emblem, crispy bowtie,
 * tilted party cone hat, holding a mini gift box and waving a glowing star sparkler wand.
 */
export function buildPixarPartyMascot(
  track: TrackNewYearDisposable,
  pal: NewYearPixarPalette
): NewYearAnimationHandle {
  const group = new THREE.Group();

  // Glossy black party shoes
  [-0.026, 0.026].forEach((lx) => {
    const shoe = new THREE.Mesh(
      track(createRoundedNewYearBox(0.034, 0.022, 0.048, 0.008, 0.003)),
      pal.glossyEyeMat
    );
    shoe.position.set(lx, 0.011, 0.007);
    shoe.castShadow = true;
    group.add(shoe);
  });

  // Plump Midnight-Navy party sweater body (LatheGeometry)
  const torsoPts = [
    new THREE.Vector2(0, 0.024),
    new THREE.Vector2(0.056, 0.034),
    new THREE.Vector2(0.064, 0.072),
    new THREE.Vector2(0.056, 0.112),
    new THREE.Vector2(0.036, 0.132),
    new THREE.Vector2(0, 0.134),
  ];
  const torso = new THREE.Mesh(
    track(new THREE.LatheGeometry(torsoPts, 24)),
    pal.midnightNavyMat
  );
  torso.castShadow = true;
  group.add(torso);

  // Gold celebratory chest star & crimson/gold bowtie
  const chestStar = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.015, 0)),
    pal.goldMat
  );
  chestStar.scale.set(1, 1.25, 0.45);
  chestStar.position.set(0, 0.084, 0.06);
  group.add(chestStar);

  [-0.013, 0.013].forEach((bx, idx) => {
    const wing = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.012, 0.022, 10)),
      pal.partyCoralMat
    );
    wing.rotation.z = idx === 0 ? -Math.PI / 2 : Math.PI / 2;
    wing.position.set(bx, 0.122, 0.045);
    group.add(wing);
  });
  const bowCenter = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.007, 10, 10)),
    pal.goldMat
  );
  bowCenter.position.set(0, 0.122, 0.048);
  group.add(bowCenter);

  // Oversized Pixar Head with glossy eyes, cheeks & tilted golden-trimmed Party Cone Hat
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.174;

  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.048, 22, 18)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  [-0.017, 0.017].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0075, 12, 10)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.008, 0.043);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0025, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0022, 0.011, 0.049);
    headGroup.add(spark);

    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.009, 10, 10)),
      pal.rosyMat
    );
    cheek.scale.set(1.2, 0.68, 0.35);
    cheek.position.set(ex * 1.45, -0.005, 0.04);
    headGroup.add(cheek);
  });

  // Joyful upturned smile curve
  const smile = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.012, 0.0028, 8, 16, Math.PI)),
    pal.partyCoralMat
  );
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.012, 0.044);
  headGroup.add(smile);

  // Tilted Party Cone Hat with gold collar, stripe band & golden pom-pom
  const hatPivot = new THREE.Group();
  hatPivot.position.set(0.006, 0.036, -0.004);
  hatPivot.rotation.z = -0.22;
  hatPivot.rotation.x = -0.08;

  const hatCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.034, 0.086, 20)),
    pal.partyCoralMat
  );
  hatCone.position.y = 0.04;
  hatCone.castShadow = true;
  hatPivot.add(hatCone);

  const hatBrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.033, 0.0065, 10, 22)),
    pal.goldMat
  );
  hatBrim.rotation.x = Math.PI / 2;
  hatPivot.add(hatBrim);

  const hatStripe = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.02, 0.0042, 8, 20)),
    pal.goldMat
  );
  hatStripe.rotation.x = Math.PI / 2;
  hatStripe.position.y = 0.036;
  hatPivot.add(hatStripe);

  const hatPom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.013, 12, 10)),
    pal.sparkleGoldMat
  );
  hatPom.position.y = 0.084;
  hatPivot.add(hatPom);

  headGroup.add(hatPivot);
  group.add(headGroup);

  // Left arm holding mini gift box
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.06, 0.118, 0.012);
  const leftSleeve = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.015, 0.032, 6, 12)),
    pal.midnightNavyMat
  );
  leftSleeve.rotation.z = 0.48;
  leftSleeve.rotation.x = -0.35;
  leftSleeve.position.set(-0.01, -0.016, 0.016);
  leftArm.add(leftSleeve);

  const miniGift = buildPixarNewYearGiftBox(track, pal, 0x0284c7, pal.goldMat);
  miniGift.scale.setScalar(0.5);
  miniGift.position.set(-0.018, -0.038, 0.042);
  leftArm.add(miniGift);
  group.add(leftArm);

  // Right arm waving a glowing golden Star Sparkler Wand
  const waveArm = new THREE.Group();
  waveArm.position.set(0.058, 0.122, 0.012);
  const rightSleeve = new THREE.Mesh(
    track(new THREE.CapsuleGeometry(0.015, 0.032, 6, 12)),
    pal.midnightNavyMat
  );
  rightSleeve.position.set(0.014, 0.016, 0.008);
  rightSleeve.rotation.z = -0.88;
  waveArm.add(rightSleeve);

  const hand = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.013, 10, 10)),
    pal.skinMat
  );
  hand.position.set(0.032, 0.034, 0.014);
  waveArm.add(hand);

  const wandStick = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.003, 0.0035, 0.072, 10)),
    pal.goldMat
  );
  wandStick.position.set(0.042, 0.066, 0.02);
  wandStick.rotation.z = -0.28;
  waveArm.add(wandStick);

  const wandStar = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.017, 0)),
    pal.sparkleGoldMat
  );
  wandStar.scale.set(1, 1.25, 0.55);
  wandStar.position.set(0.053, 0.102, 0.022);
  waveArm.add(wandStar);
  group.add(waveArm);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      headGroup.rotation.y = Math.sin(elapsedSec * 1.15) * 0.13;
      headGroup.rotation.z = Math.cos(elapsedSec * 0.9) * 0.06;
      waveArm.rotation.z = Math.sin(elapsedSec * 3.1) * 0.2;
      wandStar.rotation.y = elapsedSec * 2.4;
      pal.sparkleGoldMat.emissiveIntensity = 1.05 + Math.sin(elapsedSec * 5.2) * 0.35;
      group.position.y = hopOffset;
    },
  };
}
