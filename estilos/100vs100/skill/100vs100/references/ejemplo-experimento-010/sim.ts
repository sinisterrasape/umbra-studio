import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 010 · 100 cerebritos (isla A) vs 100 musculosos (isla B) fundan una ciudad.
// Unidad de tiempo: el MES (config: WEEKS_PER_YEAR = 12). Meta: las 10 CASILLAS de «ciudad»; se ganan y se pierden.
// Mundo #10010, el que sigue la historia: los meses de cada casilla están escritos a mano para que cada número que
// dice el narrador coincida con la barra, el panel de casillas y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 10010;
export const STORM_WEEK = 16; // temporal del mes 16 en las dos islas
export const SAIL_WEEK = { A: 99999, B: 99999 } as const; // sin barco

export type IslandId = "A" | "B";

// Las 10 casillas, en el orden del panel
export const CHECKS = ["AGUA", "COMIDA", "CASAS", "TALLER", "PUENTE", "MURO", "NORIA", "CLÍNICA", "ESCUELA", "LUZ"] as const;
type Span = [number, number?];
const CHECK_SPANS: Record<IslandId, Span[][]> = {
  // Cerebritos: agua 3 (la palanca de Sofía mueve la roca y montan un filtro), escuela 4, clínica 10 (Lucía), taller 11,
  // comida 13 (nasas), casas 14 → 6 a 6 en el mes 15. Temporal (mes 16): sin muro, pierden las casas (las recuperan en
  // el 22). Puente 25 (calculado por don Aurelio), noria 28, luz 33 → 9 de 10. Muro en el mes 41: ganan.
  A: [[[3]], [[13]], [[14, 16], [22]], [[11]], [[25]], [[41]], [[28]], [[10]], [[4]], [[33]]],
  // Musculosos: agua 1 (levantan la roca y cavan el pozo), comida 2, casas 4, taller 7, muro 9, puente 11 → 6 a 4 al
  // final del año 1. Temporal: el pozo se contamina (pierden el agua del 16 al 25,5; fiebre). El puente de troncos se
  // cae en el mes 20 (lo rehacen colgante en el 31). Clínica 26, escuela 34, noria 37 → 9 de 10. Luz en el 42,5.
  B: [[[1, 16], [25.5]], [[2]], [[4]], [[7]], [[11, 20], [31]], [[9]], [[37]], [[26]], [[34]], [[42.5]]],
};

export const checksAt = (id: IslandId, week: number): boolean[] =>
  CHECK_SPANS[id].map((spans) => spans.some(([on, off]) => week >= on && (off === undefined || week < off)));
export const checkCount = (id: IslandId, week: number) => checksAt(id, week).filter(Boolean).length;

export const MAX_WEEK = 48;

// La barra y el gráfico: casillas marcadas (escalón)
export const progressAt = (id: IslandId, week: number) => checkCount(id, week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD: habitantes y heridos o enfermos.
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [
  { key: "pop", icon: "people", islands: ["A", "B"] },
  { key: "hurt", icon: "cross", islands: ["A", "B"], hideZero: true, alert: true },
];

const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  // habitantes: nacen niños en las dos; la fiebre del mes 17 mata a 2 musculosos.
  pop: {
    A: [[0, 100], [10, 101], [24, 103], [42, 105], [48, 106]],
    B: [[0, 100], [12, 101], [17.9, 102], [18.1, 100], [30, 101], [48, 103]],
  },
  // heridos o enfermos: espaldas de cerebritos los dos primeros días (9); heridos del temporal en A (3); fiebre en los musculosos tras el temporal (14);
  // el puente que se cae (7 heridos).
  hurt: {
    A: [[0, 0], [0.04, 0], [0.05, 9], [0.09, 9], [0.15, 0], [16, 0], [16.2, 3], [18.7, 3], [19, 0]],
    B: [[0, 0], [16.5, 0], [16.7, 14], [19, 14], [19.7, 0], [19.95, 0], [20.05, 7], [23, 7], [26, 0]],
  },
};
const interpStat = (k: [number, number][], week: number) => {
  if (week <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (week <= k[i][0]) {
      const [w0, v0] = k[i - 1];
      const [w1, v1] = k[i];
      return v0 + ((v1 - v0) * (week - w0)) / (w1 - w0);
    }
  }
  return k[k.length - 1][1];
};
export const statAt = (key: string, id: IslandId, week: number) => Math.round(interpStat(STATS[key]?.[id] ?? [[0, 0]], week));
export const palaceAt = (_id: IslandId, _week: number) => 0;

