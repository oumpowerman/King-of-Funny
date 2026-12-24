import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildSnowParticlePoints,
  createPixarChristmasPalette,
} from './christmasPixarModels';
import { buildLayeredSnowHillsAndForest } from './christmas25DBackdrop';
import {
  CHRISTMAS_ACTOR_METADATA,
  DEFAULT_BANNER_CAPTION,
  clearSavedBannerActorLayout,
  loadSavedBannerActorLayout,
  saveBannerActorLayout,
  type ChristmasActorId,
  type SavedBannerActorLayout,
} from './christmasBannerStories';
import {
  createBannerDraggableActors,
  createDropSnowPuffPool,
  createDynamicSnowballArc,
  type BannerDraggableActor,
} from './christmasBannerActors';

interface ChristmasBannerPanoramaCanvasProps {
  resetSignal: number;
  onCaptionChange: (caption: string) => void;
  onLayoutDirtyChange: (isDirty: boolean) => void;
  className?: string;
}

const VIEW_HEIGHT = 0.43;
const CAM_TOP = 0.235;
const CAM_BOTTOM = -0.195;
const CAM_BASE_Y = 0.3;
const CAM_BASE_Z = 2.4;
const CAM_LOOK_Y = 0.155;

// Pre-allocated raycast & plane helpers (zero per-frame GC)
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _dragHit = new THREE.Vector3();

function detectSoftwareWebGL(): { available: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { available: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { available: true, isSoftwareGl };
  } catch {
    return { available: false, isSoftwareGl: true };
  }
}

export const ChristmasBannerPanoramaCanvas: React.FC<
  ChristmasBannerPanoramaCanvasProps
