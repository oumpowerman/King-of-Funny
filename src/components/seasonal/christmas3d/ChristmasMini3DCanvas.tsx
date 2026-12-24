import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildPixarGiftBox,
  buildPixarMiniChristmasTree,
  buildPixarSanta,
  buildPixarSnowman,
  buildSnowParticlePoints,
  createPixarChristmasPalette,
} from './christmasPixarModels';
import {
  buildPixarSnowCottage,
  buildSnowballFightVignette,
  buildSnowmanBuildingVignette,
} from './christmasVillageModels';

export type ChristmasMiniSceneVariant = 'sidebar-snowman' | 'dashboard-diorama';

interface ChristmasMini3DCanvasProps {
  sceneVariant: ChristmasMiniSceneVariant;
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

export const ChristmasMini3DCanvas: React.FC<ChristmasMini3DCanvasProps> = ({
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

    const width = Math.max(80, container.clientWidth || (sceneVariant === 'sidebar-snowman' ? 196 : 230));
    const height = Math.max(56, container.clientHeight || (sceneVariant === 'sidebar-snowman' ? 92 : 76));

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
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
    scene.environmentIntensity = 0.45;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      sceneVariant === 'sidebar-snowman' ? 32 : 25,
      width / Math.max(1, height),
      0.1,
      20
    );

    if (sceneVariant === 'sidebar-snowman') {
      camera.position.set(0.02, 0.24, 0.72);
      camera.lookAt(0, 0.13, 0);
    } else {
      camera.position.set(0, 0.26, 1.46);
      camera.lookAt(0, 0.115, 0);
    }

    // 3-Point Warm/Cool Pixar Lighting Rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x3b2f2f, 0.76);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.48);
    keyLight.position.set(0.95, 1.55, 1.25);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.2;
    keyLight.shadow.camera.far = 5;
    keyLight.shadow.camera.left = -1.05;
    keyLight.shadow.camera.right = 1.05;
    keyLight.shadow.camera.top = 0.65;
    keyLight.shadow.camera.bottom = -0.4;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.62);
    rimLight.position.set(-0.9, 0.85, -0.8);
    scene.add(rimLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    const pal = createPixarChristmasPalette(track);
    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // Soft Snowy Ground Mound (Grounded base so actors never float)
    const groundRadiusX = sceneVariant === 'sidebar-snowman' ? 0.22 : 0.72;
    const groundRadiusZ = sceneVariant === 'sidebar-snowman' ? 0.16 : 0.22;
    const moundGeo = track(new THREE.SphereGeometry(1, 32, 16));
    const snowGround = new THREE.Mesh(moundGeo, pal.snowMat);
    snowGround.scale.set(groundRadiusX, 0.024, groundRadiusZ);
    snowGround.position.y = -0.011;
    snowGround.receiveShadow = true;
    stageGroup.add(snowGround);

    const animators: Array<(sec: number, hop: number) => void> = [];

    if (sceneVariant === 'sidebar-snowman') {
      const snowman = buildPixarSnowman(track, pal);
      snowman.group.position.set(-0.025, 0.008, 0.01);
      snowman.group.rotation.y = 0.22;
      snowman.group.scale.setScalar(0.98);
      stageGroup.add(snowman.group);
      animators.push((sec, hop) => {
        snowman.animate(sec, 0.008 + hop);
      });

      const gift = buildPixarGiftBox(track, pal, 0xc81e3a, pal.goldMat);
      gift.position.set(0.115, 0.006, 0.035);
      gift.rotation.y = -0.4;
      gift.scale.setScalar(0.75);
      stageGroup.add(gift);
    } else {
      // Wide Borderless Christmas Village Diorama:
      // 1. Snowball Fight Vignette (Left)
      const snowballFight = buildSnowballFightVignette(track, pal);
      snowballFight.group.position.set(-0.42, 0.006, 0.02);
      snowballFight.group.scale.setScalar(0.96);
      stageGroup.add(snowballFight.group);
      animators.push((sec, hop) => {
        snowballFight.animate(sec, 0.006 + hop * 0.75);
      });

      // 2. Mini Pine Tree + Wrapped Gift (Center-Left)
      const tree = buildPixarMiniChristmasTree(track, pal);
      tree.position.set(-0.185, 0.006, -0.035);
      tree.scale.setScalar(0.84);
      stageGroup.add(tree);

      const gift = buildPixarGiftBox(track, pal, 0xc81e3a, pal.goldMat);
      gift.position.set(-0.145, 0.006, 0.055);
      gift.rotation.y = 0.35;
      gift.scale.setScalar(0.56);
      stageGroup.add(gift);

      // 3. Cozy Snow Cottage with Chimney & Rising Smoke (Center)
      const cottage = buildPixarSnowCottage(track, pal);
      cottage.group.position.set(-0.015, 0.006, -0.045);
      cottage.group.rotation.y = 0.14;
      cottage.group.scale.setScalar(1.02);
      stageGroup.add(cottage.group);
      animators.push((sec, hop) => {
        cottage.animate(sec, 0.006 + hop * 0.25);
      });

      // 4. Cheerful Waving Santa beside the cottage doorway
      const santa = buildPixarSanta(track, pal);
      santa.group.position.set(0.115, 0.006, 0.048);
      santa.group.rotation.y = -0.18;
      santa.group.scale.setScalar(0.82);
      stageGroup.add(santa.group);
      animators.push((sec, hop) => {
        santa.animate(sec, 0.006 + hop);
      });

      // 5. Winter Kids Building Snowman (Right)
      const snowmanScene = buildSnowmanBuildingVignette(track, pal);
      snowmanScene.group.position.set(0.39, 0.006, 0.015);
      snowmanScene.group.scale.setScalar(0.98);
      stageGroup.add(snowmanScene.group);
      animators.push((sec, hop) => {
        snowmanScene.animate(sec, 0.006 + hop * 0.85);
      });
    }

    const snow = buildSnowParticlePoints(track, {
      count: sceneVariant === 'sidebar-snowman' ? 28 : 56,
      minX: sceneVariant === 'sidebar-snowman' ? -0.26 : -0.72,
      maxX: sceneVariant === 'sidebar-snowman' ? 0.26 : 0.72,
      minY: 0.0,
      maxY: 0.44,
      minZ: -0.22,
      maxZ: 0.2,
      size: 0.022,
      fallSpeed: 0.13,
      opacity: 0.88,
    });
    scene.add(snow.points);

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

        const hopOffset = Math.abs(Math.sin(hopEnergy * Math.PI * 1.5)) * 0.035 * hopEnergy;
        for (let i = 0; i < animators.length; i++) {
          animators[i](elapsedSec, hopOffset);
        }
        stageGroup.rotation.y =
          sceneVariant === 'sidebar-snowman'
            ? Math.sin(elapsedSec * 0.55) * 0.08 + hopEnergy * Math.PI * 0.35
            : Math.sin(elapsedSec * 0.45) * 0.025;
        snow.animate(elapsedSec);
      }

      renderer.render(scene, camera);

      if (reducedRef.current) {
        // Render one static frame when user prefers reduced motion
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
    sceneVariant === 'sidebar-snowman'
      ? 'คลิกทักทายตุ๊กตาหิมะ 3 มิติ'
      : 'คลิกเล่นกับหมู่บ้านหิมะคริสต์มาส 3 มิติ';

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