// ---------------------------------------------------------------------------
// Cómo se ve cada isla en el mapa, mes a mes (three/town.ts la dibuja).
// ---------------------------------------------------------------------------
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
  tents?: number; granary?: boolean; market?: boolean; school?: boolean; road?: boolean; paddies?: number; flooded?: boolean;
  turbines?: number;
  forest?: number; blight?: boolean; ash?: boolean; fort?: boolean;
  bank?: boolean;
  // v2.8 (Exp 010): bridge over the river, its fallen halves, sea wall on the south coast
  bridge?: boolean; bridgeDown?: boolean; seawall?: boolean;
};
export const townAt = (id: IslandId, week: number): TownState => {
  const c = checksAt(id, week);
  const pop = statAt("pop", id, week);
  const A = id === "A";
  const storm = week >= STORM_WEEK && week < STORM_WEEK + 1.5;
  const housed = c[2];
  // antes de tener casa: tiendas (los cerebritos tardan 14 meses; los musculosos, 4)
  const builtShare = housed ? 1 : A ? (week >= 16 && week < 22 ? 0 : Math.min(0.5, week / 28)) : Math.min(1, week / 4);
  const homes = Math.round((pop / 6) * builtShare);
  const ruined = A && week >= 16 && week < 22 ? Math.round(pop / 8) : 0;
  return {
    houses: Math.max(0, homes),
    tents: Math.max(0, Math.round(pop / 6) - homes),
    stone: A ? (week >= 22 ? 1 : 0) : 0.3,
    ruined,
    dock: false,
    clinic: c[7],
    lights: c[9],
    turbine: c[6],
    turbines: c[6] ? (c[9] ? 2 : 1) : 0,
    antenna: false,
    filter: A ? week >= 3 : week >= 25.5,
    dirty: storm || (!A && week >= 16 && week < 25.5),
    sick: !A && week >= 16.5 && week < 20 ? 0.35 : 0,
    granary: c[1],
    school: c[8],
    road: c[3] && (A ? week >= 30 : week >= 12),
    paddies: c[1] ? (A ? 2 : 4) : 0,
    bridge: c[4],
    bridgeDown: !A && week >= 20 && week < 31,
    seawall: c[5],
  };
};

// ---------------------------------------------------------------------------
// 100 MUNDOS: modelo por meses con las mismas reglas que la historia. Parámetros publicados en la descripción
// (tienen que ser estos; se ajustaron con scripts/tune.ts):
//  · 5 habilidades (0-1). Cerebritos: fuerza 0,25 · manos 0,35 · cálculo 0,80 · planear 0,70 · cuidar 0,55.
//    Musculosos: 0,90 · 0,65 · 0,40 · 0,40 · 0,35. Talento de cada mundo: ±0,14 sobre la media.
//  · Cada casilla pide una mezcla de habilidades (p. ej. muro = fuerza; luz = cálculo y manos).
//  · Se aprende haciendo: cada mes, el 3 % de lo que falta en las habilidades que se usan.
//  · Noria, clínica y luz solo avanzan si la isla pasa el umbral 0,30 (a pleno ritmo en 0,70).
//  · Con el taller, las máquinas (poleas, carretillas, palancas) multiplican la fuerza: ×(1 + 0,3 × cálculo).
//  · Puente: si se calcula con menos de 0,5 de cálculo, se cae con un 70 % de probabilidad entre 2 y 10 meses después.
//  · Temporal entre el mes 10 y el 24: sin muro, la isla pierde las casas; sin filtro (cálculo < 0,45), el agua.
//  · Suerte de cada mes: ±10 %. Empate: el mismo mes.
//  · Isla mixta 50/50: en cada habilidad, el 85 % de la mejor mitad.
// ---------------------------------------------------------------------------
export const T = { talent: 0.14, learn: 0.03, thr: 0.3, tools: 0.3, fall: 0.7, noise: 0.1, scale: 1.5, wLight: 1.2, wWall: 2.6, bF: 0.9, bM: 0.65, bC: 0.4, bP: 0.4, bK: 0.35 };

