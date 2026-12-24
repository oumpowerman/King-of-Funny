import * as THREE from 'three';
import type {
  UpgradedElfRig,
  UpgradedWinterKidRig,
} from './christmasCharacterSculpts';

export type MatchPhase =
  | 'STROLL'
  | 'SETUP'
  | 'SCOOP'
  | 'WINDUP'
  | 'THROW'
  | 'CHEER';

export interface MatchParticipant {
  x: number;
  anchorX: number;
  laneZ: number;
  baseY: number;
  liftY: number;
  hopEnergy: number;
  dragTiltZ: number;
  isGrabbed: boolean;
  targetResetX: number | null;
  yaw: number;
}

export interface SnowballMatchDirector {
  snowballMesh: THREE.Mesh;
  update: (deltaSec: number, elapsedSec: number) => void;
  notifyActorDropped: (role: 'blue' | 'green' | 'elf') => void;
}

const ROUND_DURATION = 5.35;

function resetKidRigTargets(
  rig: UpgradedWinterKidRig,
  delta: number,
  targets: {
    hipY: number;
    torsoX: number;
    torsoZ: number;
    headY: number;
    headZ: number;
    leftArmX: number;
    leftArmZ: number;
    rightArmX: number;
    rightArmZ: number;
    leftLegX: number;
    rightLegX: number;
    browLift: number;
    browTilt: number;
    scarfZ: number;
  }
) {
  const k = 12;
  rig.hipGroup.position.y = THREE.MathUtils.damp(rig.hipGroup.position.y, targets.hipY, k, delta);
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, targets.torsoX, k, delta);
  rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, targets.torsoZ, k, delta);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targets.headY, 10, delta);
  rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targets.headZ, 10, delta);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targets.leftArmX, 14, delta);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targets.leftArmZ, 14, delta);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targets.rightArmX, 16, delta);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targets.rightArmZ, 14, delta);
  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, targets.leftLegX, 12, delta);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, targets.rightLegX, 12, delta);
  rig.scarfTail.rotation.z = THREE.MathUtils.damp(rig.scarfTail.rotation.z, targets.scarfZ, 9, delta);
  rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, 0.0155 + targets.browLift, 12, delta);
  rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, 0.0155 + targets.browLift, 12, delta);
  rig.leftBrow.rotation.z = THREE.MathUtils.damp(rig.leftBrow.rotation.z, Math.PI / 2 + targets.browTilt, 12, delta);
  rig.rightBrow.rotation.z = THREE.MathUtils.damp(rig.rightBrow.rotation.z, Math.PI / 2 - targets.browTilt, 12, delta);
}

function resetElfRigTargets(
  rig: UpgradedElfRig,
  delta: number,
  targets: {
    hipY: number;
    torsoX: number;
    torsoZ: number;
    headY: number;
    headZ: number;
    leftArmX: number;
    leftArmZ: number;
    rightArmX: number;
    rightArmZ: number;
    leftLegX: number;
    rightLegX: number;
    browLift: number;
    hatSwayZ: number;
  }
) {
  const k = 12;
  rig.hipGroup.position.y = THREE.MathUtils.damp(rig.hipGroup.position.y, targets.hipY, k, delta);
  rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, targets.torsoX, k, delta);
  rig.torsoGroup.rotation.z = THREE.MathUtils.damp(rig.torsoGroup.rotation.z, targets.torsoZ, k, delta);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targets.headY, 10, delta);
  rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, targets.headZ, 10, delta);
  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, targets.leftArmX, 14, delta);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, targets.leftArmZ, 14, delta);
  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, targets.rightArmX, 14, delta);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, targets.rightArmZ, 14, delta);
  rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, targets.leftLegX, 12, delta);
  rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, targets.rightLegX, 12, delta);
  rig.hatTipGroup.rotation.z = THREE.MathUtils.damp(rig.hatTipGroup.rotation.z, targets.hatSwayZ, 10, delta);
  rig.leftBrow.position.y = THREE.MathUtils.damp(rig.leftBrow.position.y, 0.0155 + targets.browLift, 12, delta);
  rig.rightBrow.position.y = THREE.MathUtils.damp(rig.rightBrow.position.y, 0.0155 + targets.browLift, 12, delta);
}

