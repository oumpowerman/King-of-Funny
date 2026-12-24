import * as THREE from 'three';
import { DESK_TOP_Y, SIDE_SHELF_TOP_Y } from './studioRoomArchitecture';
import {
  buildNewYearFireworkPoints,
  buildPixarChampagnePopBottle,
  buildPixarGoldYearSign,
  buildPixarNewYearGiftBox,
  buildPixarPartyMascot,
  createNewYearPixarPalette,
} from '../../seasonal/newyear3d/newYearPixarModels';

export interface NewYearStudioOverlayHandle {
  group: THREE.Group;
  setVisible: (visible: boolean) => void;
  animate: (elapsedSec: number) => void;
  dispose: () => void;
}

/**
 * Modular New Year 3D layer for the Login Studio Room:
 * - Pixar Party Mascot waving glowing star sparkler on right front desk
 * - Dynamic 3D Gold Year Signboard on left front desk
 * - Pixar Champagne Pop Bottle on left desk corner beside Blue Robot
 * - Stacked New Year Gift Boxes on the right side credenza beside Monster Mascot
 * - Gentle rising 3D golden firework & confetti sparks (THREE.Points)
 */
export function buildNewYearStudioOverlay(
  initialVisible: boolean
): NewYearStudioOverlayHandle {
  const group = new THREE.Group();
  group.visible = initialVisible;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const pal = createNewYearPixarPalette(track);

  // 1. Pixar Party Mascot (Desk front-right beside PC & coffee mug)
  const mascotWrapper = new THREE.Group();
  const mascot = buildPixarPartyMascot(track, pal);
  mascotWrapper.add(mascot.group);
  mascotWrapper.position.set(0.45, DESK_TOP_Y, -1.34);
  mascotWrapper.rotation.y = -0.45;
  mascotWrapper.scale.setScalar(1.12);
  group.add(mascotWrapper);

  // 2. Dynamic 3D Gold Year Signboard (Desk front-left beside keyboard)
  const yearSignWrapper = new THREE.Group();
  const yearSign = buildPixarGoldYearSign(track, pal);
  yearSignWrapper.add(yearSign.group);
  yearSignWrapper.position.set(-0.98, DESK_TOP_Y, -1.31);
  yearSignWrapper.rotation.y = 0.34;
  yearSignWrapper.scale.setScalar(1.14);
  group.add(yearSignWrapper);

  // 3. Champagne Pop Bottle (Left desk corner beside Blue Robot)
  const bottleWrapper = new THREE.Group();
  const bottle = buildPixarChampagnePopBottle(track, pal);
  bottleWrapper.add(bottle.group);
  bottleWrapper.position.set(-1.14, DESK_TOP_Y, -1.61);
  bottleWrapper.rotation.y = 0.28;
  bottleWrapper.scale.setScalar(1.06);
  group.add(bottleWrapper);

  // 4. Stacked Gift Boxes (Right Side Shelf beside Monster Mascot)
  const giftNavy = buildPixarNewYearGiftBox(track, pal, 0x1e293b, pal.goldMat);
  giftNavy.position.set(0.92, SIDE_SHELF_TOP_Y, -1.62);
  giftNavy.rotation.y = 0.32;
  giftNavy.scale.setScalar(1.1);
  group.add(giftNavy);

  const giftCoral = buildPixarNewYearGiftBox(track, pal, 0xe11d48, pal.goldMat);
  giftCoral.position.set(1.05, SIDE_SHELF_TOP_Y, -1.52);
  giftCoral.rotation.y = -0.42;
  giftCoral.scale.setScalar(0.84);
  group.add(giftCoral);

  const giftTop = buildPixarNewYearGiftBox(track, pal, 0xf59e0b, pal.midnightNavyMat);
  giftTop.position.set(0.92, SIDE_SHELF_TOP_Y + 0.075, -1.62);
  giftTop.rotation.y = -0.18;
  giftTop.scale.setScalar(0.74);
  group.add(giftTop);

  // Warm champagne glow illuminating the celebration props
  const champagneGlow = new THREE.PointLight(0xffcf6b, 0.78, 2.3, 1.8);
  champagneGlow.position.set(0.82, 1.18, -1.48);
  group.add(champagneGlow);

  // 5. Gentle rising golden & pastel firework sparks across the studio air
  const fireworks = buildNewYearFireworkPoints(track, {
    count: 92,
    minX: -1.85,
    maxX: 1.75,
    minY: 0.45,
    maxY: 2.35,
    minZ: -1.98,
    maxZ: 0.15,
    size: 0.028,
    riseSpeed: 0.22,
    opacity: 0.82,
  });
  group.add(fireworks.points);

  return {
    group,
    setVisible(visible: boolean) {
      group.visible = visible;
    },
    animate(elapsedSec: number) {
      if (!group.visible) return;
      mascot.animate(elapsedSec, 0);
      yearSign.animate(elapsedSec, 0);
      bottle.animate(elapsedSec, 0);
      fireworks.animate(elapsedSec);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
