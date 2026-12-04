import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useLayoutEffect, useMemo } from "react";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import { mulberry32 } from "../random";
import { CAST, CROWD_STYLE, EXTRA_HAIR, EXTRA_SHIRTS, EXTRA_SKINS } from "../story/cast";
import type { CastRef, SetScene as SetSpec, TimeOfDay } from "../story/types";
import { type CamPose, lensed, orbitPose } from "./camera";
import { Birds, Fish } from "./Fauna";
import { SetSky } from "./Sky";
import { Kid } from "./Kid";
import { goalVoxels } from "./goal";
import { Hammock, SceneObject, SCENE, SCENE_EXTRA } from "./props";
import { GOAL } from "../story/config";
import { shipVoxels } from "./ship";
import type { Voxel } from "./voxels";
import { VoxelSet } from "./voxels";

// ---- camera: never still. A slow orbit + push-in over the whole segment, a punch-in
// on every new line of narration, and a little handheld sway. Pure function of the frame.
export const setPose = (spec: SetSpec, frame: number, segDur = 300, beatStarts: number[] = [0], wide: boolean[] = []): CamPose => {
  const base = basePose(spec);
  const u = Math.min(1, frame / Math.max(1, segDur));
  const dir = (spec.set.length + (spec.island === "A" ? 0 : 1)) % 2 ? 1 : -1;
  let p = orbitPose(base, dir * (u - 0.5) * 0.3, 0.22 * u);
  // punch-in / pull-out alternating on each beat after the first
  let fov = base.fov;
  for (let i = 0; i < beatStarts.length; i++) {
    if (i === 0 && !wide[0]) continue;
    const k = Math.min(1, Math.max(0, (frame - beatStarts[i]) / 16));
    const e = k * k * (3 - 2 * k);
    // a "wide" beat pulls out so the whole body is in frame (e.g. to show an ankle)
    const goal = wide[i] ? base.fov + 16 : i % 2 ? base.fov - 8 : base.fov;
    fov = fov + (goal - fov) * e;
  }
  p = { ...p, fov };
  const sway: [number, number, number] = [0.06 * Math.sin(frame / 23), 0.05 * Math.sin(frame / 31 + 1), 0.04 * Math.sin(frame / 19)];
  return lensed({ ...p, pos: [p.pos[0] + sway[0], p.pos[1] + sway[1], p.pos[2] + sway[2]] });
};

const basePose = (spec: SetSpec): CamPose => {
  const side = spec.set === "cliff" ? 1.5 : 0;
  const base: CamPose =
    spec.set === "ship" || spec.set === "build"
      ? { pos: [2, 5.2, 13], target: [0, 1.8, -1.5], fov: 40 }
      : spec.set === "board" || spec.set === "checklist"
        ? { pos: [0, 3.4, 10.5], target: [0, 2.3, -1.5], fov: 40 }
        : spec.set === "gorge"
          ? { pos: [1.5, 10, 10.5], target: [0, -1.5, -4], fov: 46 } // v2.8: high enough to see down into the gorge
        : spec.set === "cliff" || spec.set === "lookout"
          ? { pos: [side + 4, 4.5, 10], target: [1, 2.2, -1], fov: 42 }
          : spec.set === "jungle" || spec.set === "river" || spec.set === "powerhouse" || spec.set === "street"
            ? { pos: [0, 3.6, 11], target: [0, 1.8, -1], fov: 44 }
          : { pos: [0, 4.4, 11.5], target: [0, 1.5, 0], fov: 40 };
  // big groups: step back so nobody is cut at the edges
  const extra = Math.max(0, spec.cast.length - 4);
  if (!extra) return base;
  return { ...base, pos: [base.pos[0], base.pos[1] + extra * 0.45, base.pos[2] + extra * 1.6] };
};

// ---- where the named cast stands in each set ----
const SLOTS: Record<string, [number, number, number, number][]> = {
  default: [[-1.7, 0, 1, 0.25], [1.7, 0, 1, -0.25], [-4, 0, 0, 0.4], [4, 0, 0, -0.4]],
  fire: [[-2.6, 0, 0.3, 0.9], [2.6, 0, 0.3, -0.9], [0, 0, -1.8, 0], [-1.4, 0, -1.6, 0.4]],
  board: [[-3.2, 0, 1.4, 0.35], [-0.4, 0, 1.8, 0], [-5.2, 0, 1, 0.5], [1.6, 0, 1, -0.3]],
  ship: [[-2.5, 0, 2, 0.3], [2.8, 0, 2, -0.3], [0.5, 0, 2.6, 0], [-5, 0, 1.2, 0.5]],
  cliff: [[0.5, 0, 1.2, 0.2], [-2.2, 0, 1.6, 0.4], [3, 0, 0.6, -0.2]],
};

// More characters than slots: spread everyone on a shallow arc facing the camera
const arcSlots = (n: number): [number, number, number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const x = (u - 0.5) * Math.min(12, 1.9 * n);
    return [x, 0, 1.6 - Math.abs(u - 0.5) * 1.6 + (i % 2) * 0.5, -x * 0.07];
  });

export const castPositions = (spec: SetSpec) => {
  const base = SLOTS[spec.set === "checklist" ? "board" : spec.set === "build" ? "ship" : spec.set] ?? SLOTS.default;
  const slots = spec.cast.length > base.length ? arcSlots(spec.cast.length) : base;
  return spec.cast.map((c, i) => {
    const s = slots[i % slots.length];
    if (c.pose === "climb") return { ref: c, pos: [3.2, 2.2, -0.4] as [number, number, number], rot: -0.3 };
    // in a hammock (v2.6) the body lies across the frame, raised onto the net
    if (c.hammock && (c.pose === "lie" || c.pose === "sleep")) return { ref: c, pos: [s[0], 0.4, s[2] - 1] as [number, number, number], rot: Math.PI / 2 + 0.25 };
    if (c.pose === "lie" || c.pose === "sleep" || c.pose === "dead") return { ref: c, pos: [s[0], 0, s[2] - 1] as [number, number, number], rot: 0.6 };
    return { ref: c, pos: [s[0], s[1], s[2]] as [number, number, number], rot: s[3] };
  });
};

const LIGHT: Record<TimeOfDay, { sky: string; amb: number; ambColor: string; sun: number; sunColor: string; fog: [number, number] }> = {
  day: { sky: "#8fd3ff", amb: 0.85, ambColor: "#ffffff", sun: 1.5, sunColor: "#fff4e0", fog: [30, 70] },
  dusk: { sky: "#f4a261", amb: 0.55, ambColor: "#ffd2b0", sun: 1.0, sunColor: "#ff9a5a", fog: [24, 60] },
  night: { sky: "#1a2c5c", amb: 0.7, ambColor: "#a9bdff", sun: 0.85, sunColor: "#c4d2ff", fog: [24, 60] },
};

const CameraRig = ({ pose }: { pose: CamPose }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = pose.fov;
    cam.position.set(...pose.pos);
    cam.lookAt(...pose.target);
    cam.updateProjectionMatrix();
  }, [camera, pose]);
  return null;
};

const palm = (x: number, z: number, h: number): Voxel[] => {
  const v: Voxel[] = [];
  for (let i = 0; i < h; i++) v.push({ x: x + i * 0.06, y: i + 0.5, z, sx: 0.5, sz: 0.5, color: i % 2 ? "#8a6a42" : "#7a5a36" });
  const top = h + 0.2;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.8], [-0.8, -0.8]])
    v.push({ x: x + dx * 1.1 + h * 0.06, y: top - 0.2, z: z + dz * 1.1, sx: 1.8 * Math.abs(dx || 0.4), sy: 0.2, sz: 1.8 * Math.abs(dz || 0.4), color: "#3c9440" });
  return v;
};

