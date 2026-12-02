import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  EXPLODED_LIFT_Y,
  FIRST_FLOOR_Y,
  GROUND_FLOOR_Y,
  ROOMS,
  formatFeetInches,
  plotToWorld,
} from '../data/houseLayout';
import type {
  FloorFilter,
  FloorId,
  FurnitureMode,
  MeasurementResult,
  RoomSpec,
  ViewMode,
  WallHeightMode,
} from '../types/architecture';
import { buildHouseScene, type BuiltHouseScene } from './HouseSceneBuilder';
import { createArchitecturalTextures } from './proceduralTextures';

export interface HouseViewportHandle {
  focusRoomInterior: (room: RoomSpec) => void;
  setCameraPreset: (preset: 'iso' | 'top' | 'front' | 'east') => void;
  setWalkthroughFloor: (floor: FloorId) => void;
  nudgeWalk: (forward: number, strafe: number) => void;
  clearMeasurement: () => void;
}

interface HouseViewportProps {
  floorFilter: FloorFilter;
  wallHeightMode: WallHeightMode;
  furnitureMode: FurnitureMode;
  viewMode: ViewMode;
  selectedRoomId: string | null;
  showLabels: boolean;
  showRoof: boolean;
  sunAngleDeg: number;
  walkthroughFloor: FloorId;
  onSelectRoom: (roomId: string | null) => void;
  onMeasureUpdate: (result: MeasurementResult | null, pointCount: number) => void;
}

// Pre-allocated math helpers (zero GC inside render loop)
const _projVec = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

const ROOM_MAP = new Map<string, RoomSpec>(ROOMS.map((r) => [r.id, r]));