export function createSnowballMatchDirector(params: {
  snowballMesh: THREE.Mesh;
  blueActor: MatchParticipant;
  blueRig: UpgradedWinterKidRig;
  greenActor: MatchParticipant;
  greenRig: UpgradedWinterKidRig;
  elfActor: MatchParticipant;
  elfRig: UpgradedElfRig;
  onImpact: (x: number, y: number, z: number) => void;
}): SnowballMatchDirector {
  const {
    snowballMesh,
    blueActor,
    blueRig,
    greenActor,
    greenRig,
    elfActor,
    elfRig,
    onImpact,
  } = params;

  let roundTime = 1.4; // Start close to first throw setup so visitors enjoy immediate action!
  let roundIdx = 0;
  let impactFiredForRound = -1;

  const updateKidPose = (
    actor: MatchParticipant,
    rig: UpgradedWinterKidRig,
    opponent: MatchParticipant,
    role: 'blue' | 'green',
    isThrower: boolean,
    phase: MatchPhase,
    phaseU: number,
    delta: number,
    elapsedSec: number,
    isStrayRound: boolean
  ) => {
    const faceSign = opponent.x >= actor.x ? 1 : -1;

    if (actor.isGrabbed) {
      rig.heldSnowball.visible = false;
      actor.yaw = THREE.MathUtils.damp(actor.yaw, 0.08, 10, delta);
      const kick = Math.sin(elapsedSec * 15) * 0.45;
      resetKidRigTargets(rig, delta, {
        hipY: 0,
        torsoX: 0,
        torsoZ: 0,
        headY: 0,
        headZ: Math.sin(elapsedSec * 8) * 0.14,
        leftArmX: -2.2 + Math.sin(elapsedSec * 12) * 0.25,
        leftArmZ: 0.25,
        rightArmX: -2.2 - Math.sin(elapsedSec * 12) * 0.25,
        rightArmZ: -0.25,
        leftLegX: kick,
        rightLegX: -kick,
        browLift: 0.004,
        browTilt: 0.12,
        scarfZ: Math.sin(elapsedSec * 14) * 0.3,
      });
      return;
    }

    if (phase === 'STROLL') {
      rig.heldSnowball.visible = false;
      // Gentle, unhurried stroll within cozy zone (±0.078 around user-chosen anchorX)
      const dirSeed = role === 'blue' ? 1 : -1;
      const offset = Math.sin(phaseU * Math.PI * 2) * 0.075 * dirSeed;
      const targetX = actor.anchorX + offset;
      const prevX = actor.x;
      if (actor.targetResetX === null) {
        actor.x = THREE.MathUtils.damp(actor.x, targetX, 3.6, delta);
      }
      const vx = actor.x - prevX;
      const moveSpeed = Math.abs(vx) / Math.max(0.001, delta);
      const isStepping = moveSpeed > 0.015;
      const targetYaw = isStepping
        ? (vx >= 0 ? 1 : -1) * Math.PI * 0.34
        : faceSign * Math.PI * 0.26;
      actor.yaw = THREE.MathUtils.damp(actor.yaw, targetYaw, 6, delta);

      const stride = isStepping ? Math.sin(elapsedSec * 5.2) : 0;
      resetKidRigTargets(rig, delta, {
        hipY: isStepping ? Math.abs(stride) * 0.005 : 0,
        torsoX: isStepping ? 0.04 : 0,
        torsoZ: Math.sin(elapsedSec * 2.1) * 0.03,
        headY: Math.sin(elapsedSec * 1.4) * 0.12,
        headZ: Math.sin(elapsedSec * 1.8) * 0.05,
        leftArmX: -stride * 0.4,
        leftArmZ: 0.08,
        rightArmX: stride * 0.4,
        rightArmZ: -0.08,
        leftLegX: stride * 0.5,
        rightLegX: -stride * 0.5,
        browLift: 0.001,
        browTilt: 0.05,
        scarfZ: stride * 0.15,
      });
      return;
    }

    // In all active match phases: STOP cleanly at anchorX and face opponent!
    if (actor.targetResetX === null) {
      actor.x = THREE.MathUtils.damp(actor.x, actor.anchorX, 5.5, delta);
    }
    actor.yaw = THREE.MathUtils.damp(actor.yaw, faceSign * Math.PI * 0.4, 8.5, delta);

    if (phase === 'SETUP') {
      rig.heldSnowball.visible = false;
      resetKidRigTargets(rig, delta, {
        hipY: 0,
        torsoX: isThrower ? 0.06 : 0.04,
        torsoZ: 0,
        headY: 0,
        headZ: isThrower ? 0.05 : -0.05,
        leftArmX: -0.2,
        leftArmZ: 0.12,
        rightArmX: isThrower ? -0.35 : -0.25,
        rightArmZ: -0.12,
        leftLegX: 0.12,
        rightLegX: -0.12,
        browLift: isThrower ? 0 : 0.002,
        browTilt: isThrower ? -0.1 : 0.08,
        scarfZ: 0,
      });
      return;
    }

    if (phase === 'SCOOP') {
      if (isThrower) {
        const crouch = Math.sin(phaseU * Math.PI);
        rig.heldSnowball.visible = phaseU > 0.35;
        resetKidRigTargets(rig, delta, {
          hipY: -0.022 * crouch,
          torsoX: 0.45 * crouch,
          torsoZ: 0.06 * crouch,
          headY: 0,
          headZ: -0.08 * crouch,
          leftArmX: -0.45 * crouch,
          leftArmZ: 0.25,
          rightArmX: -0.65 * crouch,
          rightArmZ: -0.15,
          leftLegX: -0.35 * crouch,
          rightLegX: 0.32 * crouch,
          browLift: -0.001,
          browTilt: -0.18,
          scarfZ: 0.2 * crouch,
        });
      } else {
        rig.heldSnowball.visible = false;
        resetKidRigTargets(rig, delta, {
          hipY: -0.008,
          torsoX: 0.1,
          torsoZ: 0,
          headY: 0,
          headZ: Math.sin(elapsedSec * 5) * 0.06,
          leftArmX: -0.62,
          leftArmZ: 0.28,
          rightArmX: -0.62,
          rightArmZ: -0.28,
          leftLegX: -0.18,
          rightLegX: 0.18,
          browLift: 0.0025,
          browTilt: 0.1,
          scarfZ: 0.05,
        });
      }
      return;
    }

    if (phase === 'WINDUP') {
      if (isThrower) {
        rig.heldSnowball.visible = true;
        const cock = Math.min(1, phaseU * 1.35);
        resetKidRigTargets(rig, delta, {
          hipY: 0,
          torsoX: -0.22 * cock,
          torsoZ: -0.12 * cock,
          headY: 0,
          headZ: 0.08 * cock,
          leftArmX: -1.15 * cock,
          leftArmZ: 0.2,
          rightArmX: -2.42 * cock,
          rightArmZ: -0.22,
          leftLegX: 0.28 * cock,
          rightLegX: -0.28 * cock,
          browLift: -0.0015,
          browTilt: -0.24,
          scarfZ: -0.25 * cock,
        });
      } else {
        rig.heldSnowball.visible = false;
        resetKidRigTargets(rig, delta, {
          hipY: -0.01,
          torsoX: 0.12,
          torsoZ: -0.08,
          headY: 0,
          headZ: 0.08,
          leftArmX: -0.85,
          leftArmZ: 0.35,
          rightArmX: -0.85,
          rightArmZ: -0.35,
          leftLegX: -0.22,
          rightLegX: 0.22,
          browLift: 0.0035,
          browTilt: 0.18,
          scarfZ: -0.1,
        });
      }
      return;
    }

    if (phase === 'THROW') {
      rig.heldSnowball.visible = false;
      if (isThrower) {
        const snap = Math.min(1, phaseU * 2.8);
        resetKidRigTargets(rig, delta, {
          hipY: Math.sin(snap * Math.PI) * 0.008,
          torsoX: THREE.MathUtils.lerp(-0.2, 0.26, snap),
          torsoZ: THREE.MathUtils.lerp(-0.1, 0.1, snap),
          headY: 0,
          headZ: -0.06,
          leftArmX: 0.25 * snap,
          leftArmZ: 0.18,
          rightArmX: THREE.MathUtils.lerp(-2.3, 0.65, snap),
          rightArmZ: -0.1,
          leftLegX: -0.24,
          rightLegX: 0.26,
          browLift: 0.002,
          browTilt: 0.08,
          scarfZ: 0.35 * snap,
        });
      } else {
        // Defender ducks sharply right before arrival!
        const duckBell =
          phaseU > 0.56 ? Math.sin(((phaseU - 0.56) / 0.44) * Math.PI) : 0;
        const duckDepth = isStrayRound ? 0.5 : 1.0;
        resetKidRigTargets(rig, delta, {
          hipY: -0.024 * duckBell * duckDepth,
          torsoX: 0.28 * duckBell * duckDepth,
          torsoZ: 0.18 * duckBell * duckDepth,
          headY: 0,
          headZ: -0.18 * duckBell,
          leftArmX: -1.8 * duckBell - 0.6 * (1 - duckBell),
          leftArmZ: 0.42,
          rightArmX: -1.8 * duckBell - 0.6 * (1 - duckBell),
          rightArmZ: -0.42,
          leftLegX: -0.3 * duckBell,
          rightLegX: 0.28 * duckBell,
          browLift: 0.0045 * duckBell + 0.002,
          browTilt: 0.22,
          scarfZ: 0.28 * duckBell,
        });
      }
      return;
    }

    // phase === 'CHEER'
    rig.heldSnowball.visible = false;
    const cheerHop = Math.abs(Math.sin(phaseU * Math.PI * 2));
    resetKidRigTargets(rig, delta, {
      hipY: cheerHop * (isThrower ? 0.02 : 0.015),
      torsoX: -0.06,
      torsoZ: Math.sin(phaseU * Math.PI * 4) * 0.09,
      headY: 0,
      headZ: Math.sin(phaseU * Math.PI * 4) * 0.11,
      leftArmX: -2.35 + Math.sin(elapsedSec * 14) * 0.22,
      leftArmZ: 0.22,
      rightArmX: -2.35 - Math.sin(elapsedSec * 14) * 0.22,
      rightArmZ: -0.22,
      leftLegX: cheerHop * 0.3,
      rightLegX: -cheerHop * 0.3,
      browLift: 0.0035,
      browTilt: 0.16,
      scarfZ: 0.25 * cheerHop,
    });
  };

  const updateElfPose = (
    thrower: MatchParticipant,
    defender: MatchParticipant,
    phase: MatchPhase,
    phaseU: number,
    delta: number,
    elapsedSec: number,
    isStrayRound: boolean
  ) => {
    if (elfActor.isGrabbed) {
      elfActor.yaw = THREE.MathUtils.damp(elfActor.yaw, 0.08, 10, delta);
      const kick = Math.sin(elapsedSec * 16) * 0.5;
      resetElfRigTargets(elfRig, delta, {
        hipY: 0,
        torsoX: 0,
        torsoZ: 0,
        headY: 0,
        headZ: Math.sin(elapsedSec * 10) * 0.16,
        leftArmX: -2.3 + Math.sin(elapsedSec * 13) * 0.25,
        leftArmZ: 0.24,
        rightArmX: -2.3 - Math.sin(elapsedSec * 13) * 0.25,
        rightArmZ: -0.24,
        leftLegX: kick,
        rightLegX: -kick,
        browLift: 0.004,
        hatSwayZ: Math.sin(elapsedSec * 14) * 0.32,
      });
      return;
    }

    // Elf stays calmly around its anchorX (gentle sway ±0.045, never manic wandering)
    if (elfActor.targetResetX === null) {
      const gentleSpot =
        phase === 'STROLL'
          ? elfActor.anchorX + Math.sin(phaseU * Math.PI * 2) * 0.05
          : elfActor.anchorX;
      elfActor.x = THREE.MathUtils.damp(elfActor.x, gentleSpot, 3.8, delta);
    }

    // Turn head toward active action!
    const lookTargetX =
      phase === 'SCOOP' || phase === 'WINDUP'
        ? thrower.x
        : phase === 'THROW'
        ? THREE.MathUtils.lerp(thrower.x, defender.x, phaseU)
        : (thrower.x + defender.x) * 0.5;

    const headLookYaw = THREE.MathUtils.clamp((lookTargetX - elfActor.x) * 1.15, -0.58, 0.58);
    elfActor.yaw = THREE.MathUtils.damp(elfActor.yaw, headLookYaw * 0.45, 7, delta);

    if (phase === 'THROW' && isStrayRound && phaseU > 0.18 && phaseU < 0.78) {
      // Dramatic Elf referee duck when a stray snowball whizzes overhead!
      const duckBell = Math.sin(((phaseU - 0.18) / 0.6) * Math.PI);
      resetElfRigTargets(elfRig, delta, {
        hipY: -0.03 * duckBell,
        torsoX: 0.42 * duckBell,
        torsoZ: 0.14 * duckBell,
        headY: headLookYaw * 0.6,
        headZ: -0.18 * duckBell,
        leftArmX: -2.5 * duckBell,
        leftArmZ: 0.32,
        rightArmX: -2.5 * duckBell,
        rightArmZ: -0.32,
        leftLegX: -0.35 * duckBell,
        rightLegX: 0.35 * duckBell,
        browLift: 0.005 * duckBell,
        hatSwayZ: 0.42 * duckBell,
      });
      return;
    }

    if (phase === 'CHEER') {
      const hop = Math.abs(Math.sin(phaseU * Math.PI * 2));
      resetElfRigTargets(elfRig, delta, {
        hipY: hop * 0.025,
        torsoX: -0.08,
        torsoZ: Math.sin(phaseU * Math.PI * 4) * 0.1,
        headY: headLookYaw * 0.5,
        headZ: Math.sin(phaseU * Math.PI * 4) * 0.12,
        leftArmX: -2.5 + Math.sin(elapsedSec * 16) * 0.25,
        leftArmZ: 0.28,
        rightArmX: -2.5 - Math.sin(elapsedSec * 16) * 0.25,
        rightArmZ: -0.28,
        leftLegX: hop * 0.38,
        rightLegX: -hop * 0.38,
        browLift: 0.0035,
        hatSwayZ: Math.sin(elapsedSec * 14) * 0.28,
      });
      return;
    }

    const excite = phase === 'WINDUP' || phase === 'THROW' ? 1 : 0;
    const bounce = Math.abs(Math.sin(elapsedSec * (excite ? 6.8 : 3.2)));
    resetElfRigTargets(elfRig, delta, {
      hipY: bounce * (excite ? 0.01 : 0.004),
      torsoX: excite ? 0.08 : 0.02,
      torsoZ: Math.sin(elapsedSec * 3.1) * 0.04,
      headY: headLookYaw * 0.65,
      headZ: Math.sin(elapsedSec * 3.4) * 0.07,
      leftArmX: excite ? -1.45 + Math.sin(elapsedSec * 10) * 0.35 : -0.35,
      leftArmZ: 0.16,
      rightArmX: excite ? -1.45 - Math.sin(elapsedSec * 10) * 0.35 : -0.35,
      rightArmZ: -0.16,
      leftLegX: phase === 'STROLL' ? Math.sin(elapsedSec * 4.5) * 0.32 : 0.06,
      rightLegX: phase === 'STROLL' ? -Math.sin(elapsedSec * 4.5) * 0.32 : -0.06,
      browLift: excite ? 0.003 : 0.001,
      hatSwayZ: Math.sin(elapsedSec * 4.2) * 0.12,
    });
  };

  return {
    snowballMesh,
    notifyActorDropped() {
      // Snap cleanly back to setup beat after a kid or elf is placed cleanly
      if (roundTime > 2.2) {
        roundTime = 1.65;
      }
      impactFiredForRound = -1;
    },
    update(deltaSec, elapsedSec) {
      const dist = Math.abs(blueActor.x - greenActor.x);
      const canPlayMatch =
        !blueActor.isGrabbed &&
        !greenActor.isGrabbed &&
        dist >= 0.2 &&
        dist <= 1.65;

      if (canPlayMatch) {
        roundTime += deltaSec;
        if (roundTime >= ROUND_DURATION) {
          roundTime -= ROUND_DURATION;
          roundIdx += 1;
          impactFiredForRound = -1;
        }
      } else if (roundTime > 2.2) {
        roundTime = 1.65;
      }

      const throwerRole: 'blue' | 'green' = roundIdx % 2 === 0 ? 'blue' : 'green';
      const isStrayRound = roundIdx % 3 === 2;

      let phase: MatchPhase = 'STROLL';
      let phaseU = 0;
      if (roundTime < 1.65) {
        phase = 'STROLL';
        phaseU = roundTime / 1.65;
      } else if (roundTime < 2.25) {
        phase = 'SETUP';
        phaseU = (roundTime - 1.65) / 0.6;
      } else if (roundTime < 2.95) {
        phase = 'SCOOP';
        phaseU = (roundTime - 2.25) / 0.7;
      } else if (roundTime < 3.55) {
        phase = 'WINDUP';
        phaseU = (roundTime - 2.95) / 0.6;
      } else if (roundTime < 4.45) {
        phase = 'THROW';
        phaseU = (roundTime - 3.55) / 0.9;
      } else {
        phase = 'CHEER';
        phaseU = (roundTime - 4.45) / 0.9;
      }

      const throwerActor = throwerRole === 'blue' ? blueActor : greenActor;
      const defenderActor = throwerRole === 'blue' ? greenActor : blueActor;

      // Update airborne snowball trajectory during THROW phase
      if (canPlayMatch && phase === 'THROW') {
        snowballMesh.visible = true;
        const fromX = throwerActor.x;
        const toX = defenderActor.x;
        const x = THREE.MathUtils.lerp(fromX, toX, phaseU);
        const arcH = Math.min(0.18, 0.08 + dist * 0.085) + (isStrayRound ? 0.035 : 0);
        const y =
          THREE.MathUtils.lerp(0.115, isStrayRound ? 0.135 : 0.095, phaseU) +
          Math.sin(phaseU * Math.PI) * arcH;
        const z =
          THREE.MathUtils.lerp(throwerActor.laneZ, defenderActor.laneZ, phaseU) +
          (isStrayRound ? 0.035 * Math.sin(phaseU * Math.PI) : 0.02);
        snowballMesh.position.set(x, y, z);

        if (phaseU >= 0.94 && impactFiredForRound !== roundIdx) {
          impactFiredForRound = roundIdx;
          onImpact(defenderActor.x, defenderActor.baseY + 0.09, defenderActor.laneZ + 0.03);
          defenderActor.hopEnergy = Math.max(defenderActor.hopEnergy, 0.42);
        }
      } else {
        snowballMesh.visible = false;
      }

      updateKidPose(
        blueActor,
        blueRig,
        greenActor,
        'blue',
        throwerRole === 'blue',
        phase,
        phaseU,
        deltaSec,
        elapsedSec,
        isStrayRound
      );

      updateKidPose(
        greenActor,
        greenRig,
        blueActor,
        'green',
        throwerRole === 'green',
        phase,
        phaseU,
        deltaSec,
        elapsedSec,
        isStrayRound
      );

      updateElfPose(
        throwerActor,
        defenderActor,
        phase,
        phaseU,
        deltaSec,
        elapsedSec,
        isStrayRound
      );
    },
  };
}
