import type { RoomId, RoomZone, TaskStation, VentNode, WallBox, Waypoint } from './types.ts';

// Walkable zones (rooms + hallways) forming a multi-loop orbital station
export const ROOM_ZONES: RoomZone[] = [
  // Main Rooms
  { id: 'cafeteria', name: 'Cafeteria', minX: -9, maxX: 9, minZ: -9, maxZ: 9, accentColor: 0x38bdf8 },
  { id: 'bridge', name: 'Navigation', minX: -7, maxX: 7, minZ: -22, maxZ: -12, accentColor: 0x0ea5e9 },
  { id: 'medbay', name: 'MedBay', minX: -25, maxX: -14, minZ: -13, maxZ: -2.2, accentColor: 0x10b981 },
  { id: 'reactor', name: 'Reactor', minX: -35, maxX: -25, minZ: -8, maxZ: 8, accentColor: 0xf43f5e },
  { id: 'security', name: 'Security', minX: -25, maxX: -14, minZ: 2.2, maxZ: 12, accentColor: 0x6366f1 },
  { id: 'storage', name: 'Storage', minX: -9, maxX: 9, minZ: 13, maxZ: 25, accentColor: 0xf59e0b },
  { id: 'electrical', name: 'Electrical', minX: 9, maxX: 20, minZ: 12, maxZ: 22, accentColor: 0xeab308 },
  { id: 'shields', name: 'Shields', minX: 15, maxX: 26, minZ: 2.2, maxZ: 12, accentColor: 0x22d3ee },
  { id: 'o2', name: 'O2 Life Support', minX: 15, maxX: 26, minZ: -12, maxZ: -2.2, accentColor: 0x34d399 },
  { id: 'weapons', name: 'Armory', minX: 25, maxX: 34, minZ: -7, maxZ: 7, accentColor: 0xf97316 },

  // Corridors connecting rooms seamlessly
  { id: 'corridor', name: 'North Corridor', minX: -2.2, maxX: 2.2, minZ: -12, maxZ: -9, accentColor: 0x64748b, isHallway: true },
  { id: 'corridor', name: 'West Corridor', minX: -25, maxX: -9, minZ: -2.2, maxZ: 2.2, accentColor: 0x64748b, isHallway: true },
  { id: 'corridor', name: 'South Corridor', minX: -2.2, maxX: 2.2, minZ: 9, maxZ: 13, accentColor: 0x64748b, isHallway: true },
  { id: 'corridor', name: 'Lower West Hall', minX: -19, maxX: -15, minZ: 12, maxZ: 20, accentColor: 0x64748b, isHallway: true },
  { id: 'corridor', name: 'Storage West Link', minX: -15, maxX: -9, minZ: 16, maxZ: 20, accentColor: 0x64748b, isHallway: true },
  { id: 'corridor', name: 'East Corridor', minX: 9, maxX: 25, minZ: -2.2, maxZ: 2.2, accentColor: 0x64748b, isHallway: true },
];

// Solid collision walls & interior obstacles (derived cleanly around walkable zones)
// Using grid-based perimeter wall generation ensures ZERO gaps and ZERO accidental doorway blocks!
const WALL_THICKNESS = 0.7;

