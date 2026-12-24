import * as THREE from 'three';
import {
  buildPixarGiftBox,
  buildPixarMiniChristmasTree,
  buildPixarReindeer,
  buildPixarSnowman,
  createRoundedChristmasBox,
  type PixarChristmasPalette,
  type TrackChristmasDisposable,
} from './christmasPixarModels';
import {
  buildPixarSnowCottage,
  buildPixarWinterKid,
} from './christmasVillageModels';
import { buildPixarSantaSleigh } from './christmas25DBackdrop';
import {
  CHRISTMAS_ACTOR_METADATA,
  createContactShadowTexture,
  type ChristmasActorId,
  type SavedBannerActorLayout,
} from './christmasBannerStories';

export interface ActorPlayfulContext {
  elapsedSec: number;
  isWalking: boolean;
  isPaused: boolean;
  isGrabbed: boolean;
  hopEnergy: number;
  pausePhase: number;
}

export interface BannerDraggableActor {
  id: ChristmasActorId;
  root: THREE.Group;
  visual: THREE.Group;
  shadowMesh: THREE.Mesh;
  hitProxy: THREE.Mesh;
  baseScale: number;
  shadowW: number;
  laneZ: number;
  baseY: number;
  yOffset: number;
  roams: boolean;
  isFlying: boolean;
  defaultNormX: number;
  x: number;
  targetResetX: number | null;
  dir: 1 | -1;
  speed: number;
  pauseSec: number;
  pauseDuration: number;
  liftY: number;
  hopEnergy: number;
  dragTiltZ: number;
  isGrabbed: boolean;
  updateVisual: (ctx: ActorPlayfulContext) => void;
}

export interface SnowPuffPoolHandle {
  group: THREE.Group;
  trigger: (x: number, y: number, z: number) => void;
  update: (deltaSec: number) => void;
}

export interface SnowballFightState {
  active: boolean;
  thrower: 'blue' | 'green';
  progress: number;
}

export interface DynamicSnowballHandle {
  mesh: THREE.Mesh;
  state: SnowballFightState;
  update: (
    elapsedSec: number,
    kidA: BannerDraggableActor,
    kidB: BannerDraggableActor,
    onImpact: (x: number, y: number, z: number) => void
  ) => void;
}

