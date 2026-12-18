import { Building } from '../types';

interface GraphNode {
  id: string;
  x: number;
  z: number;
  label?: string;
}

export interface ComputedRoute {
  origin: Building;
  destination: Building;
  points: Array<[number, number]>;
  distanceMeters: number;
  walkMinutes: number;
  viaSummary: string;
  summary: string;
  sameBuilding: boolean;
}

// Calibration: 1 world unit ≈ 4.2 meters; average campus stroll ≈ 72 m/min
const METERS_PER_UNIT = 4.2;
const WALK_METERS_PER_MIN = 72;

// Intersection nodes along campus walkways and perimeter roads
const INTERSECTION_NODES: GraphNode[] = [
  // South Entrance & Plaza
  { id: 'n-highway-gate', x: -2, z: 43.5, label: 'Main Driveway' },
  { id: 'n-roundabout-s', x: -2, z: 39, label: 'Arrival Loop' },
  { id: 'n-roundabout-e', x: 4.8, z: 36.5, label: 'Roundabout South-East Exit' },
  { id: 'n-roundabout-ne', x: 3.2, z: 28.5, label: 'Roundabout North-East Exit' },
  { id: 'n-roundabout-w', x: -9, z: 34.5, label: 'South-West Loop' },
  { id: 'n-gate-front', x: -2, z: 29.5, label: 'Gapura Bhagawan Plaza' },

  // Main Lobby & South Promenade
  { id: 'n-lobby-front', x: -2, z: 22.5, label: 'Gedung Lobby Promenade' },
  { id: 'n-lobby-w', x: -10.5, z: 22.5, label: 'West Courtyard Path' },
  { id: 'n-lobby-e', x: 5.5, z: 22.5, label: 'East Courtyard Path' },

  // Natah Nusantara Central Courtyard Cross-walkways
  { id: 'n-natah-center', x: -2, z: 12.5, label: 'Natah Nusantara' },
  { id: 'n-natah-w', x: -10.5, z: 12.5, label: 'Natah West Promenade' },
  { id: 'n-natah-e', x: 5.5, z: 12.5, label: 'Natah East Promenade' },

  // West Courtyard & Auditorium Dr Franz / Lecture Hall Wing
  { id: 'n-bhineka-jct', x: -10.5, z: 17, label: 'West Wing Junction' },
  { id: 'n-lecture-east', x: -10.5, z: 11.6, label: 'Pancasila Room Frontage' },
  { id: 'n-tiny-road-s', x: -16.4, z: 17, label: 'West Toilet Junction' },
  { id: 'n-west-toilet-jct', x: -19, z: 17, label: 'West Restroom Path' },
  { id: 'n-bhineka-front', x: -27.5, z: 12, label: 'Pancasila & Auditorium Path' },
  { id: 'n-tiny-road-mid', x: -17.25, z: 6.2, label: 'S Hall & B Hall Lane' },
  { id: 'n-tiny-road-n', x: -17.0, z: -0.2, label: 'Pancasila Building Approach' },

  // East Courtyard (Bhineka Building & Dormitories)
  { id: 'n-aud-jct', x: 5.5, z: 19, label: 'Bhineka Building Walkway' },
  { id: 'n-dorm-jct', x: 12.6, z: 9.6, label: 'Dormitory Walkway' },
  { id: 'n-dorm2-jct', x: 21.4, z: 9.6, label: 'East Residential Path' },

  // Central VVIP Spine (between Natah & Academic Row)
  { id: 'n-vvip-center', x: -2.5, z: 2.5, label: 'VVIP Nusantara Pavilion' },
  { id: 'n-spine-w', x: -10.5, z: -0.2, label: 'West Academic Spine' },
  { id: 'n-spine-c', x: -2, z: -0.2, label: 'Central Academic Spine' },
  { id: 'n-spine-mid', x: 3.9, z: -0.2, label: 'Central Corridor' },
  { id: 'n-spine-e', x: 5.5, z: -0.2, label: 'East Academic Spine' },
  { id: 'n-graha-jct', x: 14.2, z: -0.2, label: 'Graha Wiyata Promenade' },
  { id: 'n-pib-jct', x: 23.6, z: -0.2, label: 'Office PIB Promenade' },

  // Academic & Lab Corridor
  { id: 'n-canteen-jct', x: -10.5, z: -5.5, label: 'West Academic Wing' },
  { id: 'n-dosen-jct', x: -10.5, z: -11, label: 'North-West Lab Corridor' },
  { id: 'n-lab-bcps-jct', x: -4, z: -11, label: 'North Lab Corridor' },
  { id: 'n-lab-toilet-jct', x: 1.5, z: -11, label: 'North Lab Corridor' },
  { id: 'n-lab-e-jct', x: 3.9, z: -11, label: 'North-East Lab Corridor' },
  { id: 'n-shop-jct', x: 3.9, z: -3.5, label: 'Campus Shop Walkway' },
  { id: 'n-klinik-jct', x: 3.9, z: -8.5, label: 'Klinik & Lab Walkway' },
  { id: 'n-kitchen-pib-jct', x: 3.9, z: -13.5, label: 'Kitchen PIB Walkway' },
  { id: 'n-receiving-jct', x: 3.9, z: -17.5, label: 'North Service Walkway' },

  // Outer Perimeter Loop Road (West, North, East)
  { id: 'n-perim-sw', x: -23.5, z: 32.5, label: 'South-West Perimeter Road' },
  { id: 'n-perim-w1', x: -34.5, z: 23, label: 'West Perimeter Road' },
  { id: 'n-perim-w2', x: -35.5, z: 1.5, label: 'West Perimeter Road' },
  { id: 'n-perim-w-corner', x: -31.5, z: -2.5, label: 'North-West Corner Road' },
  { id: 'n-perim-nw1', x: -23.8, z: -2.5, label: 'North-West Perimeter Road' },
  { id: 'n-perim-nw2', x: -22.5, z: -25.5, label: 'North Lagoon Road' },
  { id: 'n-perim-nc', x: 1.5, z: -25.5, label: 'North Stadium Road' },
  { id: 'n-perim-ne', x: 20, z: -25.5, label: 'North-East Service Road' },
  { id: 'n-perim-ne-s', x: 20, z: -17.0, label: 'North-East Utility Turn' },
  { id: 'n-perim-workshop', x: 20, z: -37, label: 'North-East Workshop Road' },
  { id: 'n-perim-top-e', x: 20, z: -50.5, label: 'North Service Road' },
  { id: 'n-perim-top-c', x: 8, z: -50.5, label: 'North Athletic Boundary' },
  { id: 'n-perim-top-w', x: -22.5, z: -50.5, label: 'North-West Athletic Road' },
  { id: 'n-perim-e1', x: 31.5, z: -14.0, label: 'East Utility Road' },
  { id: 'n-perim-e2', x: 31.2, z: 8, label: 'East Perimeter Road' },
  { id: 'n-perim-se', x: 30.5, z: 26, label: 'South-East Perimeter Road' },
  { id: 'n-perim-bbraun-s', x: 26.5, z: 31.8, label: 'BBraun Outer Loop' },
  { id: 'n-bbraun-fuse', x: 20.2, z: 30.8, label: 'South-East Junction' },
  { id: 'n-fork-upper', x: 8.5, z: 25.0, label: 'Bhineka South Road' },
  { id: 'n-fork-upper-mid', x: 15.8, z: 26.8, label: 'Bhineka Bypass Road' },
  { id: 'n-fork-lower', x: 10.5, z: 35.0, label: 'Parking Frontage Road' },
  { id: 'n-parking-entry', x: 14.5, z: 33.0, label: 'Parking Access' },
];

