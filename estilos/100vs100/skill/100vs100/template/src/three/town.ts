import type { IslandKey } from "../story/types";
import type { TownState } from "../sim";
import { centerOf, groundAt } from "./islandsLayout";
import type { Voxel } from "./voxels";

// ---------------------------------------------------------------------------
// GOAL.kind = "town": each island's city drawn on the map from townAt(island, week) in sim.ts.
// Houses fill the flat land outwards from the east arm as the population grows; the river runs from
// the northern hill into the lagoon (green when dirty); dock, clinic, turbine, antenna, filter and
// street lights appear when the story says so. Returns solid voxels + glowing ones (lights at night).
// ---------------------------------------------------------------------------

const RIVER_DX = 2; // river column, relative to the island centre

type Spot = { x: number; z: number; y: number };

const flat = (k: IslandKey, x: number, z: number) => {
  const h = groundAt(k, x, z);
  return h !== undefined && h <= 1.75 ? h : undefined;
};

const plan = (k: IslandKey) => {
  const c = centerOf(k);
  const spots: Spot[] = [];
  for (let gx = -14; gx <= 14; gx += 2)
    for (let gz = -14; gz <= 14; gz += 2) {
      const x = c[0] + gx + (Math.abs(gz) % 4 ? 1 : 0);
      const z = c[2] + gz;
      const y = flat(k, x, z);
      if (y === undefined) continue;
      // keep clear: river, the old camp, cells next to the water
      if (Math.abs(x - (c[0] + RIVER_DX)) < 1.6 && z < c[2] - 5) continue;
      if (x > c[0] - 5 && x < c[0] + 1.5 && z > c[2] - 10.5 && z < c[2] - 5.5) continue;
      if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => groundAt(k, x + dx, z + dz) === undefined)) continue;
      spots.push({ x, z, y });
    }
  // fill from the east arm, then around the ring
  const ox = c[0] + 8;
  const oz = c[2] + 1;
  spots.sort((a, b) => Math.hypot(a.x - ox, a.z - oz) - Math.hypot(b.x - ox, b.z - oz));
  const take = (tx: number, tz: number) => {
    let best = 0;
    let bd = Infinity;
    spots.forEach((s, i) => {
      const d = Math.hypot(s.x - tx, s.z - tz);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return spots.splice(best, 1)[0];
  };
  const clinic = take(c[0] - 9, c[2] - 5);
  // v2.5 public buildings: granary, market, school (taken before the houses fill the land)
  const granary = take(c[0] - 6, c[2] + 2);
  const market = take(c[0] + 4, c[2] + 4);
  const school = take(c[0] - 3, c[2] - 2);
  const bank = take(c[0] + 1, c[2] + 6); // v2.7 (Exp 009)
  // rice paddies on the west side (they do not use house spots)
  const paddies: Spot[] = [];
  for (let gz = -6; gz <= 6 && paddies.length < 8; gz += 3)
    for (let gx = -14; gx <= -8 && paddies.length < 8; gx += 3) {
      const x = c[0] + gx, z = c[2] + gz;
      const y = flat(k, x, z);
      if (y !== undefined && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => groundAt(k, x + dx, z + dz) !== undefined)) paddies.push({ x, z, y });
    }
  const filter = take(c[0] + RIVER_DX - 2.5, c[2] - 8.5);
  // river cells from the hill to the inner shore
  const river: Spot[] = [];
  for (let z = c[2] - 15; z <= c[2] - 4; z++) {
    const h = groundAt(k, c[0] + RIVER_DX, z);
    if (h !== undefined) river.push({ x: c[0] + RIVER_DX, z, y: h });
  }
  // pier: from the inner shore on the south-east, 4 cells out over the lagoon
  let px = c[0] + 10;
  const pz = c[2] + 3;
  while (px > c[0] && groundAt(k, px, pz) !== undefined) px--;
  const pierShore = groundAt(k, px + 1, pz) ?? 0.6;
  // antenna on the hill
  let ant: Spot = { x: c[0] + 6, z: c[2] - 11, y: groundAt(k, c[0] + 6, c[2] - 11) ?? 2 };
  for (let dz = 0; dz < 6 && groundAt(k, ant.x, ant.z) === undefined; dz++) ant = { x: ant.x, z: ant.z + 1, y: groundAt(k, ant.x, ant.z + 1) ?? 2 };
  return { spots, clinic, filter, river, pier: { x: px, z: pz, y: pierShore }, ant, granary, market, school, bank, paddies };
};

const PLANS = { A: plan("A"), B: plan("B") };