function buildElfActorVisual(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): { group: THREE.Group; update: (ctx: ActorPlayfulContext) => void } {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);

  const elfGreenMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x16a34a,
      roughness: 0.44,
      metalness: 0.04,
      clearcoat: 0.25,
    })
  );

  const buildLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.016, 0.036, 0);
    const leg = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.0085, 0.02, 4, 8)),
      pal.santaRedMat
    );
    leg.position.y = -0.014;
    legPivot.add(leg);
    const shoe = new THREE.Mesh(
      track(createRoundedChristmasBox(0.018, 0.012, 0.03, 0.005, 0.002)),
      pal.darkBootMat
    );
    shoe.position.set(0, -0.028, 0.006);
    shoe.castShadow = true;
    legPivot.add(shoe);
    rig.add(legPivot);
    return legPivot;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const tunicPts = [
    new THREE.Vector2(0, 0.032),
    new THREE.Vector2(0.034, 0.038),
    new THREE.Vector2(0.036, 0.068),
    new THREE.Vector2(0.024, 0.094),
    new THREE.Vector2(0, 0.096),
  ];
  const tunic = new THREE.Mesh(
    track(new THREE.LatheGeometry(tunicPts, 18)),
    elfGreenMat
  );
  tunic.castShadow = true;
  rig.add(tunic);

  const belt = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0355, 0.036, 0.011, 18)),
    pal.darkBootMat
  );
  belt.position.y = 0.058;
  rig.add(belt);

  const buckle = new THREE.Mesh(
    track(createRoundedChristmasBox(0.014, 0.012, 0.006, 0.002, 0.001)),
    pal.goldMat
  );
  buckle.position.set(0, 0.058, 0.035);
  rig.add(buckle);

  const collar = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.024, 0.0065, 8, 18)),
    pal.whiteTrimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.094;
  rig.add(collar);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.124;
  const head = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.032, 18, 16)),
    pal.skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  [-0.012, 0.012].forEach((ex) => {
    const eye = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.005, 10, 10)),
      pal.glossyEyeMat
    );
    eye.position.set(ex, 0.006, 0.028);
    headGroup.add(eye);
    const spark = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0018, 8, 8)),
      pal.catchlightMat
    );
    spark.position.set(ex + 0.0015, 0.008, 0.033);
    headGroup.add(spark);
    const cheek = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.0065, 8, 8)),
      pal.rosyMat
    );
    cheek.scale.set(1.2, 0.65, 0.35);
    cheek.position.set(ex * 1.4, -0.003, 0.027);
    headGroup.add(cheek);
  });

  const hatBrim = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.031, 0.007, 8, 18)),
    pal.whiteTrimMat
  );
  hatBrim.rotation.x = Math.PI / 2 - 0.16;
  hatBrim.position.y = 0.02;
  headGroup.add(hatBrim);

  const hatCone = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.03, 0.068, 16)),
    pal.santaRedMat
  );
  hatCone.position.set(0.008, 0.048, -0.012);
  hatCone.rotation.z = -0.26;
  hatCone.rotation.x = -0.24;
  headGroup.add(hatCone);

  const pom = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.01, 10, 10)),
    pal.goldMat
  );
  pom.position.set(0.024, 0.076, -0.024);
  headGroup.add(pom);
  rig.add(headGroup);

  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.038, 0.084, 0.004);
    const sleeve = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(0.01, 0.022, 4, 8)),
      elfGreenMat
    );
    sleeve.position.y = -0.014;
    arm.add(sleeve);
    const mitten = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.01, 8, 8)),
      pal.santaRedMat
    );
    mitten.position.y = -0.028;
    arm.add(mitten);
    rig.add(arm);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return {
    group,
    update({ elapsedSec: sec, isWalking, isPaused, isGrabbed, pausePhase }) {
      if (isGrabbed) {
        // Playful dangling feet kick when picked up
        const kick = Math.sin(sec * 16) * 0.55;
        leftLeg.rotation.x = kick;
        rightLeg.rotation.x = -kick;
        leftArm.rotation.x = -2.3 + Math.sin(sec * 12) * 0.2;
        rightArm.rotation.x = -2.3 - Math.sin(sec * 12) * 0.2;
        rig.rotation.y = 0;
        rig.position.y = 0;
        rig.rotation.z = 0;
        return;
      }

      if (isPaused) {
        // Joyful 360-degree celebratory twirl + double-arm cheer jump!
        const twirl = Math.min(1, pausePhase * 1.4);
        rig.rotation.y = twirl * Math.PI * 2;
        rig.position.y = Math.sin(twirl * Math.PI) * 0.03;
        rig.rotation.z = Math.sin(sec * 8) * 0.08;
        leftArm.rotation.x = -2.5 + Math.sin(sec * 12) * 0.25;
        rightArm.rotation.x = -2.5 - Math.sin(sec * 12) * 0.25;
        leftLeg.rotation.x = Math.sin(twirl * Math.PI) * 0.35;
        rightLeg.rotation.x = -Math.sin(twirl * Math.PI) * 0.35;
        headGroup.rotation.z = Math.sin(sec * 7) * 0.12;
        return;
      }

      rig.rotation.y = 0;
      const stride = sec * 10.5;
      const amp = isWalking ? 0.85 : 0.1;
      // Energetic skipping rhythm (high bouncy hop every stride)
      const skipBounce = isWalking
        ? Math.pow(Math.abs(Math.sin(stride * 0.5)), 0.72) * 0.022
        : 0;
      rig.position.y = skipBounce;
      rig.rotation.z = isWalking ? Math.sin(stride) * 0.1 : 0;
      leftLeg.rotation.x = Math.sin(stride) * amp;
      rightLeg.rotation.x = -Math.sin(stride) * amp;
      leftArm.rotation.x = -Math.sin(stride) * amp * 0.95 - 0.18;
      rightArm.rotation.x = Math.sin(stride) * amp * 0.95 - 0.18;
      headGroup.rotation.z = Math.sin(sec * 4.5) * 0.1;
    },
  };
}