// Undirected walkway & perimeter road connections
const BASE_EDGES: Array<[string, string]> = [
  // Entrance & roundabout
  ['n-highway-gate', 'n-roundabout-s'],
  ['n-roundabout-s', 'n-gate-front'],
  ['n-roundabout-s', 'n-roundabout-e'],
  ['n-roundabout-s', 'n-roundabout-w'],
  ['n-roundabout-e', 'n-roundabout-ne'],
  ['n-gate-front', 'n-roundabout-ne'],
  ['n-roundabout-w', 'n-gate-front'],
  ['n-roundabout-ne', 'n-fork-upper'],
  ['n-roundabout-e', 'n-fork-lower'],
  ['n-roundabout-w', 'n-perim-sw'],

  // Gate -> Lobby -> Natah -> VVIP -> Spine
  ['n-gate-front', 'n-lobby-front'],
  ['n-lobby-front', 'n-lobby-w'],
  ['n-lobby-front', 'n-lobby-e'],
  ['n-lobby-front', 'n-natah-center'],
  ['n-natah-center', 'n-natah-w'],
  ['n-natah-center', 'n-natah-e'],
  ['n-natah-center', 'n-vvip-center'],
  ['n-vvip-center', 'n-spine-c'],

  // West Courtyard Spine & Tiny S/B Hall Lane
  ['n-lobby-w', 'n-bhineka-jct'],
  ['n-bhineka-jct', 'n-lecture-east'],
  ['n-lecture-east', 'n-natah-w'],
  ['n-natah-w', 'n-spine-w'],
  ['n-bhineka-jct', 'n-tiny-road-s'],
  ['n-tiny-road-s', 'n-west-toilet-jct'],
  ['n-west-toilet-jct', 'n-bhineka-front'],
  ['n-tiny-road-s', 'n-tiny-road-mid'],
  ['n-tiny-road-mid', 'n-tiny-road-n'],
  ['n-tiny-road-n', 'n-spine-w'],

  // East Courtyard Spine
  ['n-lobby-e', 'n-aud-jct'],
  ['n-aud-jct', 'n-natah-e'],
  ['n-natah-e', 'n-spine-e'],
  ['n-lobby-e', 'n-dorm-jct'],
  ['n-dorm-jct', 'n-dorm2-jct'],

  // Central Academic Spine (East-West)
  ['n-spine-w', 'n-spine-c'],
  ['n-spine-c', 'n-spine-mid'],
  ['n-spine-mid', 'n-spine-e'],
  ['n-spine-e', 'n-graha-jct'],
  ['n-graha-jct', 'n-pib-jct'],

  // West Academic & Lab Corridor
  ['n-spine-w', 'n-canteen-jct'],
  ['n-canteen-jct', 'n-dosen-jct'],
  ['n-dosen-jct', 'n-lab-bcps-jct'],
  ['n-lab-bcps-jct', 'n-lab-toilet-jct'],
  ['n-lab-toilet-jct', 'n-lab-e-jct'],
  ['n-spine-c', 'n-lab-bcps-jct'],

  // Centralized Academic & Clinic Corridor (#18, #17, #16)
  ['n-spine-mid', 'n-shop-jct'],
  ['n-shop-jct', 'n-klinik-jct'],
  ['n-klinik-jct', 'n-lab-e-jct'],
  ['n-lab-e-jct', 'n-kitchen-pib-jct'],
  ['n-kitchen-pib-jct', 'n-receiving-jct'],

  // Connect inner campus to outer perimeter loop
  ['n-spine-w', 'n-perim-nw1'],
  ['n-dosen-jct', 'n-perim-nw1'],
  ['n-receiving-jct', 'n-perim-nc'],
  ['n-pib-jct', 'n-perim-e2'],
  ['n-dorm2-jct', 'n-perim-e2'],
  ['n-bhineka-front', 'n-perim-w1'],

  // Outer Perimeter Loop
  ['n-perim-sw', 'n-perim-w1'],
  ['n-perim-w1', 'n-perim-w2'],
  ['n-perim-w2', 'n-perim-w-corner'],
  ['n-perim-w-corner', 'n-perim-nw1'],
  ['n-perim-nw1', 'n-perim-nw2'],
  ['n-perim-nw2', 'n-perim-nc'],
  ['n-perim-nc', 'n-perim-ne'],
  ['n-perim-nw2', 'n-perim-top-w'],
  ['n-perim-top-w', 'n-perim-top-c'],
  ['n-perim-top-c', 'n-perim-top-e'],
  ['n-perim-top-e', 'n-perim-workshop'],
  ['n-perim-workshop', 'n-perim-ne'],
  ['n-perim-ne', 'n-perim-ne-s'],
  ['n-perim-ne-s', 'n-perim-e1'],
  ['n-perim-e1', 'n-perim-e2'],
  ['n-perim-e2', 'n-perim-se'],
  ['n-perim-se', 'n-perim-bbraun-s'],
  ['n-perim-bbraun-s', 'n-bbraun-fuse'],
  ['n-fork-upper', 'n-fork-upper-mid'],
  ['n-fork-upper-mid', 'n-bbraun-fuse'],
  ['n-fork-lower', 'n-parking-entry'],
  ['n-parking-entry', 'n-bbraun-fuse'],
  ['n-lobby-e', 'n-fork-upper'],
];

