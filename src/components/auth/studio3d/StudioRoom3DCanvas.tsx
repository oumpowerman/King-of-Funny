import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildStudioRoomArchitecture } from './studioRoomArchitecture';
import { buildStudioRoomProps, StudioPropsHandle } from './studioRoomProps';
import { buildStudioFigurines } from './studioRoomFigurines';
import {
  buildChristmasStudioOverlay,
  ChristmasStudioOverlayHandle,
} from './christmasRoomOverlay';
import {
  buildNewYearStudioOverlay,
  NewYearStudioOverlayHandle,
} from './newYearRoomOverlay';

export type StudioCameraViewMode = 'ROOM' | 'MONITOR' | 'ENTER_STUDIO';
export type StudioHoverTarget = 'MONITOR' | 'LAMP' | null;

interface StudioRoom3DCanvasProps {
  viewMode: StudioCameraViewMode;
  initialViewMode?: StudioCameraViewMode;
  isLampOn: boolean;
  isChristmasMode?: boolean;
  isNewYearMode?: boolean;
  channelName: string;
  channelSubtitle: string;
  logoSrc?: string;
  reducedMotion: boolean;
  onSelectMonitor: () => void;
  onToggleLamp: () => void;
  onHoverChange?: (target: StudioHoverTarget) => void;
  onFirstFrameRendered?: () => void;
  onWebGlFallback: () => void;
}

// Pre-allocated math helpers at module scope (zero per-frame GC)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _currentLook = new THREE.Vector3();
const _pointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _tempColor = new THREE.Color();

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