export function createBannerDraggableActors(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  savedLayout: SavedBannerActorLayout,
  initialHalfW: number,
  snowballState: SnowballFightState
): BannerDraggableActor[] {
  const shadowTex = track(createContactShadowTexture());
  const shadowGeo = track(new THREE.PlaneGeometry(1, 1));
  shadowGeo.rotateX(-Math.PI / 2);

  const hitProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const actors: BannerDraggableActor[] = [];

  const registerActor = (
    id: ChristmasActorId,
    visualMesh: THREE.Group,
    opts: {
      scale: number;
      hitW: number;
      hitH: number;
      shadowW: number;
      speed: number;
      dir: 1 | -1;
      updateVisual: (ctx: ActorPlayfulContext) => void;
    }
  ) => {
    const meta = CHRISTMAS_ACTOR_METADATA[id];
    const isFlying = Boolean(meta.isFlying);
    const root = new THREE.Group();
    const visual = new THREE.Group();
    visual.scale.setScalar(opts.scale);
    visual.add(visualMesh);
    root.add(visual);

    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: isFlying ? 0.18 : 0.82,
      })
    );
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.scale.set(opts.shadowW, 1, opts.shadowW * 0.55);
    shadowMesh.position.y = isFlying ? -meta.baseY + 0.004 : 0.002;
    root.add(shadowMesh);

    const hitProxy = new THREE.Mesh(
      track(new THREE.BoxGeometry(opts.hitW, opts.hitH, 0.18)),
      hitProxyMat
    );
    hitProxy.position.set(0, opts.hitH * 0.5, 0);
    hitProxy.userData.actorId = id;
    root.add(hitProxy);

    const normX = savedLayout[id] ?? meta.defaultNormX;
    const startX = normX * initialHalfW;
    root.position.set(startX, meta.baseY, meta.laneZ);

    actors.push({
      id,
      root,
      visual,
      shadowMesh,
      hitProxy,
      baseScale: opts.scale,
      shadowW: opts.shadowW,
      laneZ: meta.laneZ,
      baseY: meta.baseY,
      yOffset: 0,
      roams: meta.roams,
      isFlying,
      defaultNormX: meta.defaultNormX,
      x: startX,
      targetResetX: null,
      dir: opts.dir,
      speed: opts.speed,
      pauseSec: 0,
      pauseDuration: 1,
      liftY: 0,
      hopEnergy: 0,
      dragTiltZ: 0,
      isGrabbed: false,
      updateVisual: opts.updateVisual,
    });
  };

  // 1. Midground Snow Cottage with rising chimney smoke
  const cottage = buildPixarSnowCottage(track, pal);
  cottage.group.rotation.y = 0.14;
  registerActor('cottage', cottage.group, {
    scale: 0.76,
    hitW: 0.22,
    hitH: 0.24,
    shadowW: 0.22,
    speed: 0,
    dir: 1,
    updateVisual: ({ elapsedSec }) => cottage.animate(elapsedSec, 0),
  });

  // 2. Midground Mini Christmas Tree + Gift Box
  const treeBundle = new THREE.Group();
  const tree = buildPixarMiniChristmasTree(track, pal);
  treeBundle.add(tree);
  const gift = buildPixarGiftBox(track, pal, 0xc81e3a, pal.goldMat);
  gift.position.set(0.058, 0, 0.045);
  gift.rotation.y = 0.35;
  gift.scale.setScalar(0.66);
  treeBundle.add(gift);
  registerActor('tree', treeBundle, {
    scale: 0.74,
    hitW: 0.16,
    hitH: 0.22,
    shadowW: 0.18,
    speed: 0,
    dir: 1,
    updateVisual: ({ elapsedSec, hopEnergy }) => {
      treeBundle.rotation.y = Math.sin(elapsedSec * 0.9) * 0.06 + hopEnergy * 0.5;
    },
  });

  // 3. Distant Snowman waving happily from the back snowy terrace (2.5D depth!)
  const snowman = buildPixarSnowman(track, pal);
  registerActor('snowman', snowman.group, {
    scale: 0.58,
    hitW: 0.14,
    hitH: 0.2,
    shadowW: 0.13,
    speed: 0,
    dir: 1,
    updateVisual: ({ elapsedSec, hopEnergy }) => {
      snowman.animate(elapsedSec * 1.25, 0);
      snowman.group.rotation.z = Math.sin(elapsedSec * 2.4) * 0.07;
      snowman.group.position.y = Math.abs(Math.sin(elapsedSec * 2.4)) * 0.008 + hopEnergy * 0.02;
    },
  });

  // 4. Flying Santa Sleigh pulled by mini Rudolph soaring across upper sky!
  const sleigh = buildPixarSantaSleigh(track, pal);
  registerActor('sleigh', sleigh.group, {
    scale: 0.74,
    hitW: 0.32,
    hitH: 0.17,
    shadowW: 0.24,
    speed: 0.24,
    dir: 1,
    updateVisual: ({ elapsedSec, isGrabbed, hopEnergy }) => {
      sleigh.update(elapsedSec, isGrabbed, hopEnergy);
    },
  });

  // 5. Miniature Rudolph Reindeer (visibly smaller than the human kids & elf!)
  const reindeerWrap = new THREE.Group();
  const reindeer = buildPixarReindeer(track, pal);
  reindeerWrap.add(reindeer.group);
  registerActor('reindeer', reindeerWrap, {
    scale: 0.56,
    hitW: 0.14,
    hitH: 0.18,
    shadowW: 0.13,
    speed: 0.22,
    dir: -1,
    updateVisual: ({ elapsedSec: sec, isWalking, isPaused, isGrabbed, pausePhase }) => {
      reindeer.animate(sec * 1.45, 0);
      if (isGrabbed) {
        reindeerWrap.rotation.x = Math.sin(sec * 14) * 0.16;
        reindeerWrap.position.y = 0;
        return;
      }
      if (isPaused) {
        // Cute snow-sniffing head dip then happy prance pop!
        const dip = Math.sin(pausePhase * Math.PI);
        reindeerWrap.rotation.x = dip * 0.36;
        reindeerWrap.rotation.z = Math.sin(sec * 11) * 0.08 * dip;
        reindeerWrap.position.y = dip < 0.25 ? Math.abs(Math.sin(sec * 12)) * 0.018 : 0;
        return;
      }
      // Playful galloping pitch & bouncy prance
      const gallop = Math.sin(sec * 11.5);
      reindeerWrap.rotation.x = isWalking ? gallop * 0.16 : 0;
      reindeerWrap.rotation.z = isWalking ? Math.cos(sec * 5.75) * 0.07 : 0;
      reindeerWrap.position.y = isWalking ? Math.max(0, gallop) * 0.024 : 0;
    },
  });

  // 6. Playful Skipping & Twirling Elf (Foreground)
  const elf = buildElfActorVisual(track, pal);
  registerActor('elf', elf.group, {
    scale: 0.86,
    hitW: 0.15,
    hitH: 0.2,
    shadowW: 0.13,
    speed: 0.26,
    dir: 1,
    updateVisual: (ctx) => elf.update(ctx),
  });

  // 7. Blue Parka Winter Kid (Expressive snowball thrower / ducker!)
  const kidBlueWrap = new THREE.Group();
  const kidBlue = buildPixarWinterKid(track, pal, 0x2563eb, 0xf59e0b, 0xfffcf5);
  kidBlueWrap.add(kidBlue.group);
  registerActor('kid_blue', kidBlueWrap, {
    scale: 0.84,
    hitW: 0.15,
    hitH: 0.19,
    shadowW: 0.13,
    speed: 0.18,
    dir: 1,
    updateVisual: ({ elapsedSec: sec, isWalking, isGrabbed }) => {
      kidBlueWrap.scale.set(1, 1, 1);
      kidBlueWrap.rotation.z = 0;
      kidBlueWrap.rotation.x = 0;

      if (isGrabbed) {
        kidBlue.leftArm.rotation.x = -2.2 + Math.sin(sec * 14) * 0.3;
        kidBlue.rightArm.rotation.x = -2.2 - Math.sin(sec * 14) * 0.3;
        kidBlue.headGroup.rotation.z = Math.sin(sec * 10) * 0.16;
        return;
      }

      if (snowballState.active) {
        const isThrowing = snowballState.thrower === 'blue';
        const u = snowballState.progress;
        if (isThrowing && u < 0.26) {
          // Wind-up & energetic snowball heave!
          const w = u / 0.26;
          kidBlue.rightArm.rotation.x = THREE.MathUtils.lerp(-2.6, -0.35, w);
          kidBlue.leftArm.rotation.x = -0.8;
          kidBlueWrap.rotation.x = THREE.MathUtils.lerp(-0.18, 0.22, w);
          kidBlue.headGroup.rotation.z = -0.12;
          return;
        }
        if (!isThrowing && u > 0.72) {
          // Playful duck & giggle squash as snowball approaches!
          const duck = Math.sin(((u - 0.72) / 0.28) * Math.PI);
          kidBlueWrap.scale.set(1 + duck * 0.12, 1 - duck * 0.16, 1 + duck * 0.08);
          kidBlueWrap.rotation.z = duck * 0.16;
          kidBlue.leftArm.rotation.x = -2.2 * duck;
          kidBlue.rightArm.rotation.x = -2.2 * duck;
          kidBlue.headGroup.rotation.z = Math.sin(sec * 18) * 0.14;
          return;
        }
      }

      const swing = isWalking ? Math.sin(sec * 9.2) * 0.72 : Math.sin(sec * 3.4) * 0.28;
      kidBlue.leftArm.rotation.x = swing;
      kidBlue.rightArm.rotation.x = -swing;
      kidBlue.headGroup.rotation.z = Math.sin(sec * 3.6) * 0.11;
      kidBlueWrap.rotation.z = isWalking ? Math.sin(sec * 4.6) * 0.09 : 0;
      kidBlueWrap.position.y = isWalking ? Math.abs(Math.sin(sec * 9.2)) * 0.015 : 0;
    },
  });

  // 8. Green Parka Winter Kid (Expressive snowball thrower / ducker!)
  const kidGreenWrap = new THREE.Group();
  const kidGreen = buildPixarWinterKid(track, pal, 0x16a34a, 0xe11d48, 0xfef08a);
  kidGreenWrap.add(kidGreen.group);
  registerActor('kid_green', kidGreenWrap, {
    scale: 0.84,
    hitW: 0.15,
    hitH: 0.19,
    shadowW: 0.13,
    speed: 0.19,
    dir: -1,
    updateVisual: ({ elapsedSec: sec, isWalking, isGrabbed }) => {
      kidGreenWrap.scale.set(1, 1, 1);
      kidGreenWrap.rotation.z = 0;
      kidGreenWrap.rotation.x = 0;

      if (isGrabbed) {
        kidGreen.leftArm.rotation.x = -2.2 - Math.sin(sec * 14) * 0.3;
        kidGreen.rightArm.rotation.x = -2.2 + Math.sin(sec * 14) * 0.3;
        kidGreen.headGroup.rotation.z = -Math.sin(sec * 10) * 0.16;
        return;
      }

      if (snowballState.active) {
        const isThrowing = snowballState.thrower === 'green';
        const u = snowballState.progress;
        if (isThrowing && u < 0.26) {
          const w = u / 0.26;
          kidGreen.rightArm.rotation.x = THREE.MathUtils.lerp(-2.6, -0.35, w);
          kidGreen.leftArm.rotation.x = -0.8;
          kidGreenWrap.rotation.x = THREE.MathUtils.lerp(-0.18, 0.22, w);
          kidGreen.headGroup.rotation.z = 0.12;
          return;
        }
        if (!isThrowing && u > 0.72) {
          const duck = Math.sin(((u - 0.72) / 0.28) * Math.PI);
          kidGreenWrap.scale.set(1 + duck * 0.12, 1 - duck * 0.16, 1 + duck * 0.08);
          kidGreenWrap.rotation.z = -duck * 0.16;
          kidGreen.leftArm.rotation.x = -2.2 * duck;
          kidGreen.rightArm.rotation.x = -2.2 * duck;
          kidGreen.headGroup.rotation.z = -Math.sin(sec * 18) * 0.14;
          return;
        }
      }

      const swing = isWalking ? Math.sin(sec * 9.5) * 0.72 : Math.sin(sec * 3.6) * 0.28;
      kidGreen.leftArm.rotation.x = -swing;
      kidGreen.rightArm.rotation.x = swing;
      kidGreen.headGroup.rotation.z = -Math.sin(sec * 3.8) * 0.11;
      kidGreenWrap.rotation.z = isWalking ? -Math.sin(sec * 4.75) * 0.09 : 0;
      kidGreenWrap.position.y = isWalking ? Math.abs(Math.sin(sec * 9.5)) * 0.015 : 0;
    },
  });

  return actors;
}