export const townVoxels = (k: IslandKey, s: TownState, night: boolean) => {
  const P = PLANS[k];
  const v: Voxel[] = [];
  const glow: Voxel[] = [];
  // river
  for (const r of P.river) v.push({ x: r.x, y: r.y + 0.02, z: r.z, sx: 1.25, sy: 0.08, sz: 1.02, color: s.dirty ? "#6b8e23" : "#4aa3df" });
  // houses (+ rubble where the storm knocked them down)
  const n = Math.min(P.spots.length, s.houses + s.ruined);
  let ruined = s.ruined;
  for (let i = 0; i < n; i++) {
    const h = P.spots[i];
    if (ruined > 0 && i % 3 === 1) {
      ruined--;
      v.push({ x: h.x - 0.2, y: h.y + 0.1, z: h.z, sx: 1.1, sy: 0.2, sz: 0.5, color: "#c9a06a" }, { x: h.x + 0.25, y: h.y + 0.15, z: h.z + 0.2, sx: 0.4, sy: 0.3, sz: 0.9, color: "#b08a55" });
      continue;
    }
    const stone = i / Math.max(1, n) < s.stone || s.stone >= 1;
    const tall = stone ? 0.95 : 0.7;
    v.push({ x: h.x, y: h.y + tall / 2, z: h.z, sx: 1.15, sy: tall, sz: 1.0, color: stone ? "#b4b8bd" : "#c9a06a" });
    v.push({ x: h.x, y: h.y + tall + 0.15, z: h.z, sx: 1.35, sy: 0.3, sz: 1.2, color: stone ? (i % 2 ? "#8f4a2c" : "#6d5a46") : "#d8bd7c" });
    // lit window at night when the town has power, a torch otherwise
    if (night && s.lights) glow.push({ x: h.x - 0.25, y: h.y + tall * 0.55, z: h.z + 0.51, sx: 0.3, sy: 0.25, sz: 0.04, color: "#ffd27a" });
    else if (night && i % 4 === 0) glow.push({ x: h.x + 0.7, y: h.y + 0.6, z: h.z + 0.5, sx: 0.14, sy: 0.3, sz: 0.14, color: "#ff8a2a" });
    // street lights
    if (s.lights && i % 3 === 0) {
      v.push({ x: h.x + 0.85, y: h.y + 0.6, z: h.z + 0.75, sx: 0.08, sy: 1.2, sz: 0.08, color: "#3d4450" });
      (night ? glow : v).push({ x: h.x + 0.85, y: h.y + 1.25, z: h.z + 0.75, sx: 0.24, sy: 0.18, sz: 0.24, color: night ? "#ffe08a" : "#fff3c4" });
    }
  }
  // tents (people still without a house): beige canvas pyramids on the next free spots
  const nt = Math.min(Math.max(0, P.spots.length - n), s.tents ?? 0);
  for (let i = 0; i < nt; i++) {
    const h = P.spots[n + i];
    v.push({ x: h.x, y: h.y + 0.3, z: h.z, sx: 1.1, sy: 0.6, sz: 0.9, color: "#e2cf9e" }, { x: h.x, y: h.y + 0.72, z: h.z, sx: 0.55, sy: 0.3, sz: 0.95, color: "#c9b27a" });
    if (night && i % 3 === 0) glow.push({ x: h.x + 0.6, y: h.y + 0.4, z: h.z + 0.4, sx: 0.12, sy: 0.25, sz: 0.12, color: "#ff8a2a" });
  }
  // rice paddies (brown mud when the storm floods them)
  (P.paddies ?? []).slice(0, s.paddies ?? 0).forEach((p, i) => {
    v.push({ x: p.x, y: p.y + 0.03, z: p.z, sx: 2.6, sy: 0.08, sz: 2.6, color: s.flooded ? "#8a7550" : i % 2 ? "#7bc043" : "#93cf55" });
    v.push({ x: p.x, y: p.y + 0.06, z: p.z, sx: 2.7, sy: 0.04, sz: 0.12, color: "#6b4a2b" });
  });
  // granary on stilts, market with red awnings, school with a bell
  if (s.granary) {
    const g = P.granary;
    v.push({ x: g.x, y: g.y + 0.35, z: g.z, sx: 1.2, sy: 0.7, sz: 1.2, color: "#5c3a20" }, { x: g.x, y: g.y + 1.0, z: g.z, sx: 1.4, sy: 0.7, sz: 1.4, color: "#c9a06a" }, { x: g.x, y: g.y + 1.55, z: g.z, sx: 1.7, sy: 0.4, sz: 1.7, color: "#d8bd7c" });
  }
  if (s.market) {
    const m = P.market;
    for (const dx of [-0.8, 0.8]) v.push({ x: m.x + dx, y: m.y + 0.35, z: m.z, sx: 1.2, sy: 0.7, sz: 1.2, color: "#9a6a3c" }, { x: m.x + dx, y: m.y + 0.85, z: m.z, sx: 1.4, sy: 0.12, sz: 1.4, color: dx < 0 ? "#e63946" : "#f2f2f2" });
  }
  if (s.school) {
    const sc = P.school;
    v.push({ x: sc.x, y: sc.y + 0.6, z: sc.z, sx: 2.4, sy: 1.2, sz: 1.5, color: "#f2e6c4" }, { x: sc.x, y: sc.y + 1.35, z: sc.z, sx: 2.6, sy: 0.3, sz: 1.7, color: "#2b67b0" }, { x: sc.x + 0.9, y: sc.y + 1.8, z: sc.z, sx: 0.3, sy: 0.6, sz: 0.3, color: "#ffd23f" });
    if (night && s.lights) glow.push({ x: sc.x, y: sc.y + 0.7, z: sc.z + 0.76, sx: 1.4, sy: 0.3, sz: 0.04, color: "#fff3c4" });
  }
  // v2.7 (Exp 009): bank — pale stone block with columns, a pediment and a gold sign
  if (s.bank) {
    const b = P.bank;
    v.push({ x: b.x, y: b.y + 0.12, z: b.z, sx: 2.6, sy: 0.24, sz: 1.8, color: "#d6caa8" }, { x: b.x, y: b.y + 0.85, z: b.z - 0.15, sx: 2.2, sy: 1.3, sz: 1.3, color: "#ece4cf" });
    for (const dx of [-0.9, -0.3, 0.3, 0.9]) v.push({ x: b.x + dx, y: b.y + 0.85, z: b.z + 0.65, sx: 0.22, sy: 1.3, sz: 0.22, color: "#f4efe2" });
    v.push({ x: b.x, y: b.y + 1.62, z: b.z, sx: 2.5, sy: 0.24, sz: 1.7, color: "#cbbf9f" }, { x: b.x, y: b.y + 1.9, z: b.z, sx: 1.6, sy: 0.32, sz: 1.5, color: "#cbbf9f" }, { x: b.x, y: b.y + 1.62, z: b.z + 0.86, sx: 0.5, sy: 0.18, sz: 0.04, color: "#d4a017" });
  }
  // road: a light stone path from the pier inland
  if (s.road) {
    const p = P.pier;
    const cc = centerOf(k);
    for (let x = cc[0] - 10; x <= p.x + 1; x++) {
      const y = groundAt(k, x, p.z);
      if (y !== undefined) v.push({ x, y: y + 0.02, z: p.z, sx: 1.02, sy: 0.06, sz: 0.8, color: "#d6c7a6" });
    }
  }
  // clinic: white building, red cross on the roof
  if (s.clinic) {
    const h = P.clinic;
    v.push({ x: h.x, y: h.y + 0.6, z: h.z, sx: 2.2, sy: 1.2, sz: 1.5, color: "#f4f6f8" }, { x: h.x, y: h.y + 1.25, z: h.z, sx: 2.3, sy: 0.12, sz: 1.6, color: "#d5dadf" });
    v.push({ x: h.x, y: h.y + 1.33, z: h.z, sx: 1.1, sy: 0.05, sz: 0.3, color: "#e63946" }, { x: h.x, y: h.y + 1.33, z: h.z, sx: 0.3, sy: 0.05, sz: 1.1, color: "#e63946" });
    if (night && s.lights) glow.push({ x: h.x, y: h.y + 0.7, z: h.z + 0.76, sx: 1.4, sy: 0.3, sz: 0.04, color: "#fff3c4" });
  }
  // dock
  if (s.dock) {
    const p = P.pier;
    for (let i = 0; i < 5; i++) v.push({ x: p.x - i + 0.5, y: 0.32, z: p.z, sx: 1, sy: 0.14, sz: 1.3, color: i % 2 ? "#a0703c" : "#8a5a33" });
    for (let i = 1; i < 5; i += 2) for (const dz of [-0.6, 0.6]) v.push({ x: p.x - i + 0.5, y: 0.05, z: p.z + dz, sx: 0.18, sy: 0.6, sz: 0.18, color: "#5c3a20" });
    if (s.lights) (night ? glow : v).push({ x: p.x - 3.5, y: 0.95, z: p.z + 0.6, sx: 0.22, sy: 0.18, sz: 0.22, color: "#ffe08a" });
  }
  // turbine (water wheel) + generator on the river
  if (s.turbine && P.river.length > 4) for (let ti = 0; ti < Math.max(1, s.turbines ?? 1); ti++) {
    const r = P.river[Math.max(0, Math.min(P.river.length - 1, Math.floor(P.river.length * 0.6) - ti * 2))];
    for (const [dy, dz] of [[0.9, 0], [-0.1, 0], [0.4, 0.5], [0.4, -0.5]] as const) v.push({ x: r.x - 0.7, y: r.y + 0.4 + dy * 0.6, z: r.z + dz, sx: 0.15, sy: 0.25, sz: 0.3, color: "#8a5a33" });
    v.push({ x: r.x - 0.7, y: r.y + 0.65, z: r.z, sx: 0.2, sy: 0.25, sz: 0.25, color: "#3d4450" });
    v.push({ x: r.x - 1.6, y: r.y + 0.45, z: r.z, sx: 0.8, sy: 0.9, sz: 0.8, color: "#3d6b8c" });
    if (s.lights) glow.push({ x: r.x - 1.6, y: r.y + 0.75, z: r.z + 0.41, sx: 0.2, sy: 0.2, sz: 0.04, color: "#ffd27a" });
  }
  // water filter next to the river
  if (s.filter) {
    const f = P.filter;
    v.push({ x: f.x, y: f.y + 0.35, z: f.z, sx: 1, sy: 0.7, sz: 0.8, color: "#6d7176" }, { x: f.x, y: f.y + 0.8, z: f.z, sx: 0.9, sy: 0.2, sz: 0.7, color: "#4aa3df" });
  }
  // v2.6: foreign fort by the pier (palisade + striped flag)
  if (s.fort) {
    const p = P.pier;
    for (let i = 0; i < 5; i++) v.push({ x: p.x + 1.5 + (i % 3) * 0.5, y: 1.2, z: p.z - 2 + Math.floor(i / 3) * 1.4, sx: 0.4, sy: 1.6, sz: 0.4, color: i % 2 ? "#7a5230" : "#8a5f38" });
    v.push({ x: p.x + 2, y: 1.0, z: p.z - 1.3, sx: 1.6, sy: 0.9, sz: 1.2, color: "#6b4426" });
    v.push({ x: p.x + 2.6, y: 2.5, z: p.z - 1.3, sx: 0.08, sy: 1.6, sz: 0.08, color: "#bdbdbd" }, { x: p.x + 3.0, y: 3.1, z: p.z - 1.3, sx: 0.7, sy: 0.4, sz: 0.04, color: "#1d3557" });
  }
  // v2.8 (Exp 010): bridge over the river (or its two halves fallen in the water) and a sea wall on the south coast
  if ((s.bridge || s.bridgeDown) && P.river.length > 4) {
    const r = P.river[Math.max(0, Math.floor(P.river.length * 0.3))];
    if (s.bridge) {
      v.push({ x: r.x, y: r.y + 0.45, z: r.z, sx: 3.6, sy: 0.16, sz: 1.0, color: "#a0784a" });
      for (const dz of [-0.45, 0.45]) v.push({ x: r.x, y: r.y + 0.8, z: r.z + dz, sx: 3.6, sy: 0.08, sz: 0.08, color: "#5c3a20" });
    } else {
      v.push({ x: r.x - 1.1, y: r.y + 0.15, z: r.z, sx: 1.2, sy: 0.14, sz: 0.9, color: "#7a5230" }, { x: r.x + 1.2, y: r.y + 0.05, z: r.z + 0.2, sx: 1.0, sy: 0.14, sz: 0.8, color: "#8a5f38" });
    }
  }
  if (s.seawall) {
    const cc = centerOf(k);
    for (let x = cc[0] - 9; x <= cc[0] + 7; x++) {
      let zEdge: number | undefined;
      for (let z = cc[2] + 4; z <= cc[2] + 24; z++) if (groundAt(k, x, z) !== undefined) zEdge = z;
      if (zEdge === undefined) continue;
      const y = groundAt(k, x, zEdge) ?? 0.5;
      v.push({ x, y: y + 0.45, z: zEdge, sx: 1.02, sy: 0.9, sz: 0.8, color: x % 2 ? "#9aa0a6" : "#8b8f94" });
    }
  }
  // Toño's antenna on the hill
  if (s.antenna) {
    const a = P.ant;
    for (let i = 0; i < 6; i++) v.push({ x: a.x, y: a.y + 0.5 + i, z: a.z, sx: 0.35 - i * 0.04, sy: 1, sz: 0.35 - i * 0.04, color: i % 2 ? "#bdbdbd" : "#9aa3ad" });
    glow.push({ x: a.x, y: a.y + 6.2, z: a.z, sx: 0.3, sy: 0.3, sz: 0.3, color: "#ff5a3c" });
  }
  return { v, glow };
};

// Where the yearly boat of newcomers enters the lagoon (south opening)
export const arrivalPath = (k: IslandKey): { x: number; from: number; to: number } => {
  const c = centerOf(k);
  return { x: c[0], from: c[2] + 34, to: c[2] + 13 };
};