const tree = (x: number, z: number, h: number, leaf = "#2f7d32", trunk = "#6b4a2b"): Voxel[] => {
  const v: Voxel[] = [];
  for (let i = 0; i < h; i++) v.push({ x, y: i + 0.5, z, sx: 0.7, sz: 0.7, color: i % 2 ? trunk : "#5c3f24" });
  v.push({ x, y: h + 0.6, z, sx: 3.6, sy: 1.6, sz: 3.6, color: leaf });
  v.push({ x: x + 0.3, y: h + 1.8, z: z - 0.2, sx: 2.4, sy: 1.2, sz: 2.4, color: leaf === "#2f7d32" ? "#3c9440" : leaf });
  return v;
};
// v2.8 (Exp 010): gorge 6 m wide behind the cast, a stream at the bottom, a bridge going across (into the picture).
//   hull = share of the bridge built (0..1), broken = collapsed in the middle. Island A: plank deck with a truss of
//   posts and diagonals (calculated); island B: log deck with rope rails (built by force).
const gorgeVoxels = (spec: SetSpec, r: () => number): Voxel[] => {
  const v: Voxel[] = [];
  // rock walls of both edges and the stream at the bottom
  for (let x = -16; x <= 16; x++) {
    for (let y = -1; y >= -1.5; y--) {
      v.push({ x, y, z: -2.6, sz: 0.4, color: (x + y) % 2 ? "#8b8f94" : "#7d8186" });
      v.push({ x, y, z: -8.4, sz: 0.4, color: y === -1 ? "#6b5a45" : (x + y) % 2 ? "#5a5e63" : "#4d5156" });
    }
    for (let z = -8; z <= -3; z++) v.push({ x, y: -2.0, z, color: z >= -6 && z <= -5 ? (r() > 0.5 ? "#3d9be0" : "#358fd4") : r() > 0.5 ? "#5a5e63" : "#666a70" });
    if (x % 5 === 0) v.push(...rock(x + 0.5, -3.4, 0.7, "#6f7378").map((q) => ({ ...q, y: q.y - 1.5 })));
  }
  v.push(...tree(-11, -11, 6), ...tree(10, -12, 7), ...tree(-6, -12.5, 5), ...bush(-9, 2), ...bush(10, 1.5));
  const built = Math.max(0, Math.min(1, spec.hull ?? 1));
  const n = Math.round(built * 12);
  const A = spec.island === "A";
  const deck = (i: number) => -2.4 - i * 0.5;
  for (let i = 0; i < 12; i++) {
    if (i >= n) break;
    const z = deck(i);
    // collapsed: the middle planks are gone, the two halves hang down into the gorge
    if (spec.broken && i >= 4 && i <= 7) continue;
    const drop = spec.broken ? (i < 4 ? -(i * 0.45) : -((11 - i) * 0.45)) : 0;
    v.push({ x: 0, y: -0.35 + drop, z, sx: 2.4, sy: 0.16, sz: 0.46, color: A ? (i % 2 ? "#b08a55" : "#a0784a") : i % 2 ? "#7a5230" : "#8a5f38" });
    if (A) {
      // truss: posts every second plank, top chord, diagonals made of small cubes
      for (const sx of [-1.2, 1.2]) {
        if (i % 2 === 0) v.push({ x: sx, y: 0.35 + drop, z, sx: 0.14, sy: 1.3, sz: 0.14, color: "#6b4426" });
        v.push({ x: sx, y: 1.0 + drop, z, sx: 0.12, sy: 0.12, sz: 0.52, color: "#6b4426" });
        v.push({ x: sx, y: (i % 2 ? 0.35 : 0.7) + drop, z, sx: 0.1, sy: 0.1, sz: 0.3, color: "#5c3a20" });
      }
    } else {
      // logs + rope rail
      for (const sx of [-1.25, 1.25]) {
        if (i % 3 === 0) v.push({ x: sx, y: 0.25 + drop, z, sx: 0.16, sy: 1.1, sz: 0.16, color: "#5c3a20" });
        v.push({ x: sx, y: 0.75 + drop, z, sx: 0.06, sy: 0.06, sz: 0.52, color: "#c9a86a" });
      }
    }
  }
  if (spec.broken) for (const [x, z] of [[-1, -5.4], [0.8, -6.1], [0.2, -4.7]] as const) v.push({ x, y: -1.75, z, sx: 1.8, sy: 0.18, sz: 0.4, color: "#7a5230" });
  // abutments on both edges
  if (n > 0) v.push({ x: 0, y: -0.45, z: -1.9, sx: 3, sy: 0.3, sz: 0.8, color: "#9aa0a6" });
  if (n >= 12) v.push({ x: 0, y: -0.45, z: -8.9, sx: 3, sy: 0.3, sz: 0.8, color: "#9aa0a6" });
  return v;
};
const rock = (x: number, z: number, s: number, c = "#8b8f94"): Voxel[] => [
  { x, y: s * 0.4, z, sx: s * 1.4, sy: s * 0.8, sz: s * 1.2, color: c },
  { x: x + s * 0.2, y: s * 0.95, z: z - s * 0.1, sx: s * 0.9, sy: s * 0.5, sz: s * 0.8, color: "#9aa0a6" },
];
const bush = (x: number, z: number, c = "#3f9a3a"): Voxel[] => [
  { x, y: 0.4, z, sx: 1.3, sy: 0.8, sz: 1.1, color: c },
  { x: x + 0.3, y: 0.8, z, sx: 0.8, sy: 0.5, sz: 0.8, color: "#4caf50" },
];
const house = (x: number, z: number, wall: string, roof: string): Voxel[] => [
  { x, y: 1, z, sx: 3, sy: 2, sz: 2.6, color: wall },
  { x, y: 2.35, z, sx: 3.5, sy: 0.7, sz: 3.1, color: roof },
  { x, y: 2.9, z, sx: 2.2, sy: 0.4, sz: 2.4, color: roof },
  { x: x + 0.3, y: 0.7, z: z + 1.31, sx: 0.7, sy: 1.4, sz: 0.05, color: "#3b2414" },
  { x: x - 0.9, y: 1.2, z: z + 1.31, sx: 0.5, sy: 0.5, sz: 0.05, color: "#1d3557" },
];

// v2.6 (Exp 008): recolour the greens of a set — blight (plague: leaves yellow/brown, fruit rotten),
// ash (volcano: every green turns grey) and dry (drought: grass turns straw-coloured).
const hexHsl = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return { h: (h + 360) % 360, s, l };
};
const isGreen = (c: string) => {
  if (!c.startsWith("#") || c.length !== 7) return false;
  const { h, s } = hexHsl(c);
  return h >= 70 && h <= 165 && s > 0.2;
};
export const recolor = (v: Voxel[], spec: { blight?: boolean; ash?: boolean; dry?: boolean }) => {
  if (!spec.blight && !spec.ash && !spec.dry) return v;
  return v.map((b, i) => {
    const c = b.color ?? "";
    if (spec.blight && (c === "#ffb020" || c === "#ff9f43")) return { ...b, color: "#6b4a2b" }; // rotten fruit
    if (!isGreen(c)) return b;
    const { l } = hexHsl(c);
    const high = (b.y ?? 0) > 0.6; // leaves and bushes, not the ground
    if (spec.ash) return { ...b, color: l > 0.42 ? "#9a9a9a" : i % 2 ? "#7d7d7d" : "#858585" };
    if (spec.blight && high) return { ...b, color: i % 3 === 0 ? "#b5651d" : i % 3 === 1 ? "#d4a017" : "#c9a227" };
    if (spec.dry && !high) return { ...b, color: i % 2 ? "#c9b27a" : "#bfa56a" };
    if (spec.dry && high) return { ...b, color: "#9a9a4a" };
    return b;
  });
};

