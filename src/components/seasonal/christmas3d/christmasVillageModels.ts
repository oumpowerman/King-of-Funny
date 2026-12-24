import * as THREE from 'three';
import {
  buildPixarSnowman,
  createRoundedChristmasBox,
  type PixarChristmasPalette,
  type TrackChristmasDisposable,
} from './christmasPixarModels';

export interface VillageSceneHandle {
  group: THREE.Group;
  animate: (elapsedSec: number, hopOffset?: number) => void;
}

export interface PixarWinterKidParts {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
}

/**
 * Cozy Snow-Capped Pixar Cottage with glowing amber windows, festive wreath door,
 * brick chimney, and gently rising animated smoke puffs.
 */
export function buildPixarSnowCottage(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): VillageSceneHandle {
  const group = new THREE.Group();

  const wallMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7e7ce,
      roughness: 0.72,
      metalness: 0.02,
      clearcoat: 0.1,
    })
  );
  const timberMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6b3e26, roughness: 0.74 })
  );
  const roofMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x991b1b,
      roughness: 0.54,
      metalness: 0.04,
      clearcoat: 0.2,
    })
  );
  const brickMat = track(
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 })
  );
  const glowWindowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    })
  );
  const smokeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.92,
      transparent: true,
      opacity: 0.78,
    })
  );

  // Cottage body (bottom-center pivot)
  const walls = new THREE.Mesh(
    track(createRoundedChristmasBox(0.18, 0.115, 0.145, 0.012, 0.004)),
    wallMat
  );
  walls.position.y = 0.0575;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Timber corner beams
  [-0.084, 0.084].forEach((bx) => {
    const beam = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.014, 0.115, 0.148)),
      timberMat
    );
    beam.position.set(bx, 0.0575, 0);
    group.add(beam);
  });

  // Pitched Gable Roof + Thick Fluffy Snow Cap
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.112, 0);
  roofShape.lineTo(0, 0.084);
  roofShape.lineTo(0.112, 0);
  roofShape.closePath();

  const roofGeo = track(
    new THREE.ExtrudeGeometry(roofShape, {
      depth: 0.168,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.005,
      bevelThickness: 0.005,
    })
  );
  roofGeo.translate(0, 0, -0.084);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.106;
  roof.castShadow = true;
  group.add(roof);

  // Sculpted snow blanket resting over both roof slopes
  [-1, 1].forEach((side) => {
    const slopeSnow = new THREE.Mesh(
      track(createRoundedChristmasBox(0.132, 0.02, 0.182, 0.009, 0.005)),
      pal.snowMat
    );
    slopeSnow.position.set(side * 0.054, 0.156, 0);
    slopeSnow.rotation.z = side * -0.64;
    slopeSnow.castShadow = true;
    group.add(slopeSnow);
  });

  // Warm wooden front door + mini pine wreath
  const door = new THREE.Mesh(
    track(createRoundedChristmasBox(0.038, 0.068, 0.012, 0.007, 0.002)),
    timberMat
  );
  door.position.set(-0.028, 0.035, 0.074);
  group.add(door);

  const wreath = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.011, 0.0038, 8, 16)),
    pal.pineGreenMat
  );
  wreath.position.set(-0.028, 0.048, 0.082);
  group.add(wreath);

  // Glowing golden window + white cross frame
  const winGlow = new THREE.Mesh(
    track(createRoundedChristmasBox(0.044, 0.04, 0.008, 0.006, 0.002)),
    glowWindowMat
  );
  winGlow.position.set(0.04, 0.062, 0.074);
  group.add(winGlow);

  const sillSnow = new THREE.Mesh(
    track(createRoundedChristmasBox(0.052, 0.011, 0.018, 0.005, 0.002)),
    pal.snowMat
  );
  sillSnow.position.set(0.04, 0.039, 0.078);
  group.add(sillSnow);

  // Stone/Brick Chimney + snow collar
  const chimney = new THREE.Mesh(
    track(createRoundedChristmasBox(0.032, 0.072, 0.032, 0.005, 0.002)),
    brickMat
  );
  chimney.position.set(0.052, 0.188, -0.022);
  chimney.castShadow = true;
  group.add(chimney);

  const chimneyRim = new THREE.Mesh(
    track(createRoundedChristmasBox(0.04, 0.012, 0.04, 0.005, 0.002)),
    pal.snowMat
  );
  chimneyRim.position.set(0.052, 0.226, -0.022);
  group.add(chimneyRim);

  // Animated rising chimney smoke puffs
  const smokePuffGeo = track(new THREE.SphereGeometry(0.014, 10, 10));
  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(smokePuffGeo, smokeMat);
    puff.position.set(0.052, 0.24, -0.022);
    group.add(puff);
    smokePuffs.push(puff);
  }

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      glowWindowMat.emissiveIntensity = 1.25 + Math.sin(elapsedSec * 2.1) * 0.15;
      for (let i = 0; i < smokePuffs.length; i++) {
        const phase = (elapsedSec * 0.42 + i / smokePuffs.length) % 1;
        const p = smokePuffs[i];
        p.position.y = 0.236 + phase * 0.145;
        p.position.x = 0.052 + Math.sin(phase * 3.8 + elapsedSec * 1.4) * 0.016 + phase * 0.022;
        p.position.z = -0.022 + Math.cos(phase * 3.2 + i) * 0.008;
        const sc = 0.55 + Math.sin(phase * Math.PI) * 0.95;
        p.scale.setScalar(Math.max(0.15, sc));
      }
      group.position.y = hopOffset;
    },
  };
}

