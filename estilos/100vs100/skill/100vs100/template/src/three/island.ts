import { makeNoise, mulberry32 } from "../random";
import type { Voxel } from "./voxels";

const PALETTE = {
  sand: "#e9d39a",
  sandDark: "#d8bd7c",
  grass: "#5fa83f",
  grassLight: "#79bd4b",
  forest: "#3f8a35",
  rock: "#8b8f94",
  rockDark: "#6d7176",
  trunk: "#7a5230",
  leaves: ["#2f7d32", "#3c9440", "#4caf50"],
  camp: "#a7774a",
};

// A crescent island with a lagoon that opens to the south, like an atoll.
export const buildIsland = (seed: number, cx: number, cz: number) => {
  const noise = makeNoise(seed);
  const rand = mulberry32(seed * 7 + 3);
  const ground: Voxel[] = [];
  const trees: Voxel[] = [];
  const lagoon: Voxel[] = [];
  const R = 15;
  const inner = 7.2;

  for (let gx = -R - 2; gx <= R + 2; gx++) {
    for (let gz = -R - 2; gz <= R + 2; gz++) {
      const r = Math.hypot(gx, gz);
      const angle = Math.atan2(gz, gx); // +z is south (towards camera)
      const n = noise((gx + 40) * 0.18, (gz + 40) * 0.18);
      const outer = R - 1.5 + n * 3.2;
      // opening of the lagoon towards the south
      const opening = Math.abs(angle - Math.PI / 2) < 0.38 + n * 0.15;
      const innerR = inner + n * 1.6;

      if (r < innerR || (opening && r < outer - 0.5)) {
        if (r < outer - 1) lagoon.push({ x: cx + gx, y: 0.05, z: cz + gz, sy: 0.3, color: "#58c3ef" });
        continue;
      }
      if (r > outer) continue;

      const edge = Math.min(r - innerR, outer - r); // distance to nearest shore
      const north = Math.max(0, -gz / R); // hills to the north
      let h = 0.6;
      let color = PALETTE.sand;
      if (edge > 1.4) {
        h = 1 + Math.floor(n * 1.4 + north * 2.2);
        color = n > 0.62 ? PALETTE.forest : n > 0.4 ? PALETTE.grass : PALETTE.grassLight;
        if (north > 0.55 && n > 0.45) {
          h += 2;
          color = n > 0.7 ? PALETTE.rockDark : PALETTE.rock;
        }
      } else if (edge > 0.7) {
        color = PALETTE.sandDark;
        h = 0.8;
      }
      ground.push({ x: cx + gx, y: h / 2 - 0.2, z: cz + gz, sy: h, color });

      const isGreen = color === PALETTE.grass || color === PALETTE.forest || color === PALETTE.grassLight;
      if (isGreen && rand() < (color === PALETTE.forest ? 0.32 : 0.12)) {
        const top = h - 0.2;
        trees.push({ x: cx + gx, y: top + 0.45, z: cz + gz, sx: 0.3, sy: 0.9, sz: 0.3, color: PALETTE.trunk });
        trees.push({
          x: cx + gx,
          y: top + 1.25,
          z: cz + gz,
          sx: 0.95,
          sy: 0.8,
          sz: 0.95,
          color: PALETTE.leaves[Math.floor(rand() * 3)],
        });
      }
    }
  }

  // a small camp clearing with huts on the inner shore
  const campX = cx - 3;
  const campZ = cz - 8;
  for (let i = 0; i < 3; i++) {
    ground.push({ x: campX + i * 1.6, y: 1.3, z: campZ, sx: 1.1, sy: 0.9, sz: 1.1, color: PALETTE.camp });
    ground.push({ x: campX + i * 1.6, y: 1.9, z: campZ, sx: 1.3, sy: 0.3, sz: 1.3, color: "#c79a5b" });
  }

  return { ground, trees, lagoon };
};