export function buildStationWalls(): WallBox[] {
  // We sample a 1x1 grid over [-37..36] x [-24..27] and place wall blocks on non-walkable cells adjacent to walkable cells.
  const walls: WallBox[] = [];
  const minGX = -36;
  const maxGX = 35;
  const minGZ = -23;
  const maxGZ = 26;

  const isWalkablePoint = (px: number, pz: number): boolean => {
    for (const z of ROOM_ZONES) {
      if (px >= z.minX && px <= z.maxX && pz >= z.minZ && pz <= z.maxZ) {
        return true;
      }
    }
    return false;
  };

  // Horizontal wall segments along Z grid lines & vertical along X grid lines?
  // Even cleaner: merge non-walkable cells that border walkable space into clean merged horizontal WallBoxes!
  const step = 1;
  const gridW = maxGX - minGX + 1;
  const gridH = maxGZ - minGZ + 1;
  const solid: boolean[][] = Array.from({ length: gridH }, () => Array(gridW).fill(false));

  for (let gz = minGZ; gz <= maxGZ; gz++) {
    for (let gx = minGX; gx <= maxGX; gx++) {
      const cx = gx + 0.5;
      const cz = gz + 0.5;
      if (!isWalkablePoint(cx, cz)) {
        // Check if any of the 8 neighbors is walkable
        let nearWalkable = false;
        for (let dz = -1; dz <= 1; dz++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dz === 0) continue;
            if (isWalkablePoint(cx + dx, cz + dz)) {
              nearWalkable = true;
              break;
            }
          }
          if (nearWalkable) break;
        }
        if (nearWalkable) {
          solid[gz - minGZ][gx - minGX] = true;
        }
      }
    }
  }

  // Greedy horizontal run-length merge into WallBoxes
  for (let r = 0; r < gridH; r++) {
    let c = 0;
    while (c < gridW) {
      if (!solid[r][c]) {
        c++;
        continue;
      }
      const startC = c;
      while (c < gridW && solid[r][c]) {
        c++;
      }
      walls.push({
        minX: minGX + startC,
        maxX: minGX + c,
        minZ: minGZ + r,
        maxZ: minGZ + r + step,
        height: 3.6,
      });
    }
  }

  // Add central Cafeteria octagonal-ish table obstacle (square AABB approximation inside table radius)
  walls.push({
    minX: -2.3,
    maxX: 2.3,
    minZ: -2.3,
    maxZ: 2.3,
    height: 1.3,
  });

  // Add Reactor core column obstacle
  walls.push({
    minX: -31.2,
    maxX: -28.8,
    minZ: -1.2,
    maxZ: 1.2,
    height: 3.6,
  });

  // Add Storage crate cluster obstacle
  walls.push({
    minX: -1.4,
    maxX: 1.4,
    minZ: 17.6,
    maxZ: 20.4,
    height: 1.8,
  });

  void WALL_THICKNESS;
  return walls;
}

export const STATION_WALLS: WallBox[] = buildStationWalls();

export const TASK_STATIONS: TaskStation[] = [
  {
    id: 'task_wires_elec',
    title: 'Fix Wiring',
    kind: 'wires',
    roomId: 'electrical',
    roomName: 'Electrical',
    x: 16.5,
    z: 19.8,
    facingY: 0,
  },
  {
    id: 'task_medscan',
    title: 'Submit Bio-Scan',
    kind: 'medscan',
    roomId: 'medbay',
    roomName: 'MedBay',
    x: -19.5,
    z: -8.5,
    facingY: 0,
  },
  {
    id: 'task_reactor_code',
    title: 'Stabilize Reactor',
    kind: 'keypad',
    roomId: 'reactor',
    roomName: 'Reactor',
    x: -32.8,
    z: -5.2,
    facingY: Math.PI / 2,
  },
  {
    id: 'task_bridge_steer',
    title: 'Chart Course',
    kind: 'steering',
    roomId: 'bridge',
    roomName: 'Navigation',
    x: 0,
    z: -19.8,
    facingY: 0,
  },
  {
    id: 'task_o2_download',
    title: 'Upload Oxygen Telemetry',
    kind: 'download',
    roomId: 'o2',
    roomName: 'O2 Life Support',
    x: 22.8,
    z: -9.5,
    facingY: -Math.PI / 2,
  },
  {
    id: 'task_storage_fuel',
    title: 'Refuel Thrusters',
    kind: 'fuel',
    roomId: 'storage',
    roomName: 'Storage',
    x: 6.2,
    z: 22.2,
    facingY: -Math.PI / 2,
  },
  {
    id: 'task_shields_wires',
    title: 'Calibrate Deflectors',
    kind: 'wires',
    roomId: 'shields',
    roomName: 'Shields',
    x: 23.2,
    z: 7.5,
    facingY: -Math.PI / 2,
  },
  {
    id: 'task_weapons_steer',
    title: 'Align Defense Array',
    kind: 'steering',
    roomId: 'weapons',
    roomName: 'Armory',
    x: 31.5,
    z: 0,
    facingY: -Math.PI / 2,
  },
  {
    id: 'task_security_download',
    title: 'Archive Security Logs',
    kind: 'download',
    roomId: 'security',
    roomName: 'Security',
    x: -22.5,
    z: 9.2,
    facingY: Math.PI / 2,
  },
];