/**
 * Pixar-toy bundled-up winter child / helper with puffy parka, beanie hat & mittens.
 */
export function buildPixarWinterKid(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  parkaColorHex: number,
  hatColorHex: number,
  scarfColorHex: number
): PixarWinterKidParts {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const parkaMat = track(
    new THREE.MeshPhysicalMaterial({
      color: parkaColorHex,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.28,
    })
  );
  const hatMat = track(
    new THREE.MeshPhysicalMaterial({
      color: hatColorHex,
      roughness: 0.62,
      metalness: 0.02,
    })
  );
  const scarfMat = track(
    new THREE.MeshStandardMaterial({ color: scarfColorHex, roughness: 0.72 })
  );

  // Cute winter boots
  [-0.018, 0.018].forEach((lx) => {
    const boot = new THREE.Mesh(
      track(createRoundedChristmasBox(0.024, 0.018, 0.034, 0.006, 0.002)),
      pal.darkBootMat
    );
    boot.position.set(lx, 0.009, 0.005);
    boot.castShadow = true;
    bodyGroup.add(boot);
  });

  // Puffy winter jacket (LatheGeometry)
  const parkaPts = [
    new THREE.Vector2(0, 0.018),
    new THREE.Vector2(0.044, 0.026),
    new THREE.Vector2(0.048, 0.056),
    new THREE.Vector2(0.04, 0.088),
    new THREE.Vector2(0.024, 0.104),
    new THREE.Vector2(0, 0.106),
  ];
  const parka = new THREE.Mesh(
    track(new THREE.LatheGeometry(parkaPts, 20)),
    parkaMat
  );
  parka.castShadow = true;
  bodyGroup.add(parka);

  const furHem = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.043, 0.007, 8, 20)),
    pal.whiteTrimMat
  );
  furHem.rotation.x = Math.PI / 2;
  furHem.position.y = 0.025;
  bodyGroup.add(furHem);

  const scarf = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.028, 0.0085, 8, 18)),
    scarfMat
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.104;
  bodyGroup.add(scarf);

  // Oversized Pixar Head with beanie hat & glossy eyes
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.136;

  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.036, 18, 16)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  [-0.013, 0.013].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0055, 10, 10)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.006, 0.032);
    headGroup.add(eye);

    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.002, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0018, 0.0085, 0.037);
    headGroup.add(spark);

    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.007, 8, 8)),
      pal.rosyMat
    );
    cheek.scale.set(1.2, 0.68, 0.35);
    cheek.position.set(ex * 1.4, -0.004, 0.03);
    headGroup.add(cheek);
  });

  // Knit Beanie + Fluffy Pom-Pom
  const hatDome = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.0375, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    hatMat
  );
  hatDome.position.y = 0.005;
  hatDome.rotation.x = -0.15;
  headGroup.add(hatDome);

  const hatBrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.036, 0.0075, 8, 20)),
    pal.whiteTrimMat
  );
  hatBrim.rotation.x = Math.PI / 2 - 0.15;
  hatBrim.position.y = 0.011;
  headGroup.add(hatBrim);

  const pom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.012, 10, 10)),
    pal.whiteTrimMat
  );
  pom.position.set(0, 0.045, -0.01);
  headGroup.add(pom);

  bodyGroup.add(headGroup);

  // Articulated Mitten Arms
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.044, 0.092, 0.006);
    const sleeve = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.012, 0.025, 5, 10)),
      parkaMat
    );
    sleeve.position.set(side * 0.008, -0.012, 0.01);
    sleeve.rotation.z = side * -0.52;
    sleeve.rotation.x = -0.35;
    arm.add(sleeve);

    const mitten = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 10, 10)),
      scarfMat
    );
    mitten.position.set(side * 0.018, -0.026, 0.022);
    arm.add(mitten);
    bodyGroup.add(arm);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return { group, bodyGroup, headGroup, leftArm, rightArm };
}

