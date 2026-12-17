import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Building, BuildingStatus } from '../types';
import { buildCampusScene, CampusSceneHandles } from './campus3d/buildCampusScene';
import { CollapsiblePillMorph, SlidingPillTabs } from './TapPillTransitions';

interface CampusDiagram3DProps {
  buildings: Building[];
  selectedBuildingId: string;
  originBuildingId?: string;
  computedRoutePoints?: Array<[number, number]>;
  showRoute: boolean;
  statusFilter?: 'all' | BuildingStatus;
  onSelectBuilding?: (id: string) => void;
  detailMode?: boolean;
  mobileSheetOpen?: boolean;
}

interface MarkerItem {
  key: string;
  building: Building;
  worldX: number;
  worldZ: number;
  isSecondary?: boolean;
}

const STATUS_BADGE_STYLES: Record<
  BuildingStatus,
  { border: string; bg: string; text: string; dot: string; label: string }
> = {
  open: {
    border: 'border-[#15803D]',
    bg: 'bg-[#F0FDF4]',
    text: 'text-[#14532D]',
    dot: 'bg-[#15803D]',
    label: 'Open',
  },
  event: {
    border: 'border-[#C2410C]',
    bg: 'bg-[#FFF7ED]',
    text: 'text-[#7C2D12]',
    dot: 'bg-[#C2410C]',
    label: 'Event',
  },
  closed: {
    border: 'border-[#B91C1C]',
    bg: 'bg-[#FEF2F2]',
    text: 'text-[#7F1D1D]',
    dot: 'bg-[#B91C1C]',
    label: 'Closed',
  },
};