export function createDropSnowPuffPool(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): SnowPuffPoolHandle {
  const group = new THREE.Group();
  const puffGeo = track(new THREE.SphereGeometry(0.011, 8, 8));
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(puffGeo, pal.snowMat);
    m.visible = false;
    group.add(m);
    puffs.push(m);
  }

  let life = 0;
  let originX = 0;
  let originY = 0.01;
  let originZ = 0;

  return {
    group,
    trigger(x: number, y: number, z: number) {
      originX = x;
      originY = y;
      originZ = z;
      life = 0.42;
      puffs.forEach((p) => {
        p.visible = true;
      });
    },
    update(deltaSec: number) {
      if (life <= 0) return;
      life = Math.max(0, life - deltaSec);
      const t = 1 - life / 0.42;
      for (let i = 0; i < puffs.length; i++) {
        const ang = (i / puffs.length) * Math.PI * 2;
        const r = 0.014 + t * 0.068;
        puffs[i].position.set(
          originX + Math.cos(ang) * r,
          originY + Math.sin(t * Math.PI) * 0.036,
          originZ + Math.sin(ang) * r * 0.45
        );
        const sc = Math.max(0.05, 1 - t * 0.92);
        puffs[i].scale.setScalar(sc);
        if (life === 0) puffs[i].visible = false;
      }
    },
  };
}