// Two connected vent networks for Impostor tactical travel
export const VENTS: VentNode[] = [
  { id: 'vent_medbay', roomId: 'medbay', roomName: 'MedBay', x: -16.2, z: -10.4, links: ['vent_reactor', 'vent_security'] },
  { id: 'vent_reactor', roomId: 'reactor', roomName: 'Reactor', x: -27.2, z: 5.5, links: ['vent_medbay', 'vent_security'] },
  { id: 'vent_security', roomId: 'security', roomName: 'Security', x: -16.2, z: 9.6, links: ['vent_medbay', 'vent_reactor'] },

  { id: 'vent_electrical', roomId: 'electrical', roomName: 'Electrical', x: 11.4, z: 19.6, links: ['vent_o2', 'vent_weapons', 'vent_bridge'] },
  { id: 'vent_o2', roomId: 'o2', roomName: 'O2 Life Support', x: 17.2, z: -9.8, links: ['vent_electrical', 'vent_weapons', 'vent_bridge'] },
  { id: 'vent_weapons', roomId: 'weapons', roomName: 'Armory', x: 31.4, z: -4.8, links: ['vent_electrical', 'vent_o2', 'vent_bridge'] },
  { id: 'vent_bridge', roomId: 'bridge', roomName: 'Navigation', x: 4.8, z: -19.4, links: ['vent_electrical', 'vent_o2', 'vent_weapons'] },
];

export const EMERGENCY_BUTTON_POS = { x: 0, z: 0, radius: 4.1 };

export const WARDROBE_POS = { x: -6.8, z: -6.8, radius: 3.1 };

export const SABOTAGE_FIX_PANELS = {
  lights: { x: 11.5, z: 14.5, roomName: 'Electrical' },
  reactor: { x: -33.0, z: 4.8, roomName: 'Reactor' },
};