type Kind = "A" | "B" | "mix";
// habilidades: 0 fuerza · 1 manos · 2 cálculo · 3 planear · 4 cuidar
const SK = (): Record<"A" | "B", number[]> => ({
  A: [0.25, 0.35, 0.8, 0.7, 0.55],
  B: [T.bF, T.bM, T.bC, T.bP, T.bK],
});
// casilla → [pesos por habilidad, trabajo, ¿umbral?]
const JOBS: [number[], number, boolean][] = [
  [[0.6, 0, 0.4, 0, 0], 1.2, false], // 0 agua
  [[0.5, 0.5, 0, 0, 0], 1.6, false], // 1 comida
  [[0.6, 0.4, 0, 0, 0], 3, false], // 2 casas
  [[0, 0.6, 0.4, 0, 0], 2.6, false], // 3 taller
  [[0.5, 0, 0.5, 0, 0], 3.2, false], // 4 puente
  [[1, 0, 0, 0, 0], 6, false], // 5 muro (× T.wWall)
  [[0, 0.3, 0.7, 0, 0], 4.2, true], // 6 noria
  [[0, 0, 0.2, 0, 0.8], 4.5, true], // 7 clínica
  [[0, 0, 0.4, 0.6, 0], 4.5, false], // 8 escuela
  [[0, 0.2, 0.8, 0, 0], 4.5, true], // 9 luz (× T.wLight; necesita la noria)
];
const ORDER: Record<Kind, number[]> = {
  A: [0, 8, 7, 3, 1, 2, 4, 6, 9, 5],
  B: [0, 1, 2, 3, 5, 4, 7, 8, 6, 9],
  mix: [0, 1, 2, 3, 7, 5, 4, 8, 6, 9],
};

export type WorldResult = { seed: number; a: number; b: number; mix: number; winner: "A" | "B" | "tie"; aheadY1: boolean; bridgeFellA: boolean; bridgeFellB: boolean; lastA: number; lastB: number };

