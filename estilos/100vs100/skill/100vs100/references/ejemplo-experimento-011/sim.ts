import { mulberry32 } from "./random";
import type { IconName } from "./hud/Icons";

// ---------------------------------------------------------------------------
// Experimento 011 · 100 con IA (isla A) vs 100 sin IA (isla B) sobreviven 100 días.
// Unidad de tiempo: el DÍA (config: WEEKS_PER_YEAR = 1). Meta: las 10 CASILLAS de supervivencia; se ganan y se pierden.
// Mundo #11011, el que sigue la historia: los días de cada casilla están escritos a mano para que cada número que
// dice el narrador coincida con la barra, el panel de casillas y el gráfico.
// ---------------------------------------------------------------------------

export const SEED = 11011;
export const STORM_WEEK = 30; // temporal del día 30 en las dos islas
export const SAIL_WEEK = { A: 99999, B: 99999 } as const; // sin barco

export type IslandId = "A" | "B";

// Las 10 casillas, en el orden del panel
export const CHECKS = ["AGUA", "FUEGO", "REFUGIO", "PESCA", "HUERTO", "BOTIQUÍN", "HERRAMIENTAS", "DESPENSA", "CANOA", "SEÑAL"] as const;
type Span = [number, number?];
const CHECK_SPANS: Record<IslandId, Span[][]> = {
  // Con IA: agua y fuego el día 1, refugio 2, pesca 3, herramientas 5, botiquín 8, huerto 12, despensa 15 → 8 de 10 el
  // día 15; canoa 24 → 9. Temporal del día 30: se rompen los paneles solares y pierden agua, fuego, refugio, despensa y
  // canoa (4 de 10). Fuego 38 y agua 41 (cuaderno de Carmen), refugio 47, despensa 58, canoa 66 → 9. Radio el día 94.
  A: [[[1, 30], [41]], [[1, 30], [38]], [[2, 30], [47]], [[3]], [[12]], [[8]], [[5]], [[15, 30], [58]], [[24, 30], [66]], [[94]]],
  // Sin IA: fuego 4 (Ernesto, tres días frotando palos), agua 5 (hervida), pesca 7 (Kofi), refugio 9 (el primero se cae),
  // herramientas 16, huerto 20, botiquín 22 (Rocío), despensa 26 (pescado ahumado) → 8. Temporal: pierden fuego y refugio
  // y los recuperan en 1 y 3 días. Canoa 44 → 9 de 10. Señal de humo y espejo el día 91: ganan por 3 días.
  B: [[[5]], [[4, 30], [31]], [[9, 30], [33]], [[7]], [[20]], [[22]], [[16]], [[26]], [[44]], [[91]]],
};

export const checksAt = (id: IslandId, week: number): boolean[] =>
  CHECK_SPANS[id].map((spans) => spans.some(([on, off]) => week >= on && (off === undefined || week < off)));
export const checkCount = (id: IslandId, week: number) => checksAt(id, week).filter(Boolean).length;

export const MAX_WEEK = 100;

// La barra y el gráfico: casillas marcadas (escalón)
export const progressAt = (id: IslandId, week: number) => checkCount(id, week);

// ---------------------------------------------------------------------------
// Contadores vivos del HUD: % de móviles con batería (solo la isla con IA) y enfermos o heridos.
// ---------------------------------------------------------------------------
export type HudStat = { key: string; icon: IconName; islands: IslandId[]; hideZero?: boolean; alert?: boolean; suffix?: string };
export const HUD_STATS: HudStat[] = [
  { key: "bat", icon: "phone", islands: ["A"], suffix: "%" },
  { key: "sick", icon: "cross", islands: ["A", "B"], hideZero: true, alert: true },
];