// Clean navigation graph for AI bots across every room & corridor
export const WAYPOINTS: Waypoint[] = [
  { id: 'caf_n', x: 0, z: -6.2, roomId: 'cafeteria', neighbors: ['caf_w', 'caf_e', 'bridge_ent'] },
  { id: 'caf_w', x: -6.2, z: 0, roomId: 'cafeteria', neighbors: ['caf_n', 'caf_s', 'west_hall'] },
  { id: 'caf_e', x: 6.2, z: 0, roomId: 'cafeteria', neighbors: ['caf_n', 'caf_s', 'east_hall'] },
  { id: 'caf_s', x: 0, z: 6.2, roomId: 'cafeteria', neighbors: ['caf_w', 'caf_e', 'south_hall'] },

  { id: 'bridge_ent', x: 0, z: -13.5, roomId: 'bridge', neighbors: ['caf_n', 'bridge_mid'] },
  { id: 'bridge_mid', x: 0, z: -17.5, roomId: 'bridge', neighbors: ['bridge_ent', 'bridge_l', 'bridge_r'] },
  { id: 'bridge_l', x: -4.2, z: -17.5, roomId: 'bridge', neighbors: ['bridge_mid'] },
  { id: 'bridge_r', x: 4.2, z: -17.5, roomId: 'bridge', neighbors: ['bridge_mid'] },

  { id: 'west_hall', x: -12, z: 0, roomId: 'corridor', neighbors: ['caf_w', 'west_junc'] },
  { id: 'west_junc', x: -19.5, z: 0, roomId: 'corridor', neighbors: ['west_hall', 'medbay_c', 'security_c', 'reactor_ent'] },

  { id: 'medbay_c', x: -19.5, z: -6.5, roomId: 'medbay', neighbors: ['west_junc', 'medbay_n'] },
  { id: 'medbay_n', x: -17.5, z: -9.5, roomId: 'medbay', neighbors: ['medbay_c'] },

  { id: 'reactor_ent', x: -26.5, z: 0, roomId: 'reactor', neighbors: ['west_junc', 'reactor_n', 'reactor_s'] },
  { id: 'reactor_n', x: -30.5, z: -4.8, roomId: 'reactor', neighbors: ['reactor_ent'] },
  { id: 'reactor_s', x: -30.5, z: 4.8, roomId: 'reactor', neighbors: ['reactor_ent'] },

  { id: 'security_c', x: -19.5, z: 6.5, roomId: 'security', neighbors: ['west_junc', 'security_sw', 'sw_hall'] },
  { id: 'security_sw', x: -21.5, z: 8.8, roomId: 'security', neighbors: ['security_c'] },

  { id: 'sw_hall', x: -17, z: 14, roomId: 'corridor', neighbors: ['security_c', 'sw_corner'] },
  { id: 'sw_corner', x: -17, z: 18, roomId: 'corridor', neighbors: ['sw_hall', 'storage_w'] },

  { id: 'south_hall', x: 0, z: 11, roomId: 'corridor', neighbors: ['caf_s', 'storage_n'] },
  { id: 'storage_n', x: 0, z: 15, roomId: 'storage', neighbors: ['south_hall', 'storage_w', 'storage_e'] },
  { id: 'storage_w', x: -5.5, z: 18, roomId: 'storage', neighbors: ['storage_n', 'sw_corner', 'storage_s'] },
  { id: 'storage_e', x: 5.5, z: 18, roomId: 'storage', neighbors: ['storage_n', 'storage_s', 'elec_w'] },
  { id: 'storage_s', x: 0, z: 22.2, roomId: 'storage', neighbors: ['storage_w', 'storage_e'] },

  { id: 'elec_w', x: 11.5, z: 17.5, roomId: 'electrical', neighbors: ['storage_e', 'elec_e', 'shields_s'] },
  { id: 'elec_e', x: 16.5, z: 17.5, roomId: 'electrical', neighbors: ['elec_w', 'shields_s'] },

  { id: 'shields_s', x: 17.5, z: 10.5, roomId: 'shields', neighbors: ['elec_w', 'elec_e', 'shields_c'] },
  { id: 'shields_c', x: 20, z: 6.5, roomId: 'shields', neighbors: ['shields_s', 'east_junc'] },

  { id: 'east_hall', x: 12, z: 0, roomId: 'corridor', neighbors: ['caf_e', 'east_junc'] },
  { id: 'east_junc', x: 20, z: 0, roomId: 'corridor', neighbors: ['east_hall', 'o2_c', 'shields_c', 'weapons_ent'] },

  { id: 'o2_c', x: 20, z: -7, roomId: 'o2', neighbors: ['east_junc'] },
  { id: 'weapons_ent', x: 27, z: 0, roomId: 'weapons', neighbors: ['east_junc', 'weapons_c'] },
  { id: 'weapons_c', x: 30, z: 0, roomId: 'weapons', neighbors: ['weapons_ent'] },
];

export const WAYPOINT_MAP: Record<string, Waypoint> = Object.fromEntries(
  WAYPOINTS.map((w) => [w.id, w])
);

export function getRoomAt(x: number, z: number): { id: RoomId; name: string } {
  // Prioritize named rooms over corridor
  for (const r of ROOM_ZONES) {
    if (!r.isHallway && x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return { id: r.id, name: r.name };
    }
  }
  for (const r of ROOM_ZONES) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return { id: r.id, name: r.name };
    }
  }
  return { id: 'corridor', name: 'Corridor' };
}

