import * as THREE from 'three';
import { DESK_TOP_Y } from './studioRoomArchitecture';
import {
  buildBroadcastMic,
  buildCoffeeMugWithSteam,
  buildStudioGamingChair,
  buildStudioHeadphones,
  buildStudioPcTower,
  buildStudioSpeaker,
  createRoundedPanelGeo,
  SharedPropMaterials,
} from './studioRoomChairAndGear';
import {
  createLiveDeskClockTexture,
  createMonitorScreenTexture,
  createSteamWispTexture,
  createStitchedLeatherMaps,
  LiveDeskClockHandle,
  MonitorScreenTextureHandle,
} from './studioRoomTextures';
import {
  createStudioMonitorVideoController,
  DEFAULT_STUDIO_MONITOR_VIDEO_SRC,
  StudioMonitorVideoHandle,
} from './studioMonitorVideo';

export interface StudioPropsHandle {
  group: THREE.Group;
  monitorScreenHandle: MonitorScreenTextureHandle;
  monitorVideoHandle: StudioMonitorVideoHandle;
  clockHandle: LiveDeskClockHandle;
  monitorCenterWorld: THREE.Vector3;
  monitorForwardNormal: THREE.Vector3;
  monitorHitProxy: THREE.Mesh;
  monitorHoverRimMat: THREE.MeshStandardMaterial;
  lampHitProxy: THREE.Mesh;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampBeamMaterial: THREE.ShaderMaterial;
  lampSpotOriginWorld: THREE.Vector3;
  lampSpotTargetWorld: THREE.Vector3;
  keyboardKeycaps: THREE.InstancedMesh;
  keyboardKeyCount: number;
  keyboardUnderglowMat: THREE.MeshStandardMaterial;
  pcFans: THREE.Group[];
  pcFanRingMats: THREE.MeshStandardMaterial[];
  steamSprites: THREE.Sprite[];
  steamBaseY: number;
  dispose: () => void;
}

/**
 * Builds all sculpted Pixar-grade studio hardware & creator desk props:
 * - Chamfered 16:9 Studio Monitor (clickable)
 * - Lathe-turned Articulated Spring Desk Lamp + Volumetric Fresnel Light Cone (clickable)
 * - Live Digital LED Studio Desk Clock (HH:MM)
 * - Mechanical RGB Keyboard + Coiled Aviator Cable + Contoured Mouse
 * - Composes boom mic, studio monitor speakers, steaming coffee mug, headphones, PC tower, and quilted gaming chair.
 */