const buildSet = (spec: SetSpec) => {
  const r = mulberry32(spec.set.length * 31 + (spec.island === "A" ? 1 : 2));
  const v: Voxel[] = [];
  const emissive: Voxel[] = [];
  const time = spec.time ?? "day";
  const S = spec.set;
  const grassy = ["gorge", "meeting", "board", "checklist", "field", "river", "lookout", "village", "garden", "classroom", "clinic", "workshop", "street", "powerhouse", "assembly", "market", "camp", "pasture"].includes(S);
  const rocky = S === "cliff" || S === "cave" || S === "rocks";
  const jungle = S === "jungle";
  // ground
  for (let x = -16; x <= 16; x++)
    for (let z = -14; z <= 8; z++) {
      if ((S === "beach" || S === "wreck" || S === "kitchen") && z < -5) continue; // sea starts here
      if (S === "dock" && z < -1) continue; // the pier goes out over the sea
      if ((S === "river" || S === "powerhouse") && z <= -2 && z >= -4) {
        v.push({ x, y: -0.75, z, color: spec.dirty ? (r() > 0.5 ? "#6b8e23" : "#5e7d22") : r() > 0.5 ? "#3d9be0" : "#358fd4" }); // stream
        continue;
      }
      if ((S === "cliff" || S === "rocks") && z < -4) continue;
      if (S === "gorge" && z <= -3 && z >= -8) continue; // the chasm (drawn below)
      if (S === "lookout" && z < -3) continue; // the hilltop ends in a drop
      if (S === "river" && z <= -2 && z >= -4) {
        v.push({ x, y: -0.75, z, color: r() > 0.5 ? "#3d9be0" : "#358fd4" }); // stream
        continue;
      }
      if (S === "paddy" && z > -11 && z < 4 && Math.abs(x) < 14) {
        const dike = x % 5 === 0 || z % 5 === 0;
        v.push({ x, y: dike ? -0.35 : -0.62, z, color: dike ? (r() > 0.5 ? "#7a5a3a" : "#6b4a2b") : spec.flooded ? (r() > 0.5 ? "#8a7550" : "#7d6a48") : r() > 0.5 ? "#6fb8d8" : "#62acd0" });
        continue;
      }
      const c = S === "bank" && Math.abs(x) <= 12 && z >= -12 && z <= 4
        ? (x + z) % 2 ? "#ece6d8" : "#cfc3a8" // polished marble checkerboard
        : S === "palace"
        ? Math.abs(x) <= 1 && z > -6
          ? "#b3262f" // red carpet up to the throne
          : (x + z) % 2 ? "#cfc6b0" : "#bdb39a" // stone courtyard
        : S === "clinic" && Math.abs(x) <= 8 && z >= -9 && z <= 3
        ? (x + z) % 2 ? "#e6e9ec" : "#d5dadf" // tiled floor
        : S === "workshop" && Math.abs(x) <= 7 && z >= -10 && z <= -1
          ? r() > 0.5 ? "#b9a27a" : "#ad9670" // packed earth under the shed
          : S === "street" && Math.abs(x) < 2.2
            ? (spec.stone ?? spec.island === "A") ? ((x + z) % 2 ? "#9aa0a6" : "#8b8f94") : "#c8a574" // cobbles or dirt road
            : S === "quarry"
              ? r() > 0.5 ? "#a7abb0" : "#9aa0a6"
              : rocky
        ? r() > 0.5 ? "#8b8f94" : "#7d8186"
        : jungle
          ? r() > 0.5 ? "#3f7f2c" : "#467a2a"
          : S === "village" && Math.abs(x) < 1
            ? "#c8a574" // dirt path
            : S === "garden" && z > -6 && z < 3 && x % 2 === 0
              ? "#6b4a2b" // tilled rows
              : grassy || (S === "fire" && z < -3)
                ? r() > 0.5 ? "#5fa83f" : "#56993a"
                : r() > 0.5 ? "#e9d39a" : "#dcc489";
      v.push({ x, y: -0.5, z, color: c });
    }
  if (spec.set === "beach" || spec.set === "cliff") {
    // nothing: the sea plane is drawn separately
  }
  if (spec.set === "beach") v.push(...palm(-7, -2, 6), ...palm(8, -3, 7));
  if (spec.set === "cliff") {
    if (spec.island === "B") v.push(...palm(3.2, -1, 7));
    else {
      v.push({ x: 2.5, y: 2, z: -1, sx: 0.2, sy: 4, sz: 0.2, color: "#9e9e9e" });
      v.push({ x: 2.5, y: 4, z: -1, sx: 1.6, sy: 0.15, sz: 0.15, color: "#bdbdbd" });
      v.push({ x: 2.5, y: 3.6, z: -1, sx: 1.1, sy: 0.15, sz: 0.15, color: "#bdbdbd" });
    }
  }
  if (spec.set === "fire" || spec.set === "hut" || spec.set === "meeting") {
    // hut (crooked in the "hut" set)
    const hx = spec.set === "hut" ? 3 : 0;
    const hz = spec.set === "hut" ? -3 : -7;
    for (let x = -3; x <= 3; x++)
      for (let y = 0; y < 3; y++) v.push({ x: hx + x + (spec.set === "hut" ? y * 0.25 : 0), y: y + 0.5, z: hz, color: (x + y) % 2 ? "#8a5a33" : "#7a4e2b" });
    for (let x = -4; x <= 4; x++) v.push({ x: hx + x + (spec.set === "hut" ? 0.9 : 0), y: 3.5 + (spec.set === "hut" ? x * 0.12 : 0), z: hz + 0.5, sz: 2.5, color: "#c79a5b" });
    v.push({ x: hx + 0.3, y: 1, z: hz + 0.05, sx: 1.2, sy: 2, sz: 0.2, color: "#3b2414" });
  }
  if (spec.set === "fire") {
    v.push({ x: 0, y: 0.15, z: 0.8, sx: 1.6, sy: 0.3, sz: 0.35, color: "#6b4426" });
    v.push({ x: 0, y: 0.15, z: 0.8, sx: 0.35, sy: 0.3, sz: 1.6, color: "#5c3a20" });
  }
  if (spec.set === "meeting") {
    v.push({ x: 0, y: 0.3, z: 3.4, sx: 3, sy: 0.6, sz: 0.6, color: "#6b4426" });
  }
  if (spec.set === "board" || spec.set === "checklist") {
    // wooden board on two posts
    const light = spec.set === "checklist";
    v.push({ x: -3.6, y: 2, z: -2, sx: 0.35, sy: 4, sz: 0.35, color: "#5c3a20" });
    v.push({ x: 3.6, y: 2, z: -2, sx: 0.35, sy: 4, sz: 0.35, color: "#5c3a20" });
    for (let i = 0; i < 6; i++) v.push({ x: 0, y: 1.3 + i * 0.5, z: -2.1, sx: 7, sy: 0.46, sz: 0.2, color: (i % 2 ? (light ? "#c9a06a" : "#8a5a33") : light ? "#b88f5c" : "#7a4e2b") });
    // a torch
    v.push({ x: -5, y: 1.2, z: -1.5, sx: 0.2, sy: 2.4, sz: 0.2, color: "#5c3a20" });
  }
  if (spec.set === "build" && GOAL.kind !== "ship") {
    // the goal under construction (tower, city…), with a pile of materials
    for (const b of goalVoxels(spec.hull ?? 0.5, { scale: 1.6 })) v.push({ ...b, z: b.z - 4 });
    for (let i = 0; i < 4; i++) v.push({ x: 6 + (i % 2) * 0.2, y: 0.25 + i * 0.4, z: 0.5, sx: 0.5, sy: 0.4, sz: 3, color: "#9a6a3c" });
  }
  if (spec.set === "ship" || (spec.set === "build" && GOAL.kind === "ship")) {
    for (const b of shipVoxels(spec.hull ?? 0.5, { broken: spec.broken, rotten: spec.rotten })) v.push({ ...b, z: b.z - 2.5, y: b.y + 0.4 });
    // stands and scaffold
    for (const x of [-3, 0, 3]) v.push({ x, y: 0.2, z: -2.5, sx: 0.5, sy: 0.5, sz: 2.4, color: "#5c3a20" });
    for (const x of [-4.5, 4.5]) v.push({ x, y: 2, z: -4.2, sx: 0.25, sy: 4, sz: 0.25, color: "#8a6a42" });
    v.push({ x: 0, y: 3.9, z: -4.2, sx: 9.2, sy: 0.2, sz: 0.25, color: "#8a6a42" });
    // logs and planks pile
    for (let i = 0; i < 4; i++) v.push({ x: 6 + (i % 2) * 0.2, y: 0.25 + i * 0.4, z: 0.5, sx: 0.5, sy: 0.4, sz: 3, color: "#9a6a3c" });
  }
  // ---- more corners of the island ----
  const A = spec.island === "A";
  if (S === "jungle") {
    for (const [x, z, h] of [[-8, -4, 3], [-4, -8, 4], [1, -10, 4], [6, -7, 4], [10, -3, 3], [-11, -9, 4], [12, -9, 4], [-7, 1.5, 3], [8, 2, 3]] as const) v.push(...tree(x, z, h, r() > 0.5 ? "#2f7d32" : "#1f6b2a"));
    for (const [x, z] of [[-2, -4], [4, -3], [-6, -1], [7, -1], [-10, 0], [11, 1], [0, -6]] as const) v.push(...bush(x, z, "#2e8b3e"));
    // vines and fruit
    for (const x of [-4, 6]) v.push({ x: x + 0.6, y: 4, z: -7.6, sx: 0.12, sy: 5, sz: 0.12, color: "#3f8f2f" });
    for (const [x, z] of [[-3.5, -6.9], [6.5, -5.9], [1.5, -8.8]] as const) v.push({ x, y: 6.2, z, sx: 0.4, sy: 0.4, sz: 0.4, color: "#ffb020" });
  }
  if (S === "gorge") v.push(...gorgeVoxels(spec, r));
  if (S === "river") {
    // waterfall at the back, rocks along the banks, stepping stones
    const w1 = spec.dirty ? "#7a9a3a" : "#7ec8f5";
    const w2 = spec.dirty ? "#8fae4a" : "#a9dcff";
    const w3 = spec.dirty ? "#6b8e23" : "#3d9be0";
    for (let y = 0; y < 7; y++) v.push({ x: 0, y: y + 0.2, z: -11, sx: 4, sy: 1, sz: 0.6, color: y % 2 ? w1 : w2 });
    v.push({ x: 0, y: -0.6, z: -8, sx: 6, sy: 0.3, sz: 5, color: w3 });
    for (let z = -10; z <= -5; z++) v.push({ x: 0, y: -0.7, z, sx: 2.6, sy: 0.2, sz: 1, color: w3 });
    if (spec.dirty) for (const [x, z] of [[-1, -3], [3, -2.5], [-5, -3.5], [6, -3]] as const) v.push({ x, y: -0.5, z, sx: 0.6, sy: 0.08, sz: 0.4, color: "#a8b83a" }); // scum
    for (const [x, z, s] of [[-4, -11, 2.4], [4, -11, 2.6], [-7, -9, 2], [7, -8, 1.8], [-3, -5, 0.9], [3.5, -5.2, 1]] as const) v.push(...rock(x, z, s));
    for (const x of [-6, -2, 2, 6]) v.push({ x, y: -0.35, z: -3, sx: 0.9, sy: 0.4, sz: 0.9, color: "#9aa0a6" });
    v.push(...tree(-11, -6, 6), ...tree(11, -5, 7), ...bush(-9, 2), ...bush(9, 1.5));
  }
  if (S === "cave") {
    // rock arch with a dark mouth behind the cast
    for (let x = -12; x <= 12; x++) {
      const inMouth = Math.abs(x) <= 3;
      for (let y = 0; y < 8; y++) {
        if (inMouth && y < 4 + (3 - Math.abs(x)) * 0.5) continue;
        v.push({ x, y: y + 0.5, z: -5 - Math.abs(x) * 0.15, sz: 1.5, color: (x + y) % 3 ? "#6f7378" : "#7d8186" });
      }
    }
    v.push({ x: 0, y: 2, z: -6.2, sx: 7, sy: 4.5, sz: 0.4, color: "#15171b" }); // darkness inside
    for (const [x, z, s] of [[-7, -2, 1.3], [8, -1, 1.6], [-10, 1, 1]] as const) v.push(...rock(x, z, s, "#7d8186"));
    v.push({ x: -3.6, y: 1.2, z: -4, sx: 0.2, sy: 2.4, sz: 0.2, color: "#5c3a20" }); // torch post
  }
  if (S === "lookout") {
    // hilltop: a flagpole, a stone cairn, the island below and wind-bent grass
    for (let x = -16; x <= 16; x += 2) v.push({ x, y: -1.5, z: -3.5, sx: 2, sy: 2, sz: 1, color: "#56993a" });
    v.push({ x: 3.5, y: 0.4, z: -1.5, sx: 1.6, sy: 0.8, sz: 1.6, color: "#8b8f94" }, { x: 3.5, y: 1.1, z: -1.5, sx: 1, sy: 0.6, sz: 1, color: "#9aa0a6" });
    v.push({ x: -4.5, y: 2.5, z: -2, sx: 0.18, sy: 5, sz: 0.18, color: "#8a6a42" }, { x: -3.8, y: 4.6, z: -2, sx: 1.3, sy: 0.8, sz: 0.05, color: A ? "#35d0e0" : "#ff9a3c" });
    for (let i = 0; i < 10; i++) v.push({ x: -14 + i * 3 + r(), y: 0.3, z: 1 + r() * 4, sx: 0.12, sy: 0.6, sz: 0.12, color: "#7bc043" });
  }
  if (S === "village") {
    const n = A ? 4 : 7;
    const spots: [number, number][] = [[-5, -5], [5, -5], [-9, -9], [9, -9], [-4, -12], [4, -12], [0, -15]];
    for (let i = 0; i < n; i++) v.push(...house(spots[i][0], spots[i][1], A ? "#c9b48a" : "#d9c39a", A ? "#8a7a4a" : "#b5532f"));
    for (let x = -12; x <= 12; x += 1.2) if (Math.abs(x) > 1.5) v.push({ x, y: 0.4, z: 2.8, sx: 0.12, sy: 0.8, sz: 0.12, color: "#8a5a33" });
    v.push({ x: -6.6, y: 0.6, z: 2.8, sx: 10.5, sy: 0.08, sz: 0.08, color: "#8a5a33" }, { x: 6.6, y: 0.6, z: 2.8, sx: 10.5, sy: 0.08, sz: 0.08, color: "#8a5a33" });
    v.push(...tree(-12, -4, 6), ...tree(12, -3, 6));
  }
  if (S === "garden") {
    for (let x = -10; x <= 10; x += 2) for (let z = -5; z <= 2; z += 1) if (r() > 0.25) v.push({ x, y: 0.25, z, sx: 0.3, sy: 0.5 + r() * 0.4, sz: 0.3, color: r() > 0.3 ? "#5fa83f" : "#8bc34a" });
    for (let x = -12; x <= 12; x += 1.5) v.push({ x, y: 0.5, z: -7, sx: 0.15, sy: 1, sz: 0.15, color: "#8a5a33" });
    v.push({ x: 0, y: 0.8, z: -7, sx: 24, sy: 0.08, sz: 0.08, color: "#8a5a33" });
    v.push({ x: 9, y: 1.2, z: -9, sx: 0.2, sy: 2.4, sz: 0.2, color: "#8a5a33" }, { x: 9, y: 2.1, z: -9, sx: 1.6, sy: 0.15, sz: 0.15, color: "#8a5a33" }, { x: 9, y: 2.6, z: -9, sx: 0.6, sy: 0.6, sz: 0.4, color: "#e9d39a" });
    v.push(...tree(-12, -10, 6), ...tree(13, -11, 7));
  }
  if (S === "rocks") {
    for (const [x, z, s] of [[-9, -3, 2], [-5, -5, 1.4], [6, -4, 2.2], [10, -1, 1.5], [-12, 0, 1.6], [2, -6, 1.2]] as const) v.push(...rock(x, z, s, "#6f7378"));
    for (const [x, z] of [[-2, -2.5], [3, -1.5]] as const) v.push({ x, y: -0.42, z, sx: 2.2, sy: 0.1, sz: 1.4, color: "#4aa3df" }); // tide pools
    v.push({ x: -2, y: -0.3, z: -2.5, sx: 0.35, sy: 0.15, sz: 0.2, color: "#ff6b4a" }, { x: 3.2, y: -0.3, z: -1.3, sx: 0.3, sy: 0.15, sz: 0.3, color: "#f28bd0" });
  }
  if (S === "wreck") {
    // the sunk ship's broken hull on the sand, crates, suitcases and a backpack washed ashore
    for (let i = 0; i < 7; i++) v.push({ x: -6 + i * 0.9, y: 0.4 + Math.sin(i / 2) * 0.6, z: -4.5 + i * 0.15, sx: 0.9, sy: 1.6, sz: 2.4, color: i % 2 ? "#7a5230" : "#6b4426" });
    v.push({ x: -3.5, y: 2.5, z: -4, sx: 0.25, sy: 4.5, sz: 0.25, color: "#5c3a20", }, { x: -3, y: 3.8, z: -4, sx: 2.2, sy: 1.4, sz: 0.05, color: "#e8e0cc" });
    for (const [x, z, c] of [[4, -1, "#b07a45"], [5.5, 0.5, "#b07a45"], [8, -2, "#1d3557"], [-9, 1, "#c0392b"], [9, 1.5, "#2d6a4f"]] as const) v.push({ x, y: 0.35, z, sx: 1, sy: 0.7, sz: 0.7, color: c });
    v.push(...palm(-12, -3, 6), ...palm(12, -2, 7));
  }
  if (S === "classroom") {
    // big shade tree, log benches and a slate leaning on the trunk
    v.push(...tree(4, -5, 6, "#2f7d32"));
    v.push({ x: 4, y: 7.5, z: -5, sx: 7, sy: 1.6, sz: 6, color: "#3c9440" });
    for (const z of [2.5, 4]) v.push({ x: 0, y: 0.25, z, sx: 6, sy: 0.5, sz: 0.6, color: "#7a5230" });
    v.push({ x: 1.2, y: 1.6, z: -4.4, sx: 2.8, sy: 1.8, sz: 0.15, color: "#2f3e35" }, { x: 1.2, y: 1.6, z: -4.3, sx: 3, sy: 2, sz: 0.1, color: "#8a5a33" });
    v.push({ x: 0.6, y: 1.9, z: -4.3, sx: 1.2, sy: 0.08, sz: 0.02, color: "#f2f2f2" }, { x: 1.4, y: 1.5, z: -4.3, sx: 1.6, sy: 0.08, sz: 0.02, color: "#f2f2f2" });
    v.push(...bush(-9, -6), ...bush(10, -2), ...tree(-11, -9, 7));
  }
  if (S === "kitchen") {
    // drying racks full of fish, clay pots, a smoking oven and a coconut pile
    for (const x of [-6, 6]) {
      v.push({ x: x - 1.5, y: 1, z: -3, sx: 0.15, sy: 2, sz: 0.15, color: "#5c3a20" }, { x: x + 1.5, y: 1, z: -3, sx: 0.15, sy: 2, sz: 0.15, color: "#5c3a20" });
      v.push({ x, y: 1.9, z: -3, sx: 3.2, sy: 0.1, sz: 0.1, color: "#8a5a33" });
      for (let i = 0; i < 5; i++) v.push({ x: x - 1.2 + i * 0.6, y: 1.5, z: -3, sx: 0.22, sy: 0.65, sz: 0.1, color: A && i > 2 ? "#8a5a33" : "#ff9f43" });
    }
    v.push({ x: 0, y: 0.6, z: -4, sx: 2, sy: 1.2, sz: 1.6, color: "#a0522d" }, { x: 0, y: 1.4, z: -4, sx: 1.2, sy: 0.4, sz: 1, color: "#8b4513" });
    for (const [x, z] of [[-2.5, 1.8], [2.8, 2], [3.6, 2.4]] as const) v.push({ x, y: 0.35, z, sx: 0.7, sy: 0.7, sz: 0.7, color: "#b5652f" });
    v.push(...palm(-12, -3, 6), ...palm(12, -2, 7));
  }
  // ---- town sets (Exp 005) ----
  const obj = (id: string, x: number, z: number, k = 1, glow = false) => {
    for (const [bx, by, bz, sx, sy, sz, c] of (SCENE_EXTRA[id] ?? SCENE[id])()) {
      const vox = { x: x + bx * k, y: by * k, z: z + bz * k, sx: sx * k, sy: sy * k, sz: sz * k, color: c };
      if (glow && (c === "#ffb020" || c === "#ff6a00")) emissive.push(vox);
      else v.push(vox);
    }
  };
  const lit = !!spec.lit;
  if (S === "clinic") {
    for (let x = -8; x <= 8; x++) for (let y = 0; y < 4; y++) v.push({ x, y: y + 0.5, z: -9.5, color: y === 3 ? "#dfe4ea" : "#f4f6f8" });
    for (const x of [-8.5, 8.5]) for (let z = -9; z <= -3; z++) for (let y = 0; y < 4; y++) v.push({ x, y: y + 0.5, z, color: "#eef1f4" });
    v.push({ x: 0, y: 4.25, z: -7, sx: 18, sy: 0.4, sz: 5.5, color: "#cfd6dd" });
    v.push({ x: 0, y: 3.1, z: -8.9, sx: 2.2, sy: 0.6, sz: 0.1, color: "#e63946" }, { x: 0, y: 3.1, z: -8.9, sx: 0.6, sy: 2.0, sz: 0.1, color: "#e63946" });
    for (const x of [-5, 0, 5]) obj("sickbed", x, -6.6);
    for (const x of [-2.5, 2.5]) v.push({ x, y: 1.3, z: -6.5, sx: 0.08, sy: 2.6, sz: 3.4, color: "#bfe3f2" });
    v.push({ x: -7.6, y: 1.6, z: -4.5, sx: 0.6, sy: 3, sz: 2.4, color: "#9a6a3c" });
    for (let i = 0; i < 6; i++) v.push({ x: -7.25, y: 0.7 + Math.floor(i / 2) * 0.9, z: -5.2 + (i % 2) * 1.2, sx: 0.2, sy: 0.4, sz: 0.3, color: i % 3 ? "#e8f4ff" : "#ffe08a" });
    if (lit) for (const x of [-5, 0, 5]) emissive.push({ x, y: 4.0, z: -6, sx: 1.2, sy: 0.12, sz: 0.3, color: "#fff3c4" });
    v.push(...tree(-12, -5, 6), ...tree(12, -6, 6));
  }
  if (S === "dock") {
    for (let z = -1; z >= -16; z--) v.push({ x: 2.5, y: 0.05, z, sx: 3.4, sy: 0.22, sz: 0.92, color: z % 2 ? "#a0703c" : "#8a5a33" });
    for (let z = -2; z >= -16; z -= 3) for (const x of [0.9, 4.1]) v.push({ x, y: -0.5, z, sx: 0.3, sy: 1.4, sz: 0.3, color: "#5c3a20" });
    for (const z of [-4, -10]) v.push({ x: 4.1, y: 0.45, z, sx: 0.35, sy: 0.6, sz: 0.35, color: "#3d4450" });
    if (spec.hull !== undefined) for (const b of shipVoxels(spec.hull, {})) v.push({ ...b, x: b.x * 0.9 - 5, z: b.z * 0.9 - 10, y: b.y * 0.9 - 0.3 });
    else v.push({ x: 7, y: -0.2, z: -8, sx: 1.4, sy: 0.5, sz: 3.4, color: "#8a5a33" }, { x: 7, y: 0.1, z: -8, sx: 1.1, sy: 0.12, sz: 3.0, color: "#6b4426" });
    v.push({ x: -4, y: 0.4, z: 1.5, sx: 0.8, sy: 0.8, sz: 0.8, color: "#b07a45" }, { x: -5, y: 0.4, z: 2.2, sx: 0.8, sy: 0.8, sz: 0.8, color: "#b07a45" }, { x: -6.2, y: 0.45, z: 1, sx: 0.7, sy: 0.9, sz: 0.7, color: "#9a6a3c" });
    if (lit) for (const z of [-3, -9, -15]) obj("lamp", 1.2, z, 1, true);
    v.push(...palm(-11, 0, 6), ...palm(11, 1, 7));
  }
  if (S === "workshop") {
    for (const [x, z] of [[-7, -9.5], [7, -9.5], [-7, -2], [7, -2]] as const) v.push({ x, y: 2, z, sx: 0.4, sy: 4, sz: 0.4, color: "#5c3a20" });
    v.push({ x: 0, y: 4.2, z: -6, sx: 15.5, sy: 0.3, sz: 9, color: "#7d5a3a" });
    for (let y = 0; y < 4; y++) v.push({ x: 0, y: y + 0.5, z: -10, sx: 14, sy: 1, sz: 0.3, color: y % 2 ? "#8a5a33" : "#7a4e2b" });
    // tools on the back wall
    for (let i = 0; i < 6; i++) v.push({ x: -5 + i * 2, y: 2.6, z: -9.75, sx: 0.12, sy: 1.0, sz: 0.1, color: "#5c3a20" }, { x: -5 + i * 2, y: 3.15, z: -9.75, sx: i % 2 ? 0.5 : 0.25, sy: 0.25, sz: 0.1, color: "#9aa3ad" });
    // big gear
    v.push({ x: 4.5, y: 1.4, z: -9.7, sx: 1.6, sy: 1.6, sz: 0.15, color: "#7d858f" });
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const) v.push({ x: 4.5 + dx, y: 1.4 + dy, z: -9.7, sx: 0.35, sy: 0.35, sz: 0.15, color: "#7d858f" });
    v.push({ x: 4.5, y: 1.4, z: -9.6, sx: 0.5, sy: 0.5, sz: 0.1, color: "#3d4450" });
    // workbench with a vice and a small gear
    v.push({ x: -1, y: 0.9, z: -6.5, sx: 4.5, sy: 0.2, sz: 1.6, color: "#9a6a3c" });
    for (const [x, z] of [[-3, -7.1], [1, -7.1], [-3, -5.9], [1, -5.9]] as const) v.push({ x, y: 0.4, z, sx: 0.2, sy: 0.8, sz: 0.2, color: "#5c3a20" });
    v.push({ x: -2.5, y: 1.2, z: -6.5, sx: 0.5, sy: 0.4, sz: 0.4, color: "#5f666e" }, { x: 0.3, y: 1.1, z: -6.5, sx: 0.7, sy: 0.15, sz: 0.7, color: "#b87333" });
    v.push({ x: -5.2, y: 0.4, z: -5, sx: 1, sy: 0.8, sz: 0.6, color: "#3d4450" }, { x: -5.2, y: 0.95, z: -5, sx: 1.4, sy: 0.3, sz: 0.5, color: "#5f666e" });
    v.push({ x: 6, y: 0.45, z: -4, sx: 0.7, sy: 0.9, sz: 0.7, color: "#9a6a3c" }, { x: 6, y: 0.45, z: -5.2, sx: 0.7, sy: 0.9, sz: 0.7, color: "#555" });
    if (lit) emissive.push({ x: 0, y: 3.95, z: -6, sx: 0.4, sy: 0.25, sz: 0.4, color: "#fff3c4" });
    v.push(...tree(-12, -6, 6), ...tree(12, -4, 6));
  }
  if (S === "street") {
    const stone = spec.stone ?? A;
    const spots: [number, number][] = [[-5.5, -3], [5.5, -3], [-5.5, -8.5], [5.5, -8.5], [-5.5, -14], [5.5, -14]];
    spots.forEach(([x, z], i) => {
      if (spec.ruined && i !== 1 && i !== 4) obj("rubble", x, z, 1.4);
      else v.push(...house(x, z, stone ? "#a7abb0" : "#c9a06a", stone ? "#6d5a46" : "#d8bd7c"));
      if (lit && !(spec.ruined && i !== 1 && i !== 4)) emissive.push({ x: x - 0.9, y: 1.2, z: z + 1.33, sx: 0.5, sy: 0.5, sz: 0.04, color: "#ffd27a" });
    });
    if (spec.ruined) obj("poleDown", -2, -1.5);
    for (const z of [-0.5, -6, -11.5]) for (const x of [-2.7, 2.7]) {
      if (spec.ruined && x < 0) continue;
      for (const [bx, by, bz, sx, sy, sz, c] of SCENE_EXTRA[lit ? "lamp" : "lampOff"]()) {
        const vox = { x: x + (x < 0 ? bx : -bx), y: by, z: z + bz, sx, sy, sz, color: c };
        if (c === "#ffb020") emissive.push(vox);
        else v.push(vox);
      }
    }
    v.push(...tree(-11, -6, 6), ...tree(11, -10, 7));
  }
  if (S === "quarry") {
    for (let x = -14; x <= 14; x++) {
      const h = 3 + ((x * 7) % 3) + (Math.abs(x) > 8 ? 2 : 0);
      for (let y = 0; y < h; y++) v.push({ x, y: y + 0.5, z: -9 - (y > 2 ? 1 : 0), sz: 2, color: (x + y) % 3 ? "#a7abb0" : "#9aa0a6" });
    }
    for (const [x, z] of [[6, -4], [8, -2.5]] as const) obj("blocks", x, z, 1.1);
    // foundation outline (low wall)
    for (let x = -7; x <= -1; x++) v.push({ x, y: 0.25, z: -5, sy: 0.5, color: "#8b8f94" }, { x, y: 0.25, z: -1.5, sy: 0.5, color: "#8b8f94" });
    for (let z = -5; z <= -1.5; z++) v.push({ x: -7, y: 0.25, z, sy: 0.5, color: "#8b8f94" }, { x: -1, y: 0.25, z, sy: 0.5, color: "#8b8f94" });
    v.push(...tree(-13, -4, 5), ...tree(13, -5, 6));
  }
  if (S === "powerhouse") {
    // generator shed, poles with wire, lamps; the water wheel turns (drawn in render)
    v.push({ x: -8.5, y: 1.4, z: -7, sx: 3, sy: 2.8, sz: 2.6, color: "#8a5a33" }, { x: -8.5, y: 3, z: -7, sx: 3.4, sy: 0.4, sz: 3, color: "#6b4426" });
    obj("generator", -5.8, -6.2, 1, true);
    v.push({ x: -4, y: 1.2, z: -4.6, sx: 0.3, sy: 0.3, sz: 1.8, color: "#5f666e" }); // axle to the wheel
    for (const x of [1, 6, 11]) obj("pole", x, -7.5);
    for (const [x, z, s2] of [[8, -11, 2], [-12, -10, 1.6], [12, -4, 1.2]] as const) v.push(...rock(x, z, s2));
    v.push(...tree(-13, -4, 6), ...tree(14, -9, 7));
    if (lit) for (const x of [3, 9]) obj("lamp", x, -0.5, 1, true);
    else for (const x of [3, 9]) obj("lampOff", x, -0.5);
  }
  // ---- Exp 006: the king's palace (hull = how much of it is built) and the open-air assembly ----
  if (S === "palace") {
    const k = Math.max(0.15, Math.min(1, spec.hull ?? 0.6));
    const W = Math.round(5 + 7 * k); // half width of the façade
    const Hh = Math.round(3 + 6 * k); // wall height
    const stone = (x: number, y: number) => ((x + y) % 2 ? "#e3d9bf" : "#d6caa8");
    for (let x = -W; x <= W; x++) for (let y = 0; y < Hh; y++) {
      const door = Math.abs(x) <= 1 && y < 3;
      const win = Math.abs(x) % 3 === 2 && y % 3 === 1 && y > 1;
      v.push({ x, y: y + 0.5, z: -11, color: door ? "#5c3a20" : win ? "#1d3557" : stone(x, y) });
    }
    for (let x = -W; x <= W; x += 2) v.push({ x, y: Hh + 0.5, z: -11, color: "#d6caa8" }); // battlements
    for (const tx of [-W - 1, W + 1]) {
      for (let y = 0; y < Hh + 3; y++) v.push({ x: tx, y: y + 0.5, z: -11, sx: 2, sz: 2, color: stone(tx, y) });
      v.push({ x: tx, y: Hh + 3.6, z: -11, sx: 2.4, sy: 1.2, sz: 2.4, color: "#b3262f" });
      v.push({ x: tx, y: Hh + 5, z: -11, sx: 0.12, sy: 1.6, sz: 0.12, color: "#bdbdbd" }, { x: tx + 0.5, y: Hh + 5.5, z: -11, sx: 0.9, sy: 0.5, sz: 0.04, color: "#ffd23f" });
    }
    if (k < 0.98) {
      // scaffolding on the unfinished upper floors
      for (let x = -W; x <= W; x += 3) v.push({ x, y: (Hh + 3) / 2, z: -9.8, sx: 0.18, sy: Hh + 3, sz: 0.18, color: "#8a6a42" });
      for (const y of [Hh - 1, Hh + 1.5]) v.push({ x: 0, y, z: -9.8, sx: 2 * W + 1, sy: 0.18, sz: 0.5, color: "#8a6a42" });
      v.push({ x: W - 2, y: 0.4, z: -7.5, sx: 2.2, sy: 0.8, sz: 1.2, color: "#d6caa8" }, { x: W - 2.2, y: 1.1, z: -7.5, sx: 1.4, sy: 0.6, sz: 1.0, color: "#e3d9bf" });
    }
    for (const x of [-5, 5]) for (const z of [-3, -7]) for (let y = 0; y < 4; y++) v.push({ x, y: y + 0.5, z, sx: 0.8, sz: 0.8, color: y === 3 ? "#e3d9bf" : "#ece4cf" });
    obj("throne", 0, -7.2, 1);
    for (const x of [-3, 3]) {
      v.push({ x, y: 1.1, z: -8.6, sx: 0.18, sy: 2.2, sz: 0.18, color: "#5c3a20" });
      (time === "day" ? v : emissive).push({ x, y: 2.4, z: -8.6, sx: 0.36, sy: 0.4, sz: 0.36, color: "#ff9a2a" });
    }
    v.push(...palm(-14, -6, 7), ...palm(14, -5, 6));
  }
  if (S === "assembly") {
    // log benches in a half circle around a podium, the ballot box and a tally board
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / 6);
      const x = Math.cos(a) * 8, z = -4 - Math.sin(a) * 5.5;
      v.push({ x, y: 0.3, z, sx: 2.6, sy: 0.6, sz: 0.7, color: i % 2 ? "#7a5230" : "#8a5f38" });
    }
    obj("podium", 0, -4.2);
    obj("ballotbox", 4.2, 0.6);
    v.push({ x: -5.5, y: 1.6, z: -9.5, sx: 0.25, sy: 3.2, sz: 0.25, color: "#5c3a20" }, { x: -1.5, y: 1.6, z: -9.5, sx: 0.25, sy: 3.2, sz: 0.25, color: "#5c3a20" });
    v.push({ x: -3.5, y: 2.3, z: -9.6, sx: 4.4, sy: 2.2, sz: 0.15, color: "#2f3e35" });
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) v.push({ x: -5.1 + i * 0.9 + j * 0.13, y: 2.6, z: -9.5, sx: 0.05, sy: 0.5, sz: 0.02, color: "#f2f2f2" });
      v.push({ x: -4.7 + i * 0.9, y: 2.6, z: -9.49, sx: 0.65, sy: 0.05, sz: 0.02, color: "#f2f2f2" });
    }
    v.push({ x: -3.5, y: 1.75, z: -9.5, sx: 3.2, sy: 0.06, sz: 0.02, color: "#35d0e0" });
    v.push({ x: 6, y: 2, z: -10, sx: 0.15, sy: 4, sz: 0.15, color: "#bdbdbd" }, { x: 6.6, y: 3.6, z: -10, sx: 1.2, sy: 0.7, sz: 0.04, color: "#35d0e0" });
    v.push(...tree(-12, -8, 6), ...tree(12, -7, 7), ...bush(-10, 1), ...bush(10, 2));
  }
  // ---- Exp 007 (v2.5): market, rice paddy, tent camp, goat pasture ----
  if (S === "market") {
    // two rows of stalls with striped awnings, crates and a dirt plaza
    for (const [x, z] of [[-7, -5], [-2.5, -6.5], [2.5, -6.5], [7, -5]] as const) obj("stall", x, z, 1.2);
    for (const [x, z] of [[-9, 0], [9, 0.5], [-5, 2], [5.5, 2.5]] as const) v.push({ x, y: 0.4, z, sx: 0.8, sy: 0.8, sz: 0.8, color: "#b07a45" });
    obj("barrel", -10.5, -3);
    v.push(...tree(-13, -8, 6), ...tree(13, -8, 6), ...palm(-14, 1, 6), ...palm(14, 2, 7));
  }
  if (S === "paddy") {
    // rice plants in the flooded terraces (bent and muddy after the storm)
    for (let x = -12; x <= 12; x += 1.5) for (let z = -9; z <= 2; z += 1.5) {
      if (Math.round(x) % 5 === 0 || Math.round(z) % 5 === 0 || r() < 0.2) continue;
      v.push({ x, y: spec.flooded ? -0.3 : -0.1, z, sx: 0.14, sy: spec.flooded ? 0.35 : 0.8, sz: 0.14, color: spec.flooded ? "#8a8a3a" : r() > 0.4 ? "#7bc043" : "#a5d65a" });
    }
    v.push(...tree(-14, -12, 7), ...palm(14, -11, 7), ...bush(-14, 5), ...bush(13, 5));
    v.push({ x: 0, y: 3, z: -16, sx: 30, sy: 6, sz: 2, color: "#3f8a3a" }); // hill behind
  }
  if (S === "camp") {
    // rows of canvas tents, a washing line and the supplies from the ship
    const tentAt: [number, number][] = [[-9, -6], [-5, -8], [-1, -6], [3, -8], [7, -6], [11, -8], [-11, -11], [-7, -12], [1, -12], [9, -12]];
    for (const [x, z] of tentAt) obj("tent", x, z, 1.1);
    v.push({ x: 0, y: 1.8, z: -2.5, sx: 9, sy: 0.04, sz: 0.04, color: "#e8e8e8" }, { x: -4.5, y: 0.9, z: -2.5, sx: 0.12, sy: 1.8, sz: 0.12, color: "#8a5a33" }, { x: 4.5, y: 0.9, z: -2.5, sx: 0.12, sy: 1.8, sz: 0.12, color: "#8a5a33" });
    for (const [x, c] of [[-2.5, "#e63946"], [-0.8, "#35d0e0"], [1, "#ffd23f"], [2.8, "#f2f2f2"]] as const) v.push({ x, y: 1.4, z: -2.5, sx: 0.8, sy: 0.7, sz: 0.04, color: c });
    v.push(...palm(-14, -2, 6), ...palm(14, -3, 7));
  }
  if (S === "pasture") {
    // hillside meadow with a stone wall, a wooden pen and goats grazing
    for (let x = -12; x <= 12; x += 1) v.push({ x, y: 0.35, z: -8, sx: 1, sy: 0.7, sz: 0.6, color: x % 2 ? "#8b8f94" : "#7d8186" });
    for (const x of [6, 8, 10, 12]) v.push({ x, y: 0.5, z: -3, sx: 0.12, sy: 1, sz: 0.12, color: "#8a5a33" });
    v.push({ x: 9, y: 0.75, z: -3, sx: 6, sy: 0.08, sz: 0.08, color: "#8a5a33" });
    for (const [x, z, rot] of [[-6, -4, 0.4], [-9, -1, -0.8], [7, -5, 1.2], [10, -6, -0.3], [-3, -6, 2.2]] as const) {
      const g = SCENE_EXTRA.goat();
      for (const [bx, by, bz, sx, sy, sz, c] of g) {
        const cx = Math.cos(rot), sn = Math.sin(rot);
        v.push({ x: x + bx * cx + bz * sn, y: by, z: z - bx * sn + bz * cx, sx: Math.abs(sx * cx) + Math.abs(sz * sn), sy, sz: Math.abs(sz * cx) + Math.abs(sx * sn), color: c });
      }
    }
    v.push(...tree(-13, -11, 6), ...tree(13, -11, 7), ...bush(-12, 3), ...bush(12, 4));
    v.push({ x: 0, y: 4, z: -18, sx: 34, sy: 8, sz: 2, color: "#4a8f3c" });
  }
  // ---- Exp 009 (v2.7): bank hall ----
  if (S === "bank") {
    // back wall in pale stone with columns, a round vault door and a gold «$» medallion; counter, safe and money sacks
    const stoneC = (x: number, y: number) => ((x + y) % 2 ? "#e3d9bf" : "#d6caa8");
    for (let x = -12; x <= 12; x++) for (let y = 0; y < 8; y++) {
      const vault = Math.hypot(x - 6, y - 2.6) < 2.6;
      v.push({ x, y: y + 0.5, z: -12, color: vault ? (Math.hypot(x - 6, y - 2.6) < 1.2 ? "#9aa3ad" : "#7d858f") : stoneC(x, y) });
    }
    v.push({ x: 6, y: 3.1, z: -11.4, sx: 0.4, sy: 0.4, sz: 0.4, color: "#2b2f36" }, { x: 7.3, y: 3.1, z: -11.4, sx: 0.9, sy: 0.18, sz: 0.2, color: "#bdbdbd" });
    for (const x of [-11, -7, -3, 1]) {
      for (let y = 0; y < 7; y++) v.push({ x, y: y + 0.5, z: -11, sx: 0.9, sz: 0.9, color: y === 6 ? "#e3d9bf" : "#f4efe2" });
    }
    v.push({ x: -5, y: 8.4, z: -11.6, sx: 14, sy: 0.8, sz: 1.2, color: "#cbbf9f" }, { x: 0, y: 8.9, z: -11.6, sx: 26, sy: 0.3, sz: 1.4, color: "#bdb196" });
    // gold medallion with a dollar sign above the counter
    v.push({ x: -5, y: 6.4, z: -11.4, sx: 2.0, sy: 2.0, sz: 0.2, color: "#d4a017" }, { x: -5, y: 6.4, z: -11.25, sx: 0.25, sy: 1.6, sz: 0.1, color: "#7a5a10" });
    for (const y of [6.85, 6.4, 5.95]) v.push({ x: -5, y, z: -11.22, sx: 0.9, sy: 0.18, sz: 0.1, color: "#7a5a10" });
    obj("bankdesk", -5, -8, 1.2);
    obj("safe", 9.5, -8.5, 1.1);
    obj("cashpile", 3.5, -9.5, 1.1);
    obj("sacks", -10.5, -8, 0.9);
    // velvet rope queue posts
    for (const x of [-9, -6, -3]) v.push({ x, y: 0.5, z: -3.5, sx: 0.16, sy: 1, sz: 0.16, color: "#d4a017" });
    v.push({ x: -6, y: 0.85, z: -3.5, sx: 6, sy: 0.08, sz: 0.08, color: "#9b1c31" });
    v.push(...palm(-14.5, 2, 6), ...palm(14.5, 1, 7));
  }
  // fire / torch flames handled as emissive (animated in render)
  return { v: recolor(v, spec), emissive, time };
};

