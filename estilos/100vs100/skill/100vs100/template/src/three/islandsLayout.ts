import { SEED } from "../sim";
import type { IslandKey, SetId } from "../story/types";
import { buildIsland } from "./island";
import type { Voxel } from "./voxels";

export const ISLAND_A: [number, number, number] = [-19, 0, 0]; // 100 primeros
export const ISLAND_B: [number, number, number] = [19, 0, 0]; // 100 últimos

export const ISLANDS = {
  A: buildIsland(SEED, ISLAND_A[0], ISLAND_A[2]),
  B: buildIsland(SEED + 17, ISLAND_B[0], ISLAND_B[2]),
};

export const centerOf = (k: IslandKey) => (k === "A" ? ISLAND_A : ISLAND_B);

// Top height of the terrain per cell (first voxel of each cell = the terrain, not the huts)
const heightMap = (ground: Voxel[]) => {
  const m = new Map<string, number>();
  for (const v of ground) {
    const k = `${v.x},${v.z}`;
    if (!m.has(k)) m.set(k, v.y + (v.sy ?? 1) / 2);
  }
  return m;
};
export const HEIGHTS = { A: heightMap(ISLANDS.A.ground), B: heightMap(ISLANDS.B.ground) };

export const groundAt = (k: IslandKey, x: number, z: number) => HEIGHTS[k].get(`${Math.round(x)},${Math.round(z)}`);

// Highest terrain under a rectangle (to rest a ship on a bumpy hill)
export const maxGround = (k: IslandKey, x: number, z: number, hx: number, hz: number) => {
  let h = 0;
  for (let dx = -hx; dx <= hx; dx++) for (let dz = -hz; dz <= hz; dz++) h = Math.max(h, groundAt(k, x + dx, z + dz) ?? 0);
  return h;
};

// Where on the island each close-up set happens (for the minimap)
export const setLocation = (k: IslandKey, set: SetId, shipOnHill: boolean): [number, number] => {
  const c = centerOf(k);
  switch (set) {
    case "beach":
      return [c[0] + 2, c[2] + 12];
    case "cliff":
      return [c[0] + 7, c[2] - 12];
    case "ship":
      return shipOnHill ? [c[0] + 1, c[2] - 9] : [c[0], c[2] + 9];
    case "jungle":
      return [c[0] - 8, c[2] - 2];
    case "river":
      return [c[0] - 5, c[2] - 10];
    case "cave":
      return [c[0] + 9, c[2] - 7];
    case "lookout":
      return [c[0] + 1, c[2] - 13];
    case "village":
      return [c[0] - 3, c[2] + 2];
    case "garden":
      return [c[0] + 5, c[2] + 1];
    case "rocks":
      return [c[0] + 11, c[2] + 6];
    case "wreck":
      return [c[0] - 9, c[2] + 10];
    case "classroom":
      return [c[0] + 3, c[2] - 4];
    case "kitchen":
      return [c[0] + 6, c[2] + 11];
    case "clinic":
      return [c[0] - 9, c[2] - 6];
    case "dock":
      return [c[0] + 3, c[2] + 9];
    case "workshop":
      return [c[0] + 8, c[2] - 3];
    case "street":
      return [c[0] + 10, c[2] + 2];
    case "quarry":
      return [c[0] + 6, c[2] - 11];
    case "powerhouse":
      return [c[0] + 2, c[2] - 10];
    case "palace":
      return [c[0] + 8, c[2] - 2];
    case "assembly":
      return [c[0] - 2, c[2] - 3];
    case "market":
      return [c[0] + 6, c[2] + 5];
    case "paddy":
      return [c[0] - 7, c[2] - 6];
    case "camp":
      return [c[0] - 1, c[2] + 6];
    case "pasture":
      return [c[0] - 9, c[2] + 3];
    case "bank":
      return [c[0] + 4, c[2] + 2];
    case "gorge":
      return [c[0] - 3, c[2] - 12];
    default:
      return [c[0] - 1.4, c[2] - 7];
  }
};

// Where a land-based goal (tower, city) is built: on the east arm of the island (well inside the
// map views), the closest spot to (cx+9, z-1) whose whole footprint is dry land and low.
const findSpot = (k: IslandKey, r: number): [number, number, number] => {
  const c = centerOf(k);
  let best: [number, number, number] = [c[0] + 9, -1, 1];
  let bestD = Infinity;
  for (let x = c[0] - 12; x <= c[0] + 12; x++)
    for (let z = -12; z <= 6; z++) {
      let ok = true;
      for (let dx = -r; dx <= r && ok; dx++) for (let dz = -r; dz <= r && ok; dz++) if (groundAt(k, x + dx, z + dz) === undefined) ok = false;
      const d = Math.hypot(x - (c[0] + 9), z + 1) + 2 * maxGround(k, x, z, r, r);
      if (ok && d < bestD) {
        bestD = d;
        best = [x, z, maxGround(k, x, z, r, r)];
      }
    }
  return best;
};
export const GOAL_SPOT = { A: findSpot("A", 1), B: findSpot("B", 1) };

// The ultimos haul their hull up the hill before the storm and bring it back down to launch
// [start, end] weeks the ship is hauled up the hill (set both to 99999 if the story never needs it)
export const HILL_WEEKS: [number, number] = [45.5, 400];
export const SHIP_HILL: [number, number] = [ISLAND_B[0] + 1, -9];