const STATS: Record<string, Record<IslandId, [number, number][]>> = {
  // móviles con batería: 100 % hasta el temporal; sin paneles se apagan en 4 días; el panel que arregla Bruno (día 55)
  // carga 8 móviles.
  bat: {
    A: [[0, 100], [30, 100], [30.3, 71], [32, 22], [34, 0], [55, 0], [55.5, 8], [100, 8]],
    B: [[0, 0]],
  },
  // enfermos o heridos: setas que la IA dio por buenas (A, día 10: 23); el refugio que se cae (B, día 6: 4);
  // pescado crudo (B, día 18: 11, hasta el botiquín del 22); agua sin filtrar tras el temporal (A, 31–41: hasta 34);
  // quemaduras de la hoguera de señales (B, día 70: 3).
  sick: {
    A: [[0, 0], [10, 0], [10.2, 23], [12.5, 23], [13, 0], [31, 0], [33, 18], [37, 34], [41, 34], [44, 0], [100, 0]],
    B: [[0, 0], [6, 0], [6.2, 4], [8, 4], [8.5, 0], [18, 0], [18.2, 11], [22, 11], [23, 0], [70, 0], [70.2, 3], [74, 3], [75, 0], [100, 0]],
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
// Cómo se ve cada isla en el mapa, día a día (three/town.ts la dibuja).
// ---------------------------------------------------------------------------
export type TownState = {
  houses: number; stone: number; ruined: number; dock: boolean; clinic: boolean; lights: boolean;
  turbine: boolean; antenna: boolean; filter: boolean; dirty: boolean; sick: number;
  tents?: number; granary?: boolean; market?: boolean; school?: boolean; road?: boolean; paddies?: number; flooded?: boolean;
  turbines?: number;
  forest?: number; blight?: boolean; ash?: boolean; fort?: boolean;
  bank?: boolean;
  bridge?: boolean; bridgeDown?: boolean; seawall?: boolean;
};
export const townAt = (id: IslandId, week: number): TownState => {
  const c = checksAt(id, week);
  const A = id === "A";
  const huts = 16;
  // antes del refugio: tiendas de lona del naufragio
  const homes = c[2] ? huts : A ? 0 : Math.min(huts / 2, Math.round(week * 1.5));
  return {
    houses: homes,
    tents: Math.max(0, huts - homes),
    stone: 0,
    ruined: A && week >= 30 && week < 47 ? 10 : !A && week >= 30 && week < 33 ? 5 : 0,
    dock: c[8],
    clinic: c[5],
    lights: false,
    turbine: false,
    turbines: 0,
    antenna: c[9],
    filter: c[0],
    dirty: A && week >= 30 && week < 41,
    sick: Math.min(0.35, statAt("sick", id, week) / 100),
    granary: c[7],
    school: A && week >= 50,
    road: c[6] && week >= 20,
    paddies: c[4] ? 2 : 0,
  };
};

// ---------------------------------------------------------------------------
// 100 MUNDOS: modelo día a día con las mismas reglas que la historia. Parámetros publicados en la descripción
// (tienen que ser estos; se ajustan con scripts/tune.ts):
//  · Cada isla sabe hacer cada casilla de 0 a 1. Al empezar, las dos islas saben lo mismo (base ± talento del mundo).
//  · Con la IA encendida, la isla A trabaja como si supiera `ai`; pero aprende solo una fracción (`copy`) de lo
//    que aprende quien lo hace sin ayuda (`learn` por día de trabajo), también cuando el temporal le apaga la IA.
//  · La IA se equivoca a veces (`hallu` por día): enfermos unos días y menos manos.
//  · Señal y canoa son difíciles: sin IA solo avanzan por encima del umbral `thr`.
//  · Un temporal entre el día `stormMin` y `stormMin + stormSpan`: las dos islas pierden agua, fuego, refugio,
//    despensa y canoa, y conservan la parte que de verdad saben hacer. Con probabilidad `pBreak` rompe los paneles:
//    la IA se apaga hasta que alguien los arregla (más rápido cuanto más sepan de herramientas).
//  · Suerte de cada día: ±noise. Empate: el mismo día.
//  · Variante «IA que enseña»: con la IA, pero aprendiendo como sin ella (un poco más lenta y con menos errores).
// ---------------------------------------------------------------------------
export const T = {
  base: 0.25, talent: 0.08, ai: 0.92, learn: 0.18, copy: 0.35, hallu: 0.03, sickDays: 4, sickCut: 0.7,
  pBreak: 0.95, stormMin: 15, stormSpan: 50, rep: 55, keep: 0.9, thr: 0.45, noise: 0.15, scale: 1.0, mixSpeed: 0.95,
};

type Kind = "A" | "B" | "mix";
// trabajo de cada casilla (días de una isla entera a pleno ritmo) y si es difícil (umbral)
const JOBS: [number, boolean][] = [
  [1.5, false], // 0 agua
  [1.5, false], // 1 fuego
  [3, false], // 2 refugio
  [2.5, false], // 3 pesca
  [6, false], // 4 huerto
  [5, false], // 5 botiquín
  [4, false], // 6 herramientas
  [4, false], // 7 despensa
  [8, true], // 8 canoa
  [10, true], // 9 señal
];
const ORDER = [1, 0, 2, 3, 6, 5, 4, 7, 8, 9];
const LOST = [0, 1, 2, 7, 8];

export type WorldResult = { seed: number; a: number; b: number; mix: number; winner: "A" | "B" | "tie"; storm: number; broke: boolean; aheadD20: boolean };

export type Ev = { storm: number; broke: boolean; luck: number };
export const runIsland = (k: Kind, r: () => number, ev: Ev) => {
  const own = JOBS.map(() => Math.max(0.05, Math.min(0.95, T.base + (r() - 0.5) * 2 * T.talent)));
  const prog = JOBS.map(() => 0);
  const done = JOBS.map(() => false);
  const at = JOBS.map(() => 0);
  const usesAI = k !== "B";
  let aiOff = 0; // día en que vuelve la IA (0 = encendida)
  let sick = 0;
  let d20 = 0;
  for (let d = 1; d <= 200; d++) {
    if (d === ev.storm) {
      for (const i of LOST) if (done[i]) { done[i] = false; prog[i] = JOBS[i][0] * own[i] * T.keep; }
      if (usesAI && ev.broke) aiOff = d + Math.max(3, Math.round(T.rep * (1.4 - own[6]) * (0.7 + 0.6 * ev.luck)));
    }
    if (aiOff && d >= aiOff) aiOff = 0;
    const ai = usesAI && !aiOff;
    if (ai && r() < T.hallu * (k === "mix" ? 0.3 : 1)) sick = T.sickDays;
    const hands = sick > 0 ? T.sickCut : 1;
    if (sick > 0) sick--;
    const luck = 1 + (r() - 0.5) * 2 * T.noise;
    const open = ORDER.filter((i) => !done[i]);
    const shares = open.length >= 3 ? [0.5, 0.3, 0.2] : open.length === 2 ? [0.6, 0.4] : [1];
    open.slice(0, 3).forEach((i, n) => {
      const sh = shares[n];
      const [need, hard] = JOBS[i];
      const mine = hard ? Math.max(0, Math.min(1, (own[i] - T.thr) / (0.85 - T.thr))) * own[i] + 0.05 : own[i];
      const eff = ai ? Math.max(T.ai * (k === "mix" ? T.mixSpeed : 1), mine) : mine;
      const lr = T.learn * sh * (k === "A" ? T.copy : 1);
      own[i] = Math.min(0.95, own[i] + lr * (1 - own[i]));
      prog[i] += sh * eff * luck * hands * T.scale;
      if (prog[i] >= need) { done[i] = true; at[i] = d; }
    });
    if (d === 20) d20 = done.filter(Boolean).length;
    if (done.every(Boolean)) return { day: d, d20, at };
  }
  return { day: 200, d20, at };
};

const simulateWorld = (seed: number): WorldResult => {
  const e = mulberry32(seed * 7 + 3);
  const ev: Ev = { storm: T.stormMin + Math.floor(e() * T.stormSpan), broke: e() < T.pBreak, luck: e() };
  const a = runIsland("A", mulberry32(seed * 3 + 1), ev);
  const b = runIsland("B", mulberry32(seed * 3 + 2), ev);
  const x = runIsland("mix", mulberry32(seed * 3 + 5), ev);
  const winner: WorldResult["winner"] = a.day === b.day ? "tie" : a.day < b.day ? "A" : "B";
  return { seed, a: a.day, b: b.day, mix: x.day, winner, storm: ev.storm, broke: ev.broke, aheadD20: a.d20 > b.d20 };
};

export const runSweep = () => Array.from({ length: 100 }, (_, i) => simulateWorld(11000 + i));

const count = (r: WorldResult[], w: WorldResult["winner"]) => r.filter((x) => x.winner === w).length;

export const computeSweep = () => {
  const sweep = runSweep();
  const early = sweep.filter((r) => r.broke && r.storm < 40);
  const intact = sweep.filter((r) => !r.broke);
  return {
    sweep,
    stats: {
      aWins: count(sweep, "A"), // con IA
      bWins: count(sweep, "B"), // sin IA
      ties: count(sweep, "tie"),
      aheadD20: sweep.filter((r) => r.aheadD20).length, // la isla con IA va por delante el día 20
      broke: sweep.filter((r) => r.broke).length, // el temporal rompe los paneles
      early: early.length, // … y antes del día 40
      bWinsEarly: count(early, "B"), // de esos, gana la isla sin IA
      late: sweep.filter((r) => r.broke && r.storm >= 40).length, // apagón a partir del día 40
      aWinsLate: count(sweep.filter((r) => r.broke && r.storm >= 40), "A"),
      intact: intact.length, // los paneles aguantan
      aWinsIntact: count(intact, "A"),
      mixFirst: sweep.filter((r) => r.mix < r.a && r.mix < r.b).length, // la IA que enseña gana a las dos
      meanA: Math.round(sweep.reduce((s, r) => s + r.a, 0) / 100),
      meanB: Math.round(sweep.reduce((s, r) => s + r.b, 0) / 100),
      meanMix: Math.round(sweep.reduce((s, r) => s + r.mix, 0) / 100),
    },
  };
};

const C = computeSweep();
export const SWEEP: WorldResult[] = C.sweep;
export const SWEEP_STATS = C.stats;