// Each building connects to its real walkway entrance junction(s)
const BUILDING_ACCESS_LINKS: Record<string, string[]> = {
  'gapura-bhagawan': ['n-gate-front'],
  'main-lobby': ['n-lobby-front'],
  auditorium: ['n-bhineka-front'],
  dormitory: ['n-dorm-jct'],
  'dormitory-2': ['n-dorm2-jct'],
  'graha-wiyata': ['n-graha-jct'],
  'office-pib': ['n-pib-jct'],
  'gedung-vvip': ['n-vvip-center'],
  library: ['n-spine-c', 'n-shop-jct'],
  cafelab: ['n-spine-c', 'n-canteen-jct'],
  canteen: ['n-canteen-jct'],
  'ruang-dosen': ['n-dosen-jct'],
  'praktikal-lab': ['n-dosen-jct', 'n-lab-bcps-jct'],
  'kitchen-lab-bcps': ['n-lab-bcps-jct'],
  toilet: ['n-lab-toilet-jct'],
  'kitchen-lab-pib': ['n-kitchen-pib-jct'],
  'klinik-cromalab': ['n-klinik-jct'],
  shop: ['n-shop-jct'],
  genset: ['n-dosen-jct', 'n-perim-nw2'],
  'receiving-pib': ['n-receiving-jct', 'n-perim-nc'],
  'gedung-genset': ['n-perim-e1'],
  'gedung-pompa': ['n-perim-e1'],
  'garasi-alat-berat': ['n-perim-ne', 'n-perim-e1'],
  'gudang-workshop': ['n-perim-workshop'],
  'gudang-umum': ['n-perim-top-e'],
  'kandang-sapi': ['n-perim-top-c'],
  'gedung-bbraun': ['n-perim-se', 'n-perim-bbraun-s'],
  'parkir-gabungan': ['n-parking-entry'],
  'gedung-bhineka': ['n-aud-jct'],
  'security-pos': ['n-highway-gate'],
  ricefield: ['n-roundabout-w', 'n-perim-sw'],
  'natah-nusantara': ['n-natah-center'],
  'lecture-hall': ['n-lecture-east', 'n-tiny-road-mid'],
  'pancasila-building': ['n-bhineka-front'],
};

