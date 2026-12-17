import * as THREE from 'three';
import { Building, BuildingStatus } from '../../types';

export interface BuildingMeshRef {
  buildingId: string;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  baseColor: number;
  anchorHeight: number;
}

export interface CampusSceneHandles {
  root: THREE.Group;
  buildingRefs: Map<string, BuildingMeshRef>;
  clickableMeshes: THREE.Object3D[];
  evacuationGroup: THREE.Group;
  routeGroup: THREE.Group;
  routeDots: THREE.Mesh[];
  routeCurve: THREE.CatmullRomCurve3 | null;
  dispose: () => void;
}

const STATUS_RING_COLORS: Record<BuildingStatus, number> = {
  open: 0x15803d,
  event: 0xc2410c,
  closed: 0xb91c1c,
};

function createAssemblyPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#166534';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 228, 228);

    // Corner inward arrows
    ctx.fillStyle = '#FFFFFF';
    const drawArrow = (x: number, y: number, angle: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(10, 4);
      ctx.lineTo(4, 4);
      ctx.lineTo(4, 16);
      ctx.lineTo(-4, 16);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawArrow(46, 46, Math.PI * 0.75);
    drawArrow(210, 46, -Math.PI * 0.75);
    drawArrow(46, 210, Math.PI * 0.25);
    drawArrow(210, 210, -Math.PI * 0.25);

    // Center figures silhouette
    ctx.beginPath();
    ctx.arc(128, 92, 13, 0, Math.PI * 2);
    ctx.arc(98, 102, 10, 0, Math.PI * 2);
    ctx.arc(158, 102, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillRect(114, 110, 28, 38);
    ctx.fillRect(88, 116, 20, 32);
    ctx.fillRect(148, 116, 20, 32);

    ctx.font = '700 22px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TITIK KUMPUL', 128, 186);
    ctx.font = '600 15px Hanken Grotesk, sans-serif';
    ctx.fillStyle = '#DCFCE7';
    ctx.fillText('Assembly Point', 128, 210);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createOvalTrackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#C5D9AA';
    ctx.fillRect(0, 0, 512, 256);

    // Outer terracotta running oval
    ctx.fillStyle = '#C27456';
    ctx.beginPath();
    ctx.roundRect(24, 24, 464, 208, 104);
    ctx.fill();

    // White lane lines
    ctx.strokeStyle = '#F7F2EC';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.roundRect(34 + i * 11, 34 + i * 11, 444 - i * 22, 188 - i * 22, 94 - i * 11);
      ctx.stroke();
    }

    // Inner grass field
    ctx.fillStyle = '#7FB069';
    ctx.beginPath();
    ctx.roundRect(68, 68, 376, 120, 60);
    ctx.fill();

    // Pitch markings
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(108, 86, 296, 84);
    ctx.beginPath();
    ctx.moveTo(256, 86);
    ctx.lineTo(256, 170);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 128, 22, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParkingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#B8B3A8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#F5F3EE';
    ctx.lineWidth = 4;
    for (let y = 28; y <= 228; y += 34) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(96, y);
      ctx.moveTo(160, y);
      ctx.lineTo(232, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(108, 16, 40, 224);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoundedShape(points: Array<[number, number]>): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  return shape;
}

