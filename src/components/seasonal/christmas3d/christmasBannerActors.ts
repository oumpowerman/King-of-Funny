import * as THREE from 'three';
import {
  buildPixarGiftBox,
  buildPixarMiniChristmasTree,
  buildPixarReindeer,
  buildPixarSnowman,
  type PixarChristmasPalette,
  type TrackChristmasDisposable,
} from './christmasPixarModels';
import { buildPixarSnowCottage } from './christmasVillageModels';
import { buildPixarSantaSleigh } from './christmas25DBackdrop';
import {
  buildUpgradedPixarElf,
  buildUpgradedWinterKid,
  type UpgradedElfRig,
  type UpgradedWinterKidRig,
} from './christmasCharacterSculpts';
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
  anchorX: number;
  yaw: number;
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

export interface BannerActorRegistryResult {
  actors: BannerDraggableActor[];
  blueRig: UpgradedWinterKidRig;
  greenRig: UpgradedWinterKidRig;
  elfRig: UpgradedElfRig;
}

export interface SnowPuffPoolHandle {
  group: THREE.Group;
  trigger: (x: number, y: number, z: number) => void;
  update: (deltaSec: number) => void;
}

export function createBannerDraggableActors(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette,
  savedLayout: SavedBannerActorLayout,
  initialHalfW: number
): BannerActorRegistryResult {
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
  ): BannerDraggableActor => {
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
      track(new THREE.BoxGeometry(opts.hitW, opts.hitH, 0.2)),
      hitProxyMat
    );
    hitProxy.position.set(0, opts.hitH * 0.5, 0);
    hitProxy.userData.actorId = id;
    root.add(hitProxy);

    const normX = savedLayout[id] ?? meta.defaultNormX;
    const startX = normX * initialHalfW;
    root.position.set(startX, meta.baseY, meta.laneZ);

    const actor: BannerDraggableActor = {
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
      anchorX: startX,
      yaw: 0,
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
    };
    actors.push(actor);
    return actor;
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

  // 3. Distant Snowman waving happily from the back snowy hill (2.5D depth)
  const snowman = buildPixarSnowman(track, pal);
  registerActor('snowman', snowman.group, {
    scale: 0.58,
    hitW: 0.14,
    hitH: 0.2,
    shadowW: 0.13,
    speed: 0,
    dir: 1,
    updateVisual: ({ elapsedSec, hopEnergy }) => {
      snowman.animate(elapsedSec * 1.2, 0);
      snowman.group.rotation.z = Math.sin(elapsedSec * 2.1) * 0.06;
      snowman.group.position.y = Math.abs(Math.sin(elapsedSec * 2.1)) * 0.006 + hopEnergy * 0.02;
    },
  });

  // 4. Flying Santa Sleigh pulled by mini Rudolph soaring across upper sky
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

  // 5. Calm Miniature Rudolph Reindeer (smaller than humans, gentle zone sniff/prance!)
  const reindeerWrap = new THREE.Group();
  const reindeer = buildPixarReindeer(track, pal);
  reindeerWrap.add(reindeer.group);
  const reindeerActor = registerActor('reindeer', reindeerWrap, {
    scale: 0.56,
    hitW: 0.14,
    hitH: 0.18,
    shadowW: 0.13,
    speed: 0,
    dir: 1,
    updateVisual: ({ elapsedSec: sec, isGrabbed, hopEnergy }) => {
      reindeer.animate(sec * 1.25, 0);
      if (isGrabbed) {
        reindeerWrap.rotation.x = Math.sin(sec * 14) * 0.15;
        reindeerWrap.position.y = 0;
        return;
      }
      // Calm, playful local sniff & occasional happy hop inside its own little patch
      const cycle = sec % 5.5;
      if (cycle < 1.8) {
        const dip = Math.sin((cycle / 1.8) * Math.PI);
        reindeerWrap.rotation.x = dip * 0.32;
        reindeerWrap.rotation.z = Math.sin(sec * 9) * 0.06 * dip;
        reindeerWrap.position.y = 0;
      } else if (cycle < 2.9) {
        const prance = Math.sin(((cycle - 1.8) / 1.1) * Math.PI * 2);
        reindeerWrap.rotation.x = prance * 0.12;
        reindeerWrap.rotation.z = Math.sin(sec * 6) * 0.05;
        reindeerWrap.position.y = Math.abs(prance) * 0.018;
      } else {
        reindeerWrap.rotation.x = 0;
        reindeerWrap.rotation.z = Math.sin(sec * 2.4) * 0.04;
        reindeerWrap.position.y = hopEnergy * 0.015;
      }
      // Gentle look left/right around anchor
      reindeerActor.yaw = 0.35 + Math.sin(sec * 0.85) * 0.4;
    },
  });

  // 6. Full Pixar Sculpt: Referee & Cheerleader Elf (animated by SnowballMatchDirector)
  const elfRig = buildUpgradedPixarElf(track, pal);
  registerActor('elf', elfRig.group, {
    scale: 0.9,
    hitW: 0.15,
    hitH: 0.21,
    shadowW: 0.13,
    speed: 0,
    dir: 1,
    updateVisual: () => {
      // Pose is driven smoothly frame-by-frame by SnowballMatchDirector
    },
  });

  // 7. Full Pixar Sculpt: Blue Parka Winter Kid (animated by SnowballMatchDirector)
  const blueRig = buildUpgradedWinterKid(track, pal, {
    parkaColorHex: 0x2563eb,
    pantsColorHex: 0x1e3a8a,
    hatColorHex: 0xf59e0b,
    scarfColorHex: 0xfffcf5,
    hairColorHex: 0x5c3419,
  });
  registerActor('kid_blue', blueRig.group, {
    scale: 0.9,
    hitW: 0.15,
    hitH: 0.21,
    shadowW: 0.13,
    speed: 0,
    dir: 1,
    updateVisual: () => {
      // Pose is driven smoothly frame-by-frame by SnowballMatchDirector
    },
  });

  // 8. Full Pixar Sculpt: Green Parka Winter Kid (animated by SnowballMatchDirector)
  const greenRig = buildUpgradedWinterKid(track, pal, {
    parkaColorHex: 0x16a34a,
    pantsColorHex: 0x14532d,
    hatColorHex: 0xe11d48,
    scarfColorHex: 0xfef08a,
    hairColorHex: 0x3b2314,
  });
  registerActor('kid_green', greenRig.group, {
    scale: 0.9,
    hitW: 0.15,
    hitH: 0.21,
    shadowW: 0.13,
    speed: 0,
    dir: -1,
    updateVisual: () => {
      // Pose is driven smoothly frame-by-frame by SnowballMatchDirector
    },
  });

  return { actors, blueRig, greenRig, elfRig };
}

export function createDropSnowPuffPool(
  track: TrackChristmasDisposable,
  pal: PixarChristmasPalette
): SnowPuffPoolHandle {
  const group = new THREE.Group();
  const puffGeo = track(new THREE.SphereGeometry(0.011, 8, 8));
  const puffs: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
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
      life = 0.44;
      puffs.forEach((p) => {
        p.visible = true;
      });
    },
    update(deltaSec: number) {
      if (life <= 0) return;
      life = Math.max(0, life - deltaSec);
      const t = 1 - life / 0.44;
      for (let i = 0; i < puffs.length; i++) {
        const ang = (i / puffs.length) * Math.PI * 2;
        const r = 0.014 + t * 0.072;
        puffs[i].position.set(
          originX + Math.cos(ang) * r,
          originY + Math.sin(t * Math.PI) * 0.038,
          originZ + Math.sin(ang) * r * 0.45
        );
        const sc = Math.max(0.05, 1 - t * 0.92);
        puffs[i].scale.setScalar(sc);
        if (life === 0) puffs[i].visible = false;
      }
    },
  };
}