export function createDynamicSnowballArc(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): DynamicSnowballHandle {
  const mesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.012, 10, 10)),
    pal.snowMat
  );
  mesh.castShadow = true;
  mesh.visible = false;

  const state: SnowballFightState = {
    active: false,
    thrower: 'blue',
    progress: 0,
  };
  let lastHalfIdx = -1;

  return {
    mesh,
    state,
    update(elapsedSec, kidA, kidB, onImpact) {
      const dist = Math.abs(kidA.x - kidB.x);
      if (kidA.isGrabbed || kidB.isGrabbed || dist < 0.22 || dist > 1.55) {
        mesh.visible = false;
        state.active = false;
        return;
      }

      const rawStep = elapsedSec * 0.78;
      const halfIdx = Math.floor(rawStep);
      const aToB = halfIdx % 2 === 0;
      const u = rawStep - halfIdx;

      state.active = true;
      state.thrower = aToB ? 'blue' : 'green';
      state.progress = u;

      // Trigger celebratory snow splash & giggle hop right as snowball lands!
      if (lastHalfIdx !== -1 && halfIdx !== lastHalfIdx) {
        const landedTarget = aToB ? kidA : kidB;
        onImpact(landedTarget.x, landedTarget.baseY + 0.09, landedTarget.laneZ + 0.03);
        landedTarget.hopEnergy = Math.max(landedTarget.hopEnergy, 0.45);
      }
      lastHalfIdx = halfIdx;

      // Keep snowball hidden during initial wind-up, then launch in crisp arc!
      if (u < 0.14) {
        mesh.visible = false;
        return;
      }
      mesh.visible = true;
      const flyU = (u - 0.14) / 0.86;
      const fromX = aToB ? kidA.x : kidB.x;
      const toX = aToB ? kidB.x : kidA.x;
      const x = THREE.MathUtils.lerp(fromX, toX, flyU);
      const arcH = Math.min(0.16, 0.07 + dist * 0.075);
      const y = 0.095 + Math.sin(flyU * Math.PI) * arcH;
      const z = THREE.MathUtils.lerp(kidA.laneZ, kidB.laneZ, flyU) + 0.025;
      mesh.position.set(x, y, z);
    },
  };
}