const extrasFor = (spec: SetSpec) => {
  const n = spec.crowd ?? 0;
  const r = mulberry32(n * 13 + spec.set.length);
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI * 0.9 + (Math.PI * 0.8 * i) / Math.max(1, n - 1) + (r() - 0.5) * 0.15;
    const rad = 6 + r() * 2.5;
    return {
      look: {
        shirt: EXTRA_SHIRTS[Math.floor(r() * EXTRA_SHIRTS.length)],
        pants: "#3b4252",
        hair: EXTRA_HAIR[Math.floor(r() * EXTRA_HAIR.length)],
        skin: EXTRA_SKINS[Math.floor(r() * EXTRA_SKINS.length)],
        long: r() > 0.6,
        ...(r() < CROWD_STYLE[spec.island].share ? CROWD_STYLE[spec.island].look : {}),
      },
      pos: [Math.cos(a) * rad, 0, Math.sin(a) * rad * 0.55 - 1.5] as [number, number, number],
      rot: -a - Math.PI / 2,
      seed: i + 3,
      pose: (spec.crowdPose ?? (spec.set === "ship" || spec.set === "build" ? "work" : r() > 0.7 ? "talk" : "stand")) as CastRef["pose"],
    };
  });
};

// Water wheel of the power plant: paddles turning with the river
const WaterWheel = ({ t, at, dirty }: { t: number; at: [number, number, number]; dirty: boolean }) => (
  <group position={at} rotation={[0, 0, -t * 1.4]}>
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      return (
        <group key={i} rotation={[0, 0, a]}>
          <mesh position={[0, 1.15, 0]} castShadow>
            <boxGeometry args={[0.16, 2.3, 0.16]} />
            <meshStandardMaterial color="#5c3a20" />
          </mesh>
          <mesh position={[0, 2.2, 0]} castShadow>
            <boxGeometry args={[0.7, 0.18, 1.1]} />
            <meshStandardMaterial color={dirty ? "#6b7f3a" : "#8a5a33"} />
          </mesh>
        </group>
      );
    })}
    <mesh>
      <boxGeometry args={[0.6, 0.6, 1.3]} />
      <meshStandardMaterial color="#3d4450" />
    </mesh>
  </group>
);