/**
 * Story Vignette 1: Two kids joyfully building a Pixar Snowman together.
 */
export function buildSnowmanBuildingVignette(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): VillageSceneHandle {
  const group = new THREE.Group();

  // Cheerful Snowman at center
  const snowman = buildPixarSnowman(track, pal);
  snowman.group.scale.setScalar(0.84);
  snowman.group.rotation.y = -0.18;
  group.add(snowman.group);

  // Kid A (Teal parka) rolling an extra snow boulder on the left
  const builderLeft = buildPixarWinterKid(track, pal, 0x0284c7, 0xc81e3a, 0xf59e0b);
  builderLeft.group.position.set(-0.088, 0, 0.024);
  builderLeft.group.rotation.y = 0.85;
  builderLeft.group.scale.setScalar(0.86);
  group.add(builderLeft.group);

  const rolledBall = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.028, 16, 14)),
    pal.snowMat
  );
  rolledBall.position.set(-0.056, 0.026, 0.052);
  rolledBall.castShadow = true;
  group.add(rolledBall);

  // Kid B (Berry-red parka) lifting arms to adjust the snowman's scarf/hat
  const builderRight = buildPixarWinterKid(track, pal, 0xe11d48, 0x15803d, 0xfef08a);
  builderRight.group.position.set(0.085, 0, 0.018);
  builderRight.group.rotation.y = -0.95;
  builderRight.group.scale.setScalar(0.86);
  group.add(builderRight.group);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      snowman.animate(elapsedSec, 0);
      builderLeft.bodyGroup.rotation.x = 0.14 + Math.sin(elapsedSec * 3.1) * 0.1;
      builderLeft.leftArm.rotation.x = -0.45 + Math.sin(elapsedSec * 3.1) * 0.2;
      builderLeft.rightArm.rotation.x = -0.45 + Math.sin(elapsedSec * 3.1) * 0.2;
      rolledBall.rotation.z = elapsedSec * 1.4;

      builderRight.leftArm.rotation.x = -1.15 + Math.sin(elapsedSec * 2.6) * 0.22;
      builderRight.rightArm.rotation.x = -1.15 + Math.cos(elapsedSec * 2.6) * 0.22;
      builderRight.headGroup.rotation.z = Math.sin(elapsedSec * 1.9) * 0.08;
      group.position.y = hopOffset;
    },
  };
}

/**
 * Story Vignette 2: Playful Pixar Snowball Fight across mini snow-fort piles
 * with an arcing flying snowball and soft snow-puff impact bursts.
 */
