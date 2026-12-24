import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildNewYearFireworkPoints,
  buildPixarChampagnePopBottle,
  buildPixarGoldYearSign,
  buildPixarNewYearGiftBox,
  buildPixarPartyMascot,
  createNewYearPixarPalette,
} from './newYearPixarModels';

export type NewYearMiniSceneVariant = 'sidebar-mascot' | 'dashboard-diorama';

interface NewYearMini3DCanvasProps {
  sceneVariant: NewYearMiniSceneVariant;
  className?: string;
  onFallback?: () => void;
}

function detectSoftwareWebGL(): { available: boolean; isSoftwareGl: boolean } {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { available: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      gpu
    );
    return { available: true, isSoftwareGl };
  } catch {
    return { available: false, isSoftwareGl: true };
  }
}

export const NewYearMini3DCanvas: React.FC<NewYearMini3DCanvasProps> = ({
  sceneVariant,
  className = '',
  onFallback,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const hopTriggerRef = useRef(0);
  const [webGlFailed, setWebGlFailed] = useState(false);

  const reducedRef = useRef(prefersReducedMotion);
  reducedRef.current = prefersReducedMotion;
  const fallbackRef = useRef(onFallback);
  fallbackRef.current = onFallback;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { available, isSoftwareGl } = detectSoftwareWebGL();
    if (!available) {
      setWebGlFailed(true);
      fallbackRef.current?.();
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
      fallbackRef.current?.();
      return;
    }

    const width = Math.max(
      80,
      container.clientWidth || (sceneVariant === 'sidebar-mascot' ? 196 : 224)
    );
    const height = Math.max(
      56,
      container.clientHeight || (sceneVariant === 'sidebar-mascot' ? 88 : 68)
    );

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.56;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      sceneVariant === 'sidebar-mascot' ? 32 : 28,
      width / Math.max(1, height),
      0.1,
      20
    );

    if (sceneVariant === 'sidebar-mascot') {
      camera.position.set(0.02, 0.24, 0.72);
      camera.lookAt(0, 0.13, 0);
    } else {
      camera.position.set(0, 0.24, 0.99);
      camera.lookAt(0, 0.11, 0);
    }

    // Warm Champagne & Cool Midnight 3-Point Lighting Rig
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0x1e293b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.5);
    keyLight.position.set(0.85, 1.45, 1.15);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 5;
    keyLight.shadow.camera.left = -0.7;
    keyLight.shadow.camera.right = 0.7;
    keyLight.shadow.camera.top = 0.6;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfbbf24, 0.75);
    rimLight.position.set(-0.9, 0.85, -0.8);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const pal = createNewYearPixarPalette(track);
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Midnight Navy & Gold Beveled Display Plinth (grounded contact base)
    const groundRadiusX = sceneVariant === 'sidebar-mascot' ? 0.21 : 0.44;
    const groundRadiusZ = sceneVariant === 'sidebar-mascot' ? 0.16 : 0.17;
    const plinthGeo = track(new THREE.CylinderGeometry(1, 1.04, 0.022, 28));
    const plinth = new THREE.Mesh(plinthGeo, pal.midnightNavyMat);
    plinth.scale.set(groundRadiusX, 1, groundRadiusZ);
    plinth.position.y = -0.005;
    plinth.receiveShadow = true;
    stageGroup.add(plinth);

    const rimGeo = track(new THREE.CylinderGeometry(1.015, 1.015, 0.006, 28));
    const plinthRim = new THREE.Mesh(rimGeo, pal.goldMat);
    plinthRim.scale.set(groundRadiusX, 1, groundRadiusZ);
    plinthRim.position.y = 0.004;
    stageGroup.add(plinthRim);

    const animators: Array<(sec: number, hop: number) => void> = [];

    if (sceneVariant === 'sidebar-mascot') {
      const mascot = buildPixarPartyMascot(track, pal);
      mascot.group.position.set(-0.028, 0.007, 0.01);
      mascot.group.rotation.y = 0.2;
      mascot.group.scale.setScalar(0.96);
      stageGroup.add(mascot.group);
      animators.push((sec, hop) => {
        mascot.animate(sec, 0.007 + hop);
      });

      const gift = buildPixarNewYearGiftBox(track, pal, 0xf59e0b, pal.midnightNavyMat);
      gift.position.set(0.112, 0.007, 0.032);
      gift.rotation.y = -0.38;
      gift.scale.setScalar(0.72);
      stageGroup.add(gift);
    } else {
      // Dashboard Wide Diorama: Champagne Bottle + Party Mascot + 3D Gold Year Sign + Gift Box
      const bottle = buildPixarChampagnePopBottle(track, pal);
      bottle.group.position.set(-0.285, 0.007, 0.01);
      bottle.group.rotation.y = 0.25;
      bottle.group.scale.setScalar(0.94);
      stageGroup.add(bottle.group);
      animators.push((sec, hop) => {
        bottle.animate(sec, 0.007 + hop * 0.75);
      });

      const mascot = buildPixarPartyMascot(track, pal);
      mascot.group.position.set(-0.125, 0.007, 0.028);
      mascot.group.rotation.y = 0.16;
      mascot.group.scale.setScalar(0.92);
      stageGroup.add(mascot.group);
      animators.push((sec, hop) => {
        mascot.animate(sec, 0.007 + hop);
      });

      const yearSign = buildPixarGoldYearSign(track, pal);
      yearSign.group.position.set(0.1, 0.007, -0.005);
      yearSign.group.rotation.y = -0.14;
      yearSign.group.scale.setScalar(0.96);
      stageGroup.add(yearSign.group);
      animators.push((sec, hop) => {
        yearSign.animate(sec, 0.007 + hop * 0.5);
      });

      const gift = buildPixarNewYearGiftBox(track, pal, 0xe11d48, pal.goldMat);
      gift.position.set(0.285, 0.007, 0.025);
      gift.rotation.y = -0.35;
      gift.scale.setScalar(0.78);
      stageGroup.add(gift);
    }

    const fireworks = buildNewYearFireworkPoints(track, {
      count: sceneVariant === 'sidebar-mascot' ? 28 : 44,
      minX: sceneVariant === 'sidebar-mascot' ? -0.25 : -0.45,
      maxX: sceneVariant === 'sidebar-mascot' ? 0.25 : 0.45,
      minY: 0.01,
      maxY: 0.42,
      minZ: -0.18,
      maxZ: 0.18,
      size: 0.024,
      riseSpeed: 0.14,
      opacity: 0.92,
    });
    scene.add(fireworks.points);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let isDisposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let elapsedSec = 0;
    let hopEnergy = 0;

    const handleResize = () => {
      const nextW = container.clientWidth;
      const nextH = container.clientHeight;
      if (nextW <= 0 || nextH <= 0) return;
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebGlFailed(true);
      fallbackRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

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

    let lastSeenHopTrigger = hopTriggerRef.current;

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

      if (hopTriggerRef.current !== lastSeenHopTrigger) {
        lastSeenHopTrigger = hopTriggerRef.current;
        hopEnergy = 1.0;
      }

      if (!reducedRef.current) {
        elapsedSec += delta;
        if (hopEnergy > 0.001) {
          hopEnergy = THREE.MathUtils.damp(hopEnergy, 0, 5.5, delta);
        } else {
          hopEnergy = 0;
        }

        const hopOffset =
          Math.abs(Math.sin(hopEnergy * Math.PI * 1.5)) * 0.036 * hopEnergy;
        for (let i = 0; i < animators.length; i++) {
          animators[i](elapsedSec, hopOffset);
        }
        stageGroup.rotation.y =
          Math.sin(elapsedSec * 0.55) * 0.08 + hopEnergy * Math.PI * 0.35;
        fireworks.animate(elapsedSec);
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
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [sceneVariant, prefersReducedMotion]);

  if (webGlFailed) {
    return null;
  }

  const label =
    sceneVariant === 'sidebar-mascot'
      ? 'คลิกทักทายมาสคอตปีใหม่ 3 มิติ'
      : 'คลิกฉลองปีใหม่กับโมเดล 3 มิติ';

  return (
    <button
      type="button"
      onClick={() => {
        hopTriggerRef.current += 1;
      }}
      aria-label={label}
      title={label}
      className={`relative block overflow-hidden cursor-pointer focus:outline-none ${className}`}
    >
      <div ref={mountRef} className="w-full h-full pointer-events-none" />
    </button>
  );
};