// Pre-allocated math helpers outside render loop
const _projVec = new THREE.Vector3();
const _dotPos = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function CampusDiagram3D({
  buildings,
  selectedBuildingId,
  originBuildingId = 'gapura-bhagawan',
  computedRoutePoints,
  showRoute,
  statusFilter = 'all',
  onSelectBuilding,
  detailMode = false,
  mobileSheetOpen = false,
}: CampusDiagram3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const compassRef = useRef<SVGSVGElement | null>(null);
  const markerElsRef = useRef<Map<string, HTMLButtonElement>>(new Map());

  const [webglLost, setWebglLost] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [showEvacLines, setShowEvacLines] = useState(true);
  const [viewMode, setViewMode] = useState<'semi3d' | 'top'>('semi3d');
  const [legendOpen, setLegendOpen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const selected = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) || buildings[0],
    [buildings, selectedBuildingId]
  );

  const originBuilding = useMemo(
    () => buildings.find((b) => b.id === originBuildingId) || buildings[0],
    [buildings, originBuildingId]
  );

  // Build marker list (all 32 numbered locations + secondary #15 Toilet block)
  const markers: MarkerItem[] = useMemo(() => {
    const list: MarkerItem[] = [];
    buildings.forEach((b) => {
      list.push({
        key: b.id,
        building: b,
        worldX: b.worldX,
        worldZ: b.worldZ,
      });
      if (b.secondaryWorldCoords) {
        b.secondaryWorldCoords.forEach(([sx, sz], idx) => {
          list.push({
            key: `${b.id}-sec-${idx}`,
            building: b,
            worldX: sx,
            worldZ: sz,
            isSecondary: true,
          });
        });
      }
    });
    return list;
  }, [buildings]);

  const visibleMarkers = useMemo(() => {
    if (detailMode && selected) {
      return markers.filter(
        (m) =>
          !m.isSecondary &&
          (m.building.id === selected.id || m.building.id === originBuilding?.id)
      );
    }
    return markers;
  }, [detailMode, markers, selected, originBuilding]);

  // Refs synced for Three.js loop without tearing down WebGL context
  const buildingsRef = useRef(buildings);
  buildingsRef.current = buildings;
  const markersRef = useRef(visibleMarkers);
  markersRef.current = visibleMarkers;
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const originIdRef = useRef(originBuildingId);
  originIdRef.current = originBuildingId;
  const routePointsRef = useRef(computedRoutePoints);
  routePointsRef.current = computedRoutePoints;
  const showRouteRef = useRef(showRoute);
  showRouteRef.current = showRoute;
  const detailModeRef = useRef(detailMode);
  detailModeRef.current = detailMode;
  const hoveredIdRef = useRef(hoveredId);
  hoveredIdRef.current = hoveredId;
  const onSelectRef = useRef(onSelectBuilding);
  onSelectRef.current = onSelectBuilding;

  // Imperative camera transition & scene sync refs
  const cameraGoalRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    active: boolean;
  }>({
    pos: new THREE.Vector3(16, 74, 72),
    target: new THREE.Vector3(0, 0, 2),
    active: false,
  });

  const sceneApiRef = useRef<{
    handles: CampusSceneHandles;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    requestRender: () => void;
    rebuildRoute: () => void;
    updateRings: () => void;
  } | null>(null);

  const flyToView = useCallback(
    (mode: 'semi3d' | 'top', focusBuilding?: Building) => {
      const api = sceneApiRef.current;
      if (!api) return;
      const isDesktop = (containerRef.current?.clientWidth || window.innerWidth) >= 1024;
      const isDetail = detailModeRef.current && isDesktop;
      const targetX = focusBuilding
        ? isDetail
          ? focusBuilding.worldX - 10
          : focusBuilding.worldX
        : isDetail
          ? -10
          : 0;
      const targetZ = focusBuilding ? focusBuilding.worldZ : 0;

      if (mode === 'top') {
        cameraGoalRef.current.target.set(targetX, 0, targetZ);
        cameraGoalRef.current.pos.set(targetX, focusBuilding ? 82 : 114, targetZ + 4);
      } else if (focusBuilding) {
        cameraGoalRef.current.target.set(targetX, 0, targetZ);
        cameraGoalRef.current.pos.set(targetX + 14, 44, targetZ + 42);
      } else {
        cameraGoalRef.current.target.set(isDetail ? -10 : 0, 0, 2);
        cameraGoalRef.current.pos.set(16, 74, 72);
      }
      cameraGoalRef.current.active = true;
      api.requestRender();
    },
    []
  );

  const handleZoomStep = useCallback((factor: number) => {
    const api = sceneApiRef.current;
    if (!api) return;
    const offset = api.camera.position.clone().sub(api.controls.target);
    const nextLen = THREE.MathUtils.clamp(offset.length() * factor, 24, 185);
    offset.setLength(nextLen);
    cameraGoalRef.current.target.copy(api.controls.target);
    cameraGoalRef.current.pos.copy(api.controls.target).add(offset);
    cameraGoalRef.current.active = true;
    api.requestRender();
  }, []);

  // Initialize Three.js WebGL Scene Once
  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F5F2EB');
    scene.fog = new THREE.Fog('#F5F2EB', 140, 260);

    // Studio Environment Reflection (mandatory per Three.js directives)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    // Narrow-FOV Semi-3D Architectural Perspective Camera (wider FOV on narrow portrait viewports)
    const isMobileInit = width < 768;
    const isDesktopInit = width >= 1024;
    const camera = new THREE.PerspectiveCamera(isMobileInit ? 40 : 32, width / height, 0.5, 360);
    const initTargetX =
      detailModeRef.current && selectedRef.current
        ? selectedRef.current.worldX - (isDesktopInit ? 10 : 0)
        : 0;
    const initTargetZ = detailModeRef.current && selectedRef.current ? selectedRef.current.worldZ : 2;
    camera.position.set(
      initTargetX + 16,
      isMobileInit ? 82 : 74,
      initTargetZ + (isMobileInit ? 76 : 70)
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(initTargetX, 0, initTargetZ);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2.25;
    controls.minAzimuthAngle = -Math.PI * 0.75;
    controls.maxAzimuthAngle = Math.PI * 0.75;
    controls.minDistance = 24;
    controls.maxDistance = 185;
    controls.screenSpacePanning = false;
    controls.update();

    // Crisp sunlit outdoor daylight rig
    const hemiLight = new THREE.HemisphereLight(0xe6f4ff, 0x6f844e, 0.96);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7e6, 1.82);
    keyLight.position.set(42, 68, 46);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 185;
    keyLight.shadow.camera.left = -58;
    keyLight.shadow.camera.right = 58;
    keyLight.shadow.camera.top = 64;
    keyLight.shadow.camera.bottom = -64;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd8ecff, 0.48);
    rimLight.position.set(-45, 32, -45);
    scene.add(rimLight);

    // Build Campus 3D Diorama
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const handles = buildCampusScene(buildingsRef.current, maxAniso);
    scene.add(handles.root);

    // Route materials (reused across route updates)
    const routeTubeMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      emissive: 0x024c75,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.1,
    });
    const routeDotGeo = new THREE.SphereGeometry(0.45, 14, 14);
    const routeDotMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const startBeaconGeo = new THREE.CylinderGeometry(0.65, 0.85, 0.35, 18);
    const startBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.3,
    });
    let activeTubeGeo: THREE.BufferGeometry | null = null;

    const rebuildRoute = () => {
      while (handles.routeGroup.children.length > 0) {
        handles.routeGroup.remove(handles.routeGroup.children[0]);
      }
      if (activeTubeGeo) {
        activeTubeGeo.dispose();
        activeTubeGeo = null;
      }
      handles.routeDots = [];
      handles.routeCurve = null;

      const activeB = selectedRef.current;
      const shouldShow = showRouteRef.current || detailModeRef.current;
      const rawPoints =
        routePointsRef.current && routePointsRef.current.length >= 2
          ? routePointsRef.current
          : activeB?.routePoints;
      if (!activeB || !shouldShow || !rawPoints || rawPoints.length < 2) return;

      const pts = rawPoints.map(([x, z]) => new THREE.Vector3(x, 0.3, z));
      const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.12);
      handles.routeCurve = curve;

      activeTubeGeo = new THREE.TubeGeometry(curve, Math.max(24, pts.length * 10), 0.28, 8, false);
      const tubeMesh = new THREE.Mesh(activeTubeGeo, routeTubeMat);
      handles.routeGroup.add(tubeMesh);

      const startBeacon = new THREE.Mesh(startBeaconGeo, startBeaconMat);
      startBeacon.position.set(pts[0].x, 0.22, pts[0].z);
      handles.routeGroup.add(startBeacon);

      for (let i = 0; i < 3; i++) {
        const dot = new THREE.Mesh(routeDotGeo, routeDotMat);
        handles.routeDots.push(dot);
        handles.routeGroup.add(dot);
      }
    };

    const updateRings = () => {
      const selId = selectedRef.current?.id;
      const origId = originIdRef.current;
      const routeVisible = showRouteRef.current || detailModeRef.current;
      const hovId = hoveredIdRef.current;
      handles.buildingRefs.forEach((refObj, id) => {
        const mat = refObj.ringMesh.material as THREE.MeshBasicMaterial;
        const b = buildingsRef.current.find((item) => item.id === id);
        if (b) {
          mat.color.setHex(
            id === selId
              ? 0x0369a1
              : routeVisible && id === origId
                ? 0x0f766e
                : b.status === 'event'
                  ? 0xc2410c
                  : b.status === 'closed'
                    ? 0xb91c1c
                    : 0x15803d
          );
        }
        if (id === selId) {
          mat.opacity = 0.92;
        } else if (routeVisible && id === origId) {
          mat.opacity = 0.85;
        } else if (id === hovId) {
          mat.opacity = 0.55;
        } else {
          mat.opacity = 0.0;
        }
      });
    };

    // Project 3D anchors to DOM marker positions without React re-renders
    const projectMarkersToDom = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;

      markersRef.current.forEach((m) => {
        const el = markerElsRef.current.get(m.key);
        if (!el) return;
        const refObj = handles.buildingRefs.get(m.building.id);
        const anchorY = refObj ? refObj.anchorHeight : 2.8;
        _projVec.set(m.worldX, anchorY, m.worldZ).project(camera);

        if (_projVec.z > 1 || _projVec.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * w;
        const sy = (-_projVec.y * 0.5 + 0.5) * h;
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.pointerEvents = 'auto';
      });

      if (compassRef.current) {
        // Match Image 1 base compass orientation (N points ENE at ~75 deg) plus camera azimuth
        const azimuthDeg = THREE.MathUtils.radToDeg(controls.getAzimuthalAngle());
        compassRef.current.style.transform = `rotate(${(75 + azimuthDeg).toFixed(1)}deg)`;
      }
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Coalesced Render-on-Demand & Software-WebGL-Safe Pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let lastTickTime = performance.now();
    let routePhase = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTickTime) / 1000));
        lastTickTime = now;

        // Smooth camera goal interpolation
        if (cameraGoalRef.current.active) {
          const alpha = 1 - Math.exp(-7 * dt);
          camera.position.lerp(cameraGoalRef.current.pos, alpha);
          controls.target.lerp(cameraGoalRef.current.target, alpha);
          if (
            camera.position.distanceTo(cameraGoalRef.current.pos) < 0.12 &&
            controls.target.distanceTo(cameraGoalRef.current.target) < 0.12
          ) {
            camera.position.copy(cameraGoalRef.current.pos);
            controls.target.copy(cameraGoalRef.current.target);
            cameraGoalRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }

        const controlsMoved = controls.update();
        if (controlsMoved) {
          renderDirty = true;
        }

        // Animate walking route dots when route is visible
        const hasActiveRoute =
          handles.routeCurve &&
          handles.routeDots.length > 0 &&
          (showRouteRef.current || detailModeRef.current);

        if (hasActiveRoute && handles.routeCurve) {
          if (!prefersReducedMotion) {
            routePhase = (routePhase + dt * 0.24) % 1;
            renderDirty = true;
          }
          handles.routeDots.forEach((dot, idx) => {
            const t = (routePhase + idx / handles.routeDots.length) % 1;
            handles.routeCurve!.getPointAt(t, _dotPos);
            dot.position.copy(_dotPos);
          });
        }

        projectMarkersToDom();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) {
            requestRender();
          }
        };

        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    }

    sceneApiRef.current = {
      handles,
      camera,
      controls,
      requestRender,
      rebuildRoute,
      updateRings,
    };

    const onControlsStart = () => {
      cameraGoalRef.current.active = false;
    };
    const onControlsChange = () => {
      requestRender();
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('change', onControlsChange);

    // Raycasting for 3D building hover & click
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // user orbited or panned
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(handles.clickableMeshes, false);
      if (hits.length > 0) {
        const bId = hits[0].object.userData.buildingId as string | undefined;
        if (bId) {
          onSelectRef.current?.(bId);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      updatePointer(e);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(handles.clickableMeshes, false);
      if (hits.length > 0) {
        const bId = (hits[0].object.userData.buildingId as string) || null;
        renderer.domElement.style.cursor = 'pointer';
        if (hoveredIdRef.current !== bId) {
          setHoveredId(bId);
        }
      } else {
        renderer.domElement.style.cursor = 'grab';
        if (hoveredIdRef.current !== null) {
          setHoveredId(null);
        }
      }
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.fov = w < 768 ? 40 : 32;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize);
    const resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(container);

    // Initial sync & draw
    updateRings();
    rebuildRoute();
    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (activeTubeGeo) activeTubeGeo.dispose();
      routeTubeMat.dispose();
      routeDotGeo.dispose();
      routeDotMat.dispose();
      startBeaconGeo.dispose();
      startBeaconMat.dispose();
      handles.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  // Sync React state updates (selection, origin, routes, evac overlay, hover) to Three.js scene
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.handles.evacuationGroup.visible = showEvacLines;
    api.updateRings();
    api.rebuildRoute();
    api.requestRender();
  }, [
    selectedBuildingId,
    originBuildingId,
    computedRoutePoints,
    showRoute,
    detailMode,
    hoveredId,
    buildings,
    showEvacLines,
  ]);

  return (
    <div
      ref={containerRef}
      id="bitdec-3d-map"
      className={`${
        detailMode
          ? 'relative w-full h-[38dvh] min-h-[260px] max-h-[380px] lg:max-h-none lg:h-full lg:min-h-screen lg:absolute lg:inset-0'
          : 'fixed inset-0 w-full h-[100dvh] lg:h-full lg:min-h-screen lg:absolute lg:inset-0'
      } block select-none bg-[#F5F2EB] overflow-hidden`}
      role="region"
      aria-label={
        detailMode && selected
          ? `Semi-3D campus route to ${selected.name}`
          : 'Interactive Semi-3D BITDeC Campus Diagram'
      }
    >
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* Graceful WebGL Fallback */}
      {(webglLost || webglUnavailable) && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#F5F2EB] p-6 z-10">
          <div className="max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 text-center shadow-md">
            <p className="font-headline text-title-md text-light-on-surface">
              Interactive 3D view paused
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Use the clickable numbered campus markers or the Legenda index to navigate buildings.
            </p>
          </div>
        </div>
      )}

      {/* Projected Clickable Numbered Pins (1–32) */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        {visibleMarkers.map((m) => {
          const b = m.building;
          const isSelected = b.id === selectedBuildingId;
          const isOrigin =
            (showRoute || detailMode) && b.id === originBuildingId && !m.isSecondary;
          const isHovered = b.id === hoveredId;
          const style = STATUS_BADGE_STYLES[b.status];
          const dimmed = !detailMode && statusFilter !== 'all' && b.status !== statusFilter;
          const num = Number(b.code);

          return (
            <button
              key={m.key}
              ref={(el) => {
                if (el) markerElsRef.current.set(m.key, el);
                else markerElsRef.current.delete(m.key);
              }}
              type="button"
              onClick={() => onSelectBuilding?.(b.id)}
              onMouseEnter={() => setHoveredId(b.id)}
              onMouseLeave={() => setHoveredId((prev) => (prev === b.id ? null : prev))}
              aria-label={`#${num} ${b.legendName} — ${style.label}`}
              aria-pressed={isSelected}
              style={{ opacity: dimmed ? 0.3 : 1 }}
              className={`group absolute top-0 left-0 p-1.5 -m-1.5 sm:p-0 sm:m-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0369A1] transition-opacity duration-150 ${
                isSelected ? 'z-30' : isOrigin || isHovered ? 'z-20' : 'z-10'
              }`}
            >
              <span className="relative flex flex-col items-center">
                {/* Floating Name Chip for Selected, Origin, or Hovered Pin */}
                {(isSelected || isOrigin || isHovered) && (
                  <span
                    className={`mb-1 px-2.5 py-0.5 rounded-full font-body text-[11px] font-semibold whitespace-nowrap shadow-md border transition-transform duration-150 ${
                      isSelected
                        ? 'bg-[#0369A1] text-white border-white'
                        : isOrigin
                          ? 'bg-[#0F766E] text-white border-white'
                          : 'bg-white text-[#1B1C1A] border-[#C5C5D3]'
                    }`}
                  >
                    {isOrigin && !isSelected
                      ? `Start · #${num} ${b.shortName}`
                      : isSelected && (showRoute || detailMode) && !isOrigin
                        ? `To · #${num} ${b.shortName}`
                        : `#${num} ${b.shortName} · ${style.label}`}
                  </span>
                )}

                {/* Numbered Circle Pin */}
                <span
                  className={`inline-flex items-center justify-center font-headline tabular-nums font-bold rounded-full shadow-md border-2 transition-transform duration-150 ${
                    isSelected
                      ? 'w-8 h-8 text-[13px] bg-[#0369A1] text-white border-white scale-110'
                      : isOrigin
                        ? 'w-7 h-7 text-[12px] bg-[#0F766E] text-white border-white scale-105'
                        : isHovered
                          ? `w-7 h-7 text-[12px] ${style.bg} ${style.text} ${style.border} scale-110`
                          : `w-6 h-6 text-[11px] ${style.bg} ${style.text} ${style.border} hover:scale-110`
                  }`}
                >
                  {num}
                </span>

                {/* Pointer Stem */}
                <span
                  className={`w-0.5 h-1.5 ${
                    isSelected
                      ? 'bg-[#0369A1]'
                      : isOrigin
                        ? 'bg-[#0F766E]'
                        : 'bg-[#444651]/60'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Compass Rose (tracks live camera azimuth, matching Image 1 orientation) */}
      <div
        className={`flex items-center gap-1.5 sm:gap-2 absolute ${
          detailMode
            ? 'top-3 right-3 lg:top-[84px] lg:right-auto lg:left-[35%]'
            : 'top-[106px] md:top-[76px] lg:top-[84px] right-3 lg:right-auto lg:left-[35%]'
        } z-10 pointer-events-none bg-light-surface-container-lowest/95 border border-light-outline-variant rounded-full px-2 sm:px-3 py-1 sm:py-1.5 shadow-sm`}
        aria-hidden="true"
      >
        <svg
          ref={compassRef}
          viewBox="0 0 40 40"
          className="w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-75"
        >
          <circle cx="20" cy="20" r="17" fill="none" stroke="#C5C5D3" strokeWidth="1.2" />
          <polygon points="20,4 23.5,17 20,15 16.5,17" fill="#0369A1" />
          <polygon points="20,36 23.5,23 20,25 16.5,23" fill="#94A3B8" />
          <polygon points="4,20 17,16.5 15,20 17,23.5" fill="#CBD5E1" />
          <polygon points="36,20 23,16.5 25,20 23,23.5" fill="#CBD5E1" />
          <text
            x="20"
            y="11"
            textAnchor="middle"
            fontSize="6.5"
            fontWeight="700"
            fill="#0369A1"
            fontFamily="Outfit, sans-serif"
          >
            N
          </text>
        </svg>
        <span className="hidden sm:inline font-mono text-[11px] text-light-on-surface-variant whitespace-nowrap">
          Drag to orbit · Scroll to zoom
        </span>
      </div>

      {/* Bottom-Center Semi-3D Controls & 1–32 Legenda Drawer */}
      {!detailMode && (
        <div
          className={`flex flex-col items-center gap-2 absolute bottom-[86px] lg:bottom-[62px] min-[1340px]:bottom-4 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-16px)] pointer-events-none transition-opacity duration-200 ${
            mobileSheetOpen ? 'opacity-0 lg:opacity-100' : 'opacity-100'
          }`}
        >
          <div
            role="dialog"
            aria-label="Campus Legenda 1 to 32"
            aria-hidden={!(controlsVisible && legendOpen)}
            inert={!(controlsVisible && legendOpen)}
            className={`w-[min(560px,calc(100vw-24px))] max-h-[min(320px,42dvh)] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-3 sm:p-4 shadow-xl origin-bottom transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              controlsVisible && legendOpen
                ? 'pointer-events-auto opacity-100 scale-100 translate-y-0'
                : 'pointer-events-none opacity-0 scale-95 translate-y-2 absolute bottom-12'
            }`}
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-light-outline-variant">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Campus Legenda (1–{buildings.length})
              </h2>
              <button
                type="button"
                onClick={() => setLegendOpen(false)}
                aria-label="Close Legenda"
                className="w-7 h-7 rounded-full hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface-variant cursor-pointer active:scale-95 transition-transform duration-150"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {buildings.map((b) => {
                const num = Number(b.code);
                const active = b.id === selectedBuildingId;
                const style = STATUS_BADGE_STYLES[b.status];
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelectBuilding?.(b.id);
                      flyToView(viewMode, b);
                      setLegendOpen(false);
                    }}
                    className={`flex items-center gap-2 text-left px-2 py-1.5 rounded-md border text-[12px] cursor-pointer active:scale-[0.98] transition-[colors,transform] duration-150 ${
                      active
                        ? 'bg-light-secondary-container border-light-primary text-light-on-surface font-semibold'
                        : 'bg-light-surface-container-low border-transparent hover:border-light-outline-variant text-light-on-surface'
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold shrink-0 border ${style.bg} ${style.text} ${style.border}`}
                    >
                      {num}
                    </span>
                    <span className="truncate">{b.legendName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <CollapsiblePillMorph
            expanded={controlsVisible}
            align="center"
            expandedContent={
              <div className="inline-flex items-center gap-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-full p-1 shadow-sm max-w-[94vw] overflow-x-auto">
                <SlidingPillTabs
                  ariaLabel="Campus map perspective"
                  value={viewMode}
                  onChange={(nextMode) => {
                    setViewMode(nextMode);
                    flyToView(nextMode);
                  }}
                  options={[
                    { id: 'semi3d', label: '3D View' },
                    { id: 'top', label: 'Top Plan' },
                  ]}
                />
                <span className="h-4 w-px bg-light-outline-variant mx-0.5 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => setShowEvacLines((prev) => !prev)}
                  aria-pressed={showEvacLines}
                  className={`px-3 py-1 rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    showEvacLines
                      ? 'bg-[#FEF2F2] text-[#B91C1C]'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  Evac Routes
                </button>
                <button
                  type="button"
                  onClick={() => setLegendOpen((prev) => !prev)}
                  aria-expanded={legendOpen}
                  className={`px-3 py-1 rounded-full font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.96] transition-[background-color,color,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    legendOpen
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'text-light-on-surface hover:bg-light-surface-container-low'
                  }`}
                >
                  Legenda 1–{buildings.length}
                </button>
                <span className="h-4 w-px bg-light-outline-variant mx-0.5 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => handleZoomStep(0.8)}
                  aria-label="Zoom in"
                  className="w-7 h-7 rounded-full hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface shrink-0 cursor-pointer active:scale-90 transition-[background-color,transform] duration-150"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    add
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomStep(1.25)}
                  aria-label="Zoom out"
                  className="w-7 h-7 rounded-full hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface shrink-0 cursor-pointer active:scale-90 transition-[background-color,transform] duration-150"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    remove
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('semi3d');
                    flyToView('semi3d');
                  }}
                  aria-label="Reset camera view"
                  title="Reset view"
                  className="w-7 h-7 rounded-full hover:bg-light-surface-container-low flex items-center justify-center text-light-on-surface shrink-0 cursor-pointer active:scale-90 transition-[background-color,transform] duration-150"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    my_location
                  </span>
                </button>
                <span className="h-4 w-px bg-light-outline-variant mx-0.5 shrink-0" aria-hidden="true" />
                <button
                  type="button"
                  onClick={() => {
                    setControlsVisible(false);
                    setLegendOpen(false);
                  }}
                  aria-label="Hide map controls"
                  title="Hide map controls"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full hover:bg-light-surface-container-low text-light-on-surface-variant font-body text-label-sm whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-[background-color,transform] duration-150"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    visibility_off
                  </span>
                  <span>Hide</span>
                </button>
              </div>
            }
            collapsedContent={
              <button
                type="button"
                onClick={() => setControlsVisible(true)}
                aria-label="Show map controls"
                className="inline-flex items-center gap-1.5 bg-light-surface-container-lowest border border-light-outline-variant rounded-full px-3.5 py-1.5 shadow-sm hover:bg-light-surface-container-low text-light-on-surface font-body text-label-sm whitespace-nowrap cursor-pointer active:scale-95 transition-[background-color,transform] duration-150"
              >
                <span className="material-symbols-outlined text-[16px] text-light-primary" aria-hidden="true">
                  tune
                </span>
                <span>Show Controls</span>
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}