function createPitchedRoof(
  width: number,
  depth: number,
  height: number,
  material: THREE.Material
): THREE.Mesh {
  // 4-sided hip roof via custom BufferGeometry
  const hw = width / 2;
  const hd = depth / 2;
  const ridgeHalf = Math.max(0.2, Math.abs(hw - hd * 0.65));
  const alongX = width >= depth;

  const rx1 = alongX ? -ridgeHalf : 0;
  const rz1 = alongX ? 0 : -Math.max(0.2, hd - hw * 0.65);
  const rx2 = alongX ? ridgeHalf : 0;
  const rz2 = alongX ? 0 : Math.max(0.2, hd - hw * 0.65);

  const p0 = [-hw, 0, hd];
  const p1 = [hw, 0, hd];
  const p2 = [hw, 0, -hd];
  const p3 = [-hw, 0, -hd];
  const r1 = [rx1, height, rz1];
  const r2 = [rx2, height, rz2];

  const verts = alongX
    ? [
        // Front slope
        ...p0, ...p1, ...r2,
        ...p0, ...r2, ...r1,
        // Right hip
        ...p1, ...p2, ...r2,
        // Back slope
        ...p2, ...p3, ...r1,
        ...p2, ...r1, ...r2,
        // Left hip
        ...p3, ...p0, ...r1,
      ]
    : [
        // Front hip
        ...p0, ...p1, ...r2,
        // Right slope
        ...p1, ...p2, ...r1,
        ...p1, ...r1, ...r2,
        // Back hip
        ...p2, ...p3, ...r1,
        // Left slope
        ...p3, ...p0, ...r2,
        ...p3, ...r2, ...r1,
      ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

interface BuildingSpec {
  id: string;
  w: number;
  d: number;
  h: number;
  style:
    | 'gapura'
    | 'wantilan'
    | 'courtyard'
    | 'pavilion'
    | 'standard'
    | 'utility'
    | 'plaza'
    | 'ricefield'
    | 'parking'
    | 'barn';
  roofColor?: number;
  wallColor?: number;
  rotationY?: number;
}

const BUILDING_SPECS: Record<string, BuildingSpec> = {
  'gapura-bhagawan': { id: 'gapura-bhagawan', w: 5.2, d: 2.2, h: 3.4, style: 'gapura' },
  'main-lobby': { id: 'main-lobby', w: 10.5, d: 3.8, h: 2.2, style: 'pavilion', roofColor: 0xb65c3a },
  auditorium: { id: 'auditorium', w: 9.2, d: 8.4, h: 3.0, style: 'wantilan', roofColor: 0xb4532e },
  dormitory: { id: 'dormitory', w: 8.0, d: 7.4, h: 2.7, style: 'courtyard', roofColor: 0xa65336 },
  'dormitory-2': { id: 'dormitory-2', w: 7.6, d: 7.0, h: 2.7, style: 'courtyard', roofColor: 0xa65336 },
  'graha-wiyata': { id: 'graha-wiyata', w: 9.6, d: 6.4, h: 3.1, style: 'courtyard', roofColor: 0x9e4b30 },
  'office-pib': { id: 'office-pib', w: 6.6, d: 6.6, h: 2.8, style: 'courtyard', roofColor: 0x6b7280 },
  'gedung-vvip': { id: 'gedung-vvip', w: 13.5, d: 3.2, h: 2.2, style: 'pavilion', roofColor: 0xb85d38 },
  library: { id: 'library', w: 3.6, d: 6.8, h: 2.3, style: 'standard', roofColor: 0x8f4e38 },
  cafelab: { id: 'cafelab', w: 4.0, d: 7.2, h: 2.1, style: 'courtyard', roofColor: 0xb85e38 },
  canteen: { id: 'canteen', w: 3.8, d: 6.8, h: 2.0, style: 'pavilion', roofColor: 0xa85537 },
  'ruang-dosen': { id: 'ruang-dosen', w: 3.4, d: 3.0, h: 1.7, style: 'standard', roofColor: 0x8b5a42 },
  'praktikal-lab': { id: 'praktikal-lab', w: 4.2, d: 3.6, h: 1.9, style: 'standard', roofColor: 0x64748b },
  'kitchen-lab-bcps': { id: 'kitchen-lab-bcps', w: 4.4, d: 3.6, h: 1.9, style: 'standard', roofColor: 0x64748b },
  toilet: { id: 'toilet', w: 3.4, d: 3.0, h: 1.4, style: 'utility', roofColor: 0x7c8694 },
  'kitchen-lab-pib': { id: 'kitchen-lab-pib', w: 4.4, d: 3.6, h: 1.9, style: 'standard', roofColor: 0x64748b },
  'klinik-cromalab': { id: 'klinik-cromalab', w: 4.2, d: 3.6, h: 1.8, style: 'standard', roofColor: 0x4b778d },
  shop: { id: 'shop', w: 4.0, d: 3.2, h: 1.7, style: 'standard', roofColor: 0xa45d42 },
  genset: { id: 'genset', w: 2.8, d: 2.6, h: 1.5, style: 'utility', roofColor: 0x5f6b7a },
  'receiving-pib': { id: 'receiving-pib', w: 6.2, d: 3.8, h: 2.0, style: 'utility', roofColor: 0x64748b },
  'gedung-genset': { id: 'gedung-genset', w: 4.0, d: 3.2, h: 1.6, style: 'utility', roofColor: 0x5f6b7a },
  'gedung-pompa': { id: 'gedung-pompa', w: 3.6, d: 3.2, h: 1.5, style: 'utility', roofColor: 0x5f6b7a },
  'garasi-alat-berat': { id: 'garasi-alat-berat', w: 4.2, d: 4.8, h: 1.8, style: 'utility', roofColor: 0x6b7280 },
  'gudang-workshop': { id: 'gudang-workshop', w: 4.6, d: 11.5, h: 2.0, style: 'utility', roofColor: 0x6b7280 },
  'gudang-umum': { id: 'gudang-umum', w: 4.6, d: 7.4, h: 2.1, style: 'utility', roofColor: 0x64748b },
  'kandang-sapi': { id: 'kandang-sapi', w: 15.5, d: 3.6, h: 1.8, style: 'barn', roofColor: 0x9b5a3c },
  'gedung-bbraun': { id: 'gedung-bbraun', w: 5.4, d: 5.4, h: 2.3, style: 'standard', roofColor: 0x4b6b82 },
  'parkir-gabungan': { id: 'parkir-gabungan', w: 8.6, d: 8.2, h: 0.4, style: 'parking' },
  'gedung-bhineka': { id: 'gedung-bhineka', w: 6.4, d: 9.2, h: 2.4, style: 'courtyard', roofColor: 0x9c5338 },
  'security-pos': { id: 'security-pos', w: 2.4, d: 2.4, h: 1.6, style: 'standard', roofColor: 0x33658a },
  ricefield: { id: 'ricefield', w: 10.5, d: 7.5, h: 1.2, style: 'ricefield' },
  'natah-nusantara': { id: 'natah-nusantara', w: 14.0, d: 12.5, h: 0.5, style: 'plaza' },
};

export function buildCampusScene(
  buildings: Building[],
  maxAnisotropy: number
): CampusSceneHandles {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const buildingRefs = new Map<string, BuildingMeshRef>();
  const clickableMeshes: THREE.Object3D[] = [];

  // Shared PBR Materials
  const plinthMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.88, metalness: 0.02 })
  );
  const plinthSideMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.9, metalness: 0.02 })
  );
  const grassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc4daaa, roughness: 0.92, metalness: 0.0 })
  );
  const roadMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd4cfc4, roughness: 0.88, metalness: 0.02 })
  );
  const walkwayMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.78, metalness: 0.02 })
  );
  const stoneTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc6beb0, roughness: 0.85, metalness: 0.04 })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf6f2e9, roughness: 0.75, metalness: 0.03 })
  );
  const glassBandMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.2, metalness: 0.45 })
  );
  const waterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x62b7e5, roughness: 0.14, metalness: 0.12 })
  );

  const roofMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getRoofMat = (hex: number) => {
    let m = roofMatCache.get(hex);
    if (!m) {
      m = track(
        new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.72,
          metalness: 0.06,
        })
      );
      roofMatCache.set(hex, m);
    }
    return m;
  };

  // 1. Campus Master Base Plinth (shaped close to Image 1 boundary)
  const campusOutline = makeRoundedShape([
    [-19, -57],
    [29, -57],
    [29, -24],
    [37, -24],
    [37, -14],
    [32, -8],
    [34, 4],
    [29, 29],
    [20, 38],
    [6, 40],
    [4, 54],
    [-8, 54],
    [-10, 39],
    [-25, 34],
    [-34, 24],
    [-34, -2],
    [-20, -4],
    [-20, -28],
    [-21, -55],
  ]);

  const baseGeo = track(
    new THREE.ExtrudeGeometry(campusOutline, {
      depth: 1.8,
      bevelEnabled: true,
      bevelThickness: 0.2,
      bevelSize: 0.25,
      bevelSegments: 2,
    })
  );
  baseGeo.rotateX(Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, [plinthMat, plinthSideMat]);
  baseMesh.position.y = 0;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // Subtle surrounding ground plane for visual continuity
  const outerGroundGeo = track(new THREE.PlaneGeometry(240, 240));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.96, metalness: 0.0 })
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -2.02;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // 2. Green Campus Lawns & Sports Zone
  const addLawnPatch = (pts: Array<[number, number]>, y = 0.025) => {
    const s = makeRoundedShape(pts);
    const g = track(new THREE.ShapeGeometry(s));
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, grassMat);
    m.position.y = y;
    m.receiveShadow = true;
    root.add(m);
  };

  // North athletic zone grass
  addLawnPatch([
    [-17, -54],
    [19, -54],
    [19, -27],
    [-17, -27],
  ]);
  // West tree grove & garden lawn
  addLawnPatch([
    [-31, 4],
    [-13, 4],
    [-13, 25],
    [-31, 25],
  ]);
  // East slope lawn behind Dormitories & Auditorium
  addLawnPatch([
    [15, 10],
    [29, 10],
    [26, 23],
    [15, 23],
  ]);
  // Upper-left pond garden lawn
  addLawnPatch([
    [-18, -25],
    [-10, -25],
    [-10, -14],
    [-18, -14],
  ]);

  // 3. Oval Stadium / Athletic Track (top-left of north zone)
  const trackTex = track(createOvalTrackTexture());
  trackTex.anisotropy = maxAnisotropy;
  const trackGeo = track(new THREE.BoxGeometry(14.5, 0.12, 8.2));
  const trackMat = track(
    new THREE.MeshStandardMaterial({ map: trackTex, roughness: 0.84, metalness: 0.02 })
  );
  const stadiumMesh = new THREE.Mesh(trackGeo, trackMat);
  stadiumMesh.position.set(-3, 0.09, -32.5);
  stadiumMesh.receiveShadow = true;
  root.add(stadiumMesh);

  // Subtle stepped stadium bleachers on north & south edge of oval
  const bleacherGeo = track(new THREE.BoxGeometry(10.5, 0.55, 1.1));
  const bleacher1 = new THREE.Mesh(bleacherGeo, stoneTrimMat);
  bleacher1.position.set(-3, 0.28, -37.1);
  bleacher1.castShadow = true;
  const bleacher2 = new THREE.Mesh(bleacherGeo, stoneTrimMat);
  bleacher2.position.set(-3, 0.28, -27.9);
  bleacher2.castShadow = true;
  root.add(bleacher1, bleacher2);

  // 4. Ornamental Pond (upper-left beside #19 Genset)
  const pondShape = new THREE.Shape();
  pondShape.absellipse(0, 0, 2.8, 3.8, 0, Math.PI * 2, false, 0);
  const pondRimGeo = track(new THREE.ShapeGeometry(pondShape));
  pondRimGeo.rotateX(-Math.PI / 2);
  const pondRim = new THREE.Mesh(pondRimGeo, stoneTrimMat);
  pondRim.position.set(-14.2, 0.04, -21);
  root.add(pondRim);

  const pondWaterGeo = track(new THREE.CircleGeometry(2.4, 24));
  pondWaterGeo.scale(1, 1.32, 1);
  pondWaterGeo.rotateX(-Math.PI / 2);
  const pondWater = new THREE.Mesh(pondWaterGeo, waterMat);
  pondWater.position.set(-14.2, 0.06, -21);
  root.add(pondWater);

  // 5. Campus Roads (Entrance Boulevard, Roundabout, Outer Perimeter Road)
  const buildRoadStrip = (pts: Array<[number, number]>, width: number, y = 0.03) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const geo = track(new THREE.BoxGeometry(len + width * 0.65, 0.04, width));
      const mesh = new THREE.Mesh(geo, roadMat);
      mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  };

  // Entrance boulevard from highway
  buildRoadStrip(
    [
      [-2, 53],
      [-2, 39],
    ],
    4.6
  );
  // Bottom highway
  buildRoadStrip(
    [
      [-32, 54],
      [34, 46],
    ],
    3.6
  );
  // Arrival roundabout loop
  const ringRoadGeo = track(new THREE.RingGeometry(4.8, 7.6, 36));
  ringRoadGeo.rotateX(-Math.PI / 2);
  const ringRoad = new THREE.Mesh(ringRoadGeo, roadMat);
  ringRoad.position.set(-2, 0.032, 34.5);
  ringRoad.receiveShadow = true;
  root.add(ringRoad);

  // Roundabout lawn island
  const islandGeo = track(new THREE.CircleGeometry(4.75, 32));
  islandGeo.rotateX(-Math.PI / 2);
  const island = new THREE.Mesh(islandGeo, grassMat);
  island.position.set(-2, 0.04, 34.5);
  island.receiveShadow = true;
  root.add(island);

  // Outer perimeter service road (matches orange perimeter loop in Image 1)
  const outerLoop: Array<[number, number]> = [
    [-9, 34.5],
    [-21, 31],
    [-31.5, 22],
    [-31.5, 1],
    [-19, -2],
    [-19, -26],
    [22, -26],
    [22, -52],
    [22, -26],
    [30, -18],
    [30, 8],
    [22, 24],
    [13, 29],
    [5, 33],
  ];
  buildRoadStrip(outerLoop, 2.2);

  // 6. Inner Pedestrian Walkways (clean ivory promenades)
  const buildWalkway = (pts: Array<[number, number]>, width = 1.45) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const geo = track(new THREE.BoxGeometry(len + width * 0.5, 0.06, width));
      const mesh = new THREE.Mesh(geo, walkwayMat);
      mesh.position.set((x1 + x2) / 2, 0.045, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  };

  buildWalkway([
    [-2, 29.5],
    [-2, 22.5],
  ]);
  buildWalkway([
    [-10.5, 22.5],
    [6, 22.5],
    [6, -17],
  ]);
  buildWalkway([
    [-10.5, 22.5],
    [-10.5, -18],
  ]);
  buildWalkway([
    [-10.5, -0.2],
    [27, -0.2],
  ]);
  buildWalkway([
    [-10.5, -11],
    [7.5, -11],
  ]);
  buildWalkway([
    [6, 4.5],
    [20, 4.5],
  ]);
  buildWalkway([
    [-10.5, 17],
    [-28.5, 17],
  ]);

  // 7. Evacuation Routes Overlay Group (Jalur Evakuasi Kota = Red, Kawasan = Orange)
  const evacuationGroup = new THREE.Group();
  const redEvacMat = track(
    new THREE.MeshBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.78 })
  );
  const orangeEvacMat = track(
    new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.8 })
  );

  const addEvacPath = (pts: Array<[number, number]>, mat: THREE.Material) => {
    const curvePts = pts.map(([x, z]) => new THREE.Vector3(x, 0.09, z));
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < curvePts.length - 1; i++) {
      path.add(new THREE.LineCurve3(curvePts[i], curvePts[i + 1]));
    }
    const tubeGeo = track(new THREE.TubeGeometry(path, Math.max(12, pts.length * 4), 0.14, 6, false));
    const mesh = new THREE.Mesh(tubeGeo, mat);
    evacuationGroup.add(mesh);
  };

  // Inner red evacuation spines (from Image 1)
  addEvacPath(
    [
      [-2, 27],
      [-2, 22.5],
      [-10.5, 22.5],
      [-10.5, -11],
      [-10.5, -18],
    ],
    redEvacMat
  );
  addEvacPath(
    [
      [-2, 22.5],
      [5.5, 22.5],
      [5.5, -11],
      [-10.5, -11],
    ],
    redEvacMat
  );
  addEvacPath(
    [
      [5.5, 1],
      [29, 1],
    ],
    redEvacMat
  );
  addEvacPath(
    [
      [-10.5, 16],
      [-28, 16],
      [-28, 7],
    ],
    redEvacMat
  );
  // Outer orange evacuation loop
  addEvacPath(outerLoop, orangeEvacMat);
  root.add(evacuationGroup);

  // 8. 4 Assembly Points (Titik Kumpul) matching Image 1
  const assemblyTex = track(createAssemblyPadTexture());
  assemblyTex.anisotropy = maxAnisotropy;
  const assemblyMat = track(
    new THREE.MeshStandardMaterial({ map: assemblyTex, roughness: 0.55, metalness: 0.04 })
  );
  const assemblyCoords: Array<[number, number]> = [
    [-27.5, 4.5], // West near #29
    [-2.5, -24.5], // North near #20
    [32.5, -2.5], // East near #6/#7
    [13.5, 34.5], // South-east at #28 Parkir Gabungan
  ];
  assemblyCoords.forEach(([ax, az]) => {
    const padGeo = track(new THREE.BoxGeometry(3.2, 0.14, 3.2));
    const pad = new THREE.Mesh(padGeo, assemblyMat);
    pad.position.set(ax, 0.1, az);
    pad.castShadow = true;
    pad.receiveShadow = true;
    root.add(pad);
  });

  // 9. Build All Campus Buildings (3–12 Part Composite Groups)
  const createBuildingGroup = (b: Building, posX: number, posZ: number, registerRef: boolean) => {
    const spec = BUILDING_SPECS[b.id] || {
      id: b.id,
      w: 4.0,
      d: 4.0,
      h: 2.0,
      style: 'standard' as const,
      roofColor: 0x8b5e4b,
    };

    const g = new THREE.Group();
    g.position.set(posX, 0, posZ);
    g.userData.buildingId = b.id;

    const roofMat = getRoofMat(spec.roofColor ?? 0xa65336);
    const localWallMat = spec.wallColor ? getRoofMat(spec.wallColor) : wallMat;
    let anchorHeight = spec.h + 1.5;

    if (spec.style === 'gapura') {
      // Balinese Candi Bentar split gate
      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.25, spec.d)), stoneTrimMat);
      plinth.position.y = 0.125;
      plinth.receiveShadow = true;
      g.add(plinth);

      [-1.55, 1.55].forEach((offsetX) => {
        for (let tier = 0; tier < 4; tier++) {
          const tw = 1.55 - tier * 0.24;
          const td = 1.55 - tier * 0.22;
          const th = 0.72;
          const block = new THREE.Mesh(
            track(new THREE.BoxGeometry(tw, th, td)),
            tier % 2 === 0 ? stoneTrimMat : getRoofMat(0x9a5c44)
          );
          block.position.set(offsetX, 0.25 + tier * th + th / 2, 0);
          block.castShadow = true;
          block.receiveShadow = true;
          g.add(block);
        }
      });
      anchorHeight = 3.8;
    } else if (spec.style === 'wantilan') {
      // Multi-tiered Balinese Auditorium Wantilan
      const podium = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.45, spec.d)),
        stoneTrimMat
      );
      podium.position.y = 0.225;
      podium.receiveShadow = true;
      podium.castShadow = true;
      g.add(podium);

      const core = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.82, 1.55, spec.d * 0.82)),
        localWallMat
      );
      core.position.y = 0.45 + 0.775;
      core.castShadow = true;
      core.receiveShadow = true;
      g.add(core);

      const glassBand = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.84, 0.42, spec.d * 0.84)),
        glassBandMat
      );
      glassBand.position.y = 1.15;
      g.add(glassBand);

      const roof1 = createPitchedRoof(spec.w * 1.02, spec.d * 1.02, 1.25, roofMat);
      roof1.position.y = 1.95;
      const roof2 = createPitchedRoof(spec.w * 0.64, spec.d * 0.64, 1.15, roofMat);
      roof2.position.y = 2.85;
      g.add(roof1, roof2);
      anchorHeight = 4.6;
    } else if (spec.style === 'courtyard') {
      // 4-wing courtyard building (Dormitories, Graha Wiyata, Office PIB, Bhineka, Cafelab)
      const podium = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.26, spec.d)),
        stoneTrimMat
      );
      podium.position.y = 0.13;
      podium.receiveShadow = true;
      g.add(podium);

      const wingT = Math.min(1.65, spec.w * 0.26);
      const wingH = spec.h * 0.68;

      const addWing = (wx: number, wz: number, ww: number, wd: number) => {
        const wall = new THREE.Mesh(track(new THREE.BoxGeometry(ww, wingH, wd)), localWallMat);
        wall.position.set(wx, 0.26 + wingH / 2, wz);
        wall.castShadow = true;
        wall.receiveShadow = true;
        g.add(wall);

        const roof = createPitchedRoof(ww + 0.35, wd + 0.35, 0.78, roofMat);
        roof.position.set(wx, 0.26 + wingH, wz);
        g.add(roof);
      };

      // North & South wings
      addWing(0, -spec.d / 2 + wingT / 2, spec.w, wingT);
      addWing(0, spec.d / 2 - wingT / 2, spec.w, wingT);
      // West & East wings
      addWing(-spec.w / 2 + wingT / 2, 0, wingT, spec.d - wingT * 1.6);
      addWing(spec.w / 2 - wingT / 2, 0, wingT, spec.d - wingT * 1.6);

      // Inner courtyard lawn/stone
      const court = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w - wingT * 2.1, 0.08, spec.d - wingT * 2.1)),
        grassMat
      );
      court.position.y = 0.28;
      court.receiveShadow = true;
      g.add(court);

      anchorHeight = spec.h + 1.4;
    } else if (spec.style === 'pavilion') {
      // Long colonnaded pavilion (Main Lobby, VVIP Nusantara, Canteen)
      const podium = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.3, spec.d)),
        stoneTrimMat
      );
      podium.position.y = 0.15;
      podium.receiveShadow = true;
      g.add(podium);

      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.9, spec.h * 0.68, spec.d * 0.78)),
        localWallMat
      );
      body.position.y = 0.3 + (spec.h * 0.68) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const glass = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.91, 0.36, spec.d * 0.79)),
        glassBandMat
      );
      glass.position.y = 0.3 + spec.h * 0.42;
      g.add(glass);

      const roof = createPitchedRoof(spec.w * 1.02, spec.d * 1.02, 1.05, roofMat);
      roof.position.y = 0.3 + spec.h * 0.68;
      g.add(roof);
      anchorHeight = spec.h + 1.5;
    } else if (spec.style === 'ricefield') {
      // Stepped green subak ricefield terraces + bamboo learning bale
      for (let t = 0; t < 4; t++) {
        const terrace = new THREE.Mesh(
          track(new THREE.BoxGeometry(spec.w - t * 1.4, 0.22, spec.d - t * 1.1)),
          getRoofMat(t % 2 === 0 ? 0x89ba68 : 0x76a857)
        );
        terrace.position.set(-t * 0.3, 0.11 + t * 0.16, t * 0.2);
        terrace.receiveShadow = true;
        terrace.castShadow = true;
        g.add(terrace);
      }
      // Small bamboo pavilion
      const baleBase = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.6, 0.25, 2.4)),
        stoneTrimMat
      );
      baleBase.position.set(2.2, 0.65, -1.2);
      const baleRoof = createPitchedRoof(3.0, 2.8, 1.0, getRoofMat(0x9e7144));
      baleRoof.position.set(2.2, 1.45, -1.2);
      g.add(baleBase, baleRoof);
      anchorHeight = 2.6;
    } else if (spec.style === 'plaza') {
      // Natah Nusantara central ceremonial courtyard
      const outer = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.12, spec.d)),
        walkwayMat
      );
      outer.position.y = 0.06;
      outer.receiveShadow = true;
      g.add(outer);

      const innerLawn = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w - 2.2, 0.14, spec.d - 2.2)),
        grassMat
      );
      innerLawn.position.y = 0.08;
      innerLawn.receiveShadow = true;
      g.add(innerLawn);

      // Central cross-walkway & focal lotus basin
      const cross1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w - 1.6, 0.16, 1.5)),
        walkwayMat
      );
      cross1.position.y = 0.09;
      const cross2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.5, 0.16, spec.d - 1.6)),
        walkwayMat
      );
      cross2.position.y = 0.09;
      const centerpiece = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.4, 1.6, 0.35, 16)),
        stoneTrimMat
      );
      centerpiece.position.y = 0.25;
      const centerWater = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.1, 1.1, 0.38, 16)),
        waterMat
      );
      centerWater.position.y = 0.26;
      g.add(cross1, cross2, centerpiece, centerWater);
      anchorHeight = 2.2;
    } else if (spec.style === 'parking') {
      const pTex = track(createParkingTexture());
      pTex.anisotropy = maxAnisotropy;
      const pMat = track(
        new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.85, metalness: 0.02 })
      );
      const pad = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.14, spec.d)), pMat);
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      g.add(pad);
      anchorHeight = 1.9;
    } else if (spec.style === 'barn') {
      // Kandang Sapi long open-sided agricultural shed
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.25, spec.d)), stoneTrimMat);
      base.position.y = 0.125;
      const core = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.94, 0.9, spec.d * 0.72)),
        localWallMat
      );
      core.position.y = 0.7;
      core.castShadow = true;
      const roof = createPitchedRoof(spec.w * 1.03, spec.d * 1.05, 0.95, roofMat);
      roof.position.y = 1.15;
      g.add(base, core, roof);
      anchorHeight = 2.7;
    } else if (spec.style === 'utility') {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.2, spec.d)), stoneTrimMat);
      base.position.y = 0.1;
      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.92, spec.h * 0.82, spec.d * 0.92)),
        localWallMat
      );
      body.position.y = 0.2 + (spec.h * 0.82) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      const roof = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.98, 0.24, spec.d * 0.98)),
        roofMat
      );
      roof.position.y = 0.2 + spec.h * 0.82 + 0.12;
      roof.castShadow = true;
      g.add(base, body, roof);
      anchorHeight = spec.h + 1.2;
    } else {
      // Standard academic/hospitality block
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.24, spec.d)), stoneTrimMat);
      base.position.y = 0.12;
      const body = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.92, spec.h * 0.7, spec.d * 0.92)),
        localWallMat
      );
      body.position.y = 0.24 + (spec.h * 0.7) / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      const glass = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w * 0.93, 0.34, spec.d * 0.93)),
        glassBandMat
      );
      glass.position.y = 0.24 + spec.h * 0.42;
      const roof = createPitchedRoof(spec.w * 1.02, spec.d * 1.02, 0.9, roofMat);
      roof.position.y = 0.24 + spec.h * 0.7;
      g.add(base, body, glass, roof);
      anchorHeight = spec.h + 1.3;
    }

    // Selection Ring on ground around building
    const ringRadius = Math.max(spec.w, spec.d) * 0.62 + 0.6;
    const ringGeo = track(new THREE.RingGeometry(ringRadius - 0.35, ringRadius, 40));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = track(
      new THREE.MeshBasicMaterial({
        color: STATUS_RING_COLORS[b.status],
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      })
    );
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.14;
    g.add(ringMesh);

    // Invisible simplified raycast hit box for effortless picking
    const hitBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(spec.w + 0.8, Math.max(2.6, spec.h + 1.2), spec.d + 0.8)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitBox.position.y = Math.max(1.3, spec.h / 2);
    hitBox.userData.buildingId = b.id;
    hitBox.layers.set(1);
    g.add(hitBox);
    clickableMeshes.push(hitBox);

    root.add(g);

    if (registerRef) {
      buildingRefs.set(b.id, {
        buildingId: b.id,
        group: g,
        ringMesh,
        baseColor: STATUS_RING_COLORS[b.status],
        anchorHeight,
      });
    }
  };

  buildings.forEach((b) => {
    createBuildingGroup(b, b.worldX, b.worldZ, true);
    if (b.secondaryWorldCoords) {
      b.secondaryWorldCoords.forEach(([sx, sz]) => {
        createBuildingGroup(b, sx, sz, false);
      });
    }
  });

  // 10. Instanced Tropical Trees matching Image 1 groves
  const treePositions: Array<[number, number]> = [
    // East slope trees (beside Dormitories & Auditorium)
    [26, 12], [27.5, 14], [25, 16], [28, 17], [24, 19], [26.5, 20.5], [22.5, 22],
    [24.5, 10], [28.5, 8], [26.5, 6], [29, 3], [30, 0],
    // West grove & around Bhineka
    [-22, 5], [-19, 3], [-24, 2], [-16, 4], [-14, 7], [-14, 11],
    [-22, 22], [-25, 21], [-27, 23], [-21, 25],
    // Around pond & upper-left garden
    [-16.5, -16], [-17.5, -20], [-16, -24], [-12, -25], [-11, -15],
    // North of Graha Wiyata / Office PIB
    [13, -12.5], [16, -12.5], [21, -12.5], [24, -12.5], [28, -12.5],
    // South-east around Parkir & BBraun
    [18, 28], [20, 31], [19, 34], [26, 32],
    // Entrance boulevard & roundabout edge
    [-7, 39], [3, 39], [-8, 30], [4, 30],
    // Central courtyard accent palms
    [-7.5, 8], [3.5, 8], [-7.5, 17], [3.5, 17],
  ];

  const trunkGeo = track(new THREE.CylinderGeometry(0.11, 0.16, 1.0, 6));
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7c5a41, roughness: 0.9, metalness: 0.0 })
  );
  const canopyGeo = track(new THREE.IcosahedronGeometry(0.75, 1));
  canopyGeo.translate(0, 1.45, 0);
  const canopyMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.0 })
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const leafPalette = [0x5d8c4f, 0x6b9a57, 0x4f7d45, 0x79a660];

  treePositions.forEach(([tx, tz], i) => {
    const scale = 0.85 + ((i * 37) % 30) / 100;
    dummy.position.set(tx, 0, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.y = (i * 1.17) % (Math.PI * 2);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    canopies.setMatrixAt(i, dummy.matrix);

    cColor.setHex(leafPalette[i % leafPalette.length]);
    canopies.setColorAt(i, cColor);
  });

  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  root.add(trunks, canopies);

  // 11. Active Walking Route Group
  const routeGroup = new THREE.Group();
  root.add(routeGroup);

  return {
    root,
    buildingRefs,
    clickableMeshes,
    evacuationGroup,
    routeGroup,
    routeDots: [],
    routeCurve: null,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