export const StudioRoom3DCanvas: React.FC<StudioRoom3DCanvasProps> = ({
  viewMode,
  initialViewMode,
  isLampOn,
  isChristmasMode = false,
  isNewYearMode = false,
  channelName,
  channelSubtitle,
  logoSrc,
  reducedMotion,
  onSelectMonitor,
  onToggleLamp,
  onHoverChange,
  onFirstFrameRendered,
  onWebGlFallback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const propsHandleRef = useRef<StudioPropsHandle | null>(null);
  const christmasOverlayRef = useRef<ChristmasStudioOverlayHandle | null>(null);
  const newYearOverlayRef = useRef<NewYearStudioOverlayHandle | null>(null);
  const mountInitialModeRef = useRef<StudioCameraViewMode>(initialViewMode ?? viewMode);
  const initialChristmasRef = useRef<boolean>(isChristmasMode);
  const initialNewYearRef = useRef<boolean>(isNewYearMode);

  const stateRef = useRef({
    viewMode,
    isLampOn,
    isChristmasMode,
    isNewYearMode,
    reducedMotion,
    onSelectMonitor,
    onToggleLamp,
    onHoverChange,
    onFirstFrameRendered,
    onWebGlFallback,
  });

  useEffect(() => {
    stateRef.current = {
      viewMode,
      isLampOn,
      isChristmasMode,
      isNewYearMode,
      reducedMotion,
      onSelectMonitor,
      onToggleLamp,
      onHoverChange,
      onFirstFrameRendered,
      onWebGlFallback,
    };
    christmasOverlayRef.current?.setVisible(isChristmasMode);
    newYearOverlayRef.current?.setVisible(isNewYearMode);
  }, [
    viewMode,
    isLampOn,
    isChristmasMode,
    isNewYearMode,
    reducedMotion,
    onSelectMonitor,
    onToggleLamp,
    onHoverChange,
    onFirstFrameRendered,
    onWebGlFallback,
  ]);

  // Synchronize dynamic channel brand onto the 3D monitor texture without rebuilding WebGL
  useEffect(() => {
    propsHandleRef.current?.monitorScreenHandle.updateBrand(
      channelName,
      channelSubtitle,
      logoSrc
    );
  }, [channelName, channelSubtitle, logoSrc]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const { available, isSoftwareGl } = detectSoftwareWebGL();
    if (!available) {
      stateRef.current.onWebGlFallback();
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      stateRef.current.onWebGlFallback();
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    const isNarrow = () => (container.clientWidth || window.innerWidth) < 768;
    const isPortrait = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      return w / Math.max(1, h) < 0.85;
    };
    const getTargetDpr = () =>
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isNarrow() ? 1.75 : 2);
    const getTargetFov = (nextAspect: number) => {
      if (nextAspect < 0.72) return 60;
      if (nextAspect < 1) return 54;
      return 42;
    };

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(getTargetDpr());
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1020);
    scene.fog = new THREE.FogExp2(0x0b1020, 0.008);

    // Procedural Studio Environment Map (RoomEnvironment + PMREM) kept subtle for deep Pixar shadows
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.22;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(getTargetFov(aspect), aspect, 0.1, 35);

    // Build Modular High-Detail 3D Studio Scene
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const architecture = buildStudioRoomArchitecture(maxAnisotropy);
    scene.add(architecture.group);

    const props = buildStudioRoomProps({
      channelName,
      channelSubtitle,
      logoSrc,
      maxAnisotropy,
      initialVideoPlay: true,
    });
    propsHandleRef.current = props;
    scene.add(props.group);

    const figurines = buildStudioFigurines();
    scene.add(figurines.group);

    const christmasOverlay = buildChristmasStudioOverlay(initialChristmasRef.current);
    christmasOverlayRef.current = christmasOverlay;
    scene.add(christmasOverlay.group);

    const newYearOverlay = buildNewYearStudioOverlay(initialNewYearRef.current);
    newYearOverlayRef.current = newYearOverlay;
    scene.add(newYearOverlay.group);

    // =======================================================================
    // Pixar High-Contrast Warm/Cool Lighting Rig (<= 2 Shadow Casters)
    // =======================================================================
    const hemiLight = new THREE.HemisphereLight(0x5a76bd, 0x241610, 0.28);
    scene.add(hemiLight);

    // Soft warm-tinted key directional light
    const keyDirLight = new THREE.DirectionalLight(0xffddb3, 0.45);
    keyDirLight.position.set(1.8, 3.6, 2.2);
    keyDirLight.castShadow = !isSoftwareGl;
    keyDirLight.shadow.mapSize.set(1024, 1024);
    keyDirLight.shadow.camera.near = 0.5;
    keyDirLight.shadow.camera.far = 12;
    keyDirLight.shadow.camera.left = -3.4;
    keyDirLight.shadow.camera.right = 3.4;
    keyDirLight.shadow.camera.top = 3.2;
    keyDirLight.shadow.camera.bottom = -2.2;
    keyDirLight.shadow.bias = -0.0005;
    keyDirLight.shadow.normalBias = 0.02;
    scene.add(keyDirLight);

    // Warm Golden Desk Lamp SpotLight (toggled smoothly with delicate volumetric cone)
    const lampSpot = new THREE.SpotLight(0xffa43c, 4.0, 5.2, Math.PI / 3.2, 0.65, 1.5);
    lampSpot.position.copy(props.lampSpotOriginWorld);
    lampSpot.target.position.copy(props.lampSpotTargetWorld);
    lampSpot.castShadow = !isSoftwareGl;
    lampSpot.shadow.mapSize.set(1024, 1024);
    lampSpot.shadow.bias = -0.0004;
    lampSpot.shadow.normalBias = 0.018;
    scene.add(lampSpot);
    scene.add(lampSpot.target);

    // Warm Amber Under-Shelf LED Glow (controlled falloff so portraits stay crisp)
    const shelfLight = new THREE.PointLight(0xff9224, 1.35, 3.8, 1.85);
    shelfLight.position.set(1.0, 1.92, -1.85);
    scene.add(shelfLight);

    // Subtle Emerald/Cyan PC Tower RGB Bounce
    const pcRgbLight = new THREE.PointLight(0x10b981, 0.8, 2.2, 1.85);
    pcRgbLight.position.set(0.28, 1.08, -1.48);
    scene.add(pcRgbLight);

    // Subtle Warm Monitor Screen Bounce Light
    const monitorBounceLight = new THREE.PointLight(0xf59e0b, 0.35, 1.8, 1.9);
    monitorBounceLight.position.set(-0.56, 1.24, -1.32);
    scene.add(monitorBounceLight);

    // =======================================================================
    // Tight HDR Selective Bloom Post-Processing (Hardware GPU Only)
    // =======================================================================
    let composer: EffectComposer | null = null;
    let composerTarget: THREE.WebGLRenderTarget | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    if (!isSoftwareGl) {
      const dpr = getTargetDpr();
      composerTarget = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * dpr)),
        Math.max(1, Math.floor(height * dpr)),
        {
          type: THREE.HalfFloatType,
          samples: renderer.capabilities.isWebGL2 ? (isNarrow() ? 2 : 4) : 0,
        }
      );
      composer = new EffectComposer(renderer, composerTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);

      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      // High HDR threshold (1.38) + tight radius (0.26) + delicate strength (0.18)
      // guarantees ONLY emissive bulbs, LED strips, and PC fan rings glow—never portraits, text, or figurines
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        0.18,
        0.26,
        1.38
      );
      composer.addPass(bloomPass);

      const outputPass = new OutputPass();
      composer.addPass(outputPass);

      renderer.compile(scene, camera);
    }

    // Initial Camera Coordinates (wider balanced composition on portrait phones)
    const getRoomBasePos = (out: THREE.Vector3) => {
      if (isPortrait()) {
        out.set(-0.04, 1.56, 1.88);
      } else if (isNarrow()) {
        out.set(0.18, 1.54, 1.38);
      } else {
        out.set(0.32, 1.50, 0.84);
      }
      return out;
    };
    const getRoomBaseLook = (out: THREE.Vector3) => {
      if (isPortrait()) {
        out.set(-0.34, 1.24, -1.72);
      } else if (isNarrow()) {
        out.set(-0.38, 1.24, -1.72);
      } else {
        out.set(-0.24, 1.24, -1.68);
      }
      return out;
    };
    const getMonitorZoomPos = (out: THREE.Vector3) => {
      const dist = isPortrait() ? 1.16 : isNarrow() ? 1.0 : 0.78;
      out
        .copy(props.monitorCenterWorld)
        .addScaledVector(props.monitorForwardNormal, dist);
      return out;
    };
    const getMonitorDivePos = (out: THREE.Vector3) => {
      out
        .copy(props.monitorCenterWorld)
        .addScaledVector(props.monitorForwardNormal, 0.24);
      return out;
    };

    const startMode = mountInitialModeRef.current;
    if (startMode === 'ENTER_STUDIO') {
      getMonitorDivePos(camera.position);
      _currentLook.copy(props.monitorCenterWorld);
    } else if (startMode === 'MONITOR') {
      getMonitorZoomPos(camera.position);
      _currentLook.copy(props.monitorCenterWorld);
    } else {
      getRoomBasePos(camera.position);
      getRoomBaseLook(_currentLook);
    }
    camera.lookAt(_currentLook);

    // Interactive Pointer, Touch-Drag Pan & Throttled Raycast State
    const clickTargets: THREE.Object3D[] = [props.monitorHitProxy, props.lampHitProxy];
    let parallaxNormX = 0;
    let parallaxNormY = 0;
    let touchPanX = 0;
    let touchPanY = 0;
    let activeTouchId: number | null = null;
    let lastTouchPos = { x: 0, y: 0 };
    let hoveredTarget: StudioHoverTarget = null;
    let lastRaycastMs = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const setHoverTarget = (next: StudioHoverTarget) => {
      if (hoveredTarget === next) return;
      hoveredTarget = next;
      renderer.domElement.style.cursor = next ? 'pointer' : 'default';
      props.monitorScreenHandle.setHoverBoost(next === 'MONITOR');
      props.monitorVideoHandle.setHoverBoost(next === 'MONITOR');
      stateRef.current.onHoverChange?.(next);
    };

    const runRaycast = (clientX: number, clientY: number): StudioHoverTarget => {
      if (stateRef.current.viewMode !== 'ROOM') return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(clickTargets, false);
      if (hits.length === 0) return null;
      const tag = hits[0].object.userData.interactiveTarget;
      return tag === 'MONITOR' || tag === 'LAMP' ? tag : null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (e.pointerType === 'touch') {
        if (activeTouchId === e.pointerId && stateRef.current.viewMode === 'ROOM') {
          const dx = e.clientX - lastTouchPos.x;
          const dy = e.clientY - lastTouchPos.y;
          lastTouchPos = { x: e.clientX, y: e.clientY };
          const w = Math.max(1, rect.width);
          const h = Math.max(1, rect.height);
          // Smooth 1-finger drag pans left/right across the studio desk & side shelf
          touchPanX = THREE.MathUtils.clamp(touchPanX - (dx / w) * 2.2, -1, 1);
          touchPanY = THREE.MathUtils.clamp(touchPanY - (dy / h) * 1.4, -0.75, 0.75);
        }
        return;
      }

      if (rect.width > 0 && rect.height > 0) {
        parallaxNormX = THREE.MathUtils.clamp(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -1,
          1
        );
        parallaxNormY = THREE.MathUtils.clamp(
          ((e.clientY - rect.top) / rect.height) * 2 - 1,
          -1,
          1
        );
      }

      if (stateRef.current.viewMode !== 'ROOM') {
        setHoverTarget(null);
        return;
      }

      const now = performance.now();
      if (now - lastRaycastMs < 40) return;
      lastRaycastMs = now;
      setHoverTarget(runRaycast(e.clientX, e.clientY));
    };

    const handlePointerLeave = () => {
      parallaxNormX = 0;
      parallaxNormY = 0;
      activeTouchId = null;
      setHoverTarget(null);
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') {
        activeTouchId = e.pointerId;
        lastTouchPos = { x: e.clientX, y: e.clientY };
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && activeTouchId === e.pointerId) {
        activeTouchId = null;
      }
      if (stateRef.current.viewMode !== 'ROOM') return;
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy > 196) return;

      const hit = runRaycast(e.clientX, e.clientY);
      if (hit === 'MONITOR') {
        setHoverTarget(null);
        stateRef.current.onSelectMonitor();
      } else if (hit === 'LAMP') {
        stateRef.current.onToggleLamp();
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      stateRef.current.onWebGlFallback();
    };

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const nextAspect = w / Math.max(1, h);
      const dpr = getTargetDpr();
      camera.aspect = nextAspect;
      camera.fov = getTargetFov(nextAspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(dpr);
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      }
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    renderer.domElement.addEventListener('pointercancel', handlePointerLeave, { passive: true });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown, { passive: true });
    renderer.domElement.addEventListener('pointerup', handlePointerUp, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    window.addEventListener('resize', handleResize);

    // =======================================================================
    // Animation Loop (Composer on GPU | Direct Render + afterDraw on SW WebGL)
    // =======================================================================
    let isDisposed = false;
    let emittedFirstFrame = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let lastClockSyncMs = lastTimeMs;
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
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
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
      const nowMs = performance.now();
      const delta = Math.min(0.08, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;

      // Sync digital desk clock every 5s (only redraws canvas if minute actually changed)
      if (nowMs - lastClockSyncMs > 5000) {
        lastClockSyncMs = nowMs;
        props.clockHandle.syncTime(new Date());
      }

      const { viewMode: activeMode, isLampOn: lampActive, reducedMotion: reduce } = stateRef.current;
      if (!reduce) {
        elapsedSec += delta;
      }

      // 1. Damped Camera Parallax, Touch-Drag Explore, Monitor Zoom & Seamless Portal Push/Pull
      const camLambda =
        activeMode === 'ENTER_STUDIO' ? 6.2 : activeMode === 'MONITOR' ? 5.6 : 3.8;
      if (activeMode === 'ENTER_STUDIO') {
        getMonitorDivePos(_targetPos);
        _targetLook.copy(props.monitorCenterWorld);
      } else if (activeMode === 'MONITOR') {
        getMonitorZoomPos(_targetPos);
        _targetLook.copy(props.monitorCenterWorld);
      } else {
        getRoomBasePos(_targetPos);
        getRoomBaseLook(_targetLook);
        if (!reduce) {
          const portrait = isPortrait();
          const pxScale = portrait ? 0.68 : isNarrow() ? 0.42 : 0.3;
          const pyScale = portrait ? 0.22 : isNarrow() ? 0.14 : 0.14;
          const normX = THREE.MathUtils.clamp(parallaxNormX + touchPanX, -1, 1);
          const normY = THREE.MathUtils.clamp(parallaxNormY + touchPanY, -0.8, 0.8);
          _targetPos.x += normX * pxScale;
          _targetPos.y += -normY * pyScale;
          _targetLook.x += normX * (portrait ? 0.42 : 0.08);
          _targetLook.y += -normY * (portrait ? 0.1 : 0.04);
        }
      }

      if (reduce) {
        camera.position.copy(_targetPos);
        _currentLook.copy(_targetLook);
      } else {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, camLambda, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, camLambda, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, camLambda, delta);
        _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _targetLook.x, camLambda, delta);
        _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _targetLook.y, camLambda, delta);
        _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _targetLook.z, camLambda, delta);
      }
      camera.lookAt(_currentLook);

      // 2. Smooth Desk Lamp SpotLight + Bulb + Delicate Volumetric Fresnel Beam Cone
      const targetLampIntensity = lampActive ? 4.0 : 0.0;
      const targetBulbEmissive = lampActive ? (hoveredTarget === 'LAMP' ? 3.5 : 2.8) : 0.12;
      const targetBeamOpacity = lampActive ? 0.075 : 0.0;

      lampSpot.intensity = THREE.MathUtils.damp(lampSpot.intensity, targetLampIntensity, 8, delta);
      props.lampBulbMat.emissiveIntensity = THREE.MathUtils.damp(
        props.lampBulbMat.emissiveIntensity,
        targetBulbEmissive,
        8,
        delta
      );
      props.lampBeamMaterial.uniforms.uOpacity.value = THREE.MathUtils.damp(
        props.lampBeamMaterial.uniforms.uOpacity.value as number,
        targetBeamOpacity,
        7,
        delta
      );

      // Monitor hover & dive-in rim glow (subtle baseline so screen text stays razor-sharp)
      const targetRimEmissive =
        activeMode === 'ENTER_STUDIO'
          ? 3.4
          : activeMode === 'ROOM' && hoveredTarget === 'MONITOR'
          ? 1.85
          : 0.16;
      props.monitorHoverRimMat.emissiveIntensity = THREE.MathUtils.damp(
        props.monitorHoverRimMat.emissiveIntensity,
        targetRimEmissive,
        9,
        delta
      );

      // 3. Ambient Pixar Studio Motion (RGB Wave, PC Fans, Coffee Steam, Dust, Figurine Idle)
      if (!reduce) {
        const hueBase = (elapsedSec * 0.12) % 1;
        for (let i = 0; i < props.keyboardKeyCount; i++) {
          const col = i % 13;
          const row = Math.floor(i / 13);
          const h = (hueBase + col * 0.045 + row * 0.025) % 1;
          _tempColor.setHSL(h, 0.85, 0.48);
          props.keyboardKeycaps.setColorAt(i, _tempColor);
        }
        if (props.keyboardKeycaps.instanceColor) {
          props.keyboardKeycaps.instanceColor.needsUpdate = true;
        }

        _tempColor.setHSL(hueBase, 0.9, 0.54);
        props.keyboardUnderglowMat.color.copy(_tempColor);
        props.keyboardUnderglowMat.emissive.copy(_tempColor);

        _tempColor.setHSL((hueBase + 0.48) % 1, 0.85, 0.54);
        architecture.sideShelfRgbMat.color.copy(_tempColor);
        architecture.sideShelfRgbMat.emissive.copy(_tempColor);

        for (let f = 0; f < props.pcFans.length; f++) {
          props.pcFans[f].rotation.z -= delta * (3.8 + f * 0.35);
          _tempColor.setHSL((0.38 + Math.sin(elapsedSec * 0.6 + f * 0.7) * 0.12) % 1, 0.88, 0.5);
          props.pcFanRingMats[f].emissive.copy(_tempColor);
        }
        pcRgbLight.intensity = 0.72 + Math.sin(elapsedSec * 1.4) * 0.12;

        // Rising gentle coffee steam wisps
        for (let s = 0; s < props.steamSprites.length; s++) {
          const sp = props.steamSprites[s];
          const phase = (elapsedSec * 0.32 + s / props.steamSprites.length) % 1;
          sp.position.y = props.steamBaseY + phase * 0.19;
          sp.position.x = 0.08 + Math.sin(elapsedSec * 1.5 + s * 1.3) * 0.014;
          sp.position.z = -1.26 + Math.cos(elapsedSec * 1.2 + s) * 0.01;
          const sc = 0.036 + phase * 0.048;
          sp.scale.set(sc, sc, 1);
          const fadeIn = Math.min(1, phase * 3.5);
          const fadeOut = 1 - phase;
          (sp.material as THREE.SpriteMaterial).opacity = fadeIn * fadeOut * 0.22;
        }

        // Warm dust motes drifting inside desk lamp beam
        const posAttr = architecture.dustPoints.geometry.getAttribute(
          'position'
        ) as THREE.BufferAttribute;
        const base = architecture.dustBasePositions;
        for (let i = 0; i < posAttr.count; i++) {
          const phase = i * 0.77;
          posAttr.setXYZ(
            i,
            base[i * 3] + Math.sin(elapsedSec * 0.45 + phase) * 0.045,
            base[i * 3 + 1] + Math.cos(elapsedSec * 0.35 + phase) * 0.05,
            base[i * 3 + 2] + Math.sin(elapsedSec * 0.3 + phase * 1.3) * 0.035
          );
        }
        posAttr.needsUpdate = true;

        // Playful figurine subtle idle life
        figurines.animate(elapsedSec);
        christmasOverlay.animate(elapsedSec);
        newYearOverlay.animate(elapsedSec);
      }

      const dustMat = architecture.dustPoints.material as THREE.PointsMaterial;
      dustMat.opacity = THREE.MathUtils.damp(dustMat.opacity, lampActive ? 0.24 : 0.07, 5, delta);

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (!emittedFirstFrame) {
        emittedFirstFrame = true;
        window.requestAnimationFrame(() => {
          if (!isDisposed) {
            stateRef.current.onFirstFrameRendered?.();
          }
        });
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
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointercancel', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      window.removeEventListener('resize', handleResize);

      propsHandleRef.current = null;
      christmasOverlayRef.current = null;
      newYearOverlayRef.current = null;
      bloomPass?.dispose();
      composer?.dispose();
      composerTarget?.dispose();
      christmasOverlay.dispose();
      newYearOverlay.dispose();
      figurines.dispose();
      architecture.dispose();
      props.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

    return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full overflow-hidden select-none touch-none"
      aria-hidden="true"
    />
  );
};