export function buildStudioRoomProps(params: {
  channelName: string;
  channelSubtitle: string;
  logoSrc?: string;
  maxAnisotropy: number;
  videoSrc?: string;
  initialVideoPlay?: boolean;
}): StudioPropsHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };

  const leatherMaps = track(createStitchedLeatherMaps(params.maxAnisotropy));
  const steamTex = track(createSteamWispTexture());

  const mats: SharedPropMaterials = {
    matteBlackMat: track(
      new THREE.MeshStandardMaterial({ color: 0x1a1f2b, roughness: 0.44, metalness: 0.34 })
    ),
    softRubberMat: track(
      new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.84, metalness: 0.05 })
    ),
    brushedAluminumMat: track(
      new THREE.MeshPhysicalMaterial({
        color: 0x454f63,
        roughness: 0.24,
        metalness: 0.88,
        clearcoat: 0.25,
      })
    ),
    chromeMat: track(
      new THREE.MeshStandardMaterial({ color: 0xadb8c9, roughness: 0.16, metalness: 0.94 })
    ),
    brassMat: track(
      new THREE.MeshStandardMaterial({ color: 0xdba44d, roughness: 0.26, metalness: 0.88 })
    ),
    speakerWoodCheekMat: track(
      new THREE.MeshStandardMaterial({ color: 0x6f4328, roughness: 0.46, metalness: 0.06 })
    ),
    kevlarConeMat: track(
      new THREE.MeshStandardMaterial({ color: 0xd49635, roughness: 0.42, metalness: 0.22 })
    ),
    quiltedLeatherMat: track(
      new THREE.MeshPhysicalMaterial({
        map: leatherMaps.map,
        bumpMap: leatherMaps.bumpMap,
        bumpScale: 0.015,
        roughnessMap: leatherMaps.roughnessMap,
        roughness: 0.56,
        metalness: 0.05,
        clearcoat: 0.18,
        clearcoatRoughness: 0.42,
      })
    ),
    darkLeatherMat: track(
      new THREE.MeshStandardMaterial({
        color: 0x261a16,
        bumpMap: leatherMaps.bumpMap,
        bumpScale: 0.008,
        roughness: 0.6,
        metalness: 0.06,
      })
    ),
  };

  // =========================================================================
  // 1. HERO SCULPTED 16:9 STUDIO MONITOR (Clickable Focal Anchor)
  // =========================================================================
  const monitorGroup = new THREE.Group();
  const monitorPosX = -0.62;
  const monitorPosZ = -1.78;
  const monitorRotY = 0.1;
  const screenCenterLocalY = 0.47;
  const screenW = 0.94;
  const screenH = 0.54;

  const standBase = new THREE.Mesh(
    track(createRoundedPanelGeo(0.32, 0.018, 0.22, 0.025, 0.004)),
    mats.brushedAluminumMat
  );
  standBase.position.set(0, 0.009, 0.015);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  monitorGroup.add(standBase);

  const standCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.016, -0.05),
    new THREE.Vector3(0, 0.24, -0.095),
    new THREE.Vector3(0, screenCenterLocalY - 0.02, -0.04),
  ]);
  const standNeck = new THREE.Mesh(
    track(new THREE.TubeGeometry(standCurve, 18, 0.028, 12, false)),
    mats.brushedAluminumMat
  );
  standNeck.castShadow = true;
  monitorGroup.add(standNeck);

  const monitorChassis = new THREE.Mesh(
    track(createRoundedPanelGeo(screenW + 0.056, screenH + 0.062, 0.036, 0.022, 0.006)),
    mats.matteBlackMat
  );
  monitorChassis.position.set(0, screenCenterLocalY, 0);
  monitorChassis.castShadow = true;
  monitorChassis.receiveShadow = true;
  monitorGroup.add(monitorChassis);

  const monitorRearBulb = new THREE.Mesh(
    track(createRoundedPanelGeo(screenW * 0.72, screenH * 0.68, 0.032, 0.04, 0.01)),
    mats.matteBlackMat
  );
  monitorRearBulb.position.set(0, screenCenterLocalY, -0.024);
  monitorGroup.add(monitorRearBulb);

  const monitorHoverRimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.16,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  const rimThick = 0.008;
  const rimTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(screenW + 0.052, rimThick, 0.01)),
    monitorHoverRimMat
  );
  rimTop.position.set(0, screenCenterLocalY + screenH / 2 + 0.028, 0.019);
  monitorGroup.add(rimTop);

  const rimBot = new THREE.Mesh(
    track(new THREE.BoxGeometry(screenW + 0.052, rimThick, 0.01)),
    monitorHoverRimMat
  );
  rimBot.position.set(0, screenCenterLocalY - screenH / 2 - 0.028, 0.019);
  monitorGroup.add(rimBot);

  const rimLeft = new THREE.Mesh(
    track(new THREE.BoxGeometry(rimThick, screenH + 0.062, 0.01)),
    monitorHoverRimMat
  );
  rimLeft.position.set(-(screenW / 2 + 0.026), screenCenterLocalY, 0.019);
  monitorGroup.add(rimLeft);

  const rimRight = new THREE.Mesh(
    track(new THREE.BoxGeometry(rimThick, screenH + 0.062, 0.01)),
    monitorHoverRimMat
  );
  rimRight.position.set(screenW / 2 + 0.026, screenCenterLocalY, 0.019);
  monitorGroup.add(rimRight);

  const monitorScreenHandle = createMonitorScreenTexture(
    params.channelName,
    params.channelSubtitle,
    params.logoSrc,
    params.maxAnisotropy
  );
  const screenMat = track(
    new THREE.MeshStandardMaterial({
      map: monitorScreenHandle.texture,
      emissive: 0xffffff,
      emissiveMap: monitorScreenHandle.texture,
      emissiveIntensity: 0.56,
      roughness: 0.44,
      metalness: 0.02,
    })
  );
  const monitorVideoHandle = createStudioMonitorVideoController({
    screenMat,
    fallbackTexture: monitorScreenHandle.texture,
    videoSrc: params.videoSrc ?? DEFAULT_STUDIO_MONITOR_VIDEO_SRC,
    maxAnisotropy: params.maxAnisotropy,
    initialShouldPlay: params.initialVideoPlay ?? true,
  });
  const screenPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(screenW, screenH)), screenMat);
  screenPlane.position.set(0, screenCenterLocalY, 0.021);
  monitorGroup.add(screenPlane);

  const monitorHitProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(screenW + 0.14, screenH + 0.14, 0.14)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  monitorHitProxy.position.set(0, screenCenterLocalY, 0.02);
  monitorHitProxy.userData.interactiveTarget = 'MONITOR';
  monitorGroup.add(monitorHitProxy);

  monitorGroup.position.set(monitorPosX, DESK_TOP_Y, monitorPosZ);
  monitorGroup.rotation.y = monitorRotY;
  group.add(monitorGroup);

  const monitorCenterWorld = new THREE.Vector3(
    monitorPosX,
    DESK_TOP_Y + screenCenterLocalY,
    monitorPosZ
  );
  const monitorForwardNormal = new THREE.Vector3(
    Math.sin(monitorRotY),
    0,
    Math.cos(monitorRotY)
  ).normalize();

  // =========================================================================
  // 2. ARTICULATED SPRING DESK LAMP + VOLUMETRIC FRESNEL LIGHT CONE (Clickable)
  // =========================================================================
  const lampGroup = new THREE.Group();
  const lampBasePoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.125, 0),
    new THREE.Vector2(0.12, 0.02),
    new THREE.Vector2(0.095, 0.03),
    new THREE.Vector2(0.032, 0.036),
    new THREE.Vector2(0.026, 0.056),
    new THREE.Vector2(0, 0.056),
  ];
  const lampBase = new THREE.Mesh(
    track(new THREE.LatheGeometry(lampBasePoints, 28)),
    mats.matteBlackMat
  );
  lampBase.castShadow = true;
  lampGroup.add(lampBase);

  const lampBrassRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.098, 0.004, 10, 28)),
    mats.brassMat
  );
  lampBrassRing.rotation.x = Math.PI / 2;
  lampBrassRing.position.y = 0.028;
  lampGroup.add(lampBrassRing);

  [-0.015, 0.015].forEach((offsetZ) => {
    const rod = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.007, 0.008, 0.44, 10)),
      mats.matteBlackMat
    );
    rod.position.set(-0.07, 0.255, -0.02 + offsetZ);
    rod.rotation.z = 0.34;
    rod.castShadow = true;
    lampGroup.add(rod);
  });

  const springCoil = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 12)),
    mats.chromeMat
  );
  springCoil.position.set(-0.04, 0.17, -0.02);
  springCoil.rotation.z = 0.34;
  lampGroup.add(springCoil);

  const elbowJoint = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.02, 0.02, 0.048, 16)),
    mats.brassMat
  );
  elbowJoint.rotation.x = Math.PI / 2;
  elbowJoint.position.set(-0.145, 0.455, -0.02);
  lampGroup.add(elbowJoint);

  const upperArm = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.009, 0.011, 0.44, 12)),
    mats.matteBlackMat
  );
  upperArm.position.set(0.02, 0.59, 0.01);
  upperArm.rotation.z = -0.92;
  upperArm.castShadow = true;
  lampGroup.add(upperArm);

  const lampHeadGroup = new THREE.Group();
  lampHeadGroup.position.set(0.2, 0.695, 0.04);
  lampHeadGroup.rotation.z = -0.58;
  lampHeadGroup.rotation.x = 0.18;

  const shadeProfile = [
    new THREE.Vector2(0.03, 0.085),
    new THREE.Vector2(0.044, 0.055),
    new THREE.Vector2(0.058, 0.01),
    new THREE.Vector2(0.115, -0.105),
    new THREE.Vector2(0.132, -0.135),
    new THREE.Vector2(0.126, -0.138),
  ];
  const shadeOuterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x181d28,
      roughness: 0.28,
      metalness: 0.58,
      clearcoat: 0.45,
      side: THREE.FrontSide,
    })
  );
  const shadeInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffd08a,
      emissive: 0xff9b26,
      emissiveIntensity: 0.45,
      roughness: 0.42,
      metalness: 0.58,
      side: THREE.BackSide,
    })
  );
  const shadeGeo = track(new THREE.LatheGeometry(shadeProfile, 32));
  const shadeOuter = new THREE.Mesh(shadeGeo, shadeOuterMat);
  shadeOuter.castShadow = true;
  lampHeadGroup.add(shadeOuter);
  lampHeadGroup.add(new THREE.Mesh(shadeGeo, shadeInnerMat));

  const shadeVentCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.032, 0.038, 0.042, 18)),
    mats.brassMat
  );
  shadeVentCap.position.y = 0.095;
  lampHeadGroup.add(shadeVentCap);

  const lampBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff6dc,
      emissive: 0xffb347,
      emissiveIntensity: 2.8,
      roughness: 0.14,
    })
  );
  const bulbMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.046, 20, 18)), lampBulbMat);
  bulbMesh.scale.set(0.95, 1.18, 0.95);
  bulbMesh.position.y = -0.07;
  lampHeadGroup.add(bulbMesh);

  const lampBeamMaterial = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(0xffb85c) },
        uOpacity: { value: 0.075 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float ndotv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
          float edgeFade = pow(ndotv, 1.65);
          float vertFade = smoothstep(0.0, 0.72, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float alpha = edgeFade * vertFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    })
  );
  const beamGeo = track(new THREE.CylinderGeometry(0.115, 0.56, 0.96, 32, 1, true));
  const beamMesh = new THREE.Mesh(beamGeo, lampBeamMaterial);
  beamMesh.position.y = -0.6;
  lampHeadGroup.add(beamMesh);
  lampGroup.add(lampHeadGroup);

  const lampHitProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 0.74, 0.36)),
    track(new THREE.MeshBasicMaterial({ visible: false }))
  );
  lampHitProxy.position.set(0.08, 0.46, 0.02);
  lampHitProxy.userData.interactiveTarget = 'LAMP';
  lampGroup.add(lampHitProxy);

  lampGroup.position.set(-1.42, DESK_TOP_Y, -1.54);
  group.add(lampGroup);

  const lampSpotOriginWorld = new THREE.Vector3(-1.18, DESK_TOP_Y + 0.62, -1.48);
  const lampSpotTargetWorld = new THREE.Vector3(-0.74, DESK_TOP_Y + 0.02, -1.36);

  // =========================================================================
  // 3. LIVE DIGITAL LED STUDIO DESK CLOCK (Real HH:MM under Monitor)
  // =========================================================================
  const clockGroup = new THREE.Group();
  const clockBody = new THREE.Mesh(
    track(createRoundedPanelGeo(0.165, 0.068, 0.048, 0.01, 0.004)),
    mats.speakerWoodCheekMat
  );
  clockBody.position.y = 0.034;
  clockBody.castShadow = true;
  clockGroup.add(clockBody);

  const clockHandle = createLiveDeskClockTexture(params.maxAnisotropy);
  const clockFaceMat = track(
    new THREE.MeshStandardMaterial({
      map: clockHandle.texture,
      emissive: 0xffb347,
      emissiveMap: clockHandle.texture,
      emissiveIntensity: 0.95,
      roughness: 0.24,
    })
  );
  const clockFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.146, 0.052)), clockFaceMat);
  clockFace.position.set(0, 0.034, 0.0255);
  clockGroup.add(clockFace);

  clockGroup.position.set(-0.92, DESK_TOP_Y + 0.008, -1.62);
  clockGroup.rotation.y = 0.22;
  group.add(clockGroup);

  // =========================================================================
  // 4. MECHANICAL RGB KEYBOARD + COILED AVIATOR CABLE + CONTOURED MOUSE
  // =========================================================================
  const kbGroup = new THREE.Group();
  const kbBody = new THREE.Mesh(
    track(createRoundedPanelGeo(0.47, 0.024, 0.172, 0.012, 0.004)),
    mats.brushedAluminumMat
  );
  kbBody.position.y = 0.012;
  kbBody.castShadow = true;
  kbBody.receiveShadow = true;
  kbGroup.add(kbBody);

  const keyboardUnderglowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.65,
      roughness: 0.22,
    })
  );
  const kbStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.474, 0.007, 0.176)),
    keyboardUnderglowMat
  );
  kbStrip.position.y = 0.005;
  kbGroup.add(kbStrip);

  const rows = 5;
  const cols = 13;
  const keyboardKeyCount = rows * cols;
  const keyGeo = track(new THREE.BoxGeometry(0.027, 0.013, 0.024));
  const keyMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3e4762,
      emissive: 0x101424,
      emissiveIntensity: 0.26,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const keyboardKeycaps = new THREE.InstancedMesh(keyGeo, keyMat, keyboardKeyCount);
  const dummy = new THREE.Object3D();
  const initColor = new THREE.Color();
  let kIdx = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      dummy.position.set(-0.2 + c * 0.033, 0.028, -0.056 + r * 0.028);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      keyboardKeycaps.setMatrixAt(kIdx, dummy.matrix);
      initColor.setHSL((c / cols) * 0.8, 0.9, 0.58);
      keyboardKeycaps.setColorAt(kIdx, initColor);
      kIdx++;
    }
  }
  keyboardKeycaps.instanceMatrix.needsUpdate = true;
  if (keyboardKeycaps.instanceColor) keyboardKeycaps.instanceColor.needsUpdate = true;
  keyboardKeycaps.computeBoundingSphere();
  kbGroup.add(keyboardKeycaps);

  kbGroup.position.set(-0.56, DESK_TOP_Y + 0.008, -1.34);
  kbGroup.rotation.y = 0.07;
  group.add(kbGroup);

  const coilPoints: THREE.Vector3[] = [
    new THREE.Vector3(-0.62, DESK_TOP_Y + 0.016, -1.43),
    new THREE.Vector3(-0.62, DESK_TOP_Y + 0.016, -1.49),
  ];
  const coilTurns = 11;
  for (let i = 0; i <= coilTurns * 6; i++) {
    const t = i / (coilTurns * 6);
    const angle = t * coilTurns * Math.PI * 2;
    coilPoints.push(
      new THREE.Vector3(
        -0.6 + t * 0.2,
        DESK_TOP_Y + 0.019 + Math.sin(angle) * 0.009,
        -1.5 + Math.cos(angle) * 0.009
      )
    );
  }
  coilPoints.push(new THREE.Vector3(-0.34, DESK_TOP_Y + 0.014, -1.52));
  coilPoints.push(new THREE.Vector3(-0.26, DESK_TOP_Y + 0.012, -1.75));
  const kbCableCurve = new THREE.CatmullRomCurve3(coilPoints);
  const kbCableMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe68432, roughness: 0.65, metalness: 0.1 })
  );
  group.add(
    new THREE.Mesh(track(new THREE.TubeGeometry(kbCableCurve, 90, 0.0042, 8, false)), kbCableMat)
  );

  const mouseGroup = new THREE.Group();
  const mouseShell = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.044, 22, 16)),
    mats.matteBlackMat
  );
  mouseShell.scale.set(0.84, 0.58, 1.4);
  mouseShell.position.y = 0.018;
  mouseShell.castShadow = true;
  mouseGroup.add(mouseShell);

  const mouseGlowMat = track(
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 2.3 })
  );
  const scrollWheel = new THREE.Mesh(track(new THREE.BoxGeometry(0.009, 0.008, 0.022)), mouseGlowMat);
  scrollWheel.position.set(0, 0.039, -0.018);
  mouseGroup.add(scrollWheel);

  mouseGroup.position.set(-0.14, DESK_TOP_Y + 0.008, -1.33);
  mouseGroup.rotation.y = -0.1;
  group.add(mouseGroup);

  // =========================================================================
  // 5. MODULAR STUDIO GEAR & SCULPTED GAMING CHAIR
  // =========================================================================
  group.add(buildBroadcastMic(mats, track));
  group.add(buildStudioSpeaker(-1.54, -1.9, 0.36, mats, track));
  group.add(buildStudioSpeaker(0.04, -1.94, -0.28, mats, track));

  const { mugGroup, steamSprites, steamBaseY } = buildCoffeeMugWithSteam(mats, steamTex, track);
  group.add(mugGroup);
  steamSprites.forEach((sprite) => group.add(sprite));

  group.add(buildStudioHeadphones(mats, track));

  const { pcGroup, pcFans, pcFanRingMats } = buildStudioPcTower(mats, track);
  group.add(pcGroup);

  group.add(buildStudioGamingChair(mats, track));

  return {
    group,
    monitorScreenHandle,
    monitorVideoHandle,
    clockHandle,
    monitorCenterWorld,
    monitorForwardNormal,
    monitorHitProxy,
    monitorHoverRimMat,
    lampHitProxy,
    lampBulbMat,
    lampBeamMaterial,
    lampSpotOriginWorld,
    lampSpotTargetWorld,
    keyboardKeycaps,
    keyboardKeyCount,
    keyboardUnderglowMat,
    pcFans,
    pcFanRingMats,
    steamSprites,
    steamBaseY,
    dispose() {
      monitorVideoHandle.dispose();
      monitorScreenHandle.dispose();
      clockHandle.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
