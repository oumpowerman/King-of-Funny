import * as THREE from 'three';
import { DESK_TOP_Y, SIDE_SHELF_TOP_Y } from './studioRoomArchitecture';
import {
  buildPixarGiftBox,
  buildPixarMiniChristmasTree,
  buildPixarReindeer,
  buildPixarSanta,
  buildPixarSnowman,
  buildSnowParticlePoints,
  createPixarChristmasPalette,
} from '../../seasonal/christmas3d/christmasPixarModels';

export interface ChristmasStudioOverlayHandle {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  animate: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Modular Christmas 3D layer for the Login Studio Room:
 * - Pixar Santa Claus with gift on right front desk
 * - Pixar Reindeer (Rudolph) with glowing ruby nose on left front desk
 * - Pixar Snowman beside the Blue Robot
 * - Sculpted Mini Christmas Tree & wrapped presents on the right side credenza
 * - Soft drifting 3D snow particles (THREE.Points)
 */
export function buildChristmasStudioOverlay(
  initialVisible: boolean
): ChristmasStudioOverlayHandle {
  const group = new THREE.Group();
  group.visible = initialVisible;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const pal = createPixarChristmasPalette(track);

  // 1. Pixar Santa Claus (Desk front-right beside PC & coffee mug)
  const santaWrapper = new THREE.Group();
  const santa = buildPixarSanta(track, pal);
  santaWrapper.add(santa.group);
  santaWrapper.position.set(0.46, DESK_TOP_Y, -1.34);
  santaWrapper.rotation.y = -0.48;
  santaWrapper.scale.setScalar(1.12);
  group.add(santaWrapper);

  // 2. Pixar Rudolph Reindeer (Desk front-left beside keyboard)
  const reindeerWrapper = new THREE.Group();
  const reindeer = buildPixarReindeer(track, pal);
  reindeerWrapper.add(reindeer.group);
  reindeerWrapper.position.set(-0.96, DESK_TOP_Y, -1.31);
  reindeerWrapper.rotation.y = 0.36;
  reindeerWrapper.scale.setScalar(1.08);
  group.add(reindeerWrapper);

  // 3. Pixar Snowman (Left desk corner beside Blue Robot)
  const snowmanWrapper = new THREE.Group();
  const snowman = buildPixarSnowman(track, pal);
  snowmanWrapper.add(snowman.group);
  snowmanWrapper.position.set(-1.14, DESK_TOP_Y, -1.62);
  snowmanWrapper.rotation.y = 0.32;
  snowmanWrapper.scale.setScalar(0.95);
  group.add(snowmanWrapper);

  // 4. Mini Christmas Tree & Gifts (Right Side Shelf beside Monster Mascot)
  const tree = buildPixarMiniChristmasTree(track, pal);
  tree.position.set(0.96, SIDE_SHELF_TOP_Y, -1.62);
  tree.scale.setScalar(1.18);
  group.add(tree);

  const giftRed = buildPixarGiftBox(track, pal, 0xc81e3a, pal.goldMat);
  giftRed.position.set(0.84, SIDE_SHELF_TOP_Y, -1.5);
  giftRed.rotation.y = 0.42;
  giftRed.scale.setScalar(0.82);
  group.add(giftRed);

  const giftGreen = buildPixarGiftBox(track, pal, 0x15803d, pal.santaRedMat);
  giftGreen.position.set(1.07, SIDE_SHELF_TOP_Y, -1.49);
  giftGreen.rotation.y = -0.35;
  giftGreen.scale.setScalar(0.7);
  group.add(giftGreen);

  // Subtle warm festive glow around tree & Santa
  const holidayGlow = new THREE.PointLight(0xffb454, 0.72, 2.2, 1.8);
  holidayGlow.position.set(0.85, 1.15, -1.48);
  group.add(holidayGlow);

  // 5. Gentle drifting 3D snowflakes throughout the studio air
  const snow = buildSnowParticlePoints(track, {
    count: 90,
    minX: -1.85,
    maxX: 1.75,
    minY: 0.42,
    maxY: 2.35,
    minZ: -1.98,
    maxZ: 0.15,
    size: 0.026,
    fallSpeed: 0.24,
    opacity: 0.76,
  });
  group.add(snow.points);

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    animate(elapsedSec: number) {
      if (!group.visible) return;
      santa.animate(elapsedSec, 0);
      reindeer.animate(elapsedSec, 0);
      snowman.animate(elapsedSec, 0);
      snow.animate(elapsedSec);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