> = ({ resetSignal, onCaptionChange, onLayoutDirtyChange, className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [webGlFailed, setWebGlFailed] = useState(false);

  const reducedRef = useRef(prefersReducedMotion);
  reducedRef.current = prefersReducedMotion;
  const resetSignalRef = useRef(resetSignal);
  resetSignalRef.current = resetSignal;
  const captionCbRef = useRef(onCaptionChange);
  captionCbRef.current = onCaptionChange;
  const dirtyCbRef = useRef(onLayoutDirtyChange);
  dirtyCbRef.current = onLayoutDirtyChange;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { available, isSoftwareGl } = detectSoftwareWebGL();
    if (!available) {
      setWebGlFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebGlFailed(true);
      return;
    }

    const initW = Math.max(280, container.clientWidth || 960);
    const initH = Math.max(96, container.clientHeight || 128);
    let currentHalfW = (VIEW_HEIGHT * (initW / initH)) / 2;
    let usableHalfW = Math.max(0.36, currentHalfW - 0.14);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.07;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.48;
    pmremGenerator.dispose();

    // Distortion-free 2.5D OrthographicCamera across ultra-wide banners
    const camera = new THREE.OrthographicCamera(
      -currentHalfW,
      currentHalfW,
      CAM_TOP,
      CAM_BOTTOM,
      0.1,
      14
    );
    camera.position.set(0, CAM_BASE_Y, CAM_BASE_Z);
    camera.lookAt(0, CAM_LOOK_Y, 0);

    // 3-Point Warm/Cool Pixar Studio Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b2f2f, 0.86);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
    keyLight.position.set(1.2, 2.3, 1.7);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 512);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 9;
    keyLight.shadow.camera.left = -3.0;
    keyLight.shadow.camera.right = 3.0;
    keyLight.shadow.camera.top = 0.9;
    keyLight.shadow.camera.bottom = -0.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.68);
    rimLight.position.set(-1.5, 1.0, -1.1);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const pal = createPixarChristmasPalette(track);

    // 2.5D Layered Pine Forest, Rolling Snow Hills & Cozy Background Cottages
    const backdrop = buildLayeredSnowHillsAndForest(track, pal);
    scene.add(backdrop.group);

    // Transparent shadow-receiving foreground ground plane
    const shadowFloorGeo = track(new THREE.PlaneGeometry(8.5, 1.0));
    shadowFloorGeo.rotateX(-Math.PI / 2);
    const shadowFloorMat = track(
      new THREE.ShadowMaterial({ opacity: 0.14, transparent: true })
    );
    const shadowFloor = new THREE.Mesh(shadowFloorGeo, shadowFloorMat);
    shadowFloor.position.y = 0;
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);

    // Soft snowdrift strip anchoring foreground feet
    const edgeSnowGeo = track(new THREE.BoxGeometry(8.5, 0.014, 0.42));
    const edgeSnowMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        transparent: true,
        opacity: 0.56,
      })
    );
    const edgeSnow = new THREE.Mesh(edgeSnowGeo, edgeSnowMat);
    edgeSnow.position.set(0, -0.008, 0.08);
    edgeSnow.receiveShadow = true;
    scene.add(edgeSnow);

    const dropPuffs = createDropSnowPuffPool(track, pal);
    scene.add(dropPuffs.group);

    const snowballArc = createDynamicSnowballArc(track, pal);
    scene.add(snowballArc.mesh);

    // Build all 8 independently draggable 2.5D Pixar actors
    const savedLayout: SavedBannerActorLayout = loadSavedBannerActorLayout();
    const actors = createBannerDraggableActors(
      track,
      pal,
      savedLayout,
      usableHalfW,
      snowballArc.state
    );
    const hitProxies: THREE.Mesh[] = [];
    const actorById = new Map<ChristmasActorId, BannerDraggableActor>();
    const trickTimers = new Map<ChristmasActorId, number>();

    actors.forEach((a, idx) => {
      scene.add(a.root);
      hitProxies.push(a.hitProxy);
      actorById.set(a.id, a);
      trickTimers.set(a.id, 3.0 + idx * 1.35);
    });

    const kidBlue = actorById.get('kid_blue')!;
    const kidGreen = actorById.get('kid_green')!;

    // Full-depth 3D drifting snowflakes across far forest to foreground
    const snow = buildSnowParticlePoints(track, {
      count: 84,
      minX: -2.6,
      maxX: 2.6,
      minY: -0.02,
      maxY: 0.4,
      minZ: -0.65,
      maxZ: 0.25,
      size: 0.018,
      fallSpeed: 0.095,
      opacity: 0.85,
    });
    scene.add(snow.points);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 2.5D Pointer Parallax + Drag & Drop State
    let parallaxTargetX = 0;
    let parallaxTargetY = 0;
    let grabbedActor: BannerDraggableActor | null = null;
    let activePointerId: number | null = null;
    let grabOffsetX = 0;
    let grabOffsetY = 0;
    let lastDragWorldX = 0;
    let pointerDownScreen = { x: 0, y: 0 };
    let hasDragged = false;
    let lastHoverRaycastMs = 0;
    let lastSeenReset = resetSignalRef.current;

    const persistAllPositions = () => {
      const next: SavedBannerActorLayout = {};
      for (const a of actors) {
        next[a.id] = Number(
          THREE.MathUtils.clamp(a.x / Math.max(0.2, usableHalfW), -0.95, 0.95).toFixed(3)
        );
      }
      saveBannerActorLayout(next);
      dirtyCbRef.current(true);
    };

    const getPointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const ndcX = ((clientX - rect.left) / w) * 2 - 1;
      const ndcY = -((clientY - rect.top) / h) * 2 + 1;
      return { ndcX, ndcY };
    };

    const intersectActorPlane = (
      ndcX: number,
      ndcY: number,
      laneZ: number
    ): THREE.Vector3 | null => {
      _pointer.set(ndcX, ndcY);
      _raycaster.setFromCamera(_pointer, camera);
      _dragPlane.constant = -laneZ;
      return _raycaster.ray.intersectPlane(_dragPlane, _dragHit);
    };

    const pickActorAt = (ndcX: number, ndcY: number): BannerDraggableActor | null => {
      _pointer.set(ndcX, ndcY);
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(hitProxies, false);
      if (hits.length === 0) return null;
      const id = hits[0].object.userData.actorId as ChristmasActorId | undefined;
      return id ? actorById.get(id) ?? null : null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const { ndcX, ndcY } = getPointerNdc(e.clientX, e.clientY);
      const picked = pickActorAt(ndcX, ndcY);
      if (!picked) return;

      const hitPt = intersectActorPlane(ndcX, ndcY, picked.laneZ);
      const worldX = hitPt ? hitPt.x : ndcX * currentHalfW;
      const worldY = hitPt ? hitPt.y : picked.baseY;

      grabbedActor = picked;
      activePointerId = e.pointerId;
      picked.isGrabbed = true;
      picked.targetResetX = null;
      picked.pauseSec = 0;
      grabOffsetX = picked.x - worldX;
      grabOffsetY = picked.baseY + picked.yOffset - worldY;
      lastDragWorldX = worldX;
      pointerDownScreen = { x: e.clientX, y: e.clientY };
      hasDragged = false;

      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
      renderer.domElement.style.cursor = 'grabbing';
      const meta = CHRISTMAS_ACTOR_METADATA[picked.id];
      captionCbRef.current(`กำลังหยิบ${meta.label} — ลากไปวางตรงไหนก็ได้บนแบนเนอร์`);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const { ndcX, ndcY } = getPointerNdc(e.clientX, e.clientY);
      parallaxTargetX = THREE.MathUtils.clamp(ndcX, -1, 1);
      parallaxTargetY = THREE.MathUtils.clamp(ndcY, -1, 1);

      if (grabbedActor && activePointerId === e.pointerId) {
        const moveDist = Math.hypot(
          e.clientX - pointerDownScreen.x,
          e.clientY - pointerDownScreen.y
        );
        if (moveDist > 4) {
          hasDragged = true;
        }
        const hitPt = intersectActorPlane(ndcX, ndcY, grabbedActor.laneZ);
        const worldX = hitPt ? hitPt.x : ndcX * currentHalfW;
        const deltaWorldX = worldX - lastDragWorldX;
        lastDragWorldX = worldX;

        grabbedActor.x = THREE.MathUtils.clamp(
          worldX + grabOffsetX,
          -usableHalfW,
          usableHalfW
        );
        if (grabbedActor.isFlying && hitPt) {
          grabbedActor.yOffset = THREE.MathUtils.clamp(
            hitPt.y + grabOffsetY - grabbedActor.baseY,
            -0.065,
            0.055
          );
        }
        grabbedActor.dragTiltZ = THREE.MathUtils.clamp(
          grabbedActor.dragTiltZ - deltaWorldX * 3.6,
          -0.34,
          0.34
        );
        if (Math.abs(deltaWorldX) > 0.002) {
          grabbedActor.dir = deltaWorldX > 0 ? 1 : -1;
        }
        if (reducedRef.current) {
          grabbedActor.root.position.set(
            grabbedActor.x,
            grabbedActor.baseY + grabbedActor.yOffset,
            grabbedActor.laneZ
          );
          renderer.render(scene, camera);
        }
        return;
      }

      const now = performance.now();
      if (now - lastHoverRaycastMs < 55) return;
      lastHoverRaycastMs = now;
      const hovered = pickActorAt(ndcX, ndcY);
      renderer.domElement.style.cursor = hovered ? 'grab' : 'default';
    };

    const handlePointerLeave = () => {
      parallaxTargetX = 0;
      parallaxTargetY = 0;
    };

    const finishDrag = (e: PointerEvent) => {
      if (!grabbedActor || activePointerId !== e.pointerId) return;
      const released = grabbedActor;
      grabbedActor = null;
      activePointerId = null;

      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore capture release errors
      }

      released.isGrabbed = false;
      released.hopEnergy = hasDragged ? 0.65 : 1.0;
      if (released.roams && !released.isFlying) {
        released.pauseDuration = 0.9;
        released.pauseSec = 0.9;
      }
      dropPuffs.trigger(
        released.x,
        released.baseY + released.yOffset + 0.015,
        released.laneZ
      );

      const meta = CHRISTMAS_ACTOR_METADATA[released.id];
      if (hasDragged) {
        persistAllPositions();
        captionCbRef.current(
          released.isFlying
            ? `ปล่อย${meta.label}ขึ้นฟ้าเรียบร้อย · กำลังเหาะโปรยดาวต่อ!`
            : released.roams
            ? `วาง${meta.label}เรียบร้อย · กำลังออกวิ่งเล่นต่อจากจุดใหม่`
            : `ย้าย${meta.label}เรียบร้อย · บันทึกไว้เฉพาะเครื่องนี้แล้ว`
        );
      } else {
        captionCbRef.current(meta.tapCaption);
      }

      renderer.domElement.style.cursor = 'grab';
      if (reducedRef.current) {
        released.root.position.set(released.x, released.baseY, released.laneZ);
        released.visual.rotation.z = 0;
        renderer.render(scene, camera);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', finishDrag);
    renderer.domElement.addEventListener('pointercancel', finishDrag);

    const handleResize = () => {
      const nextW = container.clientWidth;
      const nextH = container.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;

      const prevUsable = usableHalfW;
      currentHalfW = (VIEW_HEIGHT * (nextW / nextH)) / 2;
      usableHalfW = Math.max(0.36, currentHalfW - 0.14);

      camera.left = -currentHalfW;
      camera.right = currentHalfW;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);

      for (const a of actors) {
        const norm = prevUsable > 0 ? a.x / prevUsable : a.defaultNormX;
        a.x = THREE.MathUtils.clamp(norm * usableHalfW, -usableHalfW, usableHalfW);
        a.root.position.x = a.x;
      }

      if (reducedRef.current) {
        renderer.render(scene, camera);
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebGlFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    let isDisposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync
          ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
          : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    };

    const tick = () => {
      if (isDisposed) return;

      if (document.hidden) {
        lastTimeMs = performance.now();
        frameId = window.setTimeout(tick, 220);
        return;
      }

      const nowMs = performance.now();
      const delta = Math.min(0.08, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      if (resetSignalRef.current !== lastSeenReset) {
        lastSeenReset = resetSignalRef.current;
        clearSavedBannerActorLayout();
        for (const a of actors) {
          a.targetResetX = a.defaultNormX * usableHalfW;
          a.yOffset = 0;
          a.hopEnergy = 0.55;
        }
        captionCbRef.current(DEFAULT_BANNER_CAPTION);
        dirtyCbRef.current(false);
      }

      if (!reducedRef.current) {
        elapsedSec += delta;

        // Subtle 2.5D diorama parallax shifting foreground vs midground vs far pine forest
        const targetCamX = parallaxTargetX * 0.085;
        const targetCamY = CAM_BASE_Y + parallaxTargetY * 0.018;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, delta);
        camera.lookAt(camera.position.x * 0.32, CAM_LOOK_Y, 0);

        backdrop.update(elapsedSec);

        for (let i = 0; i < actors.length; i++) {
          const a = actors[i];
          let isWalking = false;

          if (a.isGrabbed) {
            a.liftY = THREE.MathUtils.damp(a.liftY, a.isFlying ? 0.018 : 0.048, 14, delta);
            a.dragTiltZ = THREE.MathUtils.damp(a.dragTiltZ, 0, 7, delta);
          } else {
            a.liftY = THREE.MathUtils.damp(a.liftY, 0, 12, delta);
            a.dragTiltZ = THREE.MathUtils.damp(a.dragTiltZ, 0, 10, delta);
            if (a.isFlying && Math.abs(a.yOffset) > 0.001) {
              a.yOffset = THREE.MathUtils.damp(a.yOffset, 0, 2.2, delta);
            }

            if (a.targetResetX !== null) {
              a.x = THREE.MathUtils.damp(a.x, a.targetResetX, 7.5, delta);
              if (Math.abs(a.x - a.targetResetX) < 0.008) {
                a.x = a.targetResetX;
                a.targetResetX = null;
              }
            } else if (a.roams) {
              if (a.pauseSec > 0) {
                a.pauseSec = Math.max(0, a.pauseSec - delta);
              } else {
                isWalking = true;
                const boostMult = a.isFlying ? 1 + a.hopEnergy * 0.85 : 1;
                a.x += a.dir * a.speed * boostMult * delta;

                const bound = a.isFlying ? usableHalfW + 0.14 : usableHalfW;
                if (a.x >= bound) {
                  a.x = bound;
                  a.dir = -1;
                  if (!a.isFlying) {
                    a.pauseDuration = 0.95 + (i % 3) * 0.25;
                    a.pauseSec = a.pauseDuration;
                  }
                } else if (a.x <= -bound) {
                  a.x = -bound;
                  a.dir = 1;
                  if (!a.isFlying) {
                    a.pauseDuration = 0.95 + (i % 3) * 0.25;
                    a.pauseSec = a.pauseDuration;
                  }
                } else if (!a.isFlying && (a.id === 'elf' || a.id === 'reindeer')) {
                  // Periodic playful mid-stage trick pause (Elf 360 twirl / Reindeer snow-sniff!)
                  const nextT = (trickTimers.get(a.id) ?? 5) - delta;
                  if (nextT <= 0) {
                    a.pauseDuration = 1.15;
                    a.pauseSec = 1.15;
                    trickTimers.set(a.id, 5.2 + (i % 3) * 1.9);
                  } else {
                    trickTimers.set(a.id, nextT);
                  }
                }
              }
            }
          }

          if (a.hopEnergy > 0.002) {
            a.hopEnergy = THREE.MathUtils.damp(a.hopEnergy, 0, 5.2, delta);
          } else {
            a.hopEnergy = 0;
          }

          const hopArc =
            Math.abs(Math.sin(a.hopEnergy * Math.PI * 1.5)) *
            (a.isFlying ? 0.025 : 0.042) *
            a.hopEnergy;
          const flightWave =
            a.isFlying && !a.isGrabbed ? Math.sin(elapsedSec * 1.35) * 0.018 : 0;

          a.root.position.set(a.x, a.baseY + a.yOffset + flightWave, a.laneZ);
          a.visual.position.y = a.liftY + hopArc;
          a.visual.rotation.z = a.dragTiltZ;

          // Directional facing
          if (a.isFlying) {
            const targetYaw = a.dir > 0 ? 0.12 : Math.PI - 0.12;
            a.visual.rotation.y = THREE.MathUtils.damp(
              a.visual.rotation.y,
              targetYaw,
              6.5,
              delta
            );
          } else if (a.roams) {
            const targetYaw = a.isGrabbed
              ? 0.08
              : isWalking
              ? a.dir > 0
                ? Math.PI * 0.38
                : -Math.PI * 0.38
              : a.dir > 0
              ? 0.2
              : -0.2;
            a.visual.rotation.y = THREE.MathUtils.damp(
              a.visual.rotation.y,
              targetYaw,
              8.5,
              delta
            );
          }

          // Contact shadow response
          if (!a.isFlying) {
            const airScale = Math.max(0.58, 1 - (a.liftY + hopArc) * 4.5);
            a.shadowMesh.scale.set(
              a.shadowW * airScale,
              1,
              a.shadowW * 0.55 * airScale
            );
          } else {
            a.shadowMesh.position.y = -(a.baseY + a.yOffset + flightWave) + 0.004;
          }

          const isPaused = a.pauseSec > 0 && !a.isGrabbed;
          const pausePhase = isPaused
            ? 1 - a.pauseSec / Math.max(0.1, a.pauseDuration)
            : 0;

          a.updateVisual({
            elapsedSec,
            isWalking,
            isPaused,
            isGrabbed: a.isGrabbed,
            hopEnergy: a.hopEnergy,
            pausePhase,
          });
        }

        dropPuffs.update(delta);
        snowballArc.update(elapsedSec, kidBlue, kidGreen, (ix, iy, iz) => {
          dropPuffs.trigger(ix, iy, iz);
        });
        snow.animate(elapsedSec);
      }

      renderer.render(scene, camera);

      if (reducedRef.current) {
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', finishDrag);
      renderer.domElement.removeEventListener('pointercancel', finishDrag);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [prefersReducedMotion]);

  if (webGlFailed) {
    return null;
  }

  return (
    <div
      ref={mountRef}
      aria-label="เวทีหมู่บ้านคริสต์มาส 2.5 มิติ จับลากวางตำแหน่งได้"
      className={`w-full h-full select-none ${className}`}
    />
  );
};