function simplifyPoints(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length <= 2) return pts;
  const out: Array<[number, number]> = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) < 0.05) continue;
    const dx1 = curr[0] - prev[0];
    const dz1 = curr[1] - prev[1];
    const dx2 = next[0] - curr[0];
    const dz2 = next[1] - curr[1];
    const l1 = Math.hypot(dx1, dz1);
    const l2 = Math.hypot(dx2, dz2);
    if (l1 > 0 && l2 > 0) {
      const dot = (dx1 * dx2 + dz1 * dz2) / (l1 * l2);
      if (dot > 0.996) continue; // collinear
    }
    out.push(curr);
  }
  const last = pts[pts.length - 1];
  const prev = out[out.length - 1];
  if (Math.hypot(last[0] - prev[0], last[1] - prev[1]) >= 0.05) {
    out.push(last);
  }
  return out;
}

export function computeCampusRoute(
  buildings: Building[],
  originId: string,
  destinationId: string
): ComputedRoute | null {
  const origin = buildings.find((b) => b.id === originId) || buildings[0];
  const destination = buildings.find((b) => b.id === destinationId) || buildings[0];
  if (!origin || !destination) return null;

  if (origin.id === destination.id) {
    return {
      origin,
      destination,
      points: [[origin.worldX, origin.worldZ]],
      distanceMeters: 0,
      walkMinutes: 0,
      viaSummary: 'Same location',
      summary: `Already at #${Number(destination.code)} ${destination.shortName}`,
      sameBuilding: true,
    };
  }

  // Build adjacency graph including origin and destination building nodes
  const nodes = new Map<string, GraphNode>();
  INTERSECTION_NODES.forEach((n) => nodes.set(n.id, n));

  const originNodeId = `b-${origin.id}`;
  const destNodeId = `b-${destination.id}`;
  nodes.set(originNodeId, { id: originNodeId, x: origin.worldX, z: origin.worldZ });
  nodes.set(destNodeId, { id: destNodeId, x: destination.worldX, z: destination.worldZ });

  const adj = new Map<string, Array<{ to: string; weight: number }>>();
  const addEdge = (a: string, b: string) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    if (!na || !nb) return;
    const w = Math.hypot(nb.x - na.x, nb.z - na.z);
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, weight: w });
    adj.get(b)!.push({ to: a, weight: w });
  };

  BASE_EDGES.forEach(([a, b]) => addEdge(a, b));

  // Connect all buildings (useful if we also connect origin/dest directly to their walkways)
  const originLinks = BUILDING_ACCESS_LINKS[origin.id] || ['n-natah-center'];
  originLinks.forEach((target) => addEdge(originNodeId, target));

  const destLinks = BUILDING_ACCESS_LINKS[destination.id] || ['n-natah-center'];
  destLinks.forEach((target) => addEdge(destNodeId, target));

  // Dijkstra shortest path
  const dist = new Map<string, number>();
  const prev = new Map<string, string | null>();
  const unvisited = new Set<string>();

  nodes.forEach((_, id) => {
    dist.set(id, id === originNodeId ? 0 : Infinity);
    prev.set(id, null);
    unvisited.add(id);
  });

  while (unvisited.size > 0) {
    let curr: string | null = null;
    let best = Infinity;
    unvisited.forEach((id) => {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        curr = id;
      }
    });

    if (!curr || best === Infinity || curr === destNodeId) break;
    unvisited.delete(curr);

    const neighbors = adj.get(curr) || [];
    neighbors.forEach(({ to, weight }) => {
      if (!unvisited.has(to)) return;
      const alt = best + weight;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prev.set(to, curr);
      }
    });
  }

  const pathIds: string[] = [];
  let step: string | null = destNodeId;
  while (step) {
    pathIds.unshift(step);
    step = prev.get(step) ?? null;
  }

  // Fallback direct line if disconnected
  if (pathIds[0] !== originNodeId) {
    const rawMeters =
      Math.hypot(destination.worldX - origin.worldX, destination.worldZ - origin.worldZ) *
      METERS_PER_UNIT;
    const distanceMeters = Math.max(15, Math.round(rawMeters / 5) * 5);
    const walkMinutes = Math.max(1, Math.round(distanceMeters / WALK_METERS_PER_MIN));
    return {
      origin,
      destination,
      points: [
        [origin.worldX, origin.worldZ],
        [destination.worldX, destination.worldZ],
      ],
      distanceMeters,
      walkMinutes,
      viaSummary: 'Direct path',
      summary: `${walkMinutes} min walk (${distanceMeters} m) from #${Number(origin.code)} ${origin.shortName}`,
      sameBuilding: false,
    };
  }

  const totalUnits = dist.get(destNodeId) ?? 10;
  const distanceMeters = Math.max(15, Math.round((totalUnits * METERS_PER_UNIT) / 5) * 5);
  const walkMinutes = Math.max(1, Math.round(distanceMeters / WALK_METERS_PER_MIN));

  const rawPoints = pathIds.map((id) => {
    const n = nodes.get(id)!;
    return [n.x, n.z] as [number, number];
  });
  const points = simplifyPoints(rawPoints);

  // Pick 1 representative middle landmark label
  const labeledNodes = pathIds
    .slice(1, -1)
    .map((id) => nodes.get(id)?.label)
    .filter((lbl): lbl is string => Boolean(lbl));
  const midLandmark =
    labeledNodes.length > 0 ? labeledNodes[Math.floor(labeledNodes.length / 2)] : 'Campus Walkway';

  return {
    origin,
    destination,
    points,
    distanceMeters,
    walkMinutes,
    viaSummary: `Via ${midLandmark}`,
    summary: `${walkMinutes} min walk (${distanceMeters} m) from #${Number(origin.code)} ${origin.shortName}`,
    sameBuilding: false,
  };
}
