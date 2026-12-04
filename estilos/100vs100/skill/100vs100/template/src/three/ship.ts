import type { Voxel } from "./voxels";

// A small voxel boat, built up layer by layer as `progress` (0..1) grows.
export const shipVoxels = (progress: number, opts: { broken?: boolean; rotten?: boolean; scale?: number } = {}) => {
  const v: Voxel[] = [];
  const s = opts.scale ?? 1;
  const L = 8;
  const layers = 5;
  const built = Math.max(0, Math.min(1, progress));
  const shown = Math.ceil(built * layers);
  // keel
  for (let x = -L / 2; x <= L / 2; x++) v.push({ x: x * s, y: 0.3 * s, z: 0, sx: s, sy: 0.4 * s, sz: 0.8 * s, color: "#6b4426" });
  for (let i = 0; i < shown; i++) {
    const half = 0.6 + i * 0.38;
    const len = L / 2 - (layers - i) * 0.25;
    for (let x = -Math.floor(len); x <= Math.floor(len); x++) {
      const crack = opts.broken && Math.abs(x - 1) <= 1 && i >= 1;
      if (crack) continue;
      const color = (x + i) % 2 ? "#9a6a3c" : "#8a5a33";
      v.push({ x: x * s, y: (0.7 + i * 0.45) * s, z: half * s, sx: s, sy: 0.45 * s, sz: 0.25 * s, color });
      v.push({ x: x * s, y: (0.7 + i * 0.45) * s, z: -half * s, sx: s, sy: 0.45 * s, sz: 0.25 * s, color });
    }
    // bow and stern
    v.push({ x: (len + 1) * s, y: (0.7 + i * 0.45) * s, z: 0, sx: 0.6 * s, sy: 0.45 * s, sz: half * 1.6 * s, color: "#7a4e2b" });
    v.push({ x: (-len - 1) * s, y: (0.7 + i * 0.45) * s, z: 0, sx: 0.6 * s, sy: 0.45 * s, sz: half * 1.6 * s, color: "#7a4e2b" });
  }
  if (opts.rotten) {
    v.push({ x: (-L / 2 - 1.2) * s, y: 1.2 * s, z: 0, sx: 0.5 * s, sy: 1.6 * s, sz: 0.4 * s, color: "#4f5b2a" });
    v.push({ x: (-L / 2 - 1.2) * s, y: 0.6 * s, z: 0.25 * s, sx: 0.55 * s, sy: 0.35 * s, sz: 0.1 * s, color: "#2f3a14" });
  }
  if (built >= 0.95) {
    // deck the crew stands on
    for (let x = -3; x <= 3; x++) v.push({ x: x * s, y: 1.75 * s, z: 0, sx: s, sy: 0.2 * s, sz: 2.6 * s, color: x % 2 ? "#b07a45" : "#a06d3c" });
    v.push({ x: 0, y: 3.8 * s, z: 0, sx: 0.3 * s, sy: 5 * s, sz: 0.3 * s, color: "#5c3a20" });
    v.push({ x: 0.9 * s, y: 4.2 * s, z: 0, sx: 1.6 * s, sy: 3 * s, sz: 0.1 * s, color: "#f5f1e6" });
  }
  return v;
};