const BIRD_CENTERS: [number, number][] = [[-4, -8], [6, -10]];
const FISH_SPOTS: [number, number][] = [[-9, -12], [-2, -16], [5, -11], [11, -15], [0, -22]];

export const SetScene = ({ spec, frame, segDur, beatStarts, wide }: { spec: SetSpec; frame: number; segDur: number; beatStarts: number[]; wide: boolean[] }) => {
  const { width, height } = useVideoConfig();
  const built = useMemo(() => buildSet(spec), [spec]);
  const extras = useMemo(() => extrasFor(spec), [spec]);
  const placed = useMemo(() => castPositions(spec), [spec]);
  const L = LIGHT[built.time];
  const t = frame / 30;
  const pose = setPose(spec, frame, segDur, beatStarts, wide);
  const night = built.time === "night";
  const outdoorsLife = !night && spec.set !== "board" && spec.set !== "checklist" && spec.set !== "clinic" && spec.set !== "workshop";
  // two islanders crossing the background in daytime sets
  const passers =
    built.time === "day" && !["cliff", "cave", "jungle", "lookout", "river", "powerhouse", "clinic", "workshop", "dock"].includes(spec.set)
      ? [0, 1].map((i) => {
          const span = 26;
          const x = ((t * 1.6 + i * 13) % span) - span / 2;
          const z = ["beach", "rocks", "wreck", "kitchen"].includes(spec.set) ? -3.6 - i : spec.set === "village" ? 0.5 + i * 0.6 : spec.set === "street" ? -5 - i * 4 : -9.5 - i * 1.5;
          return { x: i ? -x : x, z, rot: i ? -Math.PI / 2 : Math.PI / 2, i };
        })
      : [];
  const flick = 0.75 + 0.25 * Math.sin(frame * 0.9) * Math.sin(frame * 0.37 + 1);
  const hasFire = spec.set === "fire";
  const hasTorch = ((spec.set === "board" || spec.set === "checklist") && built.time !== "day") || spec.set === "cave";
  const seaY = spec.set === "cliff" || spec.set === "lookout" ? -10 : -0.45;
  const coastal = ["beach", "cliff", "rocks", "wreck", "kitchen", "lookout", "dock"].includes(spec.set);

  const flames: Voxel[] = [];
  if (hasFire) {
    flames.push({ x: 0, y: 0.55, z: 0.8, sx: 0.7, sy: 0.7 * flick + 0.2, sz: 0.7, color: "#ff7a1a" });
    flames.push({ x: 0.1, y: 0.9 + flick * 0.2, z: 0.85, sx: 0.4, sy: 0.5 * flick, sz: 0.4, color: "#ffd23f" });
  }
  if (hasTorch) flames.push(spec.set === "cave" ? { x: -3.6, y: 2.6, z: -4, sx: 0.4, sy: 0.5 * flick + 0.2, sz: 0.4, color: "#ff9a2a" } : { x: -5, y: 2.6, z: -1.5, sx: 0.4, sy: 0.5 * flick + 0.2, sz: 0.4, color: "#ff9a2a" });

  return (
    <ThreeCanvas width={width} height={height} shadows style={{ backgroundColor: L.sky }}>
      <CameraRig pose={pose} />
      <fog attach="fog" args={[L.sky, spec.set === "cliff" || spec.set === "lookout" ? 60 : L.fog[0], spec.set === "cliff" || spec.set === "lookout" ? 160 : L.fog[1]]} />
      <ambientLight intensity={L.amb} color={L.ambColor} />
      <directionalLight
        position={[-8, 18, 10]}
        intensity={L.sun}
        color={L.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
      />
      {hasFire ? <pointLight position={[0, 1.6, 0.8]} intensity={60 * flick} distance={18} decay={1.6} color="#ffae5c" castShadow /> : null}
      {hasTorch ? <pointLight position={spec.set === "cave" ? [-3.6, 3, -3] : [-5, 3, -1]} intensity={70 * flick} distance={18} decay={1.5} color="#ffae5c" /> : null}
      {night ? <hemisphereLight args={["#9fb6ff", "#3a3020", 0.6]} /> : null}
      {night ? <pointLight position={[2.5, 4.5, 5]} intensity={45} distance={20} decay={1.4} color="#ffd8a8" /> : null}
      {outdoorsLife ? <Birds t={t} centers={BIRD_CENTERS} count={6} height={[7, 10]} radius={[4, 9]} scale={0.8} seed={spec.set.length} /> : null}
      {spec.set === "beach" || spec.set === "rocks" ? <Fish t={t} spots={FISH_SPOTS} waterY={-0.6} /> : null}
      {passers.map((p) => (
        <Kid key={`p${p.i}`} look={{ shirt: EXTRA_SHIRTS[p.i + 2], pants: "#3b4252", hair: EXTRA_HAIR[p.i], skin: EXTRA_SKINS[p.i + 1] }} pose="walk" t={t} seed={p.i + 9} position={[p.x, 0, p.z]} rotation={p.rot} />
      ))}
      {coastal ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, seaY, -40]}>
          <planeGeometry args={[300, 80]} />
          <meshStandardMaterial color={built.time === "night" ? "#123055" : built.time === "dusk" ? "#3f6fa0" : "#2f86c9"} roughness={0.4} />
        </mesh>
      ) : null}
      <SetSky time={built.time} t={t} />
      <VoxelSet voxels={built.v} />
      {flames.length ? <VoxelSet voxels={flames} castShadow={false} emissive="#ff8a2a" /> : null}
      {built.emissive.length ? <VoxelSet voxels={built.emissive} castShadow={false} emissive="#ffc04d" /> : null}
      {spec.lit && night ? <pointLight position={[0, 4, -4]} intensity={55} distance={22} decay={1.4} color="#ffd27a" /> : null}
      {spec.set === "powerhouse" ? <WaterWheel t={t} at={[-4, 1.3, -3]} dirty={!!spec.dirty} /> : null}
      {extras.map((e, i) => (
        <Kid key={`x${i}`} look={e.look} pose={e.pose} t={t} seed={e.seed} position={e.pos} rotation={e.rot} />
      ))}
      {placed.filter((p) => p.ref.hammock && (p.ref.pose === "lie" || p.ref.pose === "sleep")).map((p, i) => (
        <Hammock key={`h${i}`} pos={p.pos} rot={p.rot} />
      ))}
      {placed.map((p, i) => {
        const look = CAST[p.ref.id];
        if (!look) throw new Error(`Personaje "${p.ref.id}" no existe en cast.ts`);
        return <Kid key={p.ref.id + i} look={look} pose={p.ref.pose} expr={p.ref.expr} prop={p.ref.prop} t={t} seed={i} position={p.pos} rotation={p.rot} scale={p.ref.size ?? 1} />;
      })}
      {spec.set !== "ship" && spec.set !== "build" && spec.cast.some((c) => c.pose === "climb") ? (
        <SceneObject p={{ id: "palm", x: 3.2, z: -1.05 }} />
      ) : null}
      {(spec.props ?? []).map((o, i) => (
        <SceneObject key={`o${i}`} p={o} />
      ))}
    </ThreeCanvas>
  );
};
