import type { Voxel } from "./voxels";

// Exp 006: the king's palace on the map. k = 0..1 how much of it is built (from palaceAt in sim.ts).
// Grows from a stone foundation with scaffolding to a castle with towers, red roofs and a gold flag.
export const palaceVoxels = (k: number): Voxel[] => {
  const v: Voxel[] = [];
  if (k <= 0.005) return v;
  const s = 0.5; // voxel size on the map
  const W = Math.max(2, Math.round(3 + 4 * k)); // half width in voxels
  const D = Math.max(2, Math.round(2 + 3 * k));
  const H = Math.max(1, Math.round(1 + 7 * k));
  const stone = (i: number) => (i % 2 ? "#e3d9bf" : "#d6caa8");
  for (let x = -W; x <= W; x++)
    for (let z = -D; z <= D; z++) {
      const edge = Math.abs(x) === W || Math.abs(z) === D;
      v.push({ x: x * s, y: s / 2, z: z * s, sx: s, sy: s, sz: s, color: edge ? "#bdb39a" : "#cfc6b0" });
      if (!edge) continue;
      for (let y = 1; y < H; y++) v.push({ x: x * s, y: y * s + s / 2, z: z * s, sx: s, sy: s, sz: s, color: stone(x + y + z) });
    }
  // keep in the middle
  const kh = H + Math.round(3 * k);
  for (let y = 1; y < kh; y++) v.push({ x: 0, y: y * s + s / 2, z: 0, sx: 3 * s, sy: s, sz: 3 * s, color: stone(y) });
  if (k > 0.35) v.push({ x: 0, y: kh * s + s, z: 0, sx: 3.6 * s, sy: 2 * s, sz: 3.6 * s, color: "#b3262f" });
  // corner towers once it is half built
  if (k > 0.5)
    for (const [x, z] of [[-W, -D], [W, -D], [-W, D], [W, D]] as const) {
      for (let y = H; y < H + 3; y++) v.push({ x: x * s, y: y * s + s / 2, z: z * s, sx: 1.6 * s, sy: s, sz: 1.6 * s, color: stone(y) });
      v.push({ x: x * s, y: (H + 3) * s + s / 2, z: z * s, sx: 2 * s, sy: s, sz: 2 * s, color: "#b3262f" });
    }
  if (k > 0.8) {
    v.push({ x: 0, y: (kh + 3) * s, z: 0, sx: 0.12, sy: 3 * s, sz: 0.12, color: "#bdbdbd" });
    v.push({ x: 0.45, y: (kh + 3.8) * s, z: 0, sx: 0.8, sy: 0.45, sz: 0.06, color: "#ffd23f" });
  }
  // scaffolding while it is still growing
  if (k < 0.97)
    for (const x of [-W - 1, W + 1]) v.push({ x: x * s, y: ((H + 1) * s) / 2, z: D * s, sx: 0.12, sy: (H + 1) * s, sz: 0.12, color: "#8a6a42" });
  return v;
};
