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

function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#75A846';
    ctx.fillRect(0, 0, 512, 512);

    // Sunlit dappled meadow patches (wrapped around edges for seamless tiling)
    const blobs: Array<[number, number, number, string]> = [
      [85, 95, 95, 'rgba(138, 191, 86, 0.38)'],
      [340, 145, 115, 'rgba(134, 188, 82, 0.32)'],
      [215, 345, 120, 'rgba(142, 195, 88, 0.34)'],
      [430, 410, 95, 'rgba(98, 148, 54, 0.28)'],
      [120, 430, 88, 'rgba(98, 148, 54, 0.24)'],
      [265, 90, 80, 'rgba(101, 152, 57, 0.26)'],
    ];
    blobs.forEach(([bx, by, br, col]) => {
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          const cx = bx + ox;
          const cy = by + oy;
          if (cx < -br || cx > 512 + br || cy < -br || cy > 512 + br) continue;
          const grad = ctx.createRadialGradient(cx, cy, br * 0.1, cx, cy, br);
          grad.addColorStop(0, col);
          grad.addColorStop(1, 'rgba(117, 168, 70, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(cx, cy, br, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // Fine deterministic turf blade flecks
    for (let i = 0; i < 1800; i++) {
      const rx = ((i * 73 + 19) % 512);
      const ry = ((i * 137 + 41) % 512);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(164, 214, 108, 0.28)' : 'rgba(84, 130, 44, 0.24)';
      ctx.fillRect(rx, ry, 2, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.085, 0.085);
  return tex;
}

function createAsphaltRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pale stone curb shoulders top & bottom
    ctx.fillStyle = '#E2E0D8';
    ctx.fillRect(0, 0, 512, 128);

    // Medium-dark slate grey asphalt core
    ctx.fillStyle = '#474F57';
    ctx.fillRect(0, 12, 512, 104);

    // Subtle aggregate asphalt speckle
    for (let i = 0; i < 950; i++) {
      const px = (i * 97 + 13) % 512;
      const py = 14 + ((i * 53 + 7) % 100);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(px, py, 2, 2);
    }

    // Crisp outer edge lines
    ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.fillRect(0, 15, 512, 2);
    ctx.fillRect(0, 111, 512, 2);

    // Crisp white dashed centerline
    ctx.fillStyle = '#F8FAFC';
    for (let x = 14; x < 512; x += 64) {
      ctx.fillRect(x, 62, 34, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createParallelLaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E2E0D8';
    ctx.fillRect(0, 0, 256, 128);

    ctx.fillStyle = '#474F57';
    ctx.fillRect(0, 12, 256, 104);

    for (let i = 0; i < 450; i++) {
      const px = (i * 79 + 11) % 256;
      const py = 14 + ((i * 43 + 5) % 100);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(px, py, 2, 2);
    }

    ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
    ctx.fillRect(0, 15, 256, 2);
    ctx.fillRect(0, 111, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRingRoadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#E2E0D8';
    ctx.fillRect(0, 0, 512, 512);

    // Outer asphalt boundary (maps to ring outerRadius 7.6, innerRadius 4.8)
    ctx.fillStyle = '#474F57';
    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.fill();

    // Crisp outer & inner lane edge lines
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(256, 256, 239, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(256, 256, 178, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp circular dashed white centerline
    ctx.save();
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 15]);
    ctx.beginPath();
    ctx.arc(256, 256, 209, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner stone curb collar
    ctx.fillStyle = '#E2E0D8';
    ctx.beginPath();
    ctx.arc(256, 256, 173, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoofTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Neutral light base so Three.js material.color tints cleanly without muddying
    ctx.fillStyle = '#F7F5F2';
    ctx.fillRect(0, 0, 256, 256);

    const rowH = 24;
    const colW = 24;
    for (let y = 0; y < 256; y += rowH) {
      const grad = ctx.createLinearGradient(0, y, 0, y + rowH);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.75, '#EAE6E1');
      grad.addColorStop(1, '#CFC9C1');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, 256, rowH);

      // Course shadow line
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.fillRect(0, y + rowH - 2, 256, 2);

      // Staggered vertical terracotta/shingle ribs
      const offset = ((y / rowH) % 2) * (colW / 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
      for (let x = offset; x < 256; x += colW) {
        ctx.fillRect(x, y, 2, rowH);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFacadeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Warm sunlit ivory stucco wall
    ctx.fillStyle = '#F6F2E9';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle upper eaves shadow & lower plinth trim
    ctx.fillStyle = 'rgba(70, 56, 40, 0.11)';
    ctx.fillRect(0, 0, 256, 14);
    ctx.fillStyle = '#DED8CA';
    ctx.fillRect(0, 232, 256, 24);

    // Draw 2 rows x 4 clean framed window bays per tile
    const drawWindowRow = (wy: number, wh: number) => {
      for (let col = 0; col < 4; col++) {
        const wx = 12 + col * 64;
        const ww = 40;
        // Outer dark window frame
        ctx.fillStyle = '#2F3D46';
        ctx.fillRect(wx, wy, ww, wh);
        // Cool reflective glass panes
        const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        glassGrad.addColorStop(0, '#5B89A6');
        glassGrad.addColorStop(1, '#39617B');
        ctx.fillStyle = glassGrad;
        ctx.fillRect(wx + 3, wy + 3, ww - 6, wh - 6);
        // Crisp center mullion
        ctx.fillStyle = '#E6E1D6';
        ctx.fillRect(wx + ww / 2 - 1, wy + 2, 2, wh - 4);
        // Light window sill
        ctx.fillStyle = '#D6CFC0';
        ctx.fillRect(wx - 2, wy + wh, ww + 4, 4);
      }
    };

    // Upper story row (top half)
    drawWindowRow(38, 58);
    // Mid-level horizontal molding band
    ctx.fillStyle = '#E5DFD2';
    ctx.fillRect(0, 120, 256, 8);
    // Ground story row (bottom half)
    drawWindowRow(150, 58);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRicefieldTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#629E45';
    ctx.fillRect(0, 0, 512, 512);

    // Organic curved Balinese subak paddy contours
    const bands = [
      { y: 0, col: '#5C9840' },
      { y: 85, col: '#6EAD50' },
      { y: 175, col: '#5B963F' },
      { y: 270, col: '#72B254' },
      { y: 365, col: '#5F9A42' },
    ];
    bands.forEach((b, idx) => {
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.moveTo(0, b.y);
      ctx.bezierCurveTo(170, b.y + (idx % 2 === 0 ? 34 : -28), 340, b.y + (idx % 2 === 0 ? -24 : 30), 512, b.y + 8);
      ctx.lineTo(512, 512);
      ctx.lineTo(0, 512);
      ctx.closePath();
      ctx.fill();

      // Earth bund ridge line
      ctx.strokeStyle = '#477531';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, b.y);
      ctx.bezierCurveTo(170, b.y + (idx % 2 === 0 ? 34 : -28), 340, b.y + (idx % 2 === 0 ? -24 : 30), 512, b.y + 8);
      ctx.stroke();

      // Sunlit water reflection edge beside bund
      ctx.strokeStyle = 'rgba(176, 224, 134, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, b.y + 6);
      ctx.bezierCurveTo(170, b.y + (idx % 2 === 0 ? 40 : -22), 340, b.y + (idx % 2 === 0 ? -18 : 36), 512, b.y + 14);
      ctx.stroke();
    });

    // Subtle rice crop rows
    ctx.fillStyle = 'rgba(42, 82, 28, 0.2)';
    for (let x = 12; x < 512; x += 22) {
      for (let y = 16; y < 512; y += 18) {
        ctx.fillRect(x, y, 5, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createParkingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#A8AEB3';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#7E858B';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 248);

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 3.5;
    for (let y = 30; y <= 226; y += 34) {
      ctx.beginPath();
      ctx.moveTo(22, y);
      ctx.lineTo(94, y);
      ctx.moveTo(162, y);
      ctx.lineTo(234, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(106, 14, 44, 228);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Adjust UVs on a BoxGeometry so top face has plain stucco and sides tile window bays cleanly
function scaleWallBoxUvs(
  geo: THREE.BoxGeometry,
  width: number,
  height: number,
  depth: number,
  twoStory = true
) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const ny = norm.getY(i);
    const nx = norm.getX(i);
    if (Math.abs(ny) > 0.5) {
      // Top/bottom caps: sample pure cream stucco corner
      uv.setXY(i, 0.04, 0.94);
    } else {
      const span = Math.abs(nx) > 0.5 ? depth : width;
      const u = uv.getX(i) * Math.max(0.5, span / 2.2);
      const rawV = uv.getY(i);
      // 1-story buildings show only lower window band [0.0..0.52] of texture; 2-story use full [0..1]
      const v = twoStory ? rawV : rawV * 0.52;
      uv.setXY(i, u, v);
    }
  }
  uv.needsUpdate = true;
}

// Normalize road BoxGeometry top-face UVs so white dashed centerlines tile evenly across lengths
function scaleRoadBoxUvs(geo: THREE.BoxGeometry, length: number) {
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  const repX = Math.max(1, length / 7.5);
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(norm.getY(i)) > 0.5) {
      uv.setX(i, uv.getX(i) * repX);
    } else {
      // Curb sides sample solid curb stone color
      uv.setXY(i, 0.05, 0.03);
    }
  }
  uv.needsUpdate = true;
}

// Merge multiple non-indexed primitives (such as tree canopy puffs) into one BufferGeometry
function mergeCanopyGeometries(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIndexed = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  nonIndexed.forEach((p) => {
    totalVerts += p.attributes.position.count;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  nonIndexed.forEach((p) => {
    const posArr = p.attributes.position.array as Float32Array;
    const normArr = p.attributes.normal.array as Float32Array;
    positions.set(posArr, offset * 3);
    normals.set(normArr, offset * 3);
    offset += p.attributes.position.count;
    if (!parts.includes(p)) p.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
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
        ...p0, ...p1, ...r2,
        ...p0, ...r2, ...r1,
        ...p1, ...p2, ...r2,
        ...p2, ...p3, ...r1,
        ...p2, ...r1, ...r2,
        ...p3, ...p0, ...r1,
      ]
    : [
        ...p0, ...p1, ...r2,
        ...p1, ...p2, ...r1,
        ...p1, ...r1, ...r2,
        ...p2, ...p3, ...r1,
        ...p3, ...p0, ...r2,
        ...p3, ...r2, ...r1,
      ];

  // Generate planar-slope UVs per triangle so roof shingle courses run parallel to the eaves
  const uvs: number[] = [];
  for (let i = 0; i < verts.length; i += 9) {
    const ax = verts[i], ay = verts[i + 1], az = verts[i + 2];
    const bx = verts[i + 3], by = verts[i + 4], bz = verts[i + 5];
    const cx = verts[i + 6], cy = verts[i + 7], cz = verts[i + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    const sideSlope = Math.abs(nx) > Math.abs(nz);

    const pushUv = (x: number, y: number, z: number) => {
      if (sideSlope) {
        uvs.push(z * 0.42, (y * 0.85 + (hw - Math.abs(x)) * 0.5) * 0.65);
      } else {
        uvs.push(x * 0.42, (y * 0.85 + (hd - Math.abs(z)) * 0.5) * 0.65);
      }
    };
    pushUv(ax, ay, az);
    pushUv(bx, by, bz);
    pushUv(cx, cy, cz);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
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
    | 'barn'
    | 'lecture-hall';
  roofColor?: number;
  wallColor?: number;
  rotationY?: number;
}

const BUILDING_SPECS: Record<string, BuildingSpec> = {
  'gapura-bhagawan': { id: 'gapura-bhagawan', w: 5.4, d: 2.4, h: 3.6, style: 'gapura' },
  'main-lobby': { id: 'main-lobby', w: 10.5, d: 3.8, h: 2.2, style: 'pavilion', roofColor: 0x5c391e },
  auditorium: { id: 'auditorium', w: 6.4, d: 9.2, h: 2.4, style: 'standard', roofColor: 0x664021 },
  dormitory: { id: 'dormitory', w: 8.0, d: 7.4, h: 2.7, style: 'courtyard', roofColor: 0x6b4423 },
  'dormitory-2': { id: 'dormitory-2', w: 7.6, d: 3.5, h: 2.7, style: 'standard', roofColor: 0x6b4423, rotationY: Math.PI / 2 },
  'graha-wiyata': { id: 'graha-wiyata', w: 9.0, d: 6.4, h: 3.1, style: 'standard', roofColor: 0x5e3b1f },
  'office-pib': { id: 'office-pib', w: 6.6, d: 6.6, h: 2.8, style: 'standard', roofColor: 0x764e2a },
  'gedung-vvip': { id: 'gedung-vvip', w: 12.5, d: 3.2, h: 2.2, style: 'pavilion', roofColor: 0x643e21 },
  library: { id: 'library', w: 3.4, d: 6.8, h: 2.3, style: 'standard', roofColor: 0x724a28 },
  cafelab: { id: 'cafelab', w: 3.8, d: 7.0, h: 2.1, style: 'standard', roofColor: 0x694222 },
  canteen: { id: 'canteen', w: 3.8, d: 6.8, h: 2.0, style: 'pavilion', roofColor: 0x6e4726 },
  'ruang-dosen': { id: 'ruang-dosen', w: 3.4, d: 3.0, h: 1.7, style: 'standard', roofColor: 0xc2aa7d },
  'praktikal-lab': { id: 'praktikal-lab', w: 4.2, d: 3.6, h: 1.9, style: 'standard', roofColor: 0x6e4625 },
  'kitchen-lab-bcps': { id: 'kitchen-lab-bcps', w: 4.4, d: 3.6, h: 1.9, style: 'standard', roofColor: 0x6b4423 },
  toilet: { id: 'toilet', w: 3.4, d: 3.0, h: 1.4, style: 'utility', roofColor: 0xc4ac7f },
  'kitchen-lab-pib': { id: 'kitchen-lab-pib', w: 3.8, d: 3.2, h: 1.9, style: 'standard', roofColor: 0x6e4625 },
  'klinik-cromalab': { id: 'klinik-cromalab', w: 3.8, d: 3.0, h: 1.8, style: 'standard', roofColor: 0x744c29 },
  shop: { id: 'shop', w: 3.8, d: 2.8, h: 1.7, style: 'standard', roofColor: 0x674122 },
  genset: { id: 'genset', w: 2.8, d: 2.6, h: 1.5, style: 'utility', roofColor: 0xb99f72 },
  'receiving-pib': { id: 'receiving-pib', w: 6.2, d: 3.8, h: 2.0, style: 'utility', roofColor: 0xc2aa7d },
  'gedung-genset': { id: 'gedung-genset', w: 4.0, d: 3.2, h: 1.6, style: 'utility', roofColor: 0xb99f72 },
  'gedung-pompa': { id: 'gedung-pompa', w: 3.6, d: 3.2, h: 1.5, style: 'utility', roofColor: 0xb99f72 },
  'garasi-alat-berat': { id: 'garasi-alat-berat', w: 4.2, d: 4.8, h: 1.8, style: 'utility', roofColor: 0x644021 },
  'gudang-workshop': { id: 'gudang-workshop', w: 4.6, d: 11.5, h: 2.0, style: 'utility', roofColor: 0xc4ac7f },
  'gudang-umum': { id: 'gudang-umum', w: 4.6, d: 7.4, h: 2.1, style: 'utility', roofColor: 0x623e20 },
  'kandang-sapi': { id: 'kandang-sapi', w: 15.5, d: 3.6, h: 1.8, style: 'barn', roofColor: 0x6b4523 },
  'gedung-bbraun': { id: 'gedung-bbraun', w: 5.4, d: 5.4, h: 2.3, style: 'standard', roofColor: 0x5c3a1e },
  'parkir-gabungan': { id: 'parkir-gabungan', w: 7.8, d: 6.8, h: 0.4, style: 'parking' },
  'gedung-bhineka': { id: 'gedung-bhineka', w: 9.2, d: 8.4, h: 3.0, style: 'wantilan', roofColor: 0x5b381d },
  'security-pos': { id: 'security-pos', w: 2.4, d: 2.4, h: 1.6, style: 'standard', roofColor: 0x5e3b1f },
  ricefield: { id: 'ricefield', w: 10.5, d: 7.5, h: 1.2, style: 'ricefield' },
  'natah-nusantara': { id: 'natah-nusantara', w: 14.0, d: 12.5, h: 0.5, style: 'plaza' },
  'lecture-hall': { id: 'lecture-hall', w: 10.6, d: 11.4, h: 2.1, style: 'lecture-hall', roofColor: 0x6b4423 },
  'pancasila-building': { id: 'pancasila-building', w: 3.8, d: 6.8, h: 2.9, style: 'standard', roofColor: 0x5c391e },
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

  // Shared Procedural Textures
  const grassTex = track(createGrassTexture());
  grassTex.anisotropy = maxAnisotropy;

  const roadTex = track(createAsphaltRoadTexture());
  roadTex.anisotropy = maxAnisotropy;

  const laneTex = track(createParallelLaneTexture());
  laneTex.anisotropy = maxAnisotropy;

  const ringRoadTex = track(createRingRoadTexture());
  ringRoadTex.anisotropy = maxAnisotropy;

  const roofTileTex = track(createRoofTileTexture());
  roofTileTex.anisotropy = maxAnisotropy;

  const facadeTex = track(createFacadeTexture());
  facadeTex.anisotropy = maxAnisotropy;

  const riceTex = track(createRicefieldTexture());
  riceTex.anisotropy = maxAnisotropy;

  // Shared PBR Materials
  const plinthMat = track(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const plinthSideMat = track(
    new THREE.MeshStandardMaterial({ color: 0x7d512d, roughness: 0.9, metalness: 0.02 })
  );
  const grassMat = track(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      color: 0xf4ffe8,
      roughness: 0.9,
      metalness: 0.0,
    })
  );
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const laneMat = track(
    new THREE.MeshStandardMaterial({
      map: laneTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const ringRoadMat = track(
    new THREE.MeshStandardMaterial({
      map: ringRoadTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const walkwayMat = track(
    new THREE.MeshStandardMaterial({ color: 0xedeae2, roughness: 0.82, metalness: 0.02 })
  );
  const stoneTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd1c7b3, roughness: 0.86, metalness: 0.03 })
  );
  const sandShoreMat = track(
    new THREE.MeshStandardMaterial({ color: 0xcab084, roughness: 0.9, metalness: 0.02 })
  );
  const woodBridgeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x8f5d34, roughness: 0.8, metalness: 0.04 })
  );
  const wallMat = track(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
    })
  );
  const plainStuccoMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf6f2e9, roughness: 0.78, metalness: 0.02 })
  );
  const glassBandMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b6e8c, roughness: 0.22, metalness: 0.42 })
  );
  const waterMat = track(
    new THREE.MeshStandardMaterial({ color: 0x58b2e0, roughness: 0.14, metalness: 0.14 })
  );
  const redBrickMat = track(
    new THREE.MeshStandardMaterial({ color: 0x8f2f28, roughness: 0.82, metalness: 0.03 })
  );
  const sandstoneMat = track(
    new THREE.MeshStandardMaterial({ color: 0xc9a77a, roughness: 0.84, metalness: 0.03 })
  );
  const stairMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.78, metalness: 0.02 })
  );

  const roofMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getRoofMat = (hex: number) => {
    let m = roofMatCache.get(hex);
    if (!m) {
      m = track(
        new THREE.MeshStandardMaterial({
          map: roofTileTex,
          color: hex,
          roughness: 0.74,
          metalness: 0.05,
        })
      );
      roofMatCache.set(hex, m);
    }
    return m;
  };

  const solidMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const getSolidMat = (hex: number) => {
    let m = solidMatCache.get(hex);
    if (!m) {
      m = track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78, metalness: 0.04 }));
      solidMatCache.set(hex, m);
    }
    return m;
  };

  // 1. Campus Master Base Plinth (grassy top island + warm terracotta-brown earth skirt)
  const campusOutline = makeRoundedShape([
    [-21, -57],
    [29, -57],
    [29, -24],
    [37, -24],
    [37, -14],
    [36.5, -5],
    [35, 4],
    [33.5, 27.5],
    [29.0, 36.5],
    [21.5, 48.0],
    [9.5, 48.5],
    [5.5, 42.0],
    [4.5, 54],
    [-9, 54],
    [-10, 39],
    [-26, 35],
    [-37.5, 25],
    [-37.5, -2],
    [-26.5, -4],
    [-25.0, -28],
    [-25.0, -55],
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
  baseGeo.computeBoundingBox();
  if (baseGeo.boundingBox) {
    baseGeo.translate(0, -baseGeo.boundingBox.max.y, 0);
  }
  const baseMesh = new THREE.Mesh(baseGeo, [plinthMat, plinthSideMat]);
  baseMesh.position.y = 0;
  baseMesh.receiveShadow = true;
  root.add(baseMesh);

  // Clean sunlit studio ground plane below the floating island
  const outerGroundGeo = track(new THREE.PlaneGeometry(240, 240));
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf5f2eb, roughness: 0.96, metalness: 0.0 })
  );
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -2.22;
  outerGround.receiveShadow = true;
  root.add(outerGround);

  // 2. Crisp Paved Courtyard Aprons & Sunlit Turf Lawns
  const addLawnPatch = (pts: Array<[number, number]>, y = 0.015) => {
    const s = makeRoundedShape(pts);
    const g = track(new THREE.ShapeGeometry(s));
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, grassMat);
    m.position.y = y;
    m.receiveShadow = true;
    root.add(m);
  };

  // Subtle sunlit lawn accents (matching athletic fields, groves, roundabout)
  addLawnPatch([
    [-17, -54],
    [19, -54],
    [19, -27],
    [-17, -27],
  ]);
  addLawnPatch([
    [-31, 4],
    [-13, 4],
    [-13, 25],
    [-31, 25],
  ]);
  addLawnPatch([
    [15, 10],
    [29, 10],
    [26, 23],
    [15, 23],
  ]);
  addLawnPatch([
    [-18, -25],
    [-10, -25],
    [-10, -14],
    [-18, -14],
  ]);

  // 3. Scenic Mini Lake, 2 Off-Water Canoes & 2 Mini Gazebo Buildings (between #19 and #20)
  const makeLakeShape = (s: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-6.2 * s, 0.4 * s);
    shape.bezierCurveTo(-6.5 * s, 3.2 * s, -2.5 * s, 4.0 * s, 0.4 * s, 3.3 * s);
    shape.bezierCurveTo(3.4 * s, 2.7 * s, 6.4 * s, 3.1 * s, 6.6 * s, 0.2 * s);
    shape.bezierCurveTo(6.7 * s, -2.6 * s, 3.2 * s, -3.7 * s, 0.0 * s, -3.1 * s);
    shape.bezierCurveTo(-3.1 * s, -2.6 * s, -6.0 * s, -2.8 * s, -6.2 * s, 0.4 * s);
    return shape;
  };

  const lakeCenter: [number, number] = [-3.2, -32.5];
  const lakeShoreGeo = track(new THREE.ShapeGeometry(makeLakeShape(1.09)));
  lakeShoreGeo.rotateX(-Math.PI / 2);
  const lakeShore = new THREE.Mesh(lakeShoreGeo, sandShoreMat);
  lakeShore.position.set(lakeCenter[0], 0.028, lakeCenter[1]);
  lakeShore.receiveShadow = true;
  root.add(lakeShore);

  const lakeWaterGeo = track(new THREE.ShapeGeometry(makeLakeShape(1.0)));
  lakeWaterGeo.rotateX(-Math.PI / 2);
  const lakeWater = new THREE.Mesh(lakeWaterGeo, waterMat);
  lakeWater.position.set(lakeCenter[0], 0.052, lakeCenter[1]);
  root.add(lakeWater);

  const lakeHighlightGeo = track(new THREE.ShapeGeometry(makeLakeShape(0.68)));
  lakeHighlightGeo.rotateX(-Math.PI / 2);
  const lakeHighlight = new THREE.Mesh(lakeHighlightGeo, getSolidMat(0x70c4ee));
  lakeHighlight.position.set(lakeCenter[0], 0.058, lakeCenter[1]);
  root.add(lakeHighlight);

  // Small wooden lakeside pier on the south edge of the mini lake
  const pierMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.5, 0.14, 1.9)),
    woodBridgeMat
  );
  pierMesh.position.set(-2.8, 0.11, -29.2);
  pierMesh.castShadow = true;
  pierMesh.receiveShadow = true;
  root.add(pierMesh);

  // 2 Off-Water Canoes resting on the grassy/sandy south shoreline
  const addOffWaterCanoe = (cx: number, cz: number, rotY: number, hullHex: number) => {
    const canoe = new THREE.Group();
    canoe.position.set(cx, 0.05, cz);
    canoe.rotation.y = rotY;

    const hullMat = getSolidMat(hullHex);
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.24, 0.52)), hullMat);
    body.position.y = 0.12;
    body.castShadow = true;
    canoe.add(body);

    const bowGeo = track(new THREE.ConeGeometry(0.28, 0.56, 6));
    bowGeo.rotateZ(-Math.PI / 2);
    bowGeo.scale(1, 0.55, 0.9);
    const bow = new THREE.Mesh(bowGeo, hullMat);
    bow.position.set(1.02, 0.14, 0);
    bow.castShadow = true;

    const stern = new THREE.Mesh(bowGeo, hullMat);
    stern.rotation.y = Math.PI;
    stern.position.set(-1.02, 0.14, 0);
    stern.castShadow = true;
    canoe.add(bow, stern);

    const cockpit = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.25, 0.07, 0.36)),
      getSolidMat(0x3f2514)
    );
    cockpit.position.y = 0.23;
    canoe.add(cockpit);

    const paddle = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.4, 0.04, 0.08)),
      sandstoneMat
    );
    paddle.position.set(0, 0.27, 0.05);
    paddle.rotation.y = 0.24;
    canoe.add(paddle);

    root.add(canoe);
  };

  addOffWaterCanoe(-6.8, -28.0, 0.55, 0xb4532a);
  addOffWaterCanoe(1.4, -28.1, -0.42, 0xd97706);

  // 2 Mini Balinese Gazebo Buildings overlooking the mini lake
  const addMiniGazebo = (gx: number, gz: number, rotY: number) => {
    const gazebo = new THREE.Group();
    gazebo.position.set(gx, 0, gz);
    gazebo.rotation.y = rotY;

    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.22, 2.15)), stoneTrimMat);
    plinth.position.y = 0.11;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    gazebo.add(plinth);

    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.08, 1.85)), woodBridgeMat);
    deck.position.y = 0.25;
    deck.receiveShadow = true;
    gazebo.add(deck);

    const postGeo = track(new THREE.CylinderGeometry(0.06, 0.07, 1.05, 6));
    [
      [-0.78, -0.78],
      [0.78, -0.78],
      [-0.78, 0.78],
      [0.78, 0.78],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, woodBridgeMat);
      post.position.set(px, 0.78, pz);
      post.castShadow = true;
      gazebo.add(post);
    });

    const roof = createPitchedRoof(2.55, 2.55, 0.95, getRoofMat(0x754c29));
    track(roof.geometry);
    roof.position.y = 1.28;
    gazebo.add(roof);

    root.add(gazebo);
  };

  addMiniGazebo(-10.8, -35.8, 0.35);
  addMiniGazebo(4.9, -35.2, -0.35);

  // 4. Ornamental Ponds with Sandy Shorelines & Tiny Wooden Footbridges
  const addPond = (cx: number, cz: number, rx: number, rz: number, bridgeAngle: number) => {
    const rimShape = new THREE.Shape();
    rimShape.absellipse(0, 0, rx + 0.45, rz + 0.45, 0, Math.PI * 2, false, 0);
    const rimGeo = track(new THREE.ShapeGeometry(rimShape));
    rimGeo.rotateX(-Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, sandShoreMat);
    rim.position.set(cx, 0.035, cz);
    rim.receiveShadow = true;
    root.add(rim);

    const wGeo = track(new THREE.CircleGeometry(rx, 28));
    wGeo.scale(1, rz / rx, 1);
    wGeo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(wGeo, waterMat);
    water.position.set(cx, 0.055, cz);
    root.add(water);

    // Miniature wooden arched bridge across pond edge
    const bridgeDeck = new THREE.Mesh(
      track(new THREE.BoxGeometry(rx * 1.45, 0.14, 0.72)),
      woodBridgeMat
    );
    bridgeDeck.position.set(cx, 0.18, cz);
    bridgeDeck.rotation.y = bridgeAngle;
    bridgeDeck.castShadow = true;
    root.add(bridgeDeck);
  };

  // Upper-left garden pond beside #19 Genset
  addPond(-14.2, -21, 2.4, 3.1, 0.25);
  // Arrival south-west lotus pond beside entrance boulevard & roundabout
  addPond(-11.5, 39.5, 3.1, 2.3, -0.45);

  // 5. Grey Asphalt Roads: Dual Parallel Entrance Boulevard + Circling Outskirts Loop
  const buildRoadStrip = (
    pts: Array<[number, number]>,
    width: number,
    y = 0.044,
    mat: THREE.Material = roadMat
  ) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const fullLen = len + width * 0.65;
      const geo = track(new THREE.BoxGeometry(fullLen, 0.065, width));
      scaleRoadBoxUvs(geo, fullLen);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      mesh.rotation.y = -Math.atan2(dz, dx);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  };

  // Two parallel vertical grey carriageways facing up through #30 Security Pos into roundabout
  buildRoadStrip(
    [
      [-3.8, 53.5],
      [-3.8, 40.5],
    ],
    2.1,
    0.045,
    laneMat
  );
  buildRoadStrip(
    [
      [-0.2, 53.5],
      [-0.2, 40.5],
    ],
    2.1,
    0.045,
    laneMat
  );

  // Landscaped center divider strip between the two parallel entrance lanes
  const medianGeo = track(new THREE.BoxGeometry(1.35, 0.09, 12.6));
  const medianMesh = new THREE.Mesh(medianGeo, grassMat);
  medianMesh.position.set(-2.0, 0.055, 47.0);
  medianMesh.receiveShadow = true;
  root.add(medianMesh);

  // Security checkpoint gate bar extending across entrance lanes beside #30 Security Pos
  const boomPostGeo = track(new THREE.CylinderGeometry(0.08, 0.1, 0.9, 8));
  const boomPost = new THREE.Mesh(boomPostGeo, stoneTrimMat);
  boomPost.position.set(-4.9, 0.45, 44.0);
  const boomArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.1, 0.08, 0.08)),
    getSolidMat(0xdc2626)
  );
  boomArm.position.set(-3.85, 0.78, 44.0);
  root.add(boomPost, boomArm);

  // Arrival roundabout loop with concentric dashed ring texture
  const ringRoadGeo = track(new THREE.RingGeometry(4.8, 7.6, 48));
  ringRoadGeo.rotateX(-Math.PI / 2);
  const ringRoad = new THREE.Mesh(ringRoadGeo, ringRoadMat);
  ringRoad.position.set(-2, 0.079, 34.5);
  ringRoad.receiveShadow = true;
  root.add(ringRoad);

  // Roundabout lush central lawn island
  const islandGeo = track(new THREE.CircleGeometry(4.75, 36));
  islandGeo.rotateX(-Math.PI / 2);
  const island = new THREE.Mesh(islandGeo, grassMat);
  island.position.set(-2, 0.084, 34.5);
  island.receiveShadow = true;
  root.add(island);

  // Complete circling outskirts road passing outside #3 (Auditorium Dr Franz), #26, and #27 (Gedung BBraun)
  const outerLoop: Array<[number, number]> = [
    [-9, 34.5],
    [-23.5, 32.5],
    [-35.5, 20.5],
    [-35.5, 1.5],
    [-31.5, -2.5],
    [-23.8, -2.5],
    [-22.5, -25.5],
    [-22.5, -50.5],
    [20, -50.5],
    [20, -17.0],
    [31.5, -14.0],
    [31.5, 8],
    [30.5, 26],
    [26.5, 31.8],
    [20.2, 30.8],
  ];
  buildRoadStrip(outerLoop, 2.35, 0.044);

  // Two distinct roads exiting directly from the arrival roundabout into the east grounds:
  // 1. Upper branch: exits top-east of roundabout / entrance plaza, passing in front of #29 Bhineka Building
  buildRoadStrip(
    [
      [3.2, 28.5],
      [8.5, 25.0],
      [15.8, 26.8],
      [20.2, 30.8],
    ],
    2.1,
    0.044
  );

  // 2. Lower branch: exits south-east of roundabout, curving past #28 Parkir Gabungan to fuse with upper branch
  buildRoadStrip(
    [
      [4.8, 36.5],
      [10.5, 35.0],
      [15.5, 33.0],
      [20.2, 30.8],
    ],
    2.1,
    0.044
  );

  // 3. Roundabout east rim connector completing the green triangular island boundary
  buildRoadStrip(
    [
      [3.2, 28.5],
      [4.8, 36.5],
    ],
    2.1,
    0.044
  );

  // 4. Plaza connector from Gapura Bhagawan to the upper branch entrance
  buildRoadStrip(
    [
      [-2.0, 29.5],
      [3.2, 28.5],
    ],
    2.1,
    0.044
  );

  // Clean access lane connecting #28 Parkir Gabungan to the lower branch
  buildRoadStrip(
    [
      [14.5, 39.0],
      [14.5, 33.0],
    ],
    1.85,
    0.041,
    laneMat
  );

  // Angled parking bay with 3 white visitor cars inside the green triangular island along the upper road
  const bayPadGeo = track(new THREE.BoxGeometry(3.6, 0.05, 1.8));
  const bayPad = new THREE.Mesh(bayPadGeo, laneMat);
  bayPad.position.set(15.2, 0.046, 28.2);
  bayPad.rotation.y = -0.22;
  bayPad.receiveShadow = true;
  root.add(bayPad);

  const whiteCarGeo = track(new THREE.BoxGeometry(0.72, 0.36, 1.25));
  const carWhiteMat = getSolidMat(0xf8fafc);
  for (let ci = 0; ci < 3; ci++) {
    const carMesh = new THREE.Mesh(whiteCarGeo, carWhiteMat);
    const offset = (ci - 1) * 1.05;
    carMesh.position.set(
      15.2 + offset * Math.cos(-0.22),
      0.23,
      28.2 - offset * Math.sin(-0.22)
    );
    carMesh.rotation.y = -0.22;
    carMesh.castShadow = true;
    root.add(carMesh);
  }

  // Mid-north cross-campus connector separating academic row from athletic fields
  buildRoadStrip(
    [
      [-22.5, -25.5],
      [20, -25.5],
    ],
    2.1,
    0.044
  );

  // 6. Inner Pedestrian Walkways (clean sunlit stone promenades)
  const buildWalkway = (pts: Array<[number, number]>, width = 1.45) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, z1] = pts[i];
      const [x2, z2] = pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const geo = track(new THREE.BoxGeometry(len + width * 0.5, 0.07, width));
      const mesh = new THREE.Mesh(geo, walkwayMat);
      mesh.position.set((x1 + x2) / 2, 0.052, (z1 + z2) / 2);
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
    [5.5, 22.5],
    [5.5, -0.2],
  ]);
  buildWalkway(
    [
      [3.9, -0.2],
      [3.9, -17.5],
    ],
    1.1
  );
  buildWalkway(
    [
      [9.0, -0.2],
      [9.0, -13.5],
    ],
    1.05
  );
  buildWalkway([
    [-10.5, 22.5],
    [-10.5, -18],
  ]);
  buildWalkway([
    [-17.0, -0.2],
    [23.6, -0.2],
  ]);
  buildWalkway([
    [-10.5, -11],
    [3.9, -11],
  ]);
  // Walkway spurs connecting #33 Pancasila Room to #2–#8 promenade & #34 Pancasila Building to #12
  buildWalkway(
    [
      [-11.8, 11.6],
      [-10.5, 11.6],
    ],
    1.15
  );
  buildWalkway(
    [
      [-15.1, -9.0],
      [-13.0, -9.0],
    ],
    1.0
  );
  // Clean entry spurs to #18 Shop, #17 Klinik, #16 Kitchen PIB & #06 Graha Wiyata
  buildWalkway(
    [
      [3.9, -3.5],
      [5.2, -3.5],
    ],
    1.05
  );
  buildWalkway(
    [
      [3.9, -8.5],
      [5.2, -8.5],
    ],
    1.05
  );
  buildWalkway(
    [
      [3.9, -13.5],
      [5.2, -13.5],
    ],
    1.05
  );
  buildWalkway(
    [
      [14.2, -0.2],
      [14.2, -6.5],
    ],
    1.25
  );
  buildWalkway([
    [5.5, 9.6],
    [21.4, 9.6],
  ]);
  buildWalkway([
    [-10.5, 17],
    [-28.5, 17],
  ]);
  buildWalkway([
    [6, 22.5],
    [8.2, 24.8],
  ]);

  // White pedestrian stone promenade squeezing between Lecture Hall (#33) and West Toilet (#15)
  buildWalkway(
    [
      [-16.4, 17.0],
      [-17.25, 11.5],
      [-17.25, 3.0],
      [-17.0, -0.2],
    ],
    1.25
  );

  // Crisp garden hedge bordering south side of #29 Bhineka Building above the upper road branch
  const audHedge = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.8, 0.46, 0.5)),
    getSolidMat(0x4b8f29)
  );
  audHedge.position.set(12.6, 0.23, 23.65);
  audHedge.castShadow = true;
  audHedge.receiveShadow = true;
  root.add(audHedge);

  // 7. Evacuation Routes Overlay Group (Jalur Evakuasi Kota = Red, Kawasan = Orange)
  const evacuationGroup = new THREE.Group();
  const redEvacMat = track(
    new THREE.MeshBasicMaterial({ color: 0xb91c1c, transparent: true, opacity: 0.78 })
  );
  const orangeEvacMat = track(
    new THREE.MeshBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.8 })
  );

  const addEvacPath = (pts: Array<[number, number]>, mat: THREE.Material) => {
    const curvePts = pts.map(([x, z]) => new THREE.Vector3(x, 0.095, z));
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < curvePts.length - 1; i++) {
      path.add(new THREE.LineCurve3(curvePts[i], curvePts[i + 1]));
    }
    const tubeGeo = track(new THREE.TubeGeometry(path, Math.max(12, pts.length * 4), 0.14, 6, false));
    const mesh = new THREE.Mesh(tubeGeo, mat);
    evacuationGroup.add(mesh);
  };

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
      [5.5, -0.2],
      [3.9, -0.2],
      [3.9, -11],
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
  addEvacPath(outerLoop, orangeEvacMat);
  addEvacPath(
    [
      [20.2, 30.8],
      [15.5, 33.0],
      [10.5, 35.0],
      [4.8, 36.5],
    ],
    orangeEvacMat
  );
  root.add(evacuationGroup);

  // 8. 4 Assembly Points (Titik Kumpul)
  const assemblyTex = track(createAssemblyPadTexture());
  assemblyTex.anisotropy = maxAnisotropy;
  const assemblyMat = track(
    new THREE.MeshStandardMaterial({ map: assemblyTex, roughness: 0.55, metalness: 0.04 })
  );
  const assemblyCoords: Array<[number, number]> = [
    [-27.5, 4.5],
    [-2.5, -23.5],
    [34.2, -2.5],
    [8.0, 38.0],
  ];
  assemblyCoords.forEach(([ax, az]) => {
    const padGeo = track(new THREE.BoxGeometry(3.2, 0.14, 3.2));
    const pad = new THREE.Mesh(padGeo, assemblyMat);
    pad.position.set(ax, 0.1, az);
    pad.castShadow = true;
    pad.receiveShadow = true;
    root.add(pad);
  });



  // 9. Build All Campus Buildings with Textured Roofs, Facades & Props
  const createBuildingGroup = (b: Building, posX: number, posZ: number, registerRef: boolean) => {
    const spec = BUILDING_SPECS[b.id] || {
      id: b.id,
      w: 4.0,
      d: 4.0,
      h: 2.0,
      style: 'standard' as const,
      roofColor: 0x6b4423,
    };

    const g = new THREE.Group();
    g.position.set(posX, 0, posZ);
    if (spec.rotationY) {
      g.rotation.y = spec.rotationY;
    }
    g.userData.buildingId = b.id;

    const roofMat = getRoofMat(spec.roofColor ?? 0x6b4423);
    const localWallMat = spec.wallColor ? getSolidMat(spec.wallColor) : wallMat;
    let anchorHeight = spec.h + 1.5;
    let customHitBoxesAdded = false;

    const makeWallMesh = (ww: number, wh: number, wd: number, twoStory = true) => {
      const wGeo = track(new THREE.BoxGeometry(ww, wh, wd));
      if (!spec.wallColor) {
        scaleWallBoxUvs(wGeo, ww, wh, wd, twoStory);
      }
      const m = new THREE.Mesh(wGeo, localWallMat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    if (spec.style === 'gapura') {
      // Balinese Red-Brick & Sandstone Candi Bentar split gate + grand white staircase
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.28, spec.d)),
        sandstoneMat
      );
      plinth.position.y = 0.14;
      plinth.receiveShadow = true;
      g.add(plinth);

      // Grand stepped white staircase descending southward toward roundabout
      for (let s = 0; s < 3; s++) {
        const step = new THREE.Mesh(
          track(new THREE.BoxGeometry(3.8 + s * 0.45, 0.11, 0.75)),
          stairMat
        );
        step.position.set(0, 0.22 - s * 0.07, 1.35 + s * 0.65);
        step.receiveShadow = true;
        step.castShadow = true;
        g.add(step);
      }

      // Twin red-brick & carved sandstone tiered gate towers
      [-1.65, 1.65].forEach((offsetX) => {
        for (let tier = 0; tier < 5; tier++) {
          const tw = 1.65 - tier * 0.23;
          const td = 1.55 - tier * 0.2;
          const th = 0.64;
          const block = new THREE.Mesh(
            track(new THREE.BoxGeometry(tw, th, td)),
            tier % 2 === 0 ? redBrickMat : sandstoneMat
          );
          block.position.set(offsetX, 0.28 + tier * th + th / 2, 0);
          block.castShadow = true;
          block.receiveShadow = true;
          g.add(block);
        }
      });
      anchorHeight = 4.0;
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

      const core = makeWallMesh(spec.w * 0.82, 1.55, spec.d * 0.82, true);
      core.position.y = 0.45 + 0.775;
      g.add(core);

      const roof1 = createPitchedRoof(spec.w * 1.03, spec.d * 1.03, 1.25, roofMat);
      roof1.position.y = 1.95;
      const roof2 = createPitchedRoof(spec.w * 0.64, spec.d * 0.64, 1.15, roofMat);
      roof2.position.y = 2.85;
      g.add(roof1, roof2);
      anchorHeight = 4.6;
    } else if (spec.style === 'courtyard') {
      // 4-wing courtyard building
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
        const wall = makeWallMesh(ww, wingH, wd, spec.h >= 2.2);
        wall.position.set(wx, 0.26 + wingH / 2, wz);
        g.add(wall);

        const roof = createPitchedRoof(ww + 0.38, wd + 0.38, 0.8, roofMat);
        roof.position.set(wx, 0.26 + wingH, wz);
        g.add(roof);
      };

      addWing(0, -spec.d / 2 + wingT / 2, spec.w, wingT);
      addWing(0, spec.d / 2 - wingT / 2, spec.w, wingT);
      addWing(-spec.w / 2 + wingT / 2, 0, wingT, spec.d - wingT * 1.6);
      addWing(spec.w / 2 - wingT / 2, 0, wingT, spec.d - wingT * 1.6);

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

      const body = makeWallMesh(spec.w * 0.9, spec.h * 0.68, spec.d * 0.78, true);
      body.position.y = 0.3 + (spec.h * 0.68) / 2;
      g.add(body);

      const roof = createPitchedRoof(spec.w * 1.03, spec.d * 1.03, 1.08, roofMat);
      roof.position.y = 0.3 + spec.h * 0.68;
      g.add(roof);
      anchorHeight = spec.h + 1.5;
    } else if (spec.style === 'ricefield') {
      // Stepped emerald green subak ricefield terraces with bund texture + bamboo bale
      const riceMat = track(
        new THREE.MeshStandardMaterial({
          map: riceTex,
          color: 0xffffff,
          roughness: 0.88,
          metalness: 0.02,
        })
      );
      for (let t = 0; t < 4; t++) {
        const terrace = new THREE.Mesh(
          track(new THREE.BoxGeometry(spec.w - t * 1.4, 0.22, spec.d - t * 1.1)),
          riceMat
        );
        terrace.position.set(-t * 0.3, 0.11 + t * 0.16, t * 0.2);
        terrace.receiveShadow = true;
        terrace.castShadow = true;
        g.add(terrace);
      }
      const baleBase = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.6, 0.25, 2.4)),
        stoneTrimMat
      );
      baleBase.position.set(2.2, 0.65, -1.2);
      const balePosts = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.0, 0.85, 1.8)),
        plainStuccoMat
      );
      balePosts.position.set(2.2, 1.1, -1.2);
      const baleRoof = createPitchedRoof(3.1, 2.9, 1.0, getRoofMat(0x784e28));
      baleRoof.position.set(2.2, 1.52, -1.2);
      g.add(baleBase, balePosts, baleRoof);
      anchorHeight = 2.6;
    } else if (spec.style === 'plaza') {
      // Natah Nusantara (#32) plain ceremonial green field
      const outer = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w, 0.08, spec.d)),
        walkwayMat
      );
      outer.position.y = 0.04;
      outer.receiveShadow = true;
      g.add(outer);

      const plainField = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w - 0.9, 0.11, spec.d - 0.9)),
        grassMat
      );
      plainField.position.y = 0.065;
      plainField.receiveShadow = true;
      g.add(plainField);

      // Ceremonial flag post with stepped pedestal & Indonesian Merah-Putih flag
      const flagPostGroup = new THREE.Group();
      flagPostGroup.position.set(0, 0.065, 0);

      // Tiered ceremonial stone pedestal
      const pedBase = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.6, 0.12, 1.6)),
        stoneTrimMat
      );
      pedBase.position.y = 0.06;
      pedBase.receiveShadow = true;

      const pedTop = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.1, 0.12, 1.1)),
        stairMat
      );
      pedTop.position.y = 0.18;
      pedTop.receiveShadow = true;

      const socket = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.24, 0.32, 0.22, 12)),
        stoneTrimMat
      );
      socket.position.y = 0.35;
      socket.castShadow = true;

      // Tall slender flag post
      const poleGeo = track(new THREE.CylinderGeometry(0.04, 0.055, 4.8, 10));
      const pole = new THREE.Mesh(poleGeo, stairMat);
      pole.position.y = 2.75;
      pole.castShadow = true;

      // Golden finial sphere at top of post
      const finial = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.08, 12, 12)),
        getSolidMat(0xf59e0b)
      );
      finial.position.y = 5.18;

      // Indonesian Merah-Putih Flag fluttering proudly
      const flagRed = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.1, 0.35, 0.03)),
        getSolidMat(0xdc2626)
      );
      flagRed.position.set(0.58, 4.90, 0);
      flagRed.castShadow = true;

      const flagWhite = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.1, 0.35, 0.03)),
        getSolidMat(0xffffff)
      );
      flagWhite.position.set(0.58, 4.55, 0);
      flagWhite.castShadow = true;

      flagPostGroup.add(pedBase, pedTop, socket, pole, finial, flagRed, flagWhite);
      g.add(flagPostGroup);
      anchorHeight = 2.4;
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

      // Miniature yellow campus shuttle buses & parked cars matching reference diagram
      const busMat = getSolidMat(0xeab308);
      const busGlassMat = glassBandMat;
      const carColors = [0x3b82f6, 0xeef2ff, 0x10b981, 0xf59e0b];
      [
        [-2.4, -2.0],
        [-2.4, -0.5],
        [-2.4, 1.0],
      ].forEach(([bx, bz]) => {
        const busBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.56, 0.78)), busMat);
        busBody.position.set(bx, 0.42, bz);
        busBody.castShadow = true;
        const busWin = new THREE.Mesh(track(new THREE.BoxGeometry(1.8, 0.22, 0.81)), busGlassMat);
        busWin.position.set(bx, 0.5, bz);
        g.add(busBody, busWin);
      });
      [
        [2.3, -2.4],
        [2.3, -1.1],
        [2.3, 0.2],
        [2.3, 1.5],
      ].forEach(([cx, cz], ci) => {
        const car = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.25, 0.36, 0.68)),
          getSolidMat(carColors[ci % carColors.length])
        );
        car.position.set(cx, 0.32, cz);
        car.castShadow = true;
        g.add(car);
      });

      anchorHeight = 1.9;
    } else if (spec.style === 'lecture-hall') {
      // 3-segment Lecture Hall complex beside #15 Toilet & behind #3 Auditorium:
      // Pancasila Room (east facing #2–#8 promenade), B Hall (north-east), S Hall (west across tiny road)
      const addSegment = (
        dx: number,
        dz: number,
        sw: number,
        sh: number,
        sd: number,
        roofHex: number,
        eastPorch = false
      ) => {
        const segBase = new THREE.Mesh(track(new THREE.BoxGeometry(sw, 0.24, sd)), stoneTrimMat);
        segBase.position.set(dx, 0.12, dz);
        segBase.receiveShadow = true;
        segBase.castShadow = true;
        const segWalls = makeWallMesh(sw * 0.92, sh * 0.7, sd * 0.92, false);
        segWalls.position.set(dx, 0.24 + (sh * 0.7) / 2, dz);
        const segRoof = createPitchedRoof(sw * 1.03, sd * 1.03, 0.88, getRoofMat(roofHex));
        segRoof.position.set(dx, 0.24 + sh * 0.7, dz);
        g.add(segBase, segWalls, segRoof);

        if (eastPorch) {
          const steps = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.85, 0.22, 2.2)),
            stairMat
          );
          steps.position.set(dx + sw * 0.5 + 0.3, 0.11, dz);
          steps.receiveShadow = true;
          const portico = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.95, 0.16, 2.4)),
            getRoofMat(roofHex)
          );
          portico.position.set(dx + sw * 0.5 + 0.32, 1.46, dz);
          portico.castShadow = true;
          g.add(steps, portico);
        }

        const segHit = new THREE.Mesh(
          track(new THREE.BoxGeometry(sw + 0.6, 2.8, sd + 0.6)),
          track(new THREE.MeshBasicMaterial({ visible: false }))
        );
        segHit.position.set(dx, 1.4, dz);
        segHit.userData.buildingId = b.id;
        segHit.layers.set(1);
        g.add(segHit);
        clickableMeshes.push(segHit);
      };

      // 1. Pancasila Room facing east onto the road between #2 Main Lobby & #8 VVIP
      addSegment(0.6, 3.1, 3.4, 2.1, 5.2, 0xc2aa7d, true);
      // 2. B Hall (east of the tiny road squeezing to Pancasila Building)
      addSegment(0.0, -3.5, 3.4, 2.1, 4.4, 0x6b4423, false);
      // Stone courtyard link between Pancasila Room and B Hall
      const breezeway = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 0.12, 2.2)),
        walkwayMat
      );
      breezeway.position.set(0.3, 0.06, -0.2);
      breezeway.receiveShadow = true;
      g.add(breezeway);
      // 3. S Hall (west of the tiny road, behind Auditorium & north of Toilet #15)
      addSegment(-6.6, -2.3, 4.4, 2.1, 6.4, 0x6b4423, false);

      customHitBoxesAdded = true;
      anchorHeight = 3.5;
    } else if (spec.style === 'barn') {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.25, spec.d)), stoneTrimMat);
      base.position.y = 0.125;
      const core = makeWallMesh(spec.w * 0.94, 0.9, spec.d * 0.72, false);
      core.position.y = 0.7;
      const roof = createPitchedRoof(spec.w * 1.03, spec.d * 1.05, 0.95, roofMat);
      roof.position.y = 1.15;
      g.add(base, core, roof);
      anchorHeight = 2.7;
    } else if (spec.style === 'utility') {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.2, spec.d)), stoneTrimMat);
      base.position.y = 0.1;
      const body = makeWallMesh(spec.w * 0.92, spec.h * 0.78, spec.d * 0.92, false);
      body.position.y = 0.2 + (spec.h * 0.78) / 2;
      const roof = createPitchedRoof(spec.w * 1.02, spec.d * 1.02, 0.62, roofMat);
      roof.position.y = 0.2 + spec.h * 0.78;
      g.add(base, body, roof);
      anchorHeight = spec.h + 1.2;
    } else {
      // Standard academic/hospitality block with pitched tiled roof & windowed stucco walls
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(spec.w, 0.24, spec.d)), stoneTrimMat);
      base.position.y = 0.12;
      const body = makeWallMesh(spec.w * 0.92, spec.h * 0.7, spec.d * 0.92, spec.h >= 1.9);
      body.position.y = 0.24 + (spec.h * 0.7) / 2;
      const roof = createPitchedRoof(spec.w * 1.03, spec.d * 1.03, 0.92, roofMat);
      roof.position.y = 0.24 + spec.h * 0.7;
      g.add(base, body, roof);
      anchorHeight = spec.h + 1.3;
    }

    // Selection Ring on ground around building
    const ringRadius = spec.style === 'lecture-hall' ? 4.4 : Math.max(spec.w, spec.d) * 0.62 + 0.6;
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
    if (spec.style === 'lecture-hall') {
      ringMesh.position.set(0.2, 0.14, 0.2);
    }
    g.add(ringMesh);

    // Invisible simplified raycast hit box for effortless picking
    if (!customHitBoxesAdded) {
      const hitBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(spec.w + 0.8, Math.max(2.6, spec.h + 1.2), spec.d + 0.8)),
        track(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitBox.position.y = Math.max(1.3, spec.h / 2);
      hitBox.userData.buildingId = b.id;
      hitBox.layers.set(1);
      g.add(hitBox);
      clickableMeshes.push(hitBox);
    }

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

  // 10. Lush Multi-Puff Instanced Tropical Trees + Entrance Boulevard Avenue
  const treePositions: Array<[number, number]> = [
    // East slope trees (beside Dormitories & Auditorium, clear of outer road & container cafe space)
    [24, 16], [28, 17], [24, 19], [26.5, 20.5], [22.5, 22],
    [28.5, 8], [26.5, 6], [29, 3], [29.2, 0],
    // West grove & around Auditorium / Lecture Hall (clear of S Hall, B Hall, tiny road & outer west road)
    [-25.5, 5.5], [-25.5, 9.0], [-21.5, 19.5], [-25.0, 21.0],
    [-22, 22], [-27, 23], [-21, 25], [-31.8, 20], [-31.8, 7],
    // Around ponds & upper-left garden
    [-16.5, -16], [-17.5, -20], [-16, -24], [-12, -24], [-11, -15],
    [-15.5, 37.5], [-14.5, 42.5], [-8.5, 43.2],
    // North of Graha Wiyata / Office PIB / Agricultural & Mini Lake zone
    [12, -15.5], [15.5, -15.5], [19.5, -15.5], [23, -19.5], [27.5, -18.5],
    [-12.2, -31.8], [5.8, -31.2], [-4.0, -38.8],
    [-14, -46], [-10, -48], [-4, -48], [10, -47.5], [15, -45],
    // South-east around Parkir, BBraun & branched triangle median
    [9.5, 29.0], [12.2, 29.8], [15.0, 30.8],
    [19.5, 25.0], [29.5, 31], [19.5, 33.2], [23.5, 33.8],
    [20.0, 45.2], [11.2, 46.8],
    // Parallel entrance boulevard: outer sides & central green median (clear of #30 Security Pos)
    [-7.5, 48.5], [-7.5, 52],
    [2.3, 41.5], [2.3, 45.2], [2.3, 49], [2.3, 52],
    [-2.0, 42.5], [-2.0, 46.8], [-2.0, 51.0],
    [-10.5, 29.2], [3.5, 27.5],
    // Central courtyard accent palms
    [-7.5, 8], [3.5, 8], [-7.5, 17], [3.5, 17],
  ];

  const trunkGeo = track(new THREE.CylinderGeometry(0.11, 0.17, 1.05, 6));
  trunkGeo.translate(0, 0.52, 0);
  const trunkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.9, metalness: 0.0 })
  );

  // Merge 3 soft rounded puffs into one rich diorama tree crown
  const puffMain = track(new THREE.IcosahedronGeometry(0.68, 1));
  puffMain.translate(0, 1.48, 0);
  const puffLeft = track(new THREE.IcosahedronGeometry(0.5, 1));
  puffLeft.translate(-0.36, 1.28, 0.18);
  const puffRight = track(new THREE.IcosahedronGeometry(0.48, 1));
  puffRight.translate(0.34, 1.32, -0.2);

  const canopyGeo = track(mergeCanopyGeometries([puffMain, puffLeft, puffRight]));
  const canopyMat = track(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.0 })
  );

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treePositions.length);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();
  const leafPalette = [0x4e9f2e, 0x62b53b, 0x3f8724, 0x77c446];

  treePositions.forEach(([tx, tz], i) => {
    const scale = 0.86 + ((i * 37) % 32) / 100;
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

  // 12. Container-Cafe, Small Parking Lot, Coffee Tables & Long Gazebo near Dormitory Entrance
  const containerGroup = new THREE.Group();
  containerGroup.position.set(25.5, 0, 1.8);
  const containerMat = track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.35 }));
  const containerRoofMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.2 }));
  const containerBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 1.1, 1.2)), containerMat);
  containerBody.position.y = 0.55;
  containerBody.castShadow = true;
  containerBody.receiveShadow = true;
  const containerRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.08, 1.3)), containerRoofMat);
  containerRoof.position.y = 1.14;
  containerRoof.castShadow = true;
  const containerAwning = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 0.05, 0.8)), getSolidMat(0xf97316));
  containerAwning.position.set(0, 0.85, 0.7);
  containerAwning.rotation.x = -0.15;
  containerGroup.add(containerBody, containerRoof, containerAwning);
  root.add(containerGroup);

  // Small Coffee Tables & Stools near Container Cafe
  [
    [22.8, 1.2],
    [22.8, 3.2],
  ].forEach(([tx, tz]) => {
    const tableTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12)), woodBridgeMat);
    tableTop.position.set(tx, 0.52, tz);
    tableTop.castShadow = true;
    const tableLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8)), stoneTrimMat);
    tableLeg.position.set(tx, 0.25, tz);
    root.add(tableTop, tableLeg);

    [-0.55, 0.55].forEach((offsetZ) => {
      const stool = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.42, 8)), getSolidMat(0x1e293b));
      stool.position.set(tx + 0.65, 0.21, tz + offsetZ);
      stool.castShadow = true;
      root.add(stool);
    });
  });



  // Two smaller gazebos in front of container, turned 90 degrees left and scaled smaller
  [23.8, 27.2].forEach((gz) => {
    const smallGazebo = new THREE.Group();
    smallGazebo.position.set(25.5, 0, gz);
    smallGazebo.rotation.y = -Math.PI / 2;
    const gDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.16, 1.4)), woodBridgeMat);
    gDeck.position.y = 0.08;
    gDeck.receiveShadow = true;
    gDeck.castShadow = true;
    const gRoof = createPitchedRoof(2.8, 1.6, 0.75, getRoofMat(0x754c29));
    gRoof.position.y = 0.8;
    [-1.1, 1.1].forEach((px) => {
      [-0.55, 0.55].forEach((pz) => {
        const gPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 6)), woodBridgeMat);
        gPost.position.set(px, 0.44, pz);
        gPost.castShadow = true;
        smallGazebo.add(gPost);
      });
    });
    smallGazebo.add(gDeck, gRoof);
    root.add(smallGazebo);
  });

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