export function buildSnowballFightVignette(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): VillageSceneHandle {
  const group = new THREE.Group();

  // Mini sculpted snow-fort mounds & ammo snowball stacks
  [-0.082, 0.082].forEach((fx) => {
    const fort = new THREE.Mesh(
      track(createRoundedChristmasBox(0.044, 0.036, 0.056, 0.01, 0.004)),
      pal.snowMat
    );
    fort.position.set(fx, 0.018, 0.018);
    fort.castShadow = true;
    fort.receiveShadow = true;
    group.add(fort);

    const ammo = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.012, 10, 10)),
      pal.snowMat
    );
    ammo.position.set(fx * 0.86, 0.042, 0.022);
    group.add(ammo);
  });

  const throwerLeft = buildPixarWinterKid(track, pal, 0x2563eb, 0xf59e0b, 0xfffcf5);
  throwerLeft.group.position.set(-0.125, 0, 0.01);
  throwerLeft.group.rotation.y = Math.PI / 2 - 0.22;
  throwerLeft.group.scale.setScalar(0.86);
  group.add(throwerLeft.group);

  const throwerRight = buildPixarWinterKid(track, pal, 0x16a34a, 0xe11d48, 0xfffcf5);
  throwerRight.group.position.set(0.125, 0, 0.015);
  throwerRight.group.rotation.y = -Math.PI / 2 + 0.22;
  throwerRight.group.scale.setScalar(0.86);
  group.add(throwerRight.group);

  // Flying arcing 3D snowball
  const flyingSnowball = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.014, 12, 10)),
    pal.snowMat
  );
  flyingSnowball.castShadow = true;
  group.add(flyingSnowball);

  // Impact snow-puff burst spheres
  const burstGroup = new THREE.Group();
  const burstPuffs: THREE.Mesh[] = [];
  const puffGeo = track(new THREE.SphereGeometry(0.0085, 8, 8));
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(puffGeo, pal.snowMat);
    burstGroup.add(p);
    burstPuffs.push(p);
  }
  group.add(burstGroup);

  return {
    group,
    animate(elapsedSec: number, hopOffset = 0) {
      // 2.6-second alternating throw cycle: 0..1 Left->Right, 1..2 Right->Left
      const cycle = (elapsedSec * 0.78) % 2;
      const isLeftThrowing = cycle < 1;
      const u = isLeftThrowing ? cycle : cycle - 1;

      const startX = isLeftThrowing ? -0.1 : 0.1;
      const endX = isLeftThrowing ? 0.1 : -0.1;
      const x = THREE.MathUtils.lerp(startX, endX, u);
      const y = 0.095 + Math.sin(u * Math.PI) * 0.105;
      const z = 0.014 + Math.sin(u * Math.PI) * 0.018;
      flyingSnowball.position.set(x, y, z);

      // Throwing & ducking body language
      const windup = Math.sin(u * Math.PI * 2);
      if (isLeftThrowing) {
        throwerLeft.rightArm.rotation.x = -1.35 + u * 1.6;
        throwerLeft.bodyGroup.rotation.x = 0.16 * (1 - u);
        throwerRight.bodyGroup.rotation.x = u > 0.65 ? -0.18 : 0.05;
        throwerRight.leftArm.rotation.x = -0.7;
      } else {
        throwerRight.rightArm.rotation.x = -1.35 + u * 1.6;
        throwerRight.bodyGroup.rotation.x = 0.16 * (1 - u);
        throwerLeft.bodyGroup.rotation.x = u > 0.65 ? -0.18 : 0.05;
        throwerLeft.leftArm.rotation.x = -0.7;
      }
      throwerLeft.headGroup.rotation.z = windup * 0.06;
      throwerRight.headGroup.rotation.z = -windup * 0.06;

      // Short impact burst when u approaches end of arc
      const burstWindow = u > 0.86 ? (u - 0.86) / 0.14 : 0;
      burstGroup.visible = burstWindow > 0;
      if (burstGroup.visible) {
        burstGroup.position.set(endX, 0.098, 0.02);
        const radius = burstWindow * 0.042;
        for (let i = 0; i < burstPuffs.length; i++) {
          const ang = (i / burstPuffs.length) * Math.PI * 2;
          burstPuffs[i].position.set(
            Math.cos(ang) * radius,
            Math.sin(ang) * radius * 0.75 + burstWindow * 0.018,
            Math.sin(ang + 1.2) * radius * 0.45
          );
          const sc = Math.max(0.1, 1 - burstWindow * 0.85);
          burstPuffs[i].scale.setScalar(sc);
        }
      }

      group.position.y = hopOffset;
    },
  };
}