export const HouseViewport = React.forwardRef<HouseViewportHandle, HouseViewportProps>(
  function HouseViewport(
    {
      floorFilter,
      wallHeightMode,
      furnitureMode,
      viewMode,
      selectedRoomId,
      showLabels,
      showRoof,
      sunAngleDeg,
      walkthroughFloor,
      onSelectRoom,
      onMeasureUpdate,
    },
    ref
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const labelRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
    const [contextLost, setContextLost] = useState(false);

    // Keep latest props in refs so the single WebGL lifecycle never restarts
    const propsRef = useRef({
      floorFilter,
      wallHeightMode,
      furnitureMode,
      viewMode,
      selectedRoomId,
      showLabels,
      showRoof,
      sunAngleDeg,
      walkthroughFloor,
      onSelectRoom,
      onMeasureUpdate,
    });
    propsRef.current = {
      floorFilter,
      wallHeightMode,
      furnitureMode,
      viewMode,
      selectedRoomId,
      showLabels,
      showRoof,
      sunAngleDeg,
      walkthroughFloor,
      onSelectRoom,
      onMeasureUpdate,
    };

    const sceneApiRef = useRef<{
      requestRender: () => void;
      built: BuiltHouseScene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      sunLight: THREE.DirectionalLight;
      targetCamPos: THREE.Vector3 | null;
      targetLookAt: THREE.Vector3 | null;
      walkYaw: { value: number };
      walkPitch: { value: number };
      clearMeasurePoints: () => void;
      setWalkHeightForFloor: (floor: FloorId) => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      focusRoomInterior(room: RoomSpec) {
        const api = sceneApiRef.current;
        if (!api) return;
        const { floorFilter: ff, viewMode: vm } = propsRef.current;
        const firstFloorLift = ff === 'exploded' ? EXPLODED_LIFT_Y : 0;
        const floorBaseY =
          room.floor === 'ground'
            ? room.category === 'parking'
              ? 0.35
              : GROUND_FLOOR_Y
            : FIRST_FLOOR_Y + firstFloorLift;

        const [cx, cz] = plotToWorld(room.cameraPx, room.cameraPz);
        const [lx, lz] = plotToWorld(room.lookAtPx, room.lookAtPz);

        const eyeHeight = vm === 'walkthrough' ? 5.5 : 5.6;
        api.targetCamPos = new THREE.Vector3(cx, floorBaseY + eyeHeight, cz);
        api.targetLookAt = new THREE.Vector3(lx, floorBaseY + 4.3, lz);

        if (vm === 'walkthrough') {
          const dx = lx - cx;
          const dz = lz - cz;
          api.walkYaw.value = Math.atan2(-dx, -dz);
          api.walkPitch.value = -0.05;
        }
        api.requestRender();
      },

      setCameraPreset(preset) {
        const api = sceneApiRef.current;
        if (!api) return;
        const container = mountRef.current;
        const aspect = container && container.clientHeight > 0 ? container.clientWidth / container.clientHeight : 1.5;
        const distScale = aspect < 0.9 ? 1.15 : 1.0;
        const lift = propsRef.current.floorFilter === 'exploded' ? EXPLODED_LIFT_Y * 0.5 : 0;
        const centerY =
          propsRef.current.floorFilter === 'first'
            ? FIRST_FLOOR_Y + 2
            : propsRef.current.floorFilter === 'ground'
              ? GROUND_FLOOR_Y + 2
              : 6.0 + lift;

        if (preset === 'iso') {
          api.targetCamPos = new THREE.Vector3(32 * distScale, (32 + lift) * distScale, 36 * distScale);
          api.targetLookAt = new THREE.Vector3(0, centerY, 0);
        } else if (preset === 'top') {
          api.targetCamPos = new THREE.Vector3(0, (60 + lift) * distScale, 0.01);
          api.targetLookAt = new THREE.Vector3(0, centerY, 0);
        } else if (preset === 'front') {
          api.targetCamPos = new THREE.Vector3(0, (18 + lift) * distScale, 46 * distScale);
          api.targetLookAt = new THREE.Vector3(0, centerY, 0);
        } else if (preset === 'east') {
          api.targetCamPos = new THREE.Vector3(46 * distScale, (22 + lift) * distScale, 0);
          api.targetLookAt = new THREE.Vector3(0, centerY, 0);
        }
        api.requestRender();
      },

      setWalkthroughFloor(floor) {
        sceneApiRef.current?.setWalkHeightForFloor(floor);
      },

      nudgeWalk(forward, strafe) {
        const api = sceneApiRef.current;
        if (!api) return;
        _forward.set(-Math.sin(api.walkYaw.value), 0, -Math.cos(api.walkYaw.value)).normalize();
        _right.crossVectors(_forward, _up).normalize();
        api.camera.position.addScaledVector(_forward, forward);
        api.camera.position.addScaledVector(_right, strafe);
        api.requestRender();
      },

      clearMeasurement() {
        sceneApiRef.current?.clearMeasurePoints();
      },
    }));

    // Main WebGL initialization (runs strictly once)
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      // Software WebGL detection via GPU renderer string
      const isSoftwareGl = (() => {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Scene & Atmosphere
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xe8eaee);
      scene.fog = new THREE.FogExp2(0xe8eaee, 0.0038);

      // Mandatory Studio Environment Reflection
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Camera & OrbitControls
      const initAspect =
        container.clientHeight > 0 ? container.clientWidth / container.clientHeight : 1.5;
      const computeResponsiveFov = (aspect: number) =>
        aspect < 0.9 ? THREE.MathUtils.clamp(48 / Math.sqrt(aspect), 48, 70) : 48;

      const camera = new THREE.PerspectiveCamera(
        computeResponsiveFov(initAspect),
        initAspect,
        0.2,
        400
      );
      const initScale = initAspect < 0.9 ? 1.15 : 1.0;
      camera.position.set(32 * initScale, 32 * initScale, 36 * initScale);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;
      controls.minDistance = 4;
      controls.maxDistance = 120;
      controls.target.set(0, 4, 0);

      // 3-Point Warm/Cool Architectural Lighting Rig (<= 3 shadow casters)
      const hemiLight = new THREE.HemisphereLight(0xdce9f9, 0xc9bfb0, 0.85);
      hemiLight.position.set(0, 50, 0);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
      sunLight.position.set(36, 48, 28);
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 140;
      const d = 38;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.02;
      scene.add(sunLight);

      const rimLight = new THREE.DirectionalLight(0xd2e2f7, 0.48);
      rimLight.position.set(-32, 24, -26);
      scene.add(rimLight);

      // Build Procedural Textures & Architectural House Scene
      const textures = createArchitecturalTextures(renderer);
      const built = buildHouseScene(textures, isSoftwareGl);
      scene.add(built.root);

      // ----------------------------------------------------------------------
      // MEASUREMENT TAPE TOOL OVERLAY IN 3D
      // ----------------------------------------------------------------------
      const measureGroup = new THREE.Group();
      scene.add(measureGroup);
      const measurePoints: THREE.Vector3[] = [];
      const pinGeo = new THREE.SphereGeometry(0.28, 16, 16);
      const pinMat = new THREE.MeshBasicMaterial({ color: 0xd97706 });
      const lineMat = new THREE.LineBasicMaterial({ color: 0xd97706 });
      let measureLine: THREE.Line | null = null;
      const measurePins: THREE.Mesh[] = [];

      const clearMeasurePoints = () => {
        measurePoints.length = 0;
        measurePins.forEach((p) => measureGroup.remove(p));
        measurePins.length = 0;
        if (measureLine) {
          measureLine.geometry.dispose();
          measureGroup.remove(measureLine);
          measureLine = null;
        }
        propsRef.current.onMeasureUpdate(null, 0);
        requestRender();
      };

      const addMeasurePoint = (pt: THREE.Vector3) => {
        if (measurePoints.length >= 2) {
          clearMeasurePoints();
        }
        const p = pt.clone();
        p.y += 0.06;
        measurePoints.push(p);

        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.copy(p);
        measureGroup.add(pin);
        measurePins.push(pin);

        if (measurePoints.length === 2) {
          const geo = new THREE.BufferGeometry().setFromPoints(measurePoints);
          measureLine = new THREE.Line(geo, lineMat);
          measureGroup.add(measureLine);

          const dist = measurePoints[0].distanceTo(measurePoints[1]);
          propsRef.current.onMeasureUpdate(
            {
              distanceFt: dist,
              formatted: formatFeetInches(dist),
              dxFt: Math.abs(measurePoints[1].x - measurePoints[0].x),
              dyFt: Math.abs(measurePoints[1].y - measurePoints[0].y),
              dzFt: Math.abs(measurePoints[1].z - measurePoints[0].z),
            },
            2
          );
        } else {
          propsRef.current.onMeasureUpdate(null, 1);
        }
        requestRender();
      };

      // Pre-warm shaders once on GPU
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // ----------------------------------------------------------------------
      // STATEFUL ANIMATION, WALKTHROUGH & RENDER-ON-DEMAND LOOP
      // ----------------------------------------------------------------------
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let currentExplodedY = 0;
      let lastTime = performance.now();

      const walkYaw = { value: -Math.PI * 0.2 };
      const walkPitch = { value: -0.05 };
      const keysDown = new Set<string>();

      const setWalkHeightForFloor = (floor: FloorId) => {
        const lift = propsRef.current.floorFilter === 'exploded' ? EXPLODED_LIFT_Y : 0;
        const targetY =
          floor === 'ground' ? GROUND_FLOOR_Y + 5.5 : FIRST_FLOOR_Y + lift + 5.5;
        camera.position.y = targetY;
        requestRender();
      };

      const apiObj = {
        requestRender: () => {},
        built,
        camera,
        controls,
        sunLight,
        targetCamPos: null as THREE.Vector3 | null,
        targetLookAt: null as THREE.Vector3 | null,
        walkYaw,
        walkPitch,
        clearMeasurePoints,
        setWalkHeightForFloor,
      };
      sceneApiRef.current = apiObj;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function updateProjectedLabels() {
        const { showLabels: visible, floorFilter: ff, viewMode: vm } = propsRef.current;
        const width = container!.clientWidth;
        const height = container!.clientHeight;

        ROOMS.forEach((room) => {
          const el = labelRefs.current.get(room.id);
          if (!el) return;

          const floorHidden =
            (ff === 'ground' && room.floor === 'first') ||
            (ff === 'first' && room.floor === 'ground') ||
            (ff === 'both' && room.floor === 'ground');
          if (!visible || floorHidden || vm === 'walkthrough') {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }

          const [wx, wz] = plotToWorld(room.labelPx, room.labelPz);
          const baseY =
            room.floor === 'ground'
              ? room.category === 'parking'
                ? 1.5
                : GROUND_FLOOR_Y + 1.4
              : FIRST_FLOOR_Y + currentExplodedY + 1.4;

          _projVec.set(wx, baseY, wz).project(camera);

          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }

          const sx = ((_projVec.x + 1) / 2) * width;
          const sy = ((-_projVec.y + 1) / 2) * height;

          if (sx < 40 || sx > width - 40 || sy < 40 || sy > height - 80) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
            return;
          }

          el.style.transform = `translate(-50%, -50%) translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
        });
      }

      function requestRender() {
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          renderDirty = false;
          const dt = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;

          let needsAnotherFrame = false;

          // 1. Smoothly damp exploded First Floor offset
          const targetExplodedY =
            propsRef.current.floorFilter === 'exploded' ? EXPLODED_LIFT_Y : 0;
          if (Math.abs(currentExplodedY - targetExplodedY) > 0.01) {
            currentExplodedY = THREE.MathUtils.damp(currentExplodedY, targetExplodedY, 7, dt);
            built.firstFloorGroup.position.y = currentExplodedY;
            built.roofGroup.position.y = currentExplodedY;
            built.setSelectedRoomHighlight(propsRef.current.selectedRoomId, currentExplodedY);
            needsAnotherFrame = true;
          } else if (currentExplodedY !== targetExplodedY) {
            currentExplodedY = targetExplodedY;
            built.firstFloorGroup.position.y = currentExplodedY;
            built.roofGroup.position.y = currentExplodedY;
            built.setSelectedRoomHighlight(propsRef.current.selectedRoomId, currentExplodedY);
          }

          // 2. Smoothly glide camera to target preset / room interior
          if (apiObj.targetCamPos && apiObj.targetLookAt) {
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              apiObj.targetCamPos.x,
              7,
              dt
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              apiObj.targetCamPos.y,
              7,
              dt
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              apiObj.targetCamPos.z,
              7,
              dt
            );

            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              apiObj.targetLookAt.x,
              7,
              dt
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              apiObj.targetLookAt.y,
              7,
              dt
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              apiObj.targetLookAt.z,
              7,
              dt
            );

            const camDist = camera.position.distanceTo(apiObj.targetCamPos);
            const tgtDist = controls.target.distanceTo(apiObj.targetLookAt);
            if (camDist < 0.06 && tgtDist < 0.06) {
              camera.position.copy(apiObj.targetCamPos);
              controls.target.copy(apiObj.targetLookAt);
              apiObj.targetCamPos = null;
              apiObj.targetLookAt = null;
            } else {
              needsAnotherFrame = true;
            }
          }

          // 3. Walkthrough keyboard movement & orientation
          if (propsRef.current.viewMode === 'walkthrough') {
            const speed = 11.0 * dt;
            _forward.set(-Math.sin(walkYaw.value), 0, -Math.cos(walkYaw.value)).normalize();
            _right.crossVectors(_forward, _up).normalize();

            let moved = false;
            if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) {
              camera.position.addScaledVector(_forward, speed);
              moved = true;
            }
            if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) {
              camera.position.addScaledVector(_forward, -speed);
              moved = true;
            }
            if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) {
              camera.position.addScaledVector(_right, speed);
              moved = true;
            }
            if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) {
              camera.position.addScaledVector(_right, -speed);
              moved = true;
            }

            // Clamp inside reasonable plot bounds
            camera.position.x = THREE.MathUtils.clamp(camera.position.x, -30, 30);
            camera.position.z = THREE.MathUtils.clamp(camera.position.z, -28, 30);

            // Set look direction from yaw & pitch
            const lookDist = 8;
            const cosPitch = Math.cos(walkPitch.value);
            controls.target.set(
              camera.position.x - Math.sin(walkYaw.value) * cosPitch * lookDist,
              camera.position.y + Math.sin(walkPitch.value) * lookDist,
              camera.position.z - Math.cos(walkYaw.value) * cosPitch * lookDist
            );
            camera.lookAt(controls.target);
            if (moved || keysDown.size > 0) {
              needsAnotherFrame = true;
            }
          } else {
            const dampingMoving = controls.update();
            if (dampingMoving && controls.enableDamping) {
              needsAnotherFrame = true;
            }
          }

          updateProjectedLabels();
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (renderDirty || needsAnotherFrame) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      apiObj.requestRender = requestRender;

      // Cancel scripted transitions when user grabs OrbitControls
      const onControlsStart = () => {
        apiObj.targetCamPos = null;
        apiObj.targetLookAt = null;
      };
      const onControlsChange = () => {
        requestRender();
      };
      controls.addEventListener('start', onControlsStart);
      controls.addEventListener('change', onControlsChange);

      // ----------------------------------------------------------------------
      // POINTER INTERACTION (HOVER, CLICK ROOM, MEASURE, WALKTHROUGH LOOK)
      // ----------------------------------------------------------------------
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const activePointers = new Set<number>();
      let wasMultiTouch = false;
      let pointerDownPos = { x: 0, y: 0 };
      let walkDragging = false;
      let lastWalkPointer = { x: 0, y: 0 };
      let lastHoverRaycast = 0;

      const updateNdc = (e: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        activePointers.add(e.pointerId);
        if (activePointers.size > 1) {
          wasMultiTouch = true;
        } else if (activePointers.size === 1) {
          wasMultiTouch = false;
        }
        pointerDownPos = { x: e.clientX, y: e.clientY };
        if (propsRef.current.viewMode === 'walkthrough') {
          walkDragging = true;
          lastWalkPointer = { x: e.clientX, y: e.clientY };
          apiObj.targetCamPos = null;
          apiObj.targetLookAt = null;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (propsRef.current.viewMode === 'walkthrough') {
          if (walkDragging) {
            const dx = e.clientX - lastWalkPointer.x;
            const dy = e.clientY - lastWalkPointer.y;
            lastWalkPointer = { x: e.clientX, y: e.clientY };
            walkYaw.value -= dx * 0.0045;
            walkPitch.value = THREE.MathUtils.clamp(walkPitch.value - dy * 0.0038, -0.75, 0.75);
            requestRender();
          }
          return;
        }

        const now = performance.now();
        if (now - lastHoverRaycast < 50) return;
        lastHoverRaycast = now;

        updateNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.layers.set(1);

        const activeHits = built.roomHitMeshes.filter((m) => {
          const ff = propsRef.current.floorFilter;
          if (ff === 'ground' && m.userData.floor === 'first') return false;
          if (ff === 'first' && m.userData.floor === 'ground') return false;
          return true;
        });

        const hits = raycaster.intersectObjects(activeHits, false);
        if (hits.length > 0) {
          const hitRoomId = hits[0].object.userData.roomId as string;
          built.setHoveredRoomHighlight(hitRoomId, currentExplodedY);
          renderer.domElement.style.cursor =
            propsRef.current.viewMode === 'measure' ? 'crosshair' : 'pointer';
        } else {
          built.setHoveredRoomHighlight(null, currentExplodedY);
          renderer.domElement.style.cursor =
            propsRef.current.viewMode === 'measure' ? 'crosshair' : 'grab';
        }
        requestRender();
      };

      const onPointerUp = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        walkDragging = false;
        if (wasMultiTouch) {
          if (activePointers.size === 0) wasMultiTouch = false;
          return;
        }
        const distMoved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (distMoved > 6) return;

        if (propsRef.current.viewMode === 'measure') {
          updateNdc(e);
          raycaster.setFromCamera(pointerNdc, camera);
          raycaster.layers.set(0);
          const hits = raycaster.intersectObjects(
            [built.groundFloorGroup, built.firstFloorGroup],
            true
          );
          if (hits.length > 0) {
            addMeasurePoint(hits[0].point);
          }
          return;
        }

        if (propsRef.current.viewMode === 'walkthrough') return;

        updateNdc(e);
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.layers.set(1);
        const activeHits = built.roomHitMeshes.filter((m) => {
          const ff = propsRef.current.floorFilter;
          if (ff === 'ground' && m.userData.floor === 'first') return false;
          if (ff === 'first' && m.userData.floor === 'ground') return false;
          return true;
        });
        const hits = raycaster.intersectObjects(activeHits, false);
        if (hits.length > 0) {
          const roomId = hits[0].object.userData.roomId as string;
          propsRef.current.onSelectRoom(roomId);
        }
      };

      // Keyboard navigation for Walkthrough
      const onKeyDown = (e: KeyboardEvent) => {
        if (propsRef.current.viewMode !== 'walkthrough') return;
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          keysDown.add(e.code);
          requestRender();
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keysDown.delete(e.code);
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) wasMultiTouch = false;
        walkDragging = false;
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);

      // Resize observer
      const resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w === 0 || h === 0) return;
        const aspect = w / h;
        camera.fov = computeResponsiveFov(aspect);
        camera.aspect = aspect;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      // Initial render
      requestRender();

      return () => {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        controls.removeEventListener('start', onControlsStart);
        controls.removeEventListener('change', onControlsChange);
        controls.dispose();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);

        pinGeo.dispose();
        pinMat.dispose();
        lineMat.dispose();
        if (measureLine) measureLine.geometry.dispose();
        built.dispose();
        textures.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, []);

    // Synchronize React UI props into the Three.js scene without recreating WebGL
    useEffect(() => {
      const api = sceneApiRef.current;
      if (!api) return;

      api.built.groundFloorGroup.visible = floorFilter !== 'first';
      api.built.firstFloorGroup.visible = floorFilter !== 'ground';
      api.built.roofGroup.visible = showRoof && floorFilter !== 'ground';
      api.built.setWallHeightMode(wallHeightMode);
      api.built.setFurnitureMode(furnitureMode);

      const currentLift = floorFilter === 'exploded' ? EXPLODED_LIFT_Y : 0;
      api.built.setSelectedRoomHighlight(selectedRoomId, currentLift);

      // OrbitControls enabled in all modes except Walkthrough
      api.controls.enabled = viewMode !== 'walkthrough';

      // Sun angle update (0° East -> 90° Zenith -> 180° West)
      const rad = THREE.MathUtils.degToRad(sunAngleDeg);
      api.sunLight.position.set(
        Math.cos(rad) * 52,
        18 + Math.sin(rad) * 44,
        24 + Math.cos(rad * 0.5) * 14
      );

      // If entering interior mode on a selected room, glide inside
      if (viewMode === 'interior' && selectedRoomId) {
        const room = ROOM_MAP.get(selectedRoomId);
        if (room) {
          const floorBaseY =
            room.floor === 'ground'
              ? room.category === 'parking'
                ? 0.35
                : GROUND_FLOOR_Y
              : FIRST_FLOOR_Y + currentLift;
          const [cx, cz] = plotToWorld(room.cameraPx, room.cameraPz);
          const [lx, lz] = plotToWorld(room.lookAtPx, room.lookAtPz);
          api.targetCamPos = new THREE.Vector3(cx, floorBaseY + 5.6, cz);
          api.targetLookAt = new THREE.Vector3(lx, floorBaseY + 4.3, lz);
        }
      }

      api.requestRender();
    }, [
      floorFilter,
      wallHeightMode,
      furnitureMode,
      viewMode,
      selectedRoomId,
      showLabels,
      showRoof,
      sunAngleDeg,
      walkthroughFloor,
    ]);

    return (
      <div className="relative w-full h-full overflow-hidden">
        {/* Isolated WebGL mount container */}
        <div ref={mountRef} className="w-full h-full touch-none" />

        {/* Projected 3D Room Dimension Labels (crisp semantic DOM text) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {ROOMS.map((room) => {
            const isSelected = room.id === selectedRoomId;
            return (
              <button
                key={room.id}
                ref={(el) => {
                  if (el) labelRefs.current.set(room.id, el);
                  else labelRefs.current.delete(room.id);
                }}
                type="button"
                onClick={() => onSelectRoom(room.id)}
                style={{ opacity: 0 }}
                className={`absolute top-0 left-0 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  isSelected
                    ? 'bg-[#111317] text-white border border-white/25 shadow-md'
                    : 'bg-[#FAFAFC]/92 text-[#111317] border border-[#111317]/15 hover:bg-white shadow-sm'
                }`}
              >
                <div className="text-[10px] sm:text-[11px] font-semibold leading-tight whitespace-nowrap">
                  {room.name}
                </div>
                <div
                  className={`font-mono-tabular text-[9px] sm:text-[10px] leading-tight whitespace-nowrap ${
                    isSelected ? 'text-slate-300' : 'text-slate-500'
                  } ${isSelected ? 'block' : 'hidden sm:block'}`}
                >
                  {room.dimensionLabel}
                </div>
              </button>
            );
          })}
        </div>

        {/* WebGL Context Lost Fallback */}
        {contextLost && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#E8EAEE]">
            <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-sm text-center shadow-sm">
              <p className="text-sm font-semibold text-slate-900">3D Viewport Suspended</p>
              <p className="text-xs text-slate-600 mt-1">
                WebGL graphics context was interrupted. Reloading or toggling tabs restores the view.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }
);