export type Ev = { storm: number };
export const runIsland = (k: Kind, r: () => number, ev: Ev) => {
  const sks = SK();
  const base = k === "mix" ? sks.A.map((v, i) => Math.max(v, sks.B[i]) * 0.85 + Math.min(v, sks.B[i]) * 0.15) : sks[k];
  const sk = base.map((v) => Math.max(0.05, Math.min(0.98, v + (r() - 0.5) * 2 * T.talent)));
  const prog = JOBS.map(() => 0);
  const done = JOBS.map(() => false);
  const at = JOBS.map(() => 0);
  let y1 = 0;
  let fallAt = 0;
  let fell = false;
  let last = -1;
  for (let m = 1; m <= 240; m++) {
    if (m === ev.storm) {
      if (!done[5] && done[2]) { done[2] = false; prog[2] = JOBS[2][1] * 0.5; }
      if (sk[2] < 0.45 && done[0]) { done[0] = false; prog[0] = JOBS[0][1] * 0.3; }
    }
    if (fallAt && m === fallAt && done[4]) { done[4] = false; prog[4] = 0; fell = true; fallAt = 0; }
    const luck = 1 + (r() - 0.5) * 2 * T.noise;
    const rateOf = (i: number) => {
      const [w, , thr] = JOBS[i];
      w.forEach((wi, s) => { if (wi) sk[s] = Math.min(0.98, sk[s] + T.learn * wi * (1 - sk[s])); });
      let x = 0;
      w.forEach((wi, s) => { x += wi * (s === 0 && done[3] ? Math.min(1.2, sk[0] * (1 + T.tools * sk[2])) : sk[s]); });
      const eff = thr ? Math.max(0, Math.min(1, (x - T.thr) / (0.7 - T.thr))) * (0.6 + x) : x;
      return eff * luck * T.scale;
    };
    const open = ORDER[k].filter((i) => !done[i] && !(i === 9 && !done[6]));
    const shares: [number, number][] = open.length === 1 ? [[open[0], 1]] : open.length ? [[open[0], 0.6], [open[1], 0.4]] : [];
    for (const [i, sh] of shares) {
      const need = JOBS[i][1] * (i === 9 ? T.wLight : i === 5 ? T.wWall : 1);
      prog[i] += sh * rateOf(i);
      if (prog[i] >= need) {
        done[i] = true;
        at[i] = m;
        // un puente mal calculado se cae
        if (i === 4 && !fell && sk[2] < 0.5 && r() < T.fall) fallAt = m + 2 + Math.floor(r() * 9);
      }
    }
    if (m === 12) y1 = done.filter(Boolean).length;
    if (done.every(Boolean) && !fallAt) {
      last = at.indexOf(Math.max(...at));
      return { month: m, y1, at, fell, last };
    }
  }
  return { month: 240, y1, at, fell, last };
};

const simulateWorld = (seed: number): WorldResult => {
  const e = mulberry32(seed * 7 + 3);
  const ev: Ev = { storm: 10 + Math.floor(e() * 15) };
  const a = runIsland("A", mulberry32(seed * 3 + 1), ev);
  const b = runIsland("B", mulberry32(seed * 3 + 2), ev);
  const x = runIsland("mix", mulberry32(seed * 3 + 5), ev);
  const winner: WorldResult["winner"] = a.month === b.month ? "tie" : a.month < b.month ? "A" : "B";
  return { seed, a: a.month, b: b.month, mix: x.month, winner, aheadY1: b.y1 > a.y1, bridgeFellA: a.fell, bridgeFellB: b.fell, lastA: a.last, lastB: b.last };
};

export const runSweep = () => Array.from({ length: 100 }, (_, i) => simulateWorld(10000 + i));

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;

export const computeSweep = () => {
  const sweep = runSweep();
  return {
    sweep,
    stats: {
      aWins: count(sweep, "A"), // cerebritos
      bWins: count(sweep, "B"), // musculosos
      ties: count(sweep, "tie"),
      aheadY1: sweep.filter((r) => r.aheadY1).length, // musculosos por delante al final del año 1
      fellB: sweep.filter((r) => r.bridgeFellB).length, // al puente de los musculosos se le cae
      fellA: sweep.filter((r) => r.bridgeFellA).length,
      wallLastA: sweep.filter((r) => r.lastA === 5).length, // a los cerebritos lo último que les falta es el muro
      lightLastB: sweep.filter((r) => r.lastB === 9).length, // a los musculosos, la luz
      mixFirst: sweep.filter((r) => r.mix < r.a - 1 && r.mix < r.b - 1).length, // la mixta acaba antes que las dos
      meanA: Math.round(sweep.reduce((s, r) => s + r.a, 0) / 100),
      meanB: Math.round(sweep.reduce((s, r) => s + r.b, 0) / 100),
      meanMix: Math.round(sweep.reduce((s, r) => s + r.mix, 0) / 100),
    },
  };
};

const C = computeSweep();
export const SWEEP: WorldResult[] = C.sweep;
export const SWEEP_STATS = C.stats;