export function findNearestWaypoint(x: number, z: number): Waypoint {
  let best = WAYPOINTS[0];
  let bestDist = Infinity;
  for (const wp of WAYPOINTS) {
    const d = (wp.x - x) ** 2 + (wp.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = wp;
    }
  }
  return best;
}

export function computeWaypointPath(startId: string, goalId: string): string[] {
  if (startId === goalId) return [goalId];
  const queue: string[][] = [[startId]];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const path = queue.shift()!;
    const current = path[path.length - 1];
    const wp = WAYPOINT_MAP[current];
    if (!wp) continue;
    for (const nextId of wp.neighbors) {
      if (nextId === goalId) {
        return [...path, nextId];
      }
      if (!visited.has(nextId)) {
        visited.add(nextId);
        queue.push([...path, nextId]);
      }
    }
  }
  return [goalId];
}

// Circle vs AABB collision resolution with smooth wall sliding
export function resolveWallCollisions(
  x: number,
  z: number,
  radius: number
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  for (let pass = 0; pass < 2; pass++) {
    for (const w of STATION_WALLS) {
      const closestX = Math.max(w.minX, Math.min(rx, w.maxX));
      const closestZ = Math.max(w.minZ, Math.min(rz, w.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          rx += (dx / dist) * overlap;
          rz += (dz / dist) * overlap;
        } else {
          // Inside AABB: push out along shallowest axis
          const penLeft = Math.abs(rx - w.minX);
          const penRight = Math.abs(w.maxX - rx);
          const penTop = Math.abs(rz - w.minZ);
          const penBottom = Math.abs(w.maxZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) rx = w.minX - radius;
          else if (minPen === penRight) rx = w.maxX + radius;
          else if (minPen === penTop) rz = w.minZ - radius;
          else rz = w.maxZ + radius;
        }
      }
    }
  }
  return { x: rx, z: rz };
}

// 2D segment vs AABB intersection for line-of-sight & third-person camera collision
export function hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  for (const w of STATION_WALLS) {
    // Only full-height walls block sight
    if ((w.height ?? 3.6) < 2.2) continue;
    let tmin = 0;
    let tmax = 1;
    if (Math.abs(dx) < 1e-6) {
      if (x1 < w.minX || x1 > w.maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (w.minX - x1) * invD;
      let t2 = (w.maxX - x1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dz) < 1e-6) {
      if (z1 < w.minZ || z1 > w.maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (w.minZ - z1) * invD;
      let t2 = (w.maxZ - z1) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    return false;
  }
  return true;
}

// Raycast from target (player) toward desired camera position to prevent camera clipping behind walls
export function clampCameraToWalls(
  targetX: number,
  targetZ: number,
  camX: number,
  camZ: number,
  margin = 0.55
): { x: number; z: number; clipped: boolean } {
  const dx = camX - targetX;
  const dz = camZ - targetZ;
  let bestT = 1.0;

  for (const w of STATION_WALLS) {
    if ((w.height ?? 3.6) < 2.2) continue;
    let tmin = 0;
    let tmax = 1;
    if (Math.abs(dx) < 1e-6) {
      if (targetX < w.minX || targetX > w.maxX) continue;
    } else {
      const invD = 1 / dx;
      let t1 = (w.minX - targetX) * invD;
      let t2 = (w.maxX - targetX) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dz) < 1e-6) {
      if (targetZ < w.minZ || targetZ > w.maxZ) continue;
    } else {
      const invD = 1 / dz;
      let t1 = (w.minZ - targetZ) * invD;
      let t2 = (w.maxZ - targetZ) * invD;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (tmin > 0 && tmin < bestT) {
      bestT = tmin;
    }
  }

  if (bestT < 1.0) {
    const dist = Math.hypot(dx, dz);
    const safeT = Math.max(0.18, bestT - margin / Math.max(dist, 0.001));
    return {
      x: targetX + dx * safeT,
      z: targetZ + dz * safeT,
      clipped: true,
    };
  }
  return { x: camX, z: camZ, clipped: false };
}
