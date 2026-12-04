import { GOAL } from "../story/config";
import { shipVoxels } from "./ship";
import type { Voxel } from "./voxels";

// What each island is building, drawn from 0..1 progress. Add a new kind here + in GoalKind (config.ts).

const tower = (p: number, s: number): Voxel[] => {
  const v: Voxel[] = [];
  const floors = Math.max(0, Math.round(p * 10));
  for (let i = 0; i < floors; i++) {
    const w = 3.2 - i * 0.18;
    v.push({ x: 0, y: (i + 0.5) * s, z: 0, sx: w * s, sy: s, sz: w * s, color: i % 2 ? "#c9b48a" : "#b59d6e" });
    if (i % 2 === 0) for (const dx of [-0.6, 0.6]) v.push({ x: dx * s, y: (i + 0.55) * s, z: (w / 2 + 0.01) * s, sx: 0.35 * s, sy: 0.4 * s, sz: 0.05 * s, color: "#3b2a1a" });
  }
  // scaffolding while unfinished, a flag on top when done
  if (p < 0.98 && floors > 0) for (const dx of [-1.9, 1.9]) v.push({ x: dx * s, y: (floors / 2) * s, z: 1.9 * s, sx: 0.15 * s, sy: floors * s, sz: 0.15 * s, color: "#8a6a42" });
  if (p >= 0.98) {
    v.push({ x: 0, y: (floors + 1) * s, z: 0, sx: 0.12 * s, sy: 2 * s, sz: 0.12 * s, color: "#bdbdbd" });
    v.push({ x: 0.5 * s, y: (floors + 1.6) * s, z: 0, sx: 0.9 * s, sy: 0.55 * s, sz: 0.05 * s, color: "#e63946" });
  }
  return v;
};

const city = (p: number, s: number): Voxel[] => {
  const v: Voxel[] = [];
  const spots: [number, number][] = [[0, 0], [-3, 0], [3, 0], [0, -3], [-3, -3], [3, -3], [0, 3], [-3, 3], [3, 3]];
  const built = p * spots.length;
  spots.forEach(([x, z], i) => {
    const k = Math.max(0, Math.min(1, built - i)); // 0..1 for this building
    if (k <= 0) return;
    const h = (1.2 + (i % 3) * 0.9) * k;
    v.push({ x: x * s, y: (h / 2) * s, z: z * s, sx: 2 * s, sy: h * s, sz: 2 * s, color: i % 2 ? "#d9c39a" : "#cdb58a" });
    if (k >= 1) v.push({ x: x * s, y: (h + 0.3) * s, z: z * s, sx: 2.3 * s, sy: 0.6 * s, sz: 2.3 * s, color: i % 3 ? "#b5532f" : "#8f3f25" });
  });
  return v;
};

export const goalVoxels = (progress: number, opts: { broken?: boolean; rotten?: boolean; scale?: number } = {}): Voxel[] => {
  const p = Math.max(0, Math.min(1, progress));
  const s = opts.scale ?? 1;
  if (GOAL.kind === "tower") return tower(p, s * 0.6);
  if (GOAL.kind === "city") return city(p, s * 0.55);
  if (GOAL.kind === "population" || GOAL.kind === "town") return []; // town: drawn by three/town.ts
  return shipVoxels(p, opts);
};
